import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument } from "@/lib/firebase-rest";
import {
  decryptPortalSession,
  encryptPortalSession,
  STUDENT_COOKIE_NAME,
  TEACHER_COOKIE_NAME,
} from "@/lib/portal-auth";
import { checkRateLimit, isHoneypotTripped } from "@/lib/rate-limit";
import { StudentRecord, TeacherProfile } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Public Demo Showcase Login (B1 / B13):
 * - Rate-limited per IP and honeypot-guarded.
 * - Strictly isolated to records with `isDemo === true` (`student-demo` / `teacher-demo`).
 * - Never triggers unauthenticated demo DB reset (resets are admin-only).
 * - Guards against silently overwriting a live non-demo portal session cookie unless `overwriteConfirmed: true`.
 */
export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, "demo_login", 20, 5 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many demo login attempts. Please retry in ${rate.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    if (isHoneypotTripped(body)) {
      return NextResponse.json({ success: true, dropped: true });
    }

    const { role, overwriteConfirmed = false } = body || {};
    if (!role || !["student", "teacher"].includes(role)) {
      return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
    }

    // Warn before overwriting an active real (non-demo) portal session
    const cookieName = role === "student" ? STUDENT_COOKIE_NAME : TEACHER_COOKIE_NAME;
    const existingRaw = req.cookies.get(cookieName)?.value;
    if (existingRaw && !overwriteConfirmed) {
      const existingSession = decryptPortalSession(existingRaw);
      if (existingSession && !existingSession.isDemoSession) {
        return NextResponse.json(
          {
            requiresConfirmation: true,
            error: `You are currently signed in to a real ${role} portal (${existingSession.name}). Launching the demo will replace your active ${role} session cookie.`,
          },
          { status: 409 }
        );
      }
    }

    const token = await getAdminAccessToken();

    if (role === "student") {
      const res = await getDocument<StudentRecord>("students", "student-demo", token || undefined);
      if (res.error && res.status !== 404) {
        console.error("[DEMO STUDENT DB ERROR]", res.status, res.error);
        return NextResponse.json(
          { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
          { status: 503 }
        );
      }
      if (!res.doc || !res.doc.data.isDemo) {
        return NextResponse.json(
          { error: "Demo student is not currently seeded. Click 'Sync Default Content' in Admin first." },
          { status: 404 }
        );
      }

      const demo = res.doc.data;
      const sessionToken = encryptPortalSession({
        type: "student",
        id: demo.id,
        name: demo.fullName,
        username: demo.portalUsername || "demo.student",
        issuedAt: Date.now(),
        sessionVersion: 1,
        isAdminPreview: false,
        isDemoSession: true,
      });

      const response = NextResponse.json({ success: true, isDemoSession: true });
      response.cookies.set(STUDENT_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 6,
      });
      return response;
    } else {
      const res = await getDocument<TeacherProfile>("teachers", "teacher-demo", token || undefined);
      if (res.error && res.status !== 404) {
        console.error("[DEMO TEACHER DB ERROR]", res.status, res.error);
        return NextResponse.json(
          { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
          { status: 503 }
        );
      }
      if (!res.doc || !res.doc.data.isDemo) {
        return NextResponse.json(
          { error: "Demo teacher is not currently seeded. Click 'Sync Default Content' in Admin first." },
          { status: 404 }
        );
      }

      const demo = res.doc.data;
      const sessionToken = encryptPortalSession({
        type: "teacher",
        id: demo.id,
        name: demo.name,
        username: demo.portalUsername || "demo.teacher",
        issuedAt: Date.now(),
        sessionVersion: 1,
        isAdminPreview: false,
        isDemoSession: true,
      });

      const response = NextResponse.json({ success: true, isDemoSession: true });
      response.cookies.set(TEACHER_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 6,
      });
      return response;
    }
  } catch {
    return NextResponse.json({ error: "Demo login failed." }, { status: 500 });
  }
}
