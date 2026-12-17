import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { deleteDocument, getDocument, listCollection, queryCollectionByField, setDocument, updateDocument } from "@/lib/firebase-rest";
import {
  enforceMustChangePassword,
  getAuthenticatedStudent,
  isRecordDemo,
  resolvePortalActingRole,
  resolveScopedStudentId,
} from "@/lib/portal-auth";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { FeeRecord, StudentRecord, WebsiteSettingsData } from "@/types";
import { DEFAULT_ACADEMY_TIMEZONE } from "@/lib/constants";
import {
  computeNetFee,
  formatReceiptNumber,
  getDateIsoInTimeZone,
  getMonthIsoInTimeZone,
  getSiblingDiscountPct,
  resolveEffectiveFeeStatus,
} from "@/lib/schedule-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const studentAuth = await getAuthenticatedStudent();

    if (!studentAuth && !adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const actingRole = resolvePortalActingRole(req, null, {
      hasAdmin: Boolean(adminAuth),
      hasStudent: Boolean(studentAuth),
    });

    if (actingRole !== "admin") {
      const pwBlock = enforceMustChangePassword({ actingRole: "student", studentAuth });
      if (pwBlock) return pwBlock;
    }

    const { searchParams } = new URL(req.url);
    const requestedStudentId = searchParams.get("studentId") || searchParams.get("childId");

    let targetStudentId = requestedStudentId;
    if (actingRole === "student" && studentAuth) {
      const scoped = resolveScopedStudentId(studentAuth, requestedStudentId);
      if (!scoped.allowed) {
        return NextResponse.json({ error: "Forbidden: cannot access another student's fee ledger." }, { status: 403 });
      }
      targetStudentId = scoped.studentId;
    }

    const statusFilter = searchParams.get("status");
    const token = await getAdminAccessToken();
    const res = await listCollection<FeeRecord>("feeRecords", token || undefined, 400);

    const settingsRes = await getDocument<WebsiteSettingsData>("settings", "general", token || undefined).catch(() => null);
    const academyTz = settingsRes?.doc?.data?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;

    let items = res.docs.map((d) => {
      const rec = { ...d.data, id: d.id } as FeeRecord;
      return {
        ...rec,
        status: resolveEffectiveFeeStatus(rec, academyTz),
      };
    });

    // Only isolate demo/real fee records by student cookie when acting as student (H1/H3)
    if (actingRole === "student") {
      if (studentAuth?.isDemoSession) {
        items = items.filter((r) => isRecordDemo(r));
      } else {
        items = items.filter((r) => !isRecordDemo(r));
      }
    }

    if (targetStudentId) {
      items = items.filter((r) => r.studentId === targetStudentId);
    }
    if (statusFilter && statusFilter !== "all") {
      items = items.filter((r) => r.status === statusFilter);
    }

    items.sort((a, b) => (b.dueDate || b.createdAt || "").localeCompare(a.dueDate || a.createdAt || ""));

    const currentMonthPrefix = getMonthIsoInTimeZone(new Date(), academyTz);
    let collectedThisMonth = 0;
    let totalCollected = 0;
    let paidCount = 0;
    let outstandingAmount = 0;
    let overdueCount = 0;
    let dueCount = 0;
    for (const f of items) {
      const amt = Number(f.netAmount ?? String(f.amount || "0").replace(/[^0-9.]/g, "")) || 0;
      if (f.status === "paid") {
        totalCollected += amt;
        paidCount += 1;
        if ((f.paymentDate || f.paidAt || "").startsWith(currentMonthPrefix) || (f.month || "").startsWith(currentMonthPrefix)) {
          collectedThisMonth += amt;
        }
      } else if (f.status === "overdue") {
        overdueCount += 1;
        outstandingAmount += amt;
      } else if (f.status === "due" || f.status === "verifying") {
        dueCount += 1;
        outstandingAmount += amt;
      }
    }

    return NextResponse.json({
      success: true,
      fees: items,
      summary: {
        collectedThisMonth: Math.round(collectedThisMonth * 100) / 100,
        totalCollected: Math.round(totalCollected * 100) / 100,
        paidCount,
        outstandingAmount: Math.round(outstandingAmount * 100) / 100,
        overdueCount,
        dueCount,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load fee records." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    const studentAuth = await getAuthenticatedStudent();

    if (!studentAuth && !adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const actingRole = resolvePortalActingRole(req, body, {
      hasAdmin: Boolean(adminAuth),
      hasStudent: Boolean(studentAuth),
    });

    if (actingRole !== "admin") {
      if (studentAuth?.isAdminPreview || studentAuth?.isDemoSession) {
        return NextResponse.json({ error: "Demo or read-only preview mode cannot submit fee updates." }, { status: 403 });
      }
      const pwBlock = enforceMustChangePassword({ actingRole: "student", studentAuth });
      if (pwBlock) return pwBlock;
    }

    // If request comes from admin (and not explicitly scoped to student portal), honor admin write regardless of stale preview cookies (H1)
    const isAdminWrite = Boolean(adminAuth && actingRole === "admin" && body.adminWrite !== false);

    const studentId = isAdminWrite ? body.studentId : (studentAuth?.student.id || body.studentId);
    if (!studentId) {
      return NextResponse.json({ error: "Student ID is required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const [sDoc, settingsRes] = await Promise.all([
      getDocument<StudentRecord>("students", studentId, token || undefined),
      getDocument<WebsiteSettingsData>("settings", "general", token || undefined).catch(() => null),
    ]);
    const student = sDoc.doc?.data;
    const settingsData = settingsRes?.doc?.data;
    const academyTz = settingsData?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
    const studentName = student?.fullName || studentAuth?.student.fullName || "Student";

    const academyToday = getDateIsoInTimeZone(new Date(), academyTz);
    const academyMonth = academyToday.slice(0, 7);
    const month: string = body.month || academyMonth;
    const dueDay = Number(body.dueDay ?? student?.feeDueDay ?? 5);
    const monthPrefix = /^\d{4}-\d{2}/.test(month) ? month.slice(0, 7) : academyMonth;
    const dueDate =
      body.dueDate ||
      `${monthPrefix}-${String(Math.min(28, Math.max(1, dueDay))).padStart(2, "0")}`;

    const rawGross = Number(
      body.grossAmount ??
        String(body.amount ?? student?.monthlyFee ?? "45").replace(/[^0-9.]/g, "")
    ) || 0;

    let autoSiblingPct = Number(student?.siblingDiscountPct ?? 0);
    if (!autoSiblingPct && student?.familyId) {
      const famQuery = await queryCollectionByField<StudentRecord>(
        "students",
        "familyId",
        student.familyId,
        token || undefined,
        20
      );
      const famCount = famQuery.docs.filter((d) => !d.data.isDemo && d.data.status !== "Inactive").length;
      if (famCount >= 2) {
        autoSiblingPct = getSiblingDiscountPct(famCount, settingsData);
      }
    }

    const siblingDiscountPct = Number(
      body.siblingDiscountPct !== undefined ? body.siblingDiscountPct : autoSiblingPct
    );
    const discountAmount = Number(body.discountAmount ?? student?.discountAmount ?? 0);
    const netAmount = computeNetFee(rawGross, siblingDiscountPct, discountAmount);
    const currency = body.currency || student?.feeCurrency || "USD";

    const requestedStatus = isAdminWrite ? (body.status || "due") : "verifying";
    const feeId =
      body.id ||
      `fee-${studentId}-${month.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
    const now = new Date().toISOString();

    const record: FeeRecord = {
      id: feeId,
      studentId,
      studentName,
      familyId: student?.familyId || "",
      month,
      amount: String(netAmount),
      grossAmount: rawGross,
      siblingDiscountPct,
      discountAmount,
      netAmount,
      currency,
      dueDate,
      dueDay,
      status: requestedStatus,
      paymentDate: requestedStatus === "paid" ? (body.paymentDate || academyToday) : undefined,
      paymentMethod: body.paymentMethod || "",
      receiptNumber: requestedStatus === "paid" ? (body.receiptNumber || formatReceiptNumber(monthPrefix, feeId, academyTz)) : "",
      receiptUrl: body.receiptUrl || "",
      paidAt: requestedStatus === "paid" ? now : undefined,
      notes: body.notes || "",
      createdAt: now,
      updatedAt: now,
    };

    await setDocument("feeRecords", record as any, feeId, token || undefined);

    if (adminAuth) {
      await logAdminActivity(
        token || "",
        adminAuth.admin,
        "create",
        "fees",
        `Recorded fee (${record.currency} ${record.netAmount}, ${record.status}) for ${studentName}`,
        feeId
      );
    }

    return NextResponse.json({ success: true, fee: record });
  } catch {
    return NextResponse.json({ error: "Failed to record fee." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    if (!adminAuth) {
      return NextResponse.json({ error: "Only administrators can update or verify fee payments." }, { status: 403 });
    }

    const body = await req.json();
    const { id, status, paymentDate, paymentMethod, notes, grossAmount, siblingDiscountPct, discountAmount, dueDate } = body;
    if (!id) {
      return NextResponse.json({ error: "Fee record ID is required." }, { status: 400 });
    }

    const token = await getAdminAccessToken();
    const [existing, settingsRes] = await Promise.all([
      getDocument<FeeRecord>("feeRecords", id, token || undefined),
      getDocument<WebsiteSettingsData>("settings", "general", token || undefined).catch(() => null),
    ]);
    if (!existing.doc) {
      return NextResponse.json({ error: "Fee record not found." }, { status: 404 });
    }
    const academyTz = settingsRes?.doc?.data?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
    const academyToday = getDateIsoInTimeZone(new Date(), academyTz);
    const academyMonth = academyToday.slice(0, 7);

    const cur = existing.doc.data;
    const now = new Date().toISOString();
    const nextGross = grossAmount !== undefined ? Number(grossAmount) : Number(cur.grossAmount ?? cur.amount ?? 0);
    const nextSib = siblingDiscountPct !== undefined ? Number(siblingDiscountPct) : Number(cur.siblingDiscountPct ?? 0);
    const nextDisc = discountAmount !== undefined ? Number(discountAmount) : Number(cur.discountAmount ?? 0);
    const nextNet = computeNetFee(nextGross, nextSib, nextDisc);
    const nextStatus = status || cur.status;

    const updates: Partial<FeeRecord> = {
      status: nextStatus,
      grossAmount: nextGross,
      siblingDiscountPct: nextSib,
      discountAmount: nextDisc,
      netAmount: nextNet,
      amount: String(nextNet),
      dueDate: dueDate ?? cur.dueDate,
      paymentMethod: paymentMethod ?? cur.paymentMethod,
      notes: notes !== undefined ? notes : cur.notes,
      updatedAt: now,
    };

    if (nextStatus === "paid") {
      updates.paymentDate = paymentDate || cur.paymentDate || academyToday;
      updates.paidAt = cur.paidAt || now;
      updates.receiptNumber = cur.receiptNumber || formatReceiptNumber(cur.month || academyMonth, id, academyTz);
    }

    await updateDocument("feeRecords", id, updates as any, token || undefined);

    await logAdminActivity(
      token || "",
      adminAuth.admin,
      "update",
      "fees",
      `Updated fee for ${cur.studentName} to ${nextStatus} (${cur.currency} ${nextNet})`,
      id
    );

    return NextResponse.json({
      success: true,
      fee: { ...cur, ...updates, id },
      message: `Fee updated to ${nextStatus}.`,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update fee record." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const adminAuth = await getAuthenticatedAdmin();
    if (!adminAuth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }
    const token = await getAdminAccessToken();
    await deleteDocument("feeRecords", id, token || undefined);
    await logAdminActivity(token || "", adminAuth.admin, "delete", "fees", `Deleted fee record ${id}`, id);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete fee record." }, { status: 500 });
  }
}
