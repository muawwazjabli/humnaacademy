import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth-server";
import {
  createDocumentWithServerTimestamp,
  deleteDocument,
  getDocument,
  listCollection,
  setDocument,
} from "@/lib/firebase-rest";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { isFirebaseConfigured, isServerFirebaseApiKeyConfigured } from "@/lib/firebase";
import { TEMPLATE_VERSION } from "@/lib/constants";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { verifySameOrigin } from "@/lib/csrf";
import { TeacherProfile, TestimonialRecord, WebsiteSettingsData } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [res, settingsRes, healthRes, teachersRes, testimonialsRes, publicBundle] = await Promise.all([
    getDocument<{ completed?: Record<string, boolean>; updatedAt?: string }>(
      "settings",
      "templateChecklist",
      auth.authToken
    ),
    getDocument<WebsiteSettingsData>("settings", "general", auth.authToken),
    getDocument<{ lastTrialSaveAt?: string; lastSelfTestAt?: string; lastSelfTestOk?: boolean }>(
      "settings",
      "systemHealth",
      auth.authToken
    ),
    listCollection<TeacherProfile>("teachers", auth.authToken, 50),
    listCollection<TestimonialRecord>("testimonials", auth.authToken, 50),
    fetchPublicSiteBundle(),
  ]);

  const saActive = Boolean(await getAdminAccessToken().catch(() => null));
  const settingsData = settingsRes.doc?.data;
  const social = settingsData?.social || {
    facebook: "",
    instagram: "",
    youtube: "",
    tiktok: "",
    x: "",
    linkedin: "",
  };
  const anySocialConfigured = Object.values(social).some((v) => typeof v === "string" && v.trim().length > 0);
  const sampleTeachersCount = teachersRes.docs.filter((d) => d.data.isSample || d.data.isPlaceholder).length;
  const sampleTestimonialsCount = testimonialsRes.docs.filter((d) => d.data.isSample).length;
  const rawProbeErr =
    teachersRes.error ||
    testimonialsRes.error ||
    (settingsRes.status !== 404 ? settingsRes.error : undefined) ||
    publicBundle.fallbackReason ||
    "";
  const quotaExhausted =
    teachersRes.status === 429 ||
    testimonialsRes.status === 429 ||
    settingsRes.status === 429 ||
    /429|RESOURCE_EXHAUSTED|quota/i.test(rawProbeErr);

  return NextResponse.json({
    success: true,
    templateVersion: TEMPLATE_VERSION,
    completed: res.doc?.data?.completed || {},
    updatedAt: res.doc?.data?.updatedAt || null,
    diagnostics: {
      isFirebaseConfigured: isFirebaseConfigured(),
      hasServerApiKey: isServerFirebaseApiKeyConfigured(),
      hasServiceAccount: saActive,
      quotaExhausted,
      firestoreError: rawProbeErr || null,
      hasRecaptchaSiteKey: Boolean((process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || "").trim()),
      whatsappConfigured: Boolean((settingsData?.whatsappNumber || "").replace(/\D/g, "").length >= 7),
      siteUrlConfigured: Boolean((settingsData?.siteUrl || "").trim().length > 8),
      policiesReviewed: Boolean(settingsData?.policiesReviewed),
      anySocialConfigured,
      logoReplaced: Boolean(settingsData?.logoUrl && settingsData.logoUrl !== "/logo.jpg"),
      sampleTeachersCount,
      sampleTestimonialsCount,
      lastTrialSaveAt: healthRes.doc?.data?.lastTrialSaveAt || null,
      lastSelfTestAt: healthRes.doc?.data?.lastSelfTestAt || null,
      lastSelfTestOk: healthRes.doc?.data?.lastSelfTestOk ?? null,
      publicFallbackReason: publicBundle.fallbackReason || null,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    // Trial-saving self-test (writes + verifies + deletes a synthetic test lead via :commit) (A2)
    if (body?.action === "test_trial_save") {
      if (!isFirebaseConfigured()) {
        return NextResponse.json(
          { success: false, error: "Firebase environment variables are not configured." },
          { status: 500 }
        );
      }

      const testId = `selftest-${crypto.randomBytes(4).toString("hex")}`;
      const testWrite = await createDocumentWithServerTimestamp(
        "trial_requests",
        {
          referenceId: "TEST-CHECK",
          fullName: "System Self Test",
          whatsappNumber: "+0000000000",
          preferredCourse: "Self Test",
          status: "New",
        },
        testId
      );

      if (!testWrite.success) {
        await setDocument(
          "settings",
          {
            id: "systemHealth",
            lastSelfTestAt: new Date().toISOString(),
            lastSelfTestOk: false,
            lastSelfTestError: testWrite.error || "Write rejected",
          },
          "systemHealth",
          auth.authToken
        ).catch(() => {});
        return NextResponse.json(
          {
            success: false,
            error: `Trial save self-test failed: ${testWrite.error || "Firestore public :commit rejected."}`,
          },
          { status: 500 }
        );
      }

      const verifyRead = await getDocument("trial_requests", testId, auth.authToken);
      await deleteDocument("trial_requests", testId, auth.authToken);

      const now = new Date().toISOString();
      await setDocument(
        "settings",
        {
          id: "systemHealth",
          lastTrialSaveAt: now,
          lastSelfTestAt: now,
          lastSelfTestOk: Boolean(verifyRead.doc),
          lastSelfTestError: "",
        },
        "systemHealth",
        auth.authToken
      );

      return NextResponse.json({
        success: Boolean(verifyRead.doc),
        testedAt: now,
        message: verifyRead.doc
          ? "Trial saving self-test PASSED (public :commit + REQUEST_TIME + admin verify + cleanup succeeded)."
          : "Write succeeded but admin read-back failed.",
      });
    }

    const { completed } = body || {};
    const payload = {
      id: "templateChecklist",
      completed: completed || {},
      updatedBy: auth.admin.email,
      updatedAt: new Date().toISOString(),
    };

    const result = await setDocument("settings", payload, "templateChecklist", auth.authToken);
    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to save checklist." }, { status: 500 });
    }

    return NextResponse.json({ success: true, completed: payload.completed });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
