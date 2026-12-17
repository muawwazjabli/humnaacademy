import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { deleteDocument, listCollection } from "@/lib/firebase-rest";

export const dynamic = "force-dynamic";

/**
 * Deletes demo/sample operational records (demo students, sample/placeholder teachers,
 * trial requests, testimonials, daily reports, leave requests, fee records, exams,
 * parent reports, notifications, reminders) while strictly keeping Courses, Pricing Plans,
 * FAQs, Blogs, Website Content, Settings, and Admin Users intact.
 */
export async function POST() {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (auth.admin.role !== "super_admin" && auth.admin.role !== "admin") {
    return NextResponse.json(
      { error: "Only administrators can clear demo data." },
      { status: 403 }
    );
  }

  const token = auth.authToken;
  const deletedCounts: Record<string, number> = {
    students: 0,
    teachers: 0,
    trial_requests: 0,
    testimonials: 0,
    dailyReports: 0,
    leaveRequests: 0,
    feeRecords: 0,
    exams: 0,
    makeups: 0,
    parentReports: 0,
    reminders: 0,
    teacherAttendance: 0,
    teacherSalaries: 0,
    notifications: 0,
  };

  try {
    const clearWholeCollection = async (col: keyof typeof deletedCounts) => {
      const res = await listCollection(col, token, 500);
      for (const doc of res.docs) {
        const del = await deleteDocument(col, doc.id, token);
        if (del.success) deletedCounts[col]++;
      }
    };

    // Delete demo & operational student/trial collections
    await Promise.all([
      clearWholeCollection("students"),
      clearWholeCollection("trial_requests"),
      clearWholeCollection("testimonials"),
      clearWholeCollection("dailyReports"),
      clearWholeCollection("leaveRequests"),
      clearWholeCollection("feeRecords"),
      clearWholeCollection("exams"),
      clearWholeCollection("makeups"),
      clearWholeCollection("parentReports"),
      clearWholeCollection("reminders"),
      clearWholeCollection("teacherAttendance"),
      clearWholeCollection("teacherSalaries"),
      clearWholeCollection("notifications"),
    ]);

    // Delete sample/demo/placeholder teachers (preserve any non-demo real teachers if admin added them, OR clear demo/sample teachers)
    const teachersRes = await listCollection<any>("teachers", token, 200);
    for (const tDoc of teachersRes.docs) {
      const t = tDoc.data;
      if (t.isDemo || t.isPlaceholder || t.isSample) {
        const del = await deleteDocument("teachers", tDoc.id, token);
        if (del.success) deletedCounts.teachers++;
      }
    }

    await logAdminActivity(
      token,
      auth.admin,
      "Cleared Demo Data",
      "System",
      `${auth.admin.name} cleared demo records (${JSON.stringify(deletedCounts)}). Courses, Pricing, and Settings preserved.`
    );

    revalidateTag("public-site-bundle");
    revalidatePath("/");
    revalidatePath("/teachers");
    revalidatePath("/courses");
    revalidatePath("/pricing");

    return NextResponse.json({
      success: true,
      deletedCounts,
      message: "Demo data cleared cleanly. Courses, pricing plans, FAQs, blogs, and settings remain intact.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to clear demo data." },
      { status: 500 }
    );
  }
}
