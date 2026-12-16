import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument } from "@/lib/firebase-rest";
import { seedOrResetDemoDataset } from "@/lib/demo-seed";
import {
  encryptPortalSession,
  STUDENT_COOKIE_NAME,
  TEACHER_COOKIE_NAME,
} from "@/lib/portal-auth";
import { StudentRecord, TeacherProfile } from "@/types";

export const dynamic = "force-dynamic";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Public Demo Showcase Login:
 * - Strictly isolated to records with `isDemo === true` (`student-demo` / `teacher-demo`).
 * - Read-only (`isDemoSession: true` blocks all mutations).
 * - Automatically resets the demo dataset if more than 24 hours have passed since last reset.
 */
export async function POST(req: NextRequest) {
  try {
    const { role } = await req.json();
    if (!role || !["student", "teacher"].includes(role)) {
      return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
    }

    const token = await getAdminAccessToken();

    // Daily automatic reset if settings/demoState is missing or older than 24 hours
    const demoState = await getDocument<{ lastResetAt?: string }>("settings", "demoState", token || undefined);
    const lastResetMs = demoState.doc?.data?.lastResetAt
      ? Date.parse(demoState.doc.data.lastResetAt)
      : 0;
    if (!lastResetMs || Date.now() - lastResetMs > ONE_DAY_MS) {
      await seedOrResetDemoDataset(token || undefined, true).catch(() => {});
    }

    if (role === "student") {
      const res = await getDocument<StudentRecord>("students", "student-demo", token || undefined);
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
