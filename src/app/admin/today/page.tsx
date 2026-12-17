"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { usePublicData } from "@/components/PublicDataContext";
import {
  CalendarCheck,
  Clock,
  Receipt,
  AlertTriangle,
  MessageCircle,
  Loader2,
  RefreshCw,
  Video,
  UserCheck,
} from "lucide-react";
import { DEFAULT_ACADEMY_TIMEZONE } from "@/lib/constants";
import { DailyClassReport, FeeRecord, LeaveRequestRecord, StudentRecord, TeacherProfile, TrialRequestRecord } from "@/types";
import {
  extractStudentSchedule,
  format24hTo12h,
  getDateIsoInTimeZone,
  getHalfHourTimeOptions,
  getWeekdayInTimeZone,
} from "@/lib/schedule-utils";

export default function AdminTodayPage() {
  const { showToast } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const timeOptions = useMemo(() => getHalfHourTimeOptions(), []);
  const [loading, setLoading] = useState(true);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [resetDemoModalOpen, setResetDemoModalOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [trials, setTrials] = useState<TrialRequestRecord[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [reports, setReports] = useState<DailyClassReport[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [rescheduleTimeById, setRescheduleTimeById] = useState<Record<string, string>>({});
  const [teacherChoiceById, setTeacherChoiceById] = useState<Record<string, string>>({});
  const [updatingReqId, setUpdatingReqId] = useState<string | null>(null);

  const loadToday = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tchRes, tRes, fRes, rRes, lRes] = await Promise.all([
        fetch("/api/admin/resource/students", { cache: "no-store" }),
        fetch("/api/admin/resource/teachers", { cache: "no-store" }),
        fetch("/api/admin/resource/trial-requests", { cache: "no-store" }),
        fetch("/api/portal/fees?role=admin", { cache: "no-store" }),
        fetch("/api/portal/daily-reports?role=admin", { cache: "no-store" }),
        fetch("/api/portal/leave-requests?role=admin", { cache: "no-store" }),
      ]);
      if (sRes.ok) setStudents((await sRes.json()).items || []);
      if (tchRes.ok) setTeachers((await tchRes.json()).items || []);
      if (tRes.ok) setTrials((await tRes.json()).items || []);
      if (fRes.ok) setFees((await fRes.json()).fees || []);
      if (rRes.ok) setReports((await rRes.json()).reports || []);
      if (lRes.ok) setLeaveRequests((await lRes.json()).requests || []);
    } catch {
      showToast("error", "Could not load today's operations desk.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  const todayIso = getDateIsoInTimeZone(new Date(), academyTz);
  const todayWeekday = getWeekdayInTimeZone(new Date(), academyTz);
  const todayDayNum = Number(todayIso.slice(8, 10)) || new Date().getDate();
  const pendingLeaves = useMemo(
    () => leaveRequests.filter((r) => r.status === "pending"),
    [leaveRequests]
  );

  const handleLeaveAction = async (
    reqItem: LeaveRequestRecord,
    status: "approved" | "declined"
  ) => {
    const newStartTime =
      status === "approved" && reqItem.type === "reschedule"
        ? rescheduleTimeById[reqItem.id] || ""
        : "";
    const newTeacherId =
      status === "approved" && reqItem.type === "teacher_change"
        ? teacherChoiceById[reqItem.id] || ""
        : "";

    if (status === "approved" && reqItem.type === "reschedule" && !newStartTime) {
      showToast("error", "Please select a new class slot before approving a reschedule request.");
      return;
    }
    if (status === "approved" && reqItem.type === "teacher_change" && !newTeacherId) {
      showToast("error", "Please select a new teacher before approving a teacher-change request.");
      return;
    }

    setUpdatingReqId(reqItem.id);
    try {
      const res = await fetch("/api/portal/leave-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterRole: "admin",
          id: reqItem.id,
          status,
          grantMakeup:
            status === "approved" &&
            reqItem.type !== "reschedule" &&
            reqItem.type !== "teacher_change",
          newStartTime: newStartTime || undefined,
          newTeacherId: newTeacherId || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Update failed");
      showToast("success", `Request ${status}.`);
      await loadToday();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to update request.");
    } finally {
      setUpdatingReqId(null);
    }
  };

  const classesToday = useMemo(
    () =>
      students
        .filter((s) => s.status === "Active" && extractStudentSchedule(s).weekdays.includes(todayWeekday))
        .sort((a, b) => extractStudentSchedule(a).startTime.localeCompare(extractStudentSchedule(b).startTime)),
    [students, todayWeekday]
  );

  const trialsToday = useMemo(
    () =>
      trials.filter(
        (t) =>
          (t.trialDate === todayIso && ["Scheduled", "Contacted"].includes(t.status)) ||
          (t.status === "New" && (t.createdAt || "").startsWith(todayIso))
      ),
    [trials, todayIso]
  );

  const feesDueToday = useMemo(
    () =>
      fees.filter(
        (f) =>
          f.status !== "paid" &&
          f.status !== "waived" &&
          (f.dueDate === todayIso || f.dueDay === todayDayNum || f.status === "overdue")
      ),
    [fees, todayIso, todayDayNum]
  );

  const missedAbsentAlerts = useMemo(() => {
    const absReports = reports.filter((r) => r.attendance === "Absent");
    const latestByStudent = new Map<string, DailyClassReport>();
    for (const r of absReports) {
      const prev = latestByStudent.get(r.studentId);
      if (!prev || (r.date || "") > (prev.date || "")) {
        latestByStudent.set(r.studentId, r);
      }
    }
    return Array.from(latestByStudent.values())
      .map((rep) => ({
        report: rep,
        student: students.find((s) => s.id === rep.studentId),
      }))
      .filter((x) => Boolean(x.student));
  }, [reports, students]);

  const atRiskStudents = useMemo(() => {
    return students
      .filter((s) => s.status === "Active")
      .map((s) => {
        const stReports = reports.filter((r) => r.studentId === s.id);
        const absences = stReports.filter((r) => r.attendance === "Absent").length;
        const lowRatings = stReports.filter((r) => Number(r.rating || 5) <= 3).length;
        const overdueFee = fees.find((f) => f.studentId === s.id && f.status === "overdue");
        const reasons: string[] = [];
        if (absences >= 2) reasons.push(`${absences} absences logged`);
        if (overdueFee) reasons.push(`Overdue fee (${overdueFee.currency} ${overdueFee.netAmount ?? overdueFee.amount})`);
        if (lowRatings >= 2) reasons.push(`${lowRatings} low-rating sessions`);
        return { student: s, reasons };
      })
      .filter((item) => item.reasons.length > 0);
  }, [students, reports, fees]);

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      const res = await fetch("/api/admin/demo-reset", { method: "POST" });
      if (!res.ok) throw new Error("Failed");
      showToast("success", "Demo Showcase dataset reset cleanly.");
      setResetDemoModalOpen(false);
      await loadToday();
    } catch {
      showToast("error", "Could not reset demo dataset.");
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <AdminShell
      title={`Today's Operations Desk (${todayWeekday}, ${todayIso})`}
      subtitle="Live daily overview: scheduled classes, today's trials, due/overdue fees, and at-risk learner alerts."
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setResetDemoModalOpen(true)}
            disabled={resettingDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resettingDemo ? "animate-spin" : ""}`} />
            <span>Reset Demo Data</span>
          </button>
          <button
            type="button"
            onClick={loadToday}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-deep text-white text-xs font-bold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="py-16 text-center text-xs text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-emerald" />
          Loading today&apos;s operations...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
              <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-emerald" /> Classes Today
              </p>
              <p className="text-2xl font-extrabold mt-1">{classesToday.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
              <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                <CalendarCheck className="w-3.5 h-3.5 text-blue-600" /> Trials Today
              </p>
              <p className="text-2xl font-extrabold mt-1">{trialsToday.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
              <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-amber-600" /> Fees Due / Overdue
              </p>
              <p className="text-2xl font-extrabold mt-1">{feesDueToday.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <p className="text-[11px] font-bold uppercase text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> At-Risk Learners
              </p>
              <p className="text-2xl font-extrabold mt-1 text-rose-800 dark:text-rose-200">{atRiskStudents.length}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Classes Today */}
            <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base font-bold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-emerald" /> Classes Scheduled Today ({todayWeekday})
                </h2>
                <Link href="/admin/schedule" className="text-xs font-bold text-brand-emerald hover:underline">
                  Full Timetable →
                </Link>
              </div>
              {classesToday.length === 0 ? (
                <p className="text-xs text-gray-500 py-6 text-center">No active student classes scheduled for {todayWeekday}.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {classesToday.map((s) => {
                    const sch = extractStudentSchedule(s);
                    return (
                      <div key={s.id} className="p-3 rounded-xl bg-gray-50 dark:bg-[#081d16] flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white">{s.fullName}</p>
                          <p className="text-[11px] text-gray-500">
                            {format24hTo12h(sch.startTime)} ({sch.timezone}) • Teacher: {s.assignedTeacherName || "Unassigned"}
                          </p>
                        </div>
                        {s.meetingLink && (
                          <a href={s.meetingLink} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-brand-deep text-white font-bold inline-flex items-center gap-1">
                            <Video className="w-3 h-3" /> Link
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* At-Risk List with 1-Click WhatsApp */}
            <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base font-bold text-rose-800 dark:text-rose-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> At-Risk Student Follow-Ups
                </h2>
                <Link href="/admin/students" className="text-xs font-bold text-rose-700 hover:underline">
                  Students →
                </Link>
              </div>
              {atRiskStudents.length === 0 && missedAbsentAlerts.length === 0 ? (
                <p className="text-xs text-gray-500 py-6 text-center">No at-risk or missed-class flags today (good attendance &amp; fees up to date).</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {missedAbsentAlerts.map(({ report, student }) => {
                    if (!student) return null;
                    const waNum = String(student.whatsappNumber || "").replace(/\D/g, "");
                    const msg = `Assalamu Alaikum ${student.parentName || student.fullName}, we noticed ${student.fullName} missed the scheduled class on ${report.date}. Let us know if everything is alright or if you would like a makeup slot.`;
                    return (
                      <div key={`abs-${report.id}`} className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white">{student.fullName} — Absent ({report.date})</p>
                          <p className="text-[11px] text-amber-800 dark:text-amber-300">Missed class alert</p>
                        </div>
                        {waNum && (
                          <a
                            href={`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#25D366] text-white font-bold inline-flex items-center gap-1 shrink-0"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Alert Parent
                          </a>
                        )}
                      </div>
                    );
                  })}
                  {atRiskStudents.map(({ student, reasons }) => {
                    const msg = `Assalamu Alaikum ${student.parentName || student.fullName}, checking in regarding ${student.fullName} (${reasons.join(", ")}). Please let us know how we can support your routine.`;
                    return (
                      <div key={student.id} className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-gray-900 dark:text-white">{student.fullName}</p>
                          <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">{reasons.join(" • ")}</p>
                        </div>
                        <a
                          href={`https://wa.me/${String(student.whatsappNumber || "").replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#25D366] text-white font-bold inline-flex items-center gap-1 shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Follow Up
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Trials Today */}
            <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base font-bold flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-blue-600" /> Trials Today / New Today
                </h2>
                <Link href="/admin/trial-requests" className="text-xs font-bold text-blue-600 hover:underline">
                  Trial Pipeline →
                </Link>
              </div>
              {trialsToday.length === 0 ? (
                <p className="text-xs text-gray-500 py-6 text-center">No trial sessions scheduled for today.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {trialsToday.map((tr) => (
                    <div key={tr.id} className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{tr.fullName} ({tr.status})</p>
                        <p className="text-[11px] text-gray-500">
                          {tr.preferredCourse} • {tr.trialTime || tr.preferredTime} • {tr.assignedTeacherName || "Assign Teacher"}
                        </p>
                      </div>
                      <Link href={`/admin/trial-requests?view=${tr.id}`} className="px-3 py-1 rounded-lg bg-blue-700 text-white font-bold">
                        Open
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Fees Due / Overdue Today */}
            <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-base font-bold flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" /> Tuition Invoices Due / Overdue
                </h2>
                <Link href="/admin/fees" className="text-xs font-bold text-amber-700 hover:underline">
                  Fee Ledger →
                </Link>
              </div>
              {feesDueToday.length === 0 ? (
                <p className="text-xs text-gray-500 py-6 text-center">No tuition invoices due or overdue today.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {feesDueToday.slice(0, 8).map((f) => {
                    const st = students.find((s) => s.id === f.studentId);
                    const wa = st?.whatsappNumber ? String(st.whatsappNumber).replace(/\D/g, "") : "";
                    const msg = `Assalamu Alaikum, gentle fee reminder for ${f.studentName}'s ${f.month} tuition (${f.currency} ${f.netAmount ?? f.amount}). JazakAllah Khair.`;
                    return (
                      <div key={f.id} className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold">{f.studentName} — {f.currency} {f.netAmount ?? f.amount}</p>
                          <p className="text-[11px] uppercase font-bold text-amber-700">{f.status} • {f.month}</p>
                        </div>
                        {wa && (
                          <a
                            href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1 rounded-lg bg-[#25D366] text-white font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3 h-3" /> Remind
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Pending Student/Teacher Leave, Reschedule & Teacher-Change Requests */}
          <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-brand-emerald" />
                <span>Pending Reschedule, Absence &amp; Teacher-Change Requests ({pendingLeaves.length})</span>
              </h2>
              <Link href="/admin/schedule" className="text-xs font-bold text-brand-emerald hover:underline">
                Timetable &amp; Makeups →
              </Link>
            </div>
            {pendingLeaves.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">
                No pending reschedule or absence requests right now.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {pendingLeaves.map((reqItem) => {
                  const activeTeachers = teachers.filter((t) => !t.isDemo && !t.isPlaceholder && (t.status === "published" || t.published));
                  const slotVal = rescheduleTimeById[reqItem.id] || "";
                  const teacherVal = teacherChoiceById[reqItem.id] || "";
                  return (
                    <div
                      key={reqItem.id}
                      className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-gray-900 dark:text-white">
                          {reqItem.studentName || reqItem.teacherName || "Student"} •{" "}
                          <span className="uppercase text-brand-emerald dark:text-brand-gold">
                            {reqItem.type.replace("_", " ")}
                          </span>{" "}
                          ({reqItem.date})
                        </p>
                        {reqItem.preferredNewTime && (
                          <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                            Requested Time: {reqItem.preferredNewTime}
                          </p>
                        )}
                        <p className="text-gray-600 dark:text-emerald-200/80">{reqItem.reason}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {reqItem.type === "reschedule" && (
                          <select
                            aria-label={`Select new class time for ${reqItem.studentName}`}
                            value={slotVal}
                            onChange={(e) => setRescheduleTimeById((p) => ({ ...p, [reqItem.id]: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white dark:bg-[#081d16] text-xs font-semibold"
                          >
                            <option value="">-- Pick New Slot Time --</option>
                            {timeOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        )}
                        {reqItem.type === "teacher_change" && activeTeachers.length > 0 && (
                          <select
                            aria-label={`Select new teacher for ${reqItem.studentName}`}
                            value={teacherVal}
                            onChange={(e) => setTeacherChoiceById((p) => ({ ...p, [reqItem.id]: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white dark:bg-[#081d16] text-xs font-semibold"
                          >
                            <option value="">-- Assign New Teacher --</option>
                            {activeTeachers.map((tch) => (
                              <option key={tch.id} value={tch.id}>{tch.name}</option>
                            ))}
                          </select>
                        )}
                        {(() => {
                          const needsSlot = reqItem.type === "reschedule" && !slotVal;
                          const needsTeacher = reqItem.type === "teacher_change" && !teacherVal;
                          const approveBlocked = needsSlot || needsTeacher;
                          return (
                            <>
                              <button
                                type="button"
                                disabled={updatingReqId === reqItem.id || approveBlocked}
                                onClick={() => handleLeaveAction(reqItem, "approved")}
                                title={
                                  needsSlot
                                    ? "Pick a new slot time first"
                                    : needsTeacher
                                    ? "Assign a new teacher first"
                                    : undefined
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                              >
                                {reqItem.type === "reschedule" || reqItem.type === "teacher_change"
                                  ? "Approve & Apply"
                                  : "Approve"}
                              </button>
                              {approveBlocked && (
                                <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                  {needsSlot ? "Pick a slot to approve" : "Pick a teacher to approve"}
                                </span>
                              )}
                            </>
                          );
                        })()}
                        <button
                          type="button"
                          disabled={updatingReqId === reqItem.id}
                          onClick={() => handleLeaveAction(reqItem, "declined")}
                          className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-emerald-700 font-bold hover:bg-gray-100"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={resetDemoModalOpen}
        onCancel={() => setResetDemoModalOpen(false)}
        onConfirm={handleResetDemo}
        loading={resettingDemo}
        title="Reset Demo Showcase Data?"
        message="This will reset the isolated Demo Student, Demo Teacher, sample diary entries, invoices, and exam records back to their default showcase seed state. Real students and fees are untouched."
        confirmLabel="Reset Demo Data"
      />
    </AdminShell>
  );
}
