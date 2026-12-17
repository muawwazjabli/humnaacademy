import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollectionPage, queryCollectionByField, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  enforceMustChangePassword,
  getAuthenticatedStudent,
  getAuthenticatedTeacher,
  isRecordDemo,
  resolvePortalActingRole,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { getAuthenticatedAdmin } from "@/lib/auth-server";
import { verifySameOrigin } from "@/lib/csrf";
import { DailyClassReport, StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

const ALLOWED_ATTENDANCE = new Set(["Present", "Absent", "Leave"]);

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
    const pageToken = searchParams.get("pageToken") || undefined;
    const pageSize = Math.min(250, Math.max(10, Number(searchParams.get("limit") || 150)));

    let targetStudentId = requestedStudentId;
    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden: cannot access another student's diary." }, { status: 403 });
      }
      targetStudentId = scoped.studentId;
    }

    const token = (await getAdminAccessToken()) || undefined;
    let items: DailyClassReport[] = [];
    let nextPageToken: string | undefined = undefined;

    if (targetStudentId) {
      const qRes = await queryCollectionByField<DailyClassReport>("dailyReports", "studentId", targetStudentId, token, 250);
      if (qRes.error) {
        return NextResponse.json({ error: "Database temporarily unavailable (quota or network) — please try again shortly." }, { status: 503 });
      }
      items = qRes.docs.map((d) => ({ ...d.data, id: d.id }));
    } else {
      const pg = await listCollectionPage<DailyClassReport>("dailyReports", token, pageSize, pageToken);
      if (pg.error) {
        return NextResponse.json({ error: "Database temporarily unavailable (quota or network) — please try again shortly." }, { status: 503 });
      }
      items = pg.docs.map((d) => ({ ...d.data, id: d.id }));
      nextPageToken = pg.nextPageToken;
    }

    // Strict demo isolation scoped to acting role
    const isDemoActing =
      (actingRole === "student" && Boolean(studentAuth?.isDemoSession)) ||
      (actingRole === "teacher" && Boolean(teacherAuth?.isDemoSession));
    if (isDemoActing) {
      items = items.filter((r) => isRecordDemo(r));
    } else if (actingRole !== "admin") {
      items = items.filter((r) => !isRecordDemo(r));
    }

    if (actingRole === "teacher" && teacherAuth) {
      const assignedIds = new Set(teacherAuth.students.map((s) => s.id));
      items = items.filter((r) => r.teacherId === teacherAuth.teacher.id || assignedIds.has(r.studentId));
    }

    items.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));

    return NextResponse.json({ success: true, reports: items, nextPageToken });
  } catch {
    return NextResponse.json({ error: "Failed to load class reports." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!teacherAuth && !adminAuth) {
      return NextResponse.json({ error: "Only teachers or administrators can submit daily reports." }, { status: 403 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
    });
    if (actingRole !== "admin") {
      if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo and read-only preview sessions cannot save Sabaq entries." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
      if (pwBlock) return pwBlock;
    }
    const {
      studentId,
      date,
      attendance = "Present",
      sabaq = "",
      sabqi = "",
      manzil = "",
      tajweedFocus = "",
      nextLesson = "",
      tajweedMistakes = 0,
      rating = 5,
      homeworkTask = "",
      teacherNotes = "",
    } = body;

    if (!studentId || !date || typeof studentId !== "string" || typeof date !== "string") {
      return NextResponse.json({ error: "Valid Student ID and Date are required." }, { status: 400 });
    }
    if (!ALLOWED_ATTENDANCE.has(String(attendance))) {
      return NextResponse.json({ error: "Invalid attendance value (Present, Absent, or Leave)." }, { status: 400 });
    }

    const token = (await getAdminAccessToken()) || undefined;
    const sDoc = await getDocument<StudentRecord>("students", studentId, token);
    if (!sDoc.doc) {
      return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    }

    // Teacher ownership check: cannot log reports for unassigned students (B3)
    if (actingRole === "teacher" && teacherAuth) {
      const assignedMatch = sDoc.doc.data.assignedTeacherId === teacherAuth.teacher.id;
      if (!assignedMatch) {
        return NextResponse.json(
          { error: "Forbidden: you can only record daily reports for your assigned students." },
          { status: 403 }
        );
      }
    }

    const studentName = sDoc.doc.data.fullName || "Student";
    const reportId = `report-${studentId}-${date}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const report: DailyClassReport = {
      id: reportId,
      studentId,
      studentName,
      teacherId: actingRole === "teacher" && teacherAuth ? teacherAuth.teacher.id : "admin",
      teacherName:
        actingRole === "teacher" && teacherAuth
          ? teacherAuth.teacher.name
          : adminAuth?.admin.name || "Academy Coordinator",
      date: String(date).slice(0, 20),
      attendance: attendance as "Present" | "Absent" | "Leave",
      sabaq: String(sabaq || "").trim().slice(0, 400),
      sabqi: String(sabqi || "").trim().slice(0, 300),
      manzil: String(manzil || "").trim().slice(0, 300),
      tajweedFocus: String(tajweedFocus || "").trim().slice(0, 300),
      nextLesson: String(nextLesson || "").trim().slice(0, 300),
      tajweedMistakes: Math.max(0, Math.min(99, Number(tajweedMistakes) || 0)),
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      homeworkTask: String(homeworkTask || "").trim().slice(0, 300),
      homeworkDoneByParent: false,
      teacherNotes: String(teacherNotes || "").trim().slice(0, 1000),
      isDemo: Boolean(sDoc.doc.data.isDemo),
      createdAt: now,
    };

    await setDocument("dailyReports", report as any, reportId, token);

    return NextResponse.json({ success: true, report });
  } catch (err: any) {
    console.error("Daily report submission error:", err);
    return NextResponse.json({ error: "Failed to save daily report." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const studentAuth = await getAuthenticatedStudent();
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!studentAuth && !teacherAuth && !adminAuth) {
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
      return NextResponse.json({ error: "Demo and preview sessions are read-only." }, { status: 403 });
    }
    const pwBlock = enforceMustChangePassword({ actingRole, studentAuth, teacherAuth });
    if (pwBlock) return pwBlock;

    const { id, homeworkDoneByParent, homeworkTask } = body;
    if (!id || typeof id !== "string") return NextResponse.json({ error: "Report ID is required." }, { status: 400 });

    const token = (await getAdminAccessToken()) || undefined;
    const doc = await getDocument<DailyClassReport>("dailyReports", id, token);
    if (!doc.doc) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, doc.doc.data.studentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden: cannot modify another student's homework." }, { status: 403 });
      }
      const done = Boolean(homeworkDoneByParent);
      await updateDocument(
        "dailyReports",
        id,
        {
          homeworkDoneByParent: done,
          homeworkDoneAt: done ? new Date().toISOString() : "",
        },
        token
      );
      return NextResponse.json({ success: true, homeworkDoneByParent: done });
    }

    if (actingRole === "teacher" && teacherAuth) {
      // Teacher ownership verification before allowing homeworkTask update (B3)
      const reportTeacherMatch = doc.doc.data.teacherId === teacherAuth.teacher.id;
      const assignedMatch = teacherAuth.students.some((s) => s.id === doc.doc!.data.studentId);
      if (!reportTeacherMatch && !assignedMatch) {
        return NextResponse.json({ error: "Forbidden: report belongs to another teacher." }, { status: 403 });
      }
    }

    if ((actingRole === "teacher" || actingRole === "admin") && homeworkTask !== undefined) {
      await updateDocument("dailyReports", id, { homeworkTask: String(homeworkTask || "").trim().slice(0, 300) }, token);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update daily report." }, { status: 500 });
  }
}
