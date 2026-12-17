import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { createAdminNotification, getAuthenticatedAdmin } from "@/lib/auth-server";
import { LeaveRequestRecord, MakeupClassRecord, StudentRecord, TeacherProfile } from "@/types";
import { format24hTo12h } from "@/lib/schedule-utils";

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
    const defaultReasonByType: Record<string, string> = {
      teacher_change: "Requested teacher change (optional reason)",
      reschedule: preferredNewTime
        ? `Requested class reschedule (preferred: ${preferredNewTime})`
        : "Requested class reschedule",
    };
    const effectiveReason = String(reason || "").trim() || defaultReasonByType[type] || "";

    if (!date || !effectiveReason) {
      return NextResponse.json({ error: "Date and reason are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const now = new Date().toISOString();

    if (studentAuth && (!teacherAuth || body.requesterRole !== "teacher")) {
      const scoped = resolveScopedStudentId(studentAuth, bodyStudentId);
      if (!scoped.allowed) {
        return NextResponse.json(
          { error: "Forbidden: cannot submit leave/reschedule for another student." },
          { status: 403 }
        );
      }
      const targetStudent =
        studentAuth.siblings?.find((c) => c.id === scoped.studentId) || studentAuth.student;

      const reqId = `leave-${targetStudent.id}-${Date.now().toString(36)}`;
      const record: LeaveRequestRecord = {
        id: reqId,
        requesterRole: "student",
        studentId: targetStudent.id,
        studentName: targetStudent.fullName,
        teacherId: targetStudent.assignedTeacherId || "",
        teacherName: targetStudent.assignedTeacherName || "",
        type: type as LeaveRequestRecord["type"],
        date,
        preferredNewTime: String(preferredNewTime || "").trim().slice(0, 120),
        reason: effectiveReason.slice(0, 1000),
        status: "pending",
        createdAt: now,
        updatedAt: now,
      };
      const saved = await setDocument("leaveRequests", record as any, reqId, token || undefined);
      if (!saved.success) {
        return NextResponse.json(
          { error: saved.error || "Could not persist request to Firestore." },
          { status: 500 }
        );
      }
      await createAdminNotification(
        "system",
        `New ${type === "reschedule" ? "Reschedule" : type === "teacher_change" ? "Teacher Change" : "Leave/Absence"} Request`,
        `${targetStudent.fullName} requested ${type} for ${date}${preferredNewTime ? ` (${preferredNewTime})` : ""}.`,
        "/admin/today",
        reqId,
        token || undefined
      ).catch(() => {});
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
    const {
      id,
      status,
      adminNotes = "",
      grantMakeup = false,
      newStartTime,
      newWeekdays,
      newTeacherId,
    } = body;

    if (!id || !status) {
      return NextResponse.json({ error: "ID and Status are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const now = new Date().toISOString();

    const existing = await getDocument<LeaveRequestRecord>("leaveRequests", id, token || undefined);
    if (!existing.doc) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    const reqData = existing.doc.data;
    const notesParts: string[] = [];
    if (adminNotes) notesParts.push(String(adminNotes).trim());

    // Apply approved slot/teacher updates cleanly to student record (admin-only)
    if (status === "approved" && adminAuth && reqData.studentId) {
      const studentUpdates: Record<string, any> = { updatedAt: now };
      if (newStartTime && typeof newStartTime === "string") {
        studentUpdates.startTime = newStartTime;
        studentUpdates.classTime = format24hTo12h(newStartTime);
        notesParts.push(`New time: ${studentUpdates.classTime}`);
      }
      if (Array.isArray(newWeekdays) && newWeekdays.length > 0) {
        studentUpdates.weekdays = newWeekdays;
        studentUpdates.classDays = newWeekdays.join(", ");
        notesParts.push(`New days: ${studentUpdates.classDays}`);
      }
      if (newTeacherId && typeof newTeacherId === "string") {
        const tDoc = await getDocument<TeacherProfile>("teachers", newTeacherId, token || undefined);
        const teacherName = tDoc.doc?.data?.name || "Assigned Teacher";
        studentUpdates.assignedTeacherId = newTeacherId;
        studentUpdates.assignedTeacherName = teacherName;
        notesParts.push(`Assigned teacher: ${teacherName}`);
      }
      if (Object.keys(studentUpdates).length > 1) {
        await updateDocument("students", reqData.studentId, studentUpdates, token || undefined);
      }
    }

    const finalAdminNotes = notesParts.filter(Boolean).join(" • ");
    await updateDocument(
      "leaveRequests",
      id,
      {
        status,
        adminNotes: finalAdminNotes,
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
