import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { deleteDocument, listCollection, setDocument, updateDocument } from "@/lib/firebase-rest";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { TeacherAttendanceRecord, TeacherSalaryRecord } from "@/types";

export const dynamic = "force-dynamic";

// Strictly ADMIN ONLY endpoint: Teacher Salaries & Attendance must never leak to teacher portal.
export async function GET(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(req.url);
    const kind = searchParams.get("kind") || "all";
    const teacherId = searchParams.get("teacherId");
    const token = auth.authToken || (await getAdminAccessToken()) || undefined;

    const [attRes, salRes] = await Promise.all([
      kind === "salary" ? Promise.resolve({ docs: [] }) : listCollection<TeacherAttendanceRecord>("teacherAttendance", token, 300),
      kind === "attendance" ? Promise.resolve({ docs: [] }) : listCollection<TeacherSalaryRecord>("teacherSalaries", token, 300),
    ]);

    let attendance = attRes.docs.map((d) => ({ ...d.data, id: d.id }));
    let salaries = salRes.docs.map((d) => ({ ...d.data, id: d.id }));

    if (teacherId) {
      attendance = attendance.filter((a) => a.teacherId === teacherId);
      salaries = salaries.filter((s) => s.teacherId === teacherId);
    }

    attendance.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    salaries.sort((a, b) => (b.month || "").localeCompare(a.month || ""));

    return NextResponse.json({ success: true, attendance, salaries });
  } catch {
    return NextResponse.json({ error: "Failed to load teacher operations." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const token = auth.authToken || (await getAdminAccessToken()) || undefined;
    const now = new Date().toISOString();

    if (body.kind === "attendance") {
      const id = `tatt-${body.teacherId}-${Date.now().toString(36)}`;
      const record: TeacherAttendanceRecord = {
        id,
        teacherId: body.teacherId,
        teacherName: body.teacherName || "Teacher",
        date: body.date || now.slice(0, 10),
        classesScheduled: Number(body.classesScheduled || 0),
        classesTaught: Number(body.classesTaught || 0),
        cancelledClasses: Number(body.cancelledClasses || 0),
        status: body.status || "Present",
        notes: body.notes || "",
        createdAt: now,
      };
      await setDocument("teacherAttendance", record as any, id, token);
      await logAdminActivity(token || "", auth.admin, "create", "teacherAttendance", `Logged attendance for ${record.teacherName}`, id);
      return NextResponse.json({ success: true, record });
    }

    if (body.kind === "salary") {
      const base = Number(body.baseAmount || 0);
      const bonus = Number(body.bonusAmount || 0);
      const ded = Number(body.deductions || 0);
      const net = Math.max(0, base + bonus - ded);
      const id = `tsal-${body.teacherId}-${(body.month || now.slice(0, 7)).replace(/[^0-9-]/g, "")}`;
      const record: TeacherSalaryRecord = {
        id,
        teacherId: body.teacherId,
        teacherName: body.teacherName || "Teacher",
        month: body.month || now.slice(0, 7),
        baseAmount: base,
        bonusAmount: bonus,
        deductions: ded,
        netAmount: net,
        currency: body.currency || "PKR",
        classesCount: Number(body.classesCount || 0),
        status: body.status || "pending",
        paidDate: body.status === "paid" ? (body.paidDate || now.slice(0, 10)) : "",
        paymentMethod: body.paymentMethod || "",
        notes: body.notes || "",
        createdAt: now,
        updatedAt: now,
      };
      await setDocument("teacherSalaries", record as any, id, token);
      await logAdminActivity(token || "", auth.admin, "create", "teacherSalaries", `Recorded salary (${record.currency} ${net}) for ${record.teacherName}`, id);
      return NextResponse.json({ success: true, record });
    }

    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to save teacher operation." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { kind, id, ...updates } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    const col = kind === "attendance" ? "teacherAttendance" : "teacherSalaries";
    const token = auth.authToken || (await getAdminAccessToken()) || undefined;
    await updateDocument(col, id, { ...updates, updatedAt: new Date().toISOString() }, token);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to update record." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!id || !kind) return NextResponse.json({ error: "kind and id required" }, { status: 400 });

  const col = kind === "attendance" ? "teacherAttendance" : "teacherSalaries";
  const token = auth.authToken || (await getAdminAccessToken()) || undefined;
  await deleteDocument(col, id, token);
  return NextResponse.json({ success: true });
}
