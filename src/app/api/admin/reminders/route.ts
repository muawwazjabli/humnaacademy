import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { deleteDocument, getDocument, listCollection, setDocument } from "@/lib/firebase-rest";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { FeeRecord, ReminderRecord, ReminderType, StudentRecord, TrialRequestRecord, WebsiteSettingsData } from "@/types";
import { extractStudentSchedule, format24hTo12h, resolveEffectiveFeeStatus } from "@/lib/schedule-utils";

export const dynamic = "force-dynamic";

function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime() + days * 86400000);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const token = auth.authToken || (await getAdminAccessToken()) || undefined;
    const [remRes, trialsRes, studentsRes, feesRes, settingsRes] = await Promise.all([
      listCollection<ReminderRecord>("reminders", token, 300),
      listCollection<TrialRequestRecord>("trial_requests", token, 300),
      listCollection<StudentRecord>("students", token, 300),
      listCollection<FeeRecord>("feeRecords", token, 400),
      getDocument<WebsiteSettingsData>("settings", "general", token),
    ]);
    const academyName = (settingsRes.doc?.data?.academyName || "our academy").trim();

    const logged = remRes.docs
      .map((d) => ({ ...d.data, id: d.id }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const tomorrowIso = addDaysIso(now, 1);
    const twoDaysAheadIso = addDaysIso(now, 2);
    const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const todayDayKey = weekdayNames[now.getDay()];

    const dueQueue: Omit<ReminderRecord, "id" | "status" | "createdAt">[] = [];

    // 1. Trial reminders: 1 day before & 1 hour / same day
    for (const d of trialsRes.docs) {
      const tr = { ...d.data, id: d.id };
      if (!tr.trialDate || tr.status === "Cancelled" || tr.status === "Not Interested" || tr.status === "Enrolled") continue;
      if (tr.trialDate === tomorrowIso) {
        dueQueue.push({
          targetType: "trial",
          targetId: tr.id,
          targetName: tr.fullName,
          whatsappNumber: tr.whatsappNumber,
          email: tr.email,
          reminderType: "trial_1d",
          channel: "whatsapp",
          title: `Trial Reminder (1 Day Before) — ${tr.fullName}`,
          message: `Assalamu Alaikum ${tr.parentName || tr.fullName}, gentle reminder that your Free Trial Quran Class with ${academyName} is scheduled for tomorrow (${tr.trialDate}) at ${tr.trialTime || tr.preferredTime}${tr.assignedTeacherName ? ` with ${tr.assignedTeacherName}` : ""}.${tr.meetingLink ? ` Join Link: ${tr.meetingLink}` : ""}`,
          scheduledFor: tr.trialDate,
        });
      }
      if (tr.trialDate === todayIso) {
        dueQueue.push({
          targetType: "trial",
          targetId: tr.id,
          targetName: tr.fullName,
          whatsappNumber: tr.whatsappNumber,
          email: tr.email,
          reminderType: "trial_1h",
          channel: "whatsapp",
          title: `Trial Reminder (Today / 1 Hour Before) — ${tr.fullName}`,
          message: `Assalamu Alaikum ${tr.parentName || tr.fullName}, your Free Trial Quran Class is scheduled today at ${tr.trialTime || tr.preferredTime}. Please join 5 minutes early.${tr.meetingLink ? ` Classroom Link: ${tr.meetingLink}` : ""}`,
          scheduledFor: tr.trialDate,
        });
      }
    }

    // 2. Class reminders for students scheduled today
    for (const d of studentsRes.docs) {
      const st = { ...d.data, id: d.id };
      if (st.status !== "Active") continue;
      const sch = extractStudentSchedule(st);
      if (sch.weekdays.includes(todayDayKey)) {
        dueQueue.push({
          targetType: "student",
          targetId: st.id,
          targetName: st.fullName,
          whatsappNumber: st.whatsappNumber,
          email: st.email,
          reminderType: "class_upcoming",
          channel: "in_app",
          title: `Today's Class Reminder — ${st.fullName}`,
          message: `Assalamu Alaikum ${st.parentName || st.fullName}, reminder that ${st.fullName}'s ${st.selectedCourse} class is today at ${format24hTo12h(sch.startTime)} (${sch.timezone}).${st.meetingLink ? ` Classroom Link: ${st.meetingLink}` : ""}`,
          scheduledFor: todayIso,
        });
      }
    }

    // 3. Fee reminders: 2 days before due date OR overdue
    for (const d of feesRes.docs) {
      const fee = { ...d.data, id: d.id };
      const effectiveStatus = resolveEffectiveFeeStatus(fee);
      const student = studentsRes.docs.find((s) => s.id === fee.studentId)?.data;
      if (effectiveStatus === "due" && fee.dueDate === twoDaysAheadIso) {
        dueQueue.push({
          targetType: "student",
          targetId: fee.studentId,
          targetName: fee.studentName,
          whatsappNumber: student?.whatsappNumber || "",
          email: student?.email || "",
          reminderType: "fee_2d",
          channel: "whatsapp",
          title: `Fee Due in 2 Days — ${fee.studentName}`,
          message: `Assalamu Alaikum ${student?.parentName || fee.studentName}, your monthly Quran Academy fee (${fee.currency} ${fee.netAmount ?? fee.amount}) for ${fee.month} is due on ${fee.dueDate}. Thank you!`,
          scheduledFor: fee.dueDate,
        });
      } else if (effectiveStatus === "overdue") {
        dueQueue.push({
          targetType: "student",
          targetId: fee.studentId,
          targetName: fee.studentName,
          whatsappNumber: student?.whatsappNumber || "",
          email: student?.email || "",
          reminderType: "fee_overdue",
          channel: "whatsapp",
          title: `Overdue Fee Reminder — ${fee.studentName}`,
          message: `Assalamu Alaikum ${student?.parentName || fee.studentName}, gentle reminder that the fee invoice (${fee.currency} ${fee.netAmount ?? fee.amount}) for ${fee.month} (due ${fee.dueDate || "recently"}) is pending. Please share payment confirmation at your convenience.`,
          scheduledFor: fee.dueDate || todayIso,
        });
      }
    }

    return NextResponse.json({
      success: true,
      dueQueue,
      reminders: logged,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load reminders." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const {
      targetType = "student",
      targetId,
      targetName = "",
      whatsappNumber = "",
      email = "",
      reminderType = "manual" as ReminderType,
      channel = "in_app",
      title,
      message,
      scheduledFor = "",
      sendInAppNotification = true,
    } = body;

    if (!targetId || !message) {
      return NextResponse.json({ error: "Target and reminder message are required." }, { status: 400 });
    }

    const token = auth.authToken || (await getAdminAccessToken()) || undefined;
    const now = new Date().toISOString();
    const id = `rem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const record: ReminderRecord = {
      id,
      targetType,
      targetId,
      targetName,
      whatsappNumber,
      email,
      reminderType,
      channel,
      title: title || "Academy Reminder",
      message,
      scheduledFor,
      status: "sent",
      sentAt: now,
      createdAt: now,
    };

    await setDocument("reminders", record as any, id, token);

    if (sendInAppNotification) {
      const notifId = `notif-rem-${id}`;
      await setDocument(
        "notifications",
        {
          id: notifId,
          type: reminderType.startsWith("trial") ? "trial_booking" : "system",
          title: record.title,
          message: record.message,
          studentId: targetType === "student" ? targetId : undefined,
          read: false,
          createdAt: now,
        },
        notifId,
        token
      );
    }

    await logAdminActivity(token || "", auth.admin, "create", "reminders", `Dispatched ${reminderType} reminder to ${targetName}`, id);

    const cleanPhone = (whatsappNumber || "").replace(/\D/g, "");
    const whatsappUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`
      : null;

    return NextResponse.json({ success: true, reminder: record, whatsappUrl });
  } catch {
    return NextResponse.json({ error: "Failed to log reminder." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  const token = auth.authToken || (await getAdminAccessToken()) || undefined;
  await deleteDocument("reminders", id, token);
  return NextResponse.json({ success: true });
}
