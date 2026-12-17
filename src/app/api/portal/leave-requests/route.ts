import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  enforceMustChangePassword,
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolvePortalActingRole,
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

    const actingRole = resolvePortalActingRole(req, null, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
      hasStudent: Boolean(studentAuth),
    });
    const pwBlock = enforceMustChangePassword({ actingRole, studentAuth, teacherAuth });
    if (pwBlock) return pwBlock;

    const { searchParams } = new URL(req.url);
    const requestedStudentId = searchParams.get("studentId") || searchParams.get("childId");

    let targetStudentId = requestedStudentId;
    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden: cannot view another student's absence notices." }, { status: 403 });
      }
      targetStudentId = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<LeaveRequestRecord>("leaveRequests", token || undefined, 200);
    if (res.error) {
      console.error("[LEAVE REQUESTS GET DB ERROR]", res.error);
      return NextResponse.json(
        { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
        { status: 503 }
      );
    }

    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    const isDemoActing =
      (actingRole === "student" && Boolean(studentAuth?.isDemoSession)) ||
      (actingRole === "teacher" && Boolean(teacherAuth?.isDemoSession));
    if (isDemoActing) {
      items = items.filter((r) => isRecordDemo(r));
    } else if (actingRole !== "admin") {
      items = items.filter((r) => !isRecordDemo(r));
    }

    if (actingRole === "student" && targetStudentId) {
      items = items.filter((r) => r.studentId === targetStudentId);
    } else if (actingRole === "teacher" && teacherAuth) {
      items = items.filter((r) => r.teacherId === teacherAuth.teacher.id);
    } else if (targetStudentId) {
      items = items.filter((r) => r.studentId === targetStudentId);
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

    const body = await req.json();
    const requestedRole = String(body?.requesterRole || "").toLowerCase();
    // Scope demo/preview rejection strictly to the ACTING identity (G1)
    let actingRole: "student" | "teacher" | null = null;
    if (requestedRole === "teacher") {
      if (!teacherAuth) {
        return NextResponse.json({ error: "Teacher session required." }, { status: 401 });
      }
      actingRole = "teacher";
    } else if (requestedRole === "student" || requestedRole === "parent") {
      if (!studentAuth) {
        return NextResponse.json({ error: "Student session required." }, { status: 401 });
      }
      actingRole = "student";
    } else {
      const refRole = resolvePortalActingRole(req, body, {
        hasAdmin: false,
        hasTeacher: Boolean(teacherAuth),
        hasStudent: Boolean(studentAuth),
      });
      // Prefer genuine non-demo session when both cookies exist without explicit requesterRole
      if (refRole === "student" && studentAuth) actingRole = "student";
      else if (refRole === "teacher" && teacherAuth) actingRole = "teacher";
      else actingRole = studentAuth ? "student" : "teacher";
    }

    const actingSession = actingRole === "student" ? studentAuth : teacherAuth;
    if (!actingSession) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actingSession.isAdminPreview || actingSession.isDemoSession) {
      return NextResponse.json(
        { error: "Demo or read-only preview mode cannot submit leave or absence requests." },
        { status: 403 }
      );
    }

    const pwBlock = enforceMustChangePassword({ actingRole, studentAuth, teacherAuth });
    if (pwBlock) return pwBlock;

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

    if (actingRole === "student" && studentAuth) {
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

    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
    });

    // When an admin session is acting, demo/preview portal cookies never block or downgrade it (H1)
    if (actingRole !== "admin") {
      if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo or read-only preview mode cannot update leave requests." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({
        actingRole: teacherAuth ? "teacher" : null,
        teacherAuth,
      });
      if (pwBlock) return pwBlock;
    }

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
    if (existing.error && existing.status !== 404) {
      return NextResponse.json(
        { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
        { status: 503 }
      );
    }
    if (!existing.doc) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    const reqData = existing.doc.data;

    // Enforce slot/teacher selection on reschedule / teacher_change approval (G2)
    if (status === "approved" && !adminNotes) {
      if (reqData.type === "reschedule" && !String(newStartTime || "").trim()) {
        return NextResponse.json(
          { error: "Please select a new class slot before approving a reschedule request." },
          { status: 400 }
        );
      }
      if (reqData.type === "teacher_change" && !String(newTeacherId || "").trim()) {
        return NextResponse.json(
          { error: "Please select a new teacher before approving a teacher change request." },
          { status: 400 }
        );
      }
    }
    const notesParts: string[] = [];
    if (adminNotes) notesParts.push(String(adminNotes).trim());

    // Apply approved slot/teacher updates cleanly to student record (admin-only)
    if (status === "approved" && actingRole === "admin" && adminAuth && reqData.studentId) {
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

    if (grantMakeup && status === "approved" && reqData.studentId) {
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
