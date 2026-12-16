import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken, adminUpdateAuthPassword } from "@/lib/firebase-admin-sdk";
import { listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import { signInWithFirebasePassword } from "@/lib/auth-server";
import { getAuthenticatedStudent, getAuthenticatedTeacher } from "@/lib/portal-auth";
import { StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

function isStrongPassword(pw: string): { valid: boolean; reason?: string } {
  if (pw.length < 12) {
    return { valid: false, reason: "New password must be at least 12 characters long." };
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return {
      valid: false,
      reason: "New password must include uppercase, lowercase, and at least one number.",
    };
  }
  return { valid: true };
}

export async function POST(req: NextRequest) {
  try {
    const { role, currentPassword, newPassword } = await req.json();

    if (!role || !["student", "teacher"].includes(role)) {
      return NextResponse.json({ error: "Invalid portal role." }, { status: 400 });
    }
    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Both current password and new password are required." },
        { status: 400 }
      );
    }
    if (String(newPassword) === String(currentPassword)) {
      return NextResponse.json(
        { error: "New password must be different from your current/temporary password." },
        { status: 400 }
      );
    }

    const strength = isStrongPassword(String(newPassword));
    if (!strength.valid) {
      return NextResponse.json({ error: strength.reason }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    if (!token) {
      return NextResponse.json({ error: "Server authentication unavailable." }, { status: 500 });
    }

    const now = new Date().toISOString();

    if (role === "student") {
      const auth = await getAuthenticatedStudent();
      if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      if (auth.isAdminPreview || auth.isDemoSession) {
        return NextResponse.json(
          { error: "Password cannot be changed during Demo or Read-only Preview." },
          { status: 403 }
        );
      }

      const authEmail = (auth.student.authEmail || auth.student.email || "").trim().toLowerCase();
      if (!authEmail || !auth.student.authUid) {
        return NextResponse.json(
          { error: "Student portal account is missing Firebase Auth binding." },
          { status: 400 }
        );
      }

      const verify = await signInWithFirebasePassword(authEmail, String(currentPassword));
      if (!verify.success) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
      }

      const updated = await adminUpdateAuthPassword(auth.student.authUid, String(newPassword));
      if (!updated.success) {
        return NextResponse.json(
          { error: updated.error || "Failed to update password." },
          { status: 500 }
        );
      }

      // Clear temporary password flags across all siblings sharing this parent authUid
      const allStudents = await listCollection<StudentRecord>("students", token, 250);
      const targets = allStudents.docs.filter(
        (d) => d.id === auth.student.id || (d.data.authUid && d.data.authUid === auth.student.authUid)
      );
      for (const st of targets) {
        await updateDocument(
          "students",
          st.id,
          {
            mustChangePassword: false,
            tempPasswordExpiresAt: "",
            passwordUpdatedAt: now,
            updatedAt: now,
          },
          token
        );
      }

      await setDocument(
        "activityLogs",
        {
          adminId: auth.student.authUid,
          adminEmail: authEmail,
          adminName: auth.student.parentName || auth.student.fullName,
          action: "Student/Parent Password Changed",
          module: "Student Portal",
          recordId: auth.student.id,
          summary: `${auth.student.fullName} completed mandatory/user password change (temporary password invalidated).`,
          timestamp: now,
        },
        undefined,
        token
      );

      return NextResponse.json({ success: true, message: "Password updated successfully." });
    } else {
      const auth = await getAuthenticatedTeacher();
      if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      if (auth.isAdminPreview || auth.isDemoSession) {
        return NextResponse.json(
          { error: "Password cannot be changed during Demo or Read-only Preview." },
          { status: 403 }
        );
      }

      const authEmail = (auth.teacher.authEmail || auth.teacher.email || "").trim().toLowerCase();
      if (!authEmail || !auth.teacher.authUid) {
        return NextResponse.json(
          { error: "Teacher portal account is missing Firebase Auth binding." },
          { status: 400 }
        );
      }

      const verify = await signInWithFirebasePassword(authEmail, String(currentPassword));
      if (!verify.success) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
      }

      const updated = await adminUpdateAuthPassword(auth.teacher.authUid, String(newPassword));
      if (!updated.success) {
        return NextResponse.json(
          { error: updated.error || "Failed to update password." },
          { status: 500 }
        );
      }

      await setDocument(
        "teacherPrivate",
        {
          teacherId: auth.teacher.id,
          mustChangePassword: false,
          tempPasswordExpiresAt: "",
          passwordUpdatedAt: now,
          updatedAt: now,
        },
        auth.teacher.id,
        token
      );

      await setDocument(
        "activityLogs",
        {
          adminId: auth.teacher.authUid,
          adminEmail: authEmail,
          adminName: auth.teacher.name,
          action: "Teacher Password Changed",
          module: "Teacher Portal",
          recordId: auth.teacher.id,
          summary: `Teacher ${auth.teacher.name} changed portal password (temporary password invalidated).`,
          timestamp: now,
        },
        undefined,
        token
      );

      return NextResponse.json({ success: true, message: "Password updated successfully." });
    }
  } catch {
    return NextResponse.json({ error: "Failed to update password." }, { status: 500 });
  }
}
