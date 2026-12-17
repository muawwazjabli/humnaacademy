"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { MakeupClassRecord, StudentRecord, TeacherProfile, LeaveRequestRecord } from "@/types";
import {
  WEEKDAY_KEYS,
  detectTeacherScheduleClashes,
  extractStudentSchedule,
  format24hTo12h,
  getDateIsoInTimeZone,
  getHalfHourTimeOptions,
} from "@/lib/schedule-utils";
import { COMMON_TIMEZONES, DEFAULT_ACADEMY_TIMEZONE } from "@/lib/constants";
import {
  CalendarDays,
  AlertTriangle,
  Plus,
  CheckCircle2,
  Loader2,
  X,
  RefreshCw,
} from "lucide-react";

export default function AdminSchedulePage() {
  const { showToast } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [makeups, setMakeups] = useState<MakeupClassRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"teacher" | "student">("teacher");
  const [selectedTeacherId, setSelectedTeacherId] = useState("all");
  const [makeupModalOpen, setMakeupModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [subChoiceByReq, setSubChoiceByReq] = useState<Record<string, string>>({});
  const [rescheduleSlotByReq, setRescheduleSlotByReq] = useState<Record<string, string>>({});
  const [teacherChoiceByReq, setTeacherChoiceByReq] = useState<Record<string, string>>({});

  const [mkForm, setMkForm] = useState({
    studentId: "",
    originalDate: getDateIsoInTimeZone(new Date(), academyTz),
    cancelledBy: "student" as "student" | "teacher" | "admin",
    reason: "",
    makeupDate: "",
    makeupStartTime: "17:00",
    durationMinutes: 30,
    timezone: "Asia/Karachi",
    meetingLink: "",
  });

  const timeOptions = useMemo(() => getHalfHourTimeOptions(), []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, tRes, mRes, lRes] = await Promise.all([
        fetch("/api/admin/resource/students"),
        fetch("/api/admin/resource/teachers"),
        fetch("/api/portal/makeups?role=admin", { cache: "no-store" }),
        fetch("/api/portal/leave-requests?role=admin", { cache: "no-store" }),
      ]);
      const [sData, tData, mData, lData] = await Promise.all([
        sRes.json(),
        tRes.json(),
        mRes.json(),
        lRes.json(),
      ]);
      setStudents(sData.items || []);
      setTeachers(tData.items || []);
      setMakeups(mData.makeups || []);
      setLeaveRequests(lData.requests || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const clashes = useMemo(() => detectTeacherScheduleClashes(students), [students]);

  const activeStudents = useMemo(
    () =>
      students.filter((s) => {
        if (s.status !== "Active") return false;
        if (viewMode === "teacher" && selectedTeacherId !== "all" && s.assignedTeacherId !== selectedTeacherId) {
          return false;
        }
        return true;
      }),
    [students, viewMode, selectedTeacherId]
  );

  const handleCreateMakeup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mkForm.studentId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/portal/makeups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...mkForm, requesterRole: "admin" }),
      });
      if (!res.ok) throw new Error("Failed to save makeup record");
      setMakeupModalOpen(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMakeupStatus = async (id: string, status: MakeupClassRecord["status"]) => {
    await fetch("/api/portal/makeups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, requesterRole: "admin" }),
    });
    await loadAll();
  };

  const handleApproveLeaveWithMakeup = async (reqItem: LeaveRequestRecord, grantMakeup: boolean) => {
    const newStartTime = reqItem.type === "reschedule" ? rescheduleSlotByReq[reqItem.id] || undefined : undefined;
    const newTeacherId = reqItem.type === "teacher_change" ? teacherChoiceByReq[reqItem.id] || undefined : undefined;
    if (reqItem.type === "reschedule" && !newStartTime) {
      showToast("error", "Please pick a new class slot before approving this reschedule.");
      return;
    }
    if (reqItem.type === "teacher_change" && !newTeacherId) {
      showToast("error", "Please select a new teacher before approving this teacher change.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/portal/leave-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reqItem.id, status: "approved", grantMakeup, newStartTime, newTeacherId, requesterRole: "admin" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to approve request.");
      showToast("success", "Request approved and applied.");
      await loadAll();
    } catch (err: any) {
      showToast("error", err?.message || "Could not approve request.");
    } finally {
      setSaving(false);
    }
  };

  const suggestSubstitutesFor = (reqItem: LeaveRequestRecord) => {
    const affectedStudent = students.find((s) => s.id === reqItem.studentId);
    const affectedSched = affectedStudent ? extractStudentSchedule(affectedStudent) : null;
    return teachers.filter((t) => {
      if (t.status !== "published" || t.id === reqItem.teacherId) return false;
      if (!affectedSched) return true;
      // Avoid teachers who already have a student overlapping the affected time slot
      const hasClash = students.some((other) => {
        if (other.assignedTeacherId !== t.id || other.status !== "Active") return false;
        const otherSched = extractStudentSchedule(other);
        const dayOverlap = otherSched.weekdays.some((d) => affectedSched.weekdays.includes(d));
        return dayOverlap && otherSched.startTime === affectedSched.startTime;
      });
      return !hasClash;
    });
  };

  const handleAssignSubstitute = async (reqItem: LeaveRequestRecord) => {
    const subId = subChoiceByReq[reqItem.id] || suggestSubstitutesFor(reqItem)[0]?.id;
    const subTeacher = teachers.find((t) => t.id === subId);
    if (!subTeacher) return;
    setSaving(true);
    try {
      const res = await fetch("/api/portal/leave-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterRole: "admin",
          id: reqItem.id,
          status: "approved",
          grantMakeup: true,
          adminNotes: `Substitute assigned: ${subTeacher.name}`,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to assign substitute.");
      if (reqItem.studentId) {
        await fetch("/api/admin/reminders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType: "student",
            targetId: reqItem.studentId,
            category: "class_reminder",
            title: "Substitute Teacher Confirmed",
            message: `For ${reqItem.date}, ${subTeacher.name} will cover your class at the regular time. Makeup credit has also been logged if needed.`,
            channel: "portal",
          }),
        });
      }
      showToast("success", `Substitute ${subTeacher.name} confirmed.`);
      await loadAll();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to assign substitute.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Weekly Timetable, Clashes & Makeups"
      subtitle="Structured weekly schedule grid by teacher or student with timezone-aware clash detection & makeup credits"
      actions={
        <button
          type="button"
          onClick={() => setMakeupModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold shadow-md"
        >
          <Plus className="w-4 h-4" />
          Cancel / Schedule Makeup
        </button>
      }
    >
      <div className="space-y-6">
        {/* Clash Detector Banner */}
        {clashes.length > 0 ? (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 space-y-2">
            <div className="flex items-center gap-2 text-rose-800 dark:text-rose-300 font-bold text-sm">
              <AlertTriangle className="w-4 h-4" />
              Schedule Clash Alert ({clashes.length} overlapping class{clashes.length > 1 ? "es" : ""} detected)
            </div>
            <ul className="space-y-1 text-xs text-rose-700 dark:text-rose-200">
              {clashes.map((c, idx) => (
                <li key={idx}>
                  <strong>{c.teacherName}</strong> on <strong>{c.day}</strong>: {c.studentA.name} (
                  {format24hTo12h(c.studentA.startTime)}, {c.studentA.durationMinutes}m) overlaps with{" "}
                  {c.studentB.name} ({format24hTo12h(c.studentB.startTime)}, {c.studentB.durationMinutes}m)
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            Zero teacher scheduling overlaps detected across active students.
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0b231b] p-4 rounded-2xl border border-gray-200 dark:border-emerald-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode("teacher")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                viewMode === "teacher" ? "bg-emerald-900 text-white" : "bg-gray-100 dark:bg-emerald-950/50 text-gray-700 dark:text-emerald-200"
              }`}
            >
              By Teacher
            </button>
            <button
              type="button"
              onClick={() => setViewMode("student")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                viewMode === "student" ? "bg-emerald-900 text-white" : "bg-gray-100 dark:bg-emerald-950/50 text-gray-700 dark:text-emerald-200"
              }`}
            >
              By Student
            </button>
          </div>
          {viewMode === "teacher" && (
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d] text-xs font-medium"
            >
              <option value="all">All Teachers ({teachers.length})</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 7-Day Grid */}
        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {WEEKDAY_KEYS.map((day) => {
              const daySlots = activeStudents
                .map((st) => ({ st, sch: extractStudentSchedule(st) }))
                .filter(({ sch }) => sch.weekdays.includes(day))
                .sort((a, b) => a.sch.startTime.localeCompare(b.sch.startTime));

              return (
                <div
                  key={day}
                  className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 p-3 flex flex-col min-h-[220px]"
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100 dark:border-emerald-900/50">
                    <span className="font-bold text-xs text-emerald-900 dark:text-amber-300 flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {day}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {daySlots.length}
                    </span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {daySlots.length === 0 ? (
                      <p className="text-[11px] text-gray-400 italic py-4 text-center">No classes</p>
                    ) : (
                      daySlots.map(({ st, sch }) => (
                        <div
                          key={`${day}-${st.id}`}
                          className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/70 text-[11px] space-y-0.5"
                        >
                          <p className="font-bold text-gray-900 dark:text-white truncate">{st.fullName}</p>
                          <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                            {format24hTo12h(sch.startTime)} ({sch.durationMinutes}m)
                          </p>
                          <p className="text-[10px] text-gray-500 truncate">
                            {viewMode === "teacher" ? (st.assignedTeacherName || "Unassigned") : st.selectedCourse}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pending Absence / Leave Notices */}
        {leaveRequests.filter((l) => l.status === "pending").length > 0 && (
          <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-amber-200 dark:border-amber-800 p-5 space-y-3">
            <h3 className="font-bold text-sm text-amber-900 dark:text-amber-300">
              Pending Absence & Class Cancellation Notices
            </h3>
            <div className="space-y-2">
              {leaveRequests
                .filter((l) => l.status === "pending")
                .map((reqItem) => {
                  const subs = suggestSubstitutesFor(reqItem);
                  return (
                  <div
                    key={reqItem.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 text-xs"
                  >
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">
                        {reqItem.studentName || reqItem.teacherName} • {reqItem.type.toUpperCase()} ({reqItem.date})
                      </p>
                      {reqItem.preferredNewTime && (
                        <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          Requested New Time: {reqItem.preferredNewTime}
                        </p>
                      )}
                      <p className="text-gray-600 dark:text-emerald-200/80">{reqItem.reason}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {reqItem.type === "reschedule" && (
                        <select
                          aria-label={`Select new class slot for ${reqItem.studentName}`}
                          value={rescheduleSlotByReq[reqItem.id] || ""}
                          onChange={(e) => setRescheduleSlotByReq({ ...rescheduleSlotByReq, [reqItem.id]: e.target.value })}
                          className="px-2 py-1.5 rounded-lg border border-amber-300 bg-white dark:bg-[#081d16] text-[11px] font-semibold"
                        >
                          <option value="">-- New Class Slot --</option>
                          {timeOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      )}
                      {reqItem.type === "teacher_change" && (
                        <select
                          aria-label={`Assign new teacher for ${reqItem.studentName}`}
                          value={teacherChoiceByReq[reqItem.id] || ""}
                          onChange={(e) => setTeacherChoiceByReq({ ...teacherChoiceByReq, [reqItem.id]: e.target.value })}
                          className="px-2 py-1.5 rounded-lg border border-amber-300 bg-white dark:bg-[#081d16] text-[11px] font-semibold"
                        >
                          <option value="">-- Assign Teacher --</option>
                          {teachers.filter((t) => !t.isDemo && !t.isPlaceholder && (t.status === "published" || t.published)).map((t) => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      )}
                      {subs.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={subChoiceByReq[reqItem.id] || subs[0].id}
                            onChange={(e) => setSubChoiceByReq({ ...subChoiceByReq, [reqItem.id]: e.target.value })}
                            className="px-2 py-1.5 rounded-lg border border-amber-300 bg-white dark:bg-[#081d16] text-[11px] font-semibold"
                          >
                            {subs.map((st) => (
                              <option key={st.id} value={st.id}>Sub: {st.name}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleAssignSubstitute(reqItem)}
                            className="px-3 py-1.5 rounded-lg bg-blue-700 text-white font-bold"
                          >
                            Assign Sub + Notify Parent
                          </button>
                        </div>
                      )}
                      {(() => {
                        const needsSlot = reqItem.type === "reschedule" && !(rescheduleSlotByReq[reqItem.id] || "");
                        const needsTeacher = reqItem.type === "teacher_change" && !(teacherChoiceByReq[reqItem.id] || "");
                        const approveBlocked = needsSlot || needsTeacher;
                        return (
                          <>
                            <button
                              type="button"
                              disabled={saving || approveBlocked}
                              onClick={() => handleApproveLeaveWithMakeup(reqItem, true)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-900 text-white font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              Approve + Makeup Credit
                            </button>
                            <button
                              type="button"
                              disabled={saving || approveBlocked}
                              onClick={() => handleApproveLeaveWithMakeup(reqItem, false)}
                              className="px-3 py-1.5 rounded-lg border border-gray-300 font-bold disabled:opacity-45 disabled:cursor-not-allowed"
                            >
                              Approve Only
                            </button>
                            {approveBlocked && (
                              <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                {needsSlot ? "Pick a slot to approve" : "Pick a teacher to approve"}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Makeup & Reschedule Ledger */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-emerald-900/50 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-emerald-700" />
                Makeup Class Credits & Rescheduled Sessions
              </h3>
              <p className="text-xs text-gray-500">Track cancelled classes, available makeup credits, and completion status.</p>
            </div>
          </div>
          {makeups.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No makeup or cancelled class records yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-emerald-950/40 text-gray-600 dark:text-emerald-200 text-[11px] uppercase">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Cancelled Date & By</th>
                    <th className="px-4 py-3">Makeup Slot</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                  {makeups.map((mk) => (
                    <tr key={mk.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 dark:text-white">{mk.studentName}</p>
                        <p className="text-[11px] text-gray-500">{mk.teacherName || "Unassigned"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p>{mk.originalDate} ({mk.cancelledBy})</p>
                        <p className="text-[11px] text-gray-500">{mk.reason}</p>
                      </td>
                      <td className="px-4 py-3">
                        {mk.makeupDate ? `${mk.makeupDate} @ ${format24hTo12h(mk.makeupStartTime)}` : "Not yet scheduled"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800">
                          {mk.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        {mk.status !== "completed" && (
                          <button
                            type="button"
                            onClick={() => handleUpdateMakeupStatus(mk.id, "completed")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-900 text-white font-bold text-[11px]"
                          >
                            Mark Completed
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Cancel / Makeup Modal */}
      {makeupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Cancel Class / Schedule Makeup</h3>
              <button type="button" onClick={() => setMakeupModalOpen(false)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateMakeup} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Student *</label>
                <select
                  required
                  value={mkForm.studentId}
                  onChange={(e) => {
                    const st = students.find((s) => s.id === e.target.value);
                    setMkForm({
                      ...mkForm,
                      studentId: e.target.value,
                      timezone: st?.timeZone || mkForm.timezone,
                      meetingLink: st?.meetingLink || "",
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                >
                  <option value="">-- Choose Student --</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} (Makeup Balance: {st.makeupBalance || 0})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Original Class Date *</label>
                  <input
                    type="date"
                    required
                    value={mkForm.originalDate}
                    onChange={(e) => setMkForm({ ...mkForm, originalDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Cancelled By</label>
                  <select
                    value={mkForm.cancelledBy}
                    onChange={(e) => setMkForm({ ...mkForm, cancelledBy: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    <option value="student">Student / Parent</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Academy Admin</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Reason *</label>
                <input
                  type="text"
                  required
                  value={mkForm.reason}
                  onChange={(e) => setMkForm({ ...mkForm, reason: e.target.value })}
                  placeholder="e.g. Family travel or teacher leave"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Makeup Date (optional)</label>
                  <input
                    type="date"
                    value={mkForm.makeupDate}
                    onChange={(e) => setMkForm({ ...mkForm, makeupDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Makeup Time</label>
                  <select
                    value={mkForm.makeupStartTime}
                    onChange={(e) => setMkForm({ ...mkForm, makeupStartTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    {timeOptions.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Timezone</label>
                <select
                  value={mkForm.timezone}
                  onChange={(e) => setMkForm({ ...mkForm, timezone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>{tz.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setMakeupModalOpen(false)} className="px-4 py-2 rounded-xl border font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-emerald-900 text-white font-bold">
                  {saving ? "Saving..." : "Save Makeup Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
