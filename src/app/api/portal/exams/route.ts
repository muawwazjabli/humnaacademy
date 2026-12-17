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
import { ExamRecord, StudentRecord } from "@/types";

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
        return NextResponse.json({ error: "Forbidden: cannot view another student's exam results." }, { status: 403 });
      }
      studentIdFilter = scoped.studentId;
    }

    const typeFilter = searchParams.get("type");
    const resultFilter = searchParams.get("result");

    const token = await getAdminAccessToken();
    const res = await listCollection<ExamRecord>("exams", token || undefined, 300);
    let items = res.docs.map((d) => ({ ...d.data, id: d.id }));

    const isDemoActing =
      (actingRole === "student" && Boolean(studentAuth?.isDemoSession)) ||
      (actingRole === "teacher" && Boolean(teacherAuth?.isDemoSession));
    if (isDemoActing) {
      items = items.filter((e) => isRecordDemo(e));
    } else if (actingRole !== "admin") {
      items = items.filter((e) => !isRecordDemo(e));
    }

    if (actingRole === "student") {
      items = items.filter((e) => e.studentId === studentIdFilter);
    } else if (actingRole === "teacher" && teacherAuth) {
      const assignedIds = new Set(teacherAuth.students.map((s) => s.id));
      items = items.filter((e) => e.teacherId === teacherAuth.teacher.id || assignedIds.has(e.studentId));
    }

    if (studentIdFilter) items = items.filter((e) => e.studentId === studentIdFilter);
    if (typeFilter && typeFilter !== "all") items = items.filter((e) => e.type === typeFilter);
    if (resultFilter && resultFilter !== "all") items = items.filter((e) => e.result === resultFilter);

    items.sort((a, b) => (b.date || b.createdAt || "").localeCompare(a.date || a.createdAt || ""));
    return NextResponse.json({ success: true, exams: items });
  } catch {
    return NextResponse.json({ error: "Failed to load exam assessments." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const teacherAuth = await getAuthenticatedTeacher();
    if (!adminAuth && !teacherAuth) {
      return NextResponse.json({ error: "Only teachers or administrators can record assessments." }, { status: 403 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasTeacher: Boolean(teacherAuth),
    });
    if (actingRole !== "admin") {
      if (teacherAuth?.isAdminPreview || teacherAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo or read-only preview mode cannot record exams." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
      if (pwBlock) return pwBlock;
    }

    const {
      studentId,
      type = "Monthly review",
      date = new Date().toISOString().slice(0, 10),
      score = "",
      maxScore = 100,
      sabaqScore = "",
      sabqiScore = "",
      manzilScore = "",
      examinerNotes = "",
      result = "Pass",
    } = body;

    if (!studentId || !score) {
      return NextResponse.json({ error: "Student and score/grade are required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const sDoc = await getDocument<StudentRecord>("students", studentId, token || undefined);
    const student = sDoc.doc?.data;

    const id = `exam-${studentId}-${Date.now().toString(36)}`;
    const now = new Date().toISOString();
    const numericMatch = String(score).match(/^\d+/);

    const record: ExamRecord = {
      id,
      studentId,
      studentName: student?.fullName || body.studentName || "Student",
      teacherId: actingRole === "teacher" && teacherAuth ? teacherAuth.teacher.id : (body.teacherId || student?.assignedTeacherId || "admin"),
      teacherName:
        actingRole === "teacher" && teacherAuth
          ? teacherAuth.teacher.name
          : (body.teacherName || student?.assignedTeacherName || adminAuth?.admin.name || "Academy Examiner"),
      type,
      date,
      score: String(score),
      maxScore: Number(maxScore) || 100,
      numericScore: numericMatch ? Number(numericMatch[0]) : undefined,
      sabaqScore,
      sabqiScore,
      manzilScore,
      examinerNotes,
      result,
      createdAt: now,
      updatedAt: now,
    };

    await setDocument("exams", record as any, id, token || undefined);

    if (adminAuth) {
      await logAdminActivity(
        token || "",
        adminAuth.admin,
        "create",
        "exams",
        `Recorded ${record.type} (${record.score} - ${record.result}) for ${record.studentName}`,
        id
      );
    }

    return NextResponse.json({ success: true, exam: record });
  } catch {
    return NextResponse.json({ error: "Failed to save exam record." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    if (!adminAuth) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const token = await getAdminAccessToken();
    await updateDocument(
      "exams",
      id,
      { ...updates, updatedAt: new Date().toISOString() },
      token || undefined
    );
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update exam record." }, { status: 500 });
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
    await deleteDocument("exams", id, token || undefined);
    await logAdminActivity(token || "", adminAuth.admin, "delete", "exams", `Deleted exam record ${id}`, id);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete exam record." }, { status: 500 });
  }
}
