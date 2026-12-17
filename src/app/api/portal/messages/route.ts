import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection, setDocument } from "@/lib/firebase-rest";
import {
  enforceMustChangePassword,
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolvePortalActingRole,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { getAuthenticatedAdmin } from "@/lib/auth-server";
import { PortalMessageRecord, StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Safe Parent <-> Teacher in-portal messaging:
 * - Logged in `portalMessages` collection and always visible to Academy Admins for safeguarding oversight.
 * - No unmonitored teacher-child private chat channel.
 * - Strict ownership + demo-session isolation.
 */
export async function GET(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const teacherAuth = await getAuthenticatedTeacher();
    const studentAuth = await getAuthenticatedStudent();

    if (!adminAuth && !teacherAuth && !studentAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const actingRole = resolvePortalActingRole(req, null, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
      hasStudent: Boolean(studentAuth),
    });
    const pwBlock = enforceMustChangePassword({ actingRole, studentAuth, teacherAuth });
    if (pwBlock) return pwBlock;

    const { searchParams } = new URL(req.url);
    const requestedStudentId = searchParams.get("studentId") || searchParams.get("childId");
    let studentIdFilter = requestedStudentId;

    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      studentIdFilter = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<PortalMessageRecord>("portalMessages", token || undefined, 250);
    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    const isDemoActing =
      (actingRole === "student" && Boolean(studentAuth?.isDemoSession)) ||
      (actingRole === "teacher" && Boolean(teacherAuth?.isDemoSession));
    if (isDemoActing) {
      items = items.filter((m) => isRecordDemo(m));
    } else if (actingRole !== "admin") {
      items = items.filter((m) => !isRecordDemo(m));
    }

    if (actingRole === "student") {
      items = items.filter((m) => m.studentId === studentIdFilter);
    } else if (actingRole === "teacher" && teacherAuth) {
      const assignedIds = new Set(teacherAuth.students.map((s) => s.id));
      items = items.filter(
        (m) => m.teacherId === teacherAuth.teacher.id || assignedIds.has(m.studentId)
      );
      if (studentIdFilter) items = items.filter((m) => m.studentId === studentIdFilter);
    } else if (studentIdFilter) {
      items = items.filter((m) => m.studentId === studentIdFilter);
    }

    items.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
    return NextResponse.json({ success: true, messages: items });
  } catch {
    return NextResponse.json({ error: "Failed to load portal messages." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const teacherAuth = await getAuthenticatedTeacher();
    const studentAuth = await getAuthenticatedStudent();

    if (!adminAuth && !teacherAuth && !studentAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
      hasStudent: Boolean(studentAuth),
    });
    const actingSession = actingRole === "student" ? studentAuth : actingRole === "teacher" ? teacherAuth : null;
    if (actingRole !== "admin" && actingSession && (actingSession.isDemoSession || actingSession.isAdminPreview)) {
      return NextResponse.json(
        { error: "Demo and read-only preview sessions cannot send portal messages." },
        { status: 403 }
      );
    }
    const pwBlock = enforceMustChangePassword({ actingRole, studentAuth, teacherAuth });
    if (pwBlock) return pwBlock;

    const messageText = String(body.message || "").trim();
    if (!messageText || messageText.length > 1500) {
      return NextResponse.json(
        { error: "Message is required (max 1500 characters)." },
        { status: 400 }
      );
    }

    const token = await getAdminAccessToken();
    let studentId = body.studentId ? String(body.studentId) : "";

    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, studentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      studentId = scoped.studentId;
    }

    if (!studentId) {
      return NextResponse.json({ error: "Student ID is required." }, { status: 400 });
    }

    const sDoc = await getDocument<StudentRecord>("students", studentId, token || undefined);
    if (!sDoc.doc) {
      return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    }
    const student = sDoc.doc.data;

    if (actingRole === "teacher" && teacherAuth) {
      const owns = teacherAuth.students.some((s) => s.id === studentId);
      if (!owns) {
        return NextResponse.json({ error: "Forbidden: student not assigned to you." }, { status: 403 });
      }
    }

    const senderRole: PortalMessageRecord["senderRole"] =
      actingRole === "admin"
        ? "admin"
        : actingRole === "teacher"
        ? "teacher"
        : "parent";
    const senderName =
      actingRole === "admin" && adminAuth
        ? adminAuth.admin.name
        : actingRole === "teacher" && teacherAuth
        ? teacherAuth.teacher.name
        : student.parentName || `Parent of ${student.fullName}`;

    const id = `pmsg-${studentId}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const record: PortalMessageRecord = {
      id,
      studentId,
      studentName: student.fullName,
      teacherId: student.assignedTeacherId || teacherAuth?.teacher.id || "",
      teacherName: student.assignedTeacherName || teacherAuth?.teacher.name || "Assigned Teacher",
      senderRole,
      senderName,
      message: messageText,
      isDemo: Boolean(student.isDemo),
      createdAt: now,
    };

    await setDocument("portalMessages", record as any, id, token || undefined);
    return NextResponse.json({ success: true, message: record });
  } catch {
    return NextResponse.json({ error: "Failed to send portal message." }, { status: 500 });
  }
}
