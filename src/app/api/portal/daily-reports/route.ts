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
import { DailyClassReport, StudentRecord } from "@/types";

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
        return NextResponse.json({ error: "Forbidden: cannot access another student's diary." }, { status: 403 });
      }
      targetStudentId = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<DailyClassReport>("dailyReports", token || undefined, 250);

    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    // Strict demo isolation
    if (studentAuth?.isDemoSession || teacherAuth?.isDemoSession) {
      items = items.filter((r) => isRecordDemo(r));
    } else if (!adminAuth) {
      items = items.filter((r) => !isRecordDemo(r));
    }

    if (targetStudentId) {
      items = items.filter((r) => r.studentId === targetStudentId);
    } else if (teacherAuth && !adminAuth) {
      const assignedIds = new Set(teacherAuth.students.map((s) => s.id));
      items = items.filter((r) => r.teacherId === teacherAuth.teacher.id || assignedIds.has(r.studentId));
    }

    items.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));

    return NextResponse.json({ success: true, reports: items });
  } catch {
    return NextResponse.json({ error: "Failed to load class reports." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!teacherAuth && !adminAuth) {
      return NextResponse.json({ error: "Only teachers or administrators can submit daily reports." }, { status: 403 });
    }
    if ((teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) && !adminAuth) {
      return NextResponse.json({ error: "Demo and read-only preview sessions cannot save Sabaq entries." }, { status: 403 });
    }

    const body = await req.json();
    const {
      studentId,
      date,
      attendance = "Present",
      sabaq = "",
      sabqi = "",
      manzil = "",
      tajweedMistakes = 0,
      rating = 5,
      homeworkTask = "",
      teacherNotes = "",
    } = body;

    if (!studentId || !date) {
      return NextResponse.json({ error: "Student ID and Date are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const sDoc = await getDocument<StudentRecord>("students", studentId, token || undefined);
    const studentName = sDoc.doc?.data.fullName || "Student";

    const reportId = `report-${studentId}-${date}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const report: DailyClassReport = {
      id: reportId,
      studentId,
      studentName,
      teacherId: teacherAuth ? teacherAuth.teacher.id : "admin",
      teacherName: teacherAuth ? teacherAuth.teacher.name : (adminAuth?.admin.name || "Academy Coordinator"),
      date,
      attendance,
      sabaq,
      sabqi,
      manzil,
      tajweedMistakes: Number(tajweedMistakes) || 0,
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      homeworkTask: String(homeworkTask || "").slice(0, 300),
      homeworkDoneByParent: false,
      teacherNotes,
      isDemo: Boolean(sDoc.doc?.data.isDemo),
      createdAt: now,
    };

    await setDocument("dailyReports", report as any, reportId, token || undefined);

    return NextResponse.json({ success: true, report });
  } catch (err: any) {
    console.error("Daily report submission error:", err);
    return NextResponse.json({ error: "Failed to save daily report." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const studentAuth = await getAuthenticatedStudent();
    const teacherAuth = await getAuthenticatedTeacher();
    const adminAuth = await getAuthenticatedAdmin();

    if (!studentAuth && !teacherAuth && !adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((studentAuth?.isDemoSession || teacherAuth?.isDemoSession || studentAuth?.isAdminPreview || teacherAuth?.isAdminPreview) && !adminAuth) {
      return NextResponse.json({ error: "Demo and preview sessions are read-only." }, { status: 403 });
    }

    const body = await req.json();
    const { id, homeworkDoneByParent, homeworkTask } = body;
    if (!id) return NextResponse.json({ error: "Report ID is required." }, { status: 400 });

    const token = await getAdminAccessToken();
    const doc = await getDocument<DailyClassReport>("dailyReports", id, token || undefined);
    if (!doc.doc) return NextResponse.json({ error: "Report not found." }, { status: 404 });

    if (studentAuth && !adminAuth && !teacherAuth) {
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
        token || undefined
      );
      return NextResponse.json({ success: true });
    }

    if (teacherAuth || adminAuth) {
      await updateDocument(
        "dailyReports",
        id,
        {
          homeworkTask: homeworkTask !== undefined ? String(homeworkTask).slice(0, 300) : doc.doc.data.homeworkTask,
        },
        token || undefined
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  } catch {
    return NextResponse.json({ error: "Failed to update homework status." }, { status: 500 });
  }
}
