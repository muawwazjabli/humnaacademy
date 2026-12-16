import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedStudent, stripSecrets } from "@/lib/portal-auth";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { listCollection } from "@/lib/firebase-rest";
import { ReminderRecord } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const childId = searchParams.get("childId");
    const auth = await getAuthenticatedStudent(childId);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let messages: ReminderRecord[] = [];
    try {
      const token = await getAdminAccessToken();
      const remRes = await listCollection<ReminderRecord>("reminders", token || undefined, 150);
      messages = remRes.docs
        .map((d) => ({ ...d.data, id: d.id }))
        .filter((r) => r.targetType === "student" && r.targetId === auth.student.id)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        .slice(0, 25);
    } catch {
      // ignore optional reminder inbox fetch errors
    }

    return NextResponse.json({
      success: true,
      student: stripSecrets(auth.student),
      siblings: auth.siblings.map((s) => stripSecrets(s)),
      activeChildId: auth.student.id,
      teacher: auth.teacher ? stripSecrets(auth.teacher) : null,
      isAdminPreview: auth.isAdminPreview,
      isDemoSession: auth.isDemoSession,
      messages,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load student profile." }, { status: 500 });
  }
}
