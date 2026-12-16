import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin, hasModulePermission } from "@/lib/auth-server";
import { getDocument } from "@/lib/firebase-rest";
import {
  encryptPortalSession,
  STUDENT_COOKIE_NAME,
  TEACHER_COOKIE_NAME,
} from "@/lib/portal-auth";
import { StudentRecord, TeacherProfile } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Allows an authenticated Admin to open a read-only Preview session of a Student or Teacher portal
 * without knowing or exposing any password.
 */
export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { role, id } = await req.json();
    if (!role || !["student", "teacher"].includes(role) || !id) {
      return NextResponse.json({ error: "role and id are required." }, { status: 400 });
    }

    const perm = role === "student" ? "students" : "teachers";
    if (!hasModulePermission(auth.admin, perm)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (role === "student") {
      const docRes = await getDocument<StudentRecord>("students", id, auth.authToken);
      if (!docRes.doc) {
        return NextResponse.json({ error: "Student not found." }, { status: 404 });
      }
      const st = docRes.doc.data;
      const sessionToken = encryptPortalSession({
        type: "student",
        id: st.id,
        name: st.fullName,
        username: st.portalUsername || st.email || st.fullName,
        issuedAt: Date.now(),
        isAdminPreview: true,
      });

      const res = NextResponse.json({ success: true, redirectUrl: "/portal/student" });
      res.cookies.set(STUDENT_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60, // 1 hour read-only preview
      });
      return res;
    } else {
      const docRes = await getDocument<TeacherProfile>("teachers", id, auth.authToken);
      if (!docRes.doc) {
        return NextResponse.json({ error: "Teacher not found." }, { status: 404 });
      }
      const tc = docRes.doc.data;
      const sessionToken = encryptPortalSession({
        type: "teacher",
        id: tc.id,
        name: tc.name,
        username: tc.portalUsername || tc.email || tc.name,
        issuedAt: Date.now(),
        isAdminPreview: true,
      });

      const res = NextResponse.json({ success: true, redirectUrl: "/portal/teacher" });
      res.cookies.set(TEACHER_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60,
      });
      return res;
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unable to open preview session." },
      { status: 500 }
    );
  }
}
