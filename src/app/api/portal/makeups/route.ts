import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { deleteDocument, getDocument, listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  enforceMustChangePassword,
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolvePortalActingRole,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { MakeupClassRecord, StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

async function syncStudentMakeupBalance(studentId: string, token?: string) {
  const res = await listCollection<MakeupClassRecord>("makeups", token, 300);
  const available = res.docs
    .map((d) => d.data)
    .filter((m) => m.studentId === studentId && (m.status === "credit_available" || m.status === "scheduled"))
    .length;
  await updateDocument("students", studentId, { makeupBalance: available }, token);
  return available;
}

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
        return NextResponse.json({ error: "Forbidden: cannot view another student's makeup balance." }, { status: 403 });
      }
      studentIdFilter = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<MakeupClassRecord>("makeups", token || undefined, 300);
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
      items = items.filter((m) => m.teacherId === teacherAuth.teacher.id);
    } else if (studentIdFilter) {
      items = items.filter((m) => m.studentId === studentIdFilter);
    }

    items.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    return NextResponse.json({ success: true, makeups: items });
  } catch {
    return NextResponse.json({ error: "Failed to load makeup classes." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const teacherAuth = await getAuthenticatedTeacher();
    if (!adminAuth && !teacherAuth) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
    });
    if (actingRole !== "admin") {
      if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo or read-only preview cannot create makeup classes." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
      if (pwBlock) return pwBlock;
    }

    const {
      studentId,
      originalDate,
      cancelledBy = actingRole === "teacher" ? "teacher" : "admin",
      reason = "Scheduled cancellation",
      status = "credit_available",
      makeupDate = "",
      makeupStartTime = "",
      durationMinutes = 30,
      timezone = "",
      meetingLink = "",
    } = body;

    if (!studentId || !originalDate) {
      return NextResponse.json({ error: "Student and original date are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const sDoc = await getDocument<StudentRecord>("students", studentId, token || undefined);
    const student = sDoc.doc?.data;

    const id = `mk-${studentId}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const record: MakeupClassRecord = {
      id,
      studentId,
      studentName: student?.fullName || body.studentName || "Student",
      teacherId: body.teacherId || student?.assignedTeacherId || (actingRole === "teacher" ? teacherAuth?.teacher.id : "") || "",
      teacherName: body.teacherName || student?.assignedTeacherName || (actingRole === "teacher" ? teacherAuth?.teacher.name : "") || "",
      originalDate,
      cancelledBy,
      reason,
      status: makeupDate ? "scheduled" : status,
      makeupDate,
      makeupStartTime,
      durationMinutes: Number(durationMinutes) || 30,
      timezone: timezone || student?.timeZone || "Asia/Karachi",
      meetingLink: meetingLink || student?.meetingLink || "",
      createdAt: now,
      updatedAt: now,
    };

    await setDocument("makeups", record as any, id, token || undefined);
    const balance = await syncStudentMakeupBalance(studentId, token || undefined);

    if (adminAuth) {
      await logAdminActivity(token || "", adminAuth.admin, "create", "makeups", `Created makeup entry for ${record.studentName}`, id);
    }

    return NextResponse.json({ success: true, makeup: record, makeupBalance: balance });
  } catch {
    return NextResponse.json({ error: "Failed to save makeup record." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const teacherAuth = await getAuthenticatedTeacher();
    if (!adminAuth && !teacherAuth) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
    });
    if (actingRole !== "admin") {
      if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo or read-only preview cannot update makeup classes." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
      if (pwBlock) return pwBlock;
    }

    const { id, status, makeupDate, makeupStartTime, meetingLink, reason } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const token = await getAdminAccessToken();
    const existing = await getDocument<MakeupClassRecord>("makeups", id, token || undefined);
    if (!existing.doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updates: Partial<MakeupClassRecord> = {
      status: status || existing.doc.data.status,
      makeupDate: makeupDate !== undefined ? makeupDate : existing.doc.data.makeupDate,
      makeupStartTime: makeupStartTime !== undefined ? makeupStartTime : existing.doc.data.makeupStartTime,
      meetingLink: meetingLink !== undefined ? meetingLink : existing.doc.data.meetingLink,
      reason: reason !== undefined ? reason : existing.doc.data.reason,
      updatedAt: new Date().toISOString(),
    };

    await updateDocument("makeups", id, updates as any, token || undefined);
    const balance = await syncStudentMakeupBalance(existing.doc.data.studentId, token || undefined);

    return NextResponse.json({ success: true, makeup: { ...existing.doc.data, ...updates, id }, makeupBalance: balance });
  } catch {
    return NextResponse.json({ error: "Failed to update makeup record." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    if (!adminAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const token = await getAdminAccessToken();
    const existing = await getDocument<MakeupClassRecord>("makeups", id, token || undefined);
    await deleteDocument("makeups", id, token || undefined);
    if (existing.doc?.data.studentId) {
      await syncStudentMakeupBalance(existing.doc.data.studentId, token || undefined);
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete makeup record." }, { status: 500 });
  }
}
