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
import {
  DailyClassReport,
  ExamRecord,
  FeeRecord,
  MonthlyParentReport,
  StudentRecord,
} from "@/types";
import { resolveEffectiveFeeStatus } from "@/lib/schedule-utils";

export const dynamic = "force-dynamic";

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
        return NextResponse.json({ error: "Forbidden: cannot view another student's monthly report." }, { status: 403 });
      }
      studentIdFilter = scoped.studentId;
    }

    const token = await getAdminAccessToken();
    const res = await listCollection<MonthlyParentReport>("parentReports", token || undefined, 300);
    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    const isDemoActing =
      (actingRole === "student" && Boolean(studentAuth?.isDemoSession)) ||
      (actingRole === "teacher" && Boolean(teacherAuth?.isDemoSession));
    if (isDemoActing) {
      items = items.filter((r) => isRecordDemo(r));
    } else if (actingRole !== "admin") {
      items = items.filter((r) => !isRecordDemo(r));
    }

    if (actingRole === "student") {
      items = items.filter((r) => r.studentId === studentIdFilter && r.published !== false);
    } else if (actingRole === "teacher" && teacherAuth) {
      items = items.filter((r) => r.teacherId === teacherAuth.teacher.id);
    } else if (studentIdFilter) {
      items = items.filter((r) => r.studentId === studentIdFilter);
    }

    items.sort((a, b) => (b.month || "").localeCompare(a.month || "") || (b.generatedAt || "").localeCompare(a.generatedAt || ""));
    return NextResponse.json({ success: true, reports: items });
  } catch {
    return NextResponse.json({ error: "Failed to load monthly parent reports." }, { status: 500 });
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
        return NextResponse.json({ error: "Demo or read-only preview cannot generate monthly reports." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
      if (pwBlock) return pwBlock;
    }

    const {
      studentId,
      month = new Date().toISOString().slice(0, 7), // YYYY-MM
      teacherComment = "",
      published = true,
    } = body;

    if (!studentId) {
      return NextResponse.json({ error: "Student ID is required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const [sDoc, dailyRes, examsRes, feesRes] = await Promise.all([
      getDocument<StudentRecord>("students", studentId, token || undefined),
      listCollection<DailyClassReport>("dailyReports", token || undefined, 400),
      listCollection<ExamRecord>("exams", token || undefined, 300),
      listCollection<FeeRecord>("feeRecords", token || undefined, 300),
    ]);

    const student = sDoc.doc?.data;
    if (!student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    // Aggregate daily reports for student + month
    const monthReports = dailyRes.docs
      .map((d) => d.data)
      .filter((r) => r.studentId === studentId && (r.date || "").startsWith(month))
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

    const classesHeld = monthReports.length;
    const classesAttended = monthReports.filter((r) => r.attendance === "Present").length;
    const classesAbsent = monthReports.filter((r) => r.attendance === "Absent").length;
    const classesLeave = monthReports.filter((r) => r.attendance === "Leave").length;
    const attendanceRatePct = classesHeld > 0 ? Math.round((classesAttended / classesHeld) * 100) : 100;

    const ratings = monthReports.map((r) => Number(r.rating || 0)).filter((n) => n > 0);
    const averageRating =
      ratings.length > 0
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : 5;

    const latestSabaqList = monthReports
      .filter((r) => r.sabaq)
      .map((r) => `${r.date}: ${r.sabaq}${r.sabqi ? ` (Sabqi: ${r.sabqi})` : ""}`);
    const sabaqSummary =
      latestSabaqList.length > 0
        ? latestSabaqList.slice(-4).join(" | ")
        : "Regular lessons recorded in student Sabaq Diary.";

    // Exams in this month (or most recent 3)
    const studentExams = examsRes.docs
      .map((d) => ({ ...d.data, id: d.id }))
      .filter((e) => e.studentId === studentId);
    const monthExams = studentExams.filter((e) => (e.date || "").startsWith(month));
    const chosenExams = (monthExams.length > 0 ? monthExams : studentExams.slice(0, 3)).map((e) => ({
      id: e.id,
      date: e.date,
      type: e.type,
      score: e.score,
      result: e.result,
      examinerNotes: e.examinerNotes,
    }));

    // Fee status for this month
    const studentFees = feesRes.docs
      .map((d) => ({ ...d.data, id: d.id }))
      .filter((f) => f.studentId === studentId)
      .sort((a, b) => (b.dueDate || b.createdAt || "").localeCompare(a.dueDate || a.createdAt || ""));
    const monthFee =
      studentFees.find((f) => (f.month || "").startsWith(month) || (f.dueDate || "").startsWith(month)) ||
      studentFees[0];

    const effectiveFeeStatus = monthFee ? resolveEffectiveFeeStatus(monthFee) : "due";
    const feeDetails = monthFee
      ? `${monthFee.currency} ${monthFee.netAmount ?? monthFee.amount} — ${effectiveFeeStatus.toUpperCase()}${monthFee.receiptNumber ? ` (${monthFee.receiptNumber})` : ""}`
      : `${student.feeCurrency || "USD"} ${student.monthlyFee || "N/A"} — No invoice generated for ${month}`;

    const autoComment =
      teacherComment ||
      (classesHeld > 0
        ? `${student.fullName} attended ${classesAttended}/${classesHeld} sessions in ${month} with an average recitation rating of ${averageRating}/5. May Allah bless their steady progress.`
        : `Monthly summary generated for ${student.fullName} (${month}). Consistent daily Sabaq revision is recommended.`);

    const reportId = `prep-${studentId}-${month}`;
    const now = new Date().toISOString();

    const report: MonthlyParentReport = {
      id: reportId,
      studentId,
      studentName: student.fullName,
      parentName: student.parentName || "",
      courseName: student.selectedCourse,
      teacherId: student.assignedTeacherId || (actingRole === "teacher" ? teacherAuth?.teacher.id : "") || "",
      teacherName: student.assignedTeacherName || (actingRole === "teacher" ? teacherAuth?.teacher.name : "") || "Academy Teacher",
      month,
      classesHeld,
      classesAttended,
      classesAbsent,
      classesLeave,
      attendanceRatePct,
      sabaqSummary,
      averageRating,
      examSummaries: chosenExams,
      feeStatus: effectiveFeeStatus,
      feeDetails,
      progressSnapshot: {
        qaidaLesson: student.qaidaLesson ?? 0,
        nazraJuz: student.nazraJuz ?? 0,
        hifzCompletedJuz: student.hifzCompletedJuz ?? [],
        attendanceStreak: student.attendanceStreak ?? 0,
        earnedBadges: student.earnedBadges ?? [],
      },
      teacherComment: autoComment,
      published: Boolean(published),
      generatedAt: now,
      updatedAt: now,
    };

    await setDocument("parentReports", report as any, reportId, token || undefined);

    if (adminAuth) {
      await logAdminActivity(
        token || "",
        adminAuth.admin,
        "create",
        "parent-reports",
        `Generated monthly parent report (${month}) for ${student.fullName}`,
        reportId
      );
    }

    return NextResponse.json({ success: true, report });
  } catch {
    return NextResponse.json({ error: "Failed to generate monthly parent report." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    if (!adminAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

    const body = await req.json();
    const { id, teacherComment, published } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const token = await getAdminAccessToken();
    const updates: Record<string, any> = { updatedAt: new Date().toISOString() };
    if (teacherComment !== undefined) updates.teacherComment = teacherComment;
    if (published !== undefined) updates.published = Boolean(published);

    await updateDocument("parentReports", id, updates, token || undefined);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update parent report." }, { status: 500 });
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
    await deleteDocument("parentReports", id, token || undefined);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete parent report." }, { status: 500 });
  }
}
