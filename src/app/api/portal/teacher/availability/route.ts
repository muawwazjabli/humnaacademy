import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { updateDocument } from "@/lib/firebase-rest";
import { enforceMustChangePassword, getAuthenticatedTeacher } from "@/lib/portal-auth";
import { TeacherAvailabilitySlot } from "@/types";
import { format24hTo12h } from "@/lib/schedule-utils";

export const dynamic = "force-dynamic";

export async function PUT(req: NextRequest) {
  const teacherAuth = await getAuthenticatedTeacher();
  if (!teacherAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (teacherAuth.isAdminPreview || teacherAuth.isDemoSession) {
    return NextResponse.json(
      { error: "Demo or read-only preview sessions cannot modify teacher availability." },
      { status: 403 }
    );
  }
  const pwBlock = enforceMustChangePassword({ actingRole: "teacher", teacherAuth });
  if (pwBlock) return pwBlock;

  try {
    const body = await req.json();
    const slots: TeacherAvailabilitySlot[] = Array.isArray(body.availabilitySlots) ? body.availabilitySlots : [];
    const timezone: string = body.timezone || teacherAuth.teacher.timezone || "Asia/Karachi";

    const summary =
      slots.length > 0
        ? slots.map((s) => `${s.day} ${format24hTo12h(s.startTime)}-${format24hTo12h(s.endTime)}`).join(", ")
        : teacherAuth.teacher.availability;

    const token = await getAdminAccessToken();
    await updateDocument(
      "teachers",
      teacherAuth.teacher.id,
      {
        availabilitySlots: slots,
        availability: summary,
        timezone,
        updatedAt: new Date().toISOString(),
      },
      token || undefined
    );

    return NextResponse.json({ success: true, availabilitySlots: slots, availability: summary, timezone });
  } catch {
    return NextResponse.json({ error: "Failed to save teacher availability." }, { status: 500 });
  }
}
