import { NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { getDocument, listCollection } from "@/lib/firebase-rest";
import { seedOrResetDemoDataset } from "@/lib/demo-seed";
import { isRecordDemo, stripSecrets } from "@/lib/portal-auth";
import {
  DailyClassReport,
  ExamRecord,
  FeeRecord,
  MakeupClassRecord,
  MonthlyParentReport,
  PortalMessageRecord,
  StudentRecord,
  TeacherProfile,
} from "@/types";

export const dynamic = "force-dynamic";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Read-Only Public Admin Showcase API:
 * Strictly returns ONLY records flagged `isDemo === true` (`student-demo` / `teacher-demo`).
 * Never exposes real students, trial leads, private teacher contacts, or payroll data.
 */
export async function GET() {
  try {
    const token = await getAdminAccessToken();
    const demoState = await getDocument<{ lastResetAt?: string }>("settings", "demoState", token || undefined);
    const lastResetMs = demoState.doc?.data?.lastResetAt
      ? Date.parse(demoState.doc.data.lastResetAt)
      : 0;
    if (!lastResetMs || Date.now() - lastResetMs > ONE_DAY_MS) {
      await seedOrResetDemoDataset(token || undefined, true).catch(() => {});
    }

    const [sDoc, tDoc, repRes, feeRes, exRes, mkRes, prRes, msgRes] = await Promise.all([
      getDocument<StudentRecord>("students", "student-demo", token || undefined),
      getDocument<TeacherProfile>("teachers", "teacher-demo", token || undefined),
      listCollection<DailyClassReport>("dailyReports", token || undefined, 50),
      listCollection<FeeRecord>("feeRecords", token || undefined, 50),
      listCollection<ExamRecord>("exams", token || undefined, 50),
      listCollection<MakeupClassRecord>("makeups", token || undefined, 50),
      listCollection<MonthlyParentReport>("parentReports", token || undefined, 50),
      listCollection<PortalMessageRecord>("portalMessages", token || undefined, 50),
    ]);

    return NextResponse.json({
      success: true,
      readOnlyDemoShowcase: true,
      lastResetAt: demoState.doc?.data?.lastResetAt || new Date().toISOString(),
      demoStudent: sDoc.doc?.data?.isDemo ? stripSecrets(sDoc.doc.data) : null,
      demoTeacher: tDoc.doc?.data?.isDemo ? stripSecrets(tDoc.doc.data) : null,
      dailyReports: repRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((r) => isRecordDemo(r)),
      fees: feeRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((f) => isRecordDemo(f)),
      exams: exRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((e) => isRecordDemo(e)),
      makeups: mkRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((m) => isRecordDemo(m)),
      parentReports: prRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((p) => isRecordDemo(p)),
      portalMessages: msgRes.docs.map((d) => ({ ...d.data, id: d.id })).filter((m) => isRecordDemo(m)),
    });
  } catch {
    return NextResponse.json({ error: "Failed to load demo showcase." }, { status: 500 });
  }
}
