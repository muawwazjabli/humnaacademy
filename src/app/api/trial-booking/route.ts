import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { TrialBookingPayload } from "@/types";
import { saveTrialBookingToFirebase, isFirebaseConfigured } from "@/lib/firebase";
import { createAdminNotification } from "@/lib/auth-server";
import { checkRateLimit, isHoneypotTripped } from "@/lib/rate-limit";
import { setDocument } from "@/lib/firebase-rest";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, "trial_booking", 10, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please try again in ${rate.retryAfterSec}s or contact us on WhatsApp.` },
        { status: 429 }
      );
    }

    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    if (isHoneypotTripped(raw)) {
      return NextResponse.json({
        success: true,
        dropped: true,
        referenceId: "IGNORED",
        message: "Trial request received.",
      });
    }

    const data = raw as Partial<TrialBookingPayload>;
    const fullName = typeof data.fullName === "string" ? data.fullName.trim() : "";
    const whatsappNumber = typeof data.whatsappNumber === "string" ? data.whatsappNumber.trim() : "";
    const email = typeof data.email === "string" ? data.email.trim() : "";
    const preferredCourse = typeof data.preferredCourse === "string" ? data.preferredCourse.trim() : "";
    const country = typeof data.country === "string" ? data.country.trim() : "";
    const timeZone = typeof data.timeZone === "string" ? data.timeZone.trim() : "";

    if (fullName.length < 2 || fullName.length > 120) {
      return NextResponse.json(
        { error: "Please provide a valid full name (2–120 characters)." },
        { status: 400 }
      );
    }

    const digitsOnly = whatsappNumber.replace(/\D/g, "");
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return NextResponse.json(
        { error: "Please provide a valid WhatsApp phone number including country code (7–15 digits)." },
        { status: 400 }
      );
    }

    if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!preferredCourse) {
      return NextResponse.json({ error: "Please select your preferred course." }, { status: 400 });
    }
    if (!country) {
      return NextResponse.json({ error: "Please select your country." }, { status: 400 });
    }
    if (!timeZone) {
      return NextResponse.json({ error: "Please select your local time zone." }, { status: 400 });
    }
    if (!data.consentAgreed) {
      return NextResponse.json(
        { error: "You must accept the privacy policy to proceed." },
        { status: 400 }
      );
    }

    if (!isFirebaseConfigured()) {
      return NextResponse.json(
        {
          success: false,
          isPersistedToDatabase: false,
          whatsappFallback: true,
          error:
            "Online trial database is not configured yet. Please send your booking details directly on WhatsApp.",
        },
        { status: 500 }
      );
    }

    const referenceId = `HA-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const fbResult = await saveTrialBookingToFirebase(
      {
        ...data,
        fullName,
        whatsappNumber,
        email,
        preferredCourse,
        country,
        timeZone,
      },
      referenceId
    );

    if (!fbResult.success) {
      return NextResponse.json(
        {
          success: false,
          isPersistedToDatabase: false,
          whatsappFallback: true,
          error:
            "We could not record your trial request automatically right now. Please tap the WhatsApp button below so our coordinator can schedule you right away.",
        },
        { status: 500 }
      );
    }

    const saToken = (await getAdminAccessToken().catch(() => null)) || undefined;
    await Promise.allSettled([
      createAdminNotification(
        "trial",
        "New Free Trial Request",
        `${fullName} requested a trial for ${preferredCourse} (${country}).`,
        "/admin/trial-requests",
        fbResult.id || referenceId,
        saToken
      ),
      saToken
        ? setDocument(
            "settings",
            { id: "systemHealth", lastTrialSaveAt: new Date().toISOString(), lastTrialRef: referenceId },
            "systemHealth",
            saToken
          )
        : Promise.resolve(),
    ]);

    return NextResponse.json({
      success: true,
      referenceId,
      id: fbResult.id || referenceId,
      isPersistedToDatabase: true,
      databaseType: "firebase",
      mode: "production",
      message:
        "Your trial request has been securely recorded. Our academic coordinator will contact you via WhatsApp shortly.",
      summary: {
        name: fullName,
        course: preferredCourse,
        timeZone,
        whatsapp: whatsappNumber,
      },
    });
  } catch (error) {
    console.error("Trial booking API error:", error);
    return NextResponse.json(
      {
        success: false,
        whatsappFallback: true,
        error: "An unexpected error occurred while processing your request. Please contact us on WhatsApp.",
      },
      { status: 500 }
    );
  }
}
