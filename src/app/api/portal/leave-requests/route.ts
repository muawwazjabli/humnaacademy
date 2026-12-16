import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { getAuthenticatedAdmin } from "@/lib/auth-server";
import { LeaveRequestRecord, MakeupClassRecord, StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const studentAuth = await getAuthenticatedStudent();
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!studentAuth && !teacherAuth && !adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedStudentId = searchParams.get("studentId") || searchParams.get("childId");

    let targetStudentId = requestedStudentId;
    if (studentAuth && !adminAuth && !teacherAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden: cannot view another student's absence notices." }, { status: 403 });
      }
      targetStudentId = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<LeaveRequestRecord>("leaveRequests", token || undefined, 200);

    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    if (studentAuth?.isDemoSession || teacherAuth?.isDemoSession) {
      items = items.filter((r) => isRecordDemo(r));
    } else if (!adminAuth) {
      items = items.filter((r) => !isRecordDemo(r));
    }

    if (targetStudentId) {
      items = items.filter((r) => r.studentId === targetStudentId);
    } else if (teacherAuth && !adminAuth) {
      items = items.filter((r) => r.teacherId === teacherAuth.teacher.id);
    }

    items.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    return NextResponse.json({ success: true, requests: items });
  } catch {
    return NextResponse.json({ error: "Failed to load leave requests." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const studentAuth = await getAuthenticatedStudent();
    const teacherAuth = await getAuthenticatedTeacher();
    if (!studentAuth && !teacherAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (studentAuth?.isAdminPreview || teacherAuth?.isAdminPreview || studentAuth?.isDemoSession || teacherAuth?.isDemoSession) {
      return NextResponse.json({ error: "Demo or read-only preview mode cannot submit leave or absence requests." }, { status: 403 });
    }

    const body = await req.json();
    const { type = "absence", date, preferredNewTime = "", reason = "", studentId: bodyStudentId } = body;
    const effectiveReason =
      String(reason || "").trim() ||
      (type === "teacher_change" ? "Requested teacher change (optional reason)" : "");

    if (!date || !effectiveReason) {
      return NextResponse.json({ error: "Date and reason are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const now = new Date().toISOString();

    if (studentAuth && (!teacherAuth || body.requesterRole !== "teacher")) {
      const reqId = `leave-${studentAuth.student.id}-${Date.now().toString(36)}`;
      const record: LeaveRequestRecord = {
        id: reqId,
        requesterRole: "student",
        studentId: studentAuth.student.id,
        studentName: studentAuth.student.fullName,
        teacherId: studentAuth.student.assignedTeacherId || "",
        teacherName: studentAuth.student.assignedTeacherName || "",
        type: type as LeaveRequestRecord["type"],
        date,
        preferredNewTime,
        reason: effectiveReason,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };
      await setDocument("leaveRequests", record as any, reqId, token || undefined);
      return NextResponse.json({ success: true, request: record });
    }

    if (teacherAuth) {
      let targetStudentName = "";
      if (bodyStudentId) {
        const sDoc = await getDocument<StudentRecord>("students", bodyStudentId, token || undefined);
        targetStudentName = sDoc.doc?.data.fullName || "";
      }
      const reqId = `tleave-${teacherAuth.teacher.id}-${Date.now().toString(36)}`;
      const record: LeaveRequestRecord = {
        id: reqId,
        requesterRole: "teacher",
        studentId: bodyStudentId || "",
        studentName: targetStudentName,
        teacherId: teacherAuth.teacher.id,
        teacherName: teacherAuth.teacher.name,
        type: type === "cancel_class" ? "cancel_class" : "leave",
        date,
        preferredNewTime,
        reason,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };
      await setDocument("leaveRequests", record as any, reqId, token || undefined);

      // If teacher cancels a specific student's class, automatically issue a makeup credit
      if (type === "cancel_class" && bodyStudentId) {
        const makeupId = `mk-${bodyStudentId}-${Date.now().toString(36)}`;
        const makeup: MakeupClassRecord = {
          id: makeupId,
          studentId: bodyStudentId,
          studentName: targetStudentName || "Student",
          teacherId: teacherAuth.teacher.id,
          teacherName: teacherAuth.teacher.name,
          originalDate: date,
          cancelledBy: "teacher",
          reason,
          status: "credit_available",
          createdAt: now,
          updatedAt: now,
        };
        await setDocument("makeups", makeup as any, makeupId, token || undefined);
        const sDoc = await getDocument<StudentRecord>("students", bodyStudentId, token || undefined);
        if (sDoc.doc) {
          await updateDocument(
            "students",
            bodyStudentId,
            { makeupBalance: Number(sDoc.doc.data.makeupBalance || 0) + 1 },
            token || undefined
          );
        }
      }

      return NextResponse.json({ success: true, request: record });
    }

    return NextResponse.json({ error: "Invalid requester." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to submit request." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!teacherAuth && !adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
      return NextResponse.json({ error: "Demo or read-only preview mode cannot update leave requests." }, { status: 403 });
    }

    const body = await req.json();
    const { id, status, adminNotes = "", grantMakeup = false } = body;

    if (!id || !status) {
      return NextResponse.json({ error: "ID and Status are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const now = new Date().toISOString();

    const existing = await getDocument<LeaveRequestRecord>("leaveRequests", id, token || undefined);
    await updateDocument(
      "leaveRequests",
      id,
      {
        status,
        adminNotes,
        updatedAt: now,
      },
      token || undefined
    );

    if (grantMakeup && status === "approved" && existing.doc?.data.studentId) {
      const reqData = existing.doc.data;
      const makeupId = `mk-${reqData.studentId}-${Date.now().toString(36)}`;
      const makeup: MakeupClassRecord = {
        id: makeupId,
        studentId: reqData.studentId!,
        studentName: reqData.studentName || "Student",
        teacherId: reqData.teacherId || "",
        teacherName: reqData.teacherName || "",
        originalDate: reqData.date,
        cancelledBy: reqData.requesterRole === "teacher" ? "teacher" : "student",
        reason: reqData.reason,
        status: "credit_available",
        createdAt: now,
        updatedAt: now,
      };
      await setDocument("makeups", makeup as any, makeupId, token || undefined);
      const sDoc = await getDocument<StudentRecord>("students", reqData.studentId!, token || undefined);
      if (sDoc.doc) {
        await updateDocument(
          "students",
          reqData.studentId!,
          { makeupBalance: Number(sDoc.doc.data.makeupBalance || 0) + 1 },
          token || undefined
        );
      }
    }

    return NextResponse.json({ success: true, message: `Request updated to ${status}.` });
  } catch {
    return NextResponse.json({ error: "Failed to update request." }, { status: 500 });
  }
}
