import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection, setDocument } from "@/lib/firebase-rest";
import {
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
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

    const { searchParams } = new URL(req.url);
    const requestedStudentId = searchParams.get("studentId") || searchParams.get("childId");
    let studentIdFilter = requestedStudentId;

    if (studentAuth && !adminAuth && !teacherAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      studentIdFilter = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<PortalMessageRecord>("portalMessages", token || undefined, 250);
    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    if (studentAuth?.isDemoSession || teacherAuth?.isDemoSession) {
      items = items.filter((m) => isRecordDemo(m));
    } else if (!adminAuth) {
      items = items.filter((m) => !isRecordDemo(m));
    }

    if (studentAuth && !adminAuth && !teacherAuth) {
      items = items.filter((m) => m.studentId === studentIdFilter);
    } else if (teacherAuth && !adminAuth) {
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
    if (
      (studentAuth?.isDemoSession ||
        teacherAuth?.isDemoSession ||
        studentAuth?.isAdminPreview ||
        teacherAuth?.isAdminPreview) &&
      !adminAuth
    ) {
      return NextResponse.json(
        { error: "Demo and read-only preview sessions cannot send portal messages." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const messageText = String(body.message || "").trim();
    if (!messageText || messageText.length > 1500) {
      return NextResponse.json(
        { error: "Message is required (max 1500 characters)." },
        { status: 400 }
      );
    }

    const token = await getAdminAccessToken();
    let studentId = body.studentId ? String(body.studentId) : "";

    if (studentAuth && !adminAuth && !teacherAuth) {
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

    if (teacherAuth && !adminAuth) {
      const owns = teacherAuth.students.some((s) => s.id === studentId);
      if (!owns) {
        return NextResponse.json({ error: "Forbidden: student not assigned to you." }, { status: 403 });
      }
    }

    const senderRole: PortalMessageRecord["senderRole"] = adminAuth
      ? "admin"
      : teacherAuth
      ? "teacher"
      : "parent";
    const senderName = adminAuth
      ? adminAuth.admin.name
      : teacherAuth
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
