"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Plus, Edit3, Trash2, Eye, EyeOff, X, Loader2, ShieldAlert, Key, Copy, Check, Users, Send, ExternalLink, ShieldCheck, Calendar, DollarSign, MessageCircle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { PaginationBar } from "@/components/PaginationBar";
import { Course, StudentRecord, TeacherAttendanceRecord, TeacherAvailabilitySlot, TeacherProfile, TeacherSalaryRecord } from "@/types";
import { COMMON_TIMEZONES, DEFAULT_ACADEMY_TIMEZONE, PAYMENT_METHODS } from "@/lib/constants";
import { WEEKDAY_KEYS, format24hTo12h, getDateIsoInTimeZone, getHalfHourTimeOptions, getMonthIsoInTimeZone } from "@/lib/schedule-utils";

const TIME_SLOTS = getHalfHourTimeOptions();

const EMPTY_TEACHER: Partial<TeacherProfile> = {
  name: "",
  englishName: "",
  urduName: "",
  gender: "Male",
  title: "Quran & Tajweed Instructor",
  photoUrl: "",
  photoConsent: false,
  introMediaUrl: "",
  bio: "",
  qualifications: [],
  experienceYears: "",
  specialization: [],
  languages: ["English", "Urdu"],
  availability: "Mon–Fri 04:00 PM – 10:00 PM",
  availabilitySlots: [
    { day: "Mon", startTime: "16:00", endTime: "22:00" },
    { day: "Wed", startTime: "16:00", endTime: "22:00" },
    { day: "Fri", startTime: "16:00", endTime: "22:00" },
  ],
  timezone: "Asia/Karachi",
  assignedCourses: [],
  isPlaceholder: false,
  status: "published",
  perClassRate: 500,
  salaryCurrency: "PKR",
  displayOrder: 1,
  portalUsername: "",
  phone: "",
  email: "",
};

export default function AdminTeachersPage() {
  const { showToast, globalSearch } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<TeacherAttendanceRecord[]>([]);
  const [salaryLogs, setSalaryLogs] = useState<TeacherSalaryRecord[]>([]);
  const [activeTab, setActiveTab] = useState<"roster" | "attendance" | "salary">("roster");
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const [loading, setLoading] = useState(true);

  const [attForm, setAttForm] = useState({
    teacherId: "",
    date: getDateIsoInTimeZone(new Date(), academyTz),
    classesScheduled: 4,
    classesTaught: 4,
    cancelledClasses: 0,
    status: "Present" as TeacherAttendanceRecord["status"],
    notes: "",
  });

  const [salForm, setSalForm] = useState({
    teacherId: "",
    month: getMonthIsoInTimeZone(new Date(), academyTz),
    baseAmount: 40000,
    bonusAmount: 0,
    deductions: 0,
    currency: "PKR",
    classesCount: 40,
    status: "pending" as "pending" | "paid",
    paymentMethod: "Bank Transfer",
    notes: "",
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Partial<TeacherProfile>>(EMPTY_TEACHER);
  const [saving, setSaving] = useState(false);

  const [issuingResetId, setIssuingResetId] = useState<string | null>(null);
  const [generatedTempCreds, setGeneratedTempCreds] = useState<{
    tempPassword: string;
    expiresAt: string;
    whatsappUrl: string;
    portalUsername: string;
  } | null>(null);
  const [copiedResetLink, setCopiedResetLink] = useState(false);

  const persistTeacherRecord = async (): Promise<TeacherProfile | null> => {
    const displayName = (form.englishName || form.name || "").trim();
    if (!displayName) {
      showToast("error", "Teacher full name is required.");
      return null;
    }

    const cleanUsername = String(form.portalUsername || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
    const cleanEmail = String(form.email || "").trim().toLowerCase();

    const slots = form.availabilitySlots || [];
    const summary =
      slots.length > 0
        ? slots.map((s) => `${s.day} ${format24hTo12h(s.startTime)}-${format24hTo12h(s.endTime)}`).join(", ")
        : form.availability;
    const safeTeacherForm = { ...form } as Record<string, any>;
    delete safeTeacherForm.hasPortalAccount;
    delete safeTeacherForm.mustChangePassword;
    delete safeTeacherForm.tempPasswordExpiresAt;
    delete safeTeacherForm.authUid;
    delete safeTeacherForm.authEmail;
    delete safeTeacherForm.sessionVersion;
    if (cleanUsername) {
      safeTeacherForm.portalUsername = cleanUsername;
    } else if (!isNew || form.hasPortalAccount) {
      delete safeTeacherForm.portalUsername;
    }
    if (cleanEmail) {
      safeTeacherForm.email = cleanEmail;
    }
    const payload = {
      ...safeTeacherForm,
      name: displayName,
      englishName: displayName,
      availability: summary,
      isPlaceholder: false, // Verified real teacher added by admin
    };
    const res = await fetch("/api/admin/resource/teachers", {
      method: isNew || !form.id ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to save teacher profile.");
    const resolvedId = json.item?.id || json.id || form.id || "";
    const saved = { ...(json.item || form), id: resolvedId } as TeacherProfile;
    setIsNew(false);
    setForm((prev) => ({
      ...prev,
      ...saved,
      id: resolvedId,
      portalUsername: saved.portalUsername || prev.portalUsername || cleanUsername || "",
      email: saved.email ?? prev.email ?? cleanEmail,
    }));
    return saved;
  };

  const issueTeacherPasswordReset = async (
    teacherId?: string,
    portalUsername?: string,
    email?: string,
    options?: { saveModalFirst?: boolean }
  ) => {
    const workingId = teacherId || form.id || "";
    setIssuingResetId(workingId || "saving-new");
    setGeneratedTempCreds(null);
    try {
      let targetId = workingId;
      let targetHasAccount = Boolean((teachers.find((t) => t.id === targetId) || form)?.hasPortalAccount);
      let targetUsername = portalUsername;
      let targetEmail = email;

      if (options?.saveModalFirst || !targetId) {
        const saved = await persistTeacherRecord();
        if (!saved?.id) {
          setIssuingResetId(null);
          return;
        }
        targetId = saved.id;
        targetHasAccount = Boolean(saved.hasPortalAccount ?? form.hasPortalAccount);
        targetUsername = saved.portalUsername || form.portalUsername || targetUsername;
        targetEmail = saved.email || saved.authEmail || form.email || targetEmail;
      }

      const res = await fetch("/api/admin/portal-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: targetHasAccount ? "reset" : "admit",
          role: "teacher",
          recordId: targetId,
          portalUsername: targetUsername,
          portalEmail: targetEmail,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate temporary password.");

      const syncedUsername = json.portalUsername || targetUsername || "";
      const syncedAuthEmail = json.authEmail || targetEmail || "";
      setForm((prev) => ({
        ...prev,
        id: targetId,
        portalUsername: syncedUsername,
        authEmail: syncedAuthEmail,
        hasPortalAccount: true,
        mustChangePassword: true,
        sessionVersion: json.sessionVersion ?? prev.sessionVersion,
      }));
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === targetId
            ? {
                ...t,
                portalUsername: syncedUsername,
                authEmail: syncedAuthEmail,
                hasPortalAccount: true,
                mustChangePassword: true,
                sessionVersion: json.sessionVersion ?? t.sessionVersion,
              }
            : t
        )
      );
      if (json.tempPassword) {
        setGeneratedTempCreds({
          tempPassword: json.tempPassword,
          expiresAt: json.expiresAt || "",
          whatsappUrl: json.whatsappUrl || "",
          portalUsername: syncedUsername,
        });
      }
      showToast("success", json.message || "One-time temporary password issued.");
      await loadData();
    } catch (err: any) {
      showToast("error", err?.message || "Could not issue temporary password.");
    } finally {
      setIssuingResetId(null);
    }
  };

  const openTeacherPreview = async (teacherId: string) => {
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "teacher", id: teacherId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Preview failed");
      window.open(json.redirectUrl, "_blank");
    } catch (err: any) {
      showToast("error", err?.message || "Could not launch preview.");
    }
  };

  const [deleteTarget, setDeleteTarget] = useState<TeacherProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, cRes, sRes, opsRes] = await Promise.all([
        fetch("/api/admin/resource/teachers", { cache: "no-store" }),
        fetch("/api/admin/resource/courses", { cache: "no-store" }),
        fetch("/api/admin/resource/students", { cache: "no-store" }),
        fetch("/api/admin/teacher-ops", { cache: "no-store" }),
      ]);
      if (tRes.ok) {
        const j = await tRes.json();
        setTeachers(j.items || []);
      }
      if (cRes.ok) {
        const j = await cRes.json();
        setCourses(j.items || []);
      }
      if (sRes.ok) {
        const j = await sRes.json();
        setStudents(j.items || []);
      }
      if (opsRes.ok) {
        const oj = await opsRes.json();
        setAttendanceLogs(oj.attendance || []);
        setSalaryLogs(oj.salaries || []);
      }
    } catch {
      showToast("error", "Could not load teacher roster.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const studentsByTeacher = useMemo(() => {
    const map: Record<string, StudentRecord[]> = {};
    for (const s of students) {
      if (!s.assignedTeacherId) continue;
      if (!map[s.assignedTeacherId]) map[s.assignedTeacherId] = [];
      map[s.assignedTeacherId].push(s);
    }
    return map;
  }, [students]);

  const handleLogAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = teachers.find((x) => x.id === attForm.teacherId);
    if (!t) return;
    const res = await fetch("/api/admin/teacher-ops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "attendance", ...attForm, teacherName: t.name }),
    });
    if (res.ok) {
      showToast("success", "Teacher attendance recorded.");
      await loadData();
    }
  };

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = teachers.find((x) => x.id === salForm.teacherId);
    if (!t) return;
    const res = await fetch("/api/admin/teacher-ops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "salary", ...salForm, teacherName: t.name }),
    });
    if (res.ok) {
      showToast("success", "Monthly salary record saved (Admin-only).");
      await loadData();
    }
  };

  const handleMarkSalaryPaid = async (id: string) => {
    await fetch("/api/admin/teacher-ops", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "salary", id, status: "paid", paidDate: getDateIsoInTimeZone(new Date(), academyTz) }),
    });
    await loadData();
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await persistTeacherRecord();
      if (!saved) {
        setSaving(false);
        return;
      }
      showToast("success", `Teacher profile "${saved.name}" saved.`);
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to save teacher profile.");
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (teacher: TeacherProfile) => {
    if (teacher.isPlaceholder && teacher.status !== "published") {
      showToast(
        "error",
        "Placeholder profiles cannot be published directly. Please edit and enter genuine verified details first."
      );
      return;
    }
    const nextStatus = teacher.status === "published" ? "draft" : "published";
    const res = await fetch("/api/admin/resource/teachers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: teacher.id, status: nextStatus }),
    });
    if (res.ok) {
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === teacher.id ? { ...t, status: nextStatus } : t
        )
      );
      showToast("success", `Teacher ${nextStatus === "published" ? "published to website" : "unpublished"}.`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/resource/teachers?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      showToast("success", "Teacher profile deleted.");
      setDeleteTarget(null);
      await loadData();
    } catch {
      showToast("error", "Could not delete teacher.");
    } finally {
      setDeleting(false);
    }
  };

  const q = globalSearch.toLowerCase().trim();
  const filtered = teachers.filter((t) =>
    q ? `${t.name} ${t.title} ${t.urduName || ""}`.toLowerCase().includes(q) : true
  );
  const paginatedTeachers = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell
      title="Teacher Management"
      subtitle="Add verified male and female Quran teachers, manage availability slots, class loads, attendance & admin-only payroll."
      actions={
        <button
          onClick={() => {
            setIsNew(true);
            setGeneratedTempCreds(null);
            setForm({ ...EMPTY_TEACHER, displayOrder: teachers.length + 1 });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold"
        >
          <Plus className="w-4 h-4" />
          <span>Add Verified Teacher</span>
        </button>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-[#0b231b] p-2 rounded-2xl border border-gray-200 dark:border-emerald-900/50">
        {[
          { id: "roster", label: "Teachers & Class Load", icon: Users },
          { id: "attendance", label: "Teacher Attendance", icon: Calendar },
          { id: "salary", label: "Monthly Salary (Admin Only)", icon: DollarSign },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === t.id
                  ? "bg-emerald-900 text-white"
                  : "text-gray-600 dark:text-emerald-200 hover:bg-gray-100 dark:hover:bg-emerald-950/50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "attendance" && (
        <div className="space-y-5">
          <form onSubmit={handleLogAttendance} className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end">
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Teacher *</label>
              <select
                required
                value={attForm.teacherId}
                onChange={(e) => setAttForm({ ...attForm, teacherId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
              >
                <option value="">-- Select Teacher --</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Date</label>
              <input type="date" value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
            </div>
            <div>
              <label className="font-bold block mb-1">Classes Taught</label>
              <input type="number" min="0" value={attForm.classesTaught} onChange={(e) => setAttForm({ ...attForm, classesTaught: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
            </div>
            <div>
              <label className="font-bold block mb-1">Status</label>
              <select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value as any })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]">
                <option value="Present">Present</option>
                <option value="Partial">Partial</option>
                <option value="Leave">Leave</option>
                <option value="Absent">Absent</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-900 text-white font-bold">
              Log Attendance
            </button>
          </form>

          <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-gray-50 dark:bg-emerald-950/50 text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Teacher</th>
                  <th className="px-4 py-3">Classes Taught</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                {attendanceLogs.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-500">No teacher attendance logs recorded yet.</td></tr>
                ) : attendanceLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">{a.date}</td>
                    <td className="px-4 py-3 font-bold">{a.teacherName}</td>
                    <td className="px-4 py-3">{a.classesTaught}</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "salary" && (
        <div className="space-y-5">
          <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200 font-medium">
            <strong>Admin-Only Ledger:</strong> Teacher payroll and salary history are strictly restricted to Admin screens and are never exposed in teacher portal endpoints.
          </div>
          <form onSubmit={handleSaveSalary} className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end">
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Teacher *</label>
              <select
                required
                value={salForm.teacherId}
                onChange={(e) => {
                  const tid = e.target.value;
                  const t = teachers.find((x) => x.id === tid);
                  const monthLogs = attendanceLogs.filter(
                    (a) => a.teacherId === tid && a.date.startsWith(salForm.month)
                  );
                  const taughtClasses = monthLogs.reduce((acc, a) => acc + Number(a.classesTaught || 0), 0);
                  const rate = Number(t?.perClassRate || 500);
                  const autoClasses = taughtClasses > 0 ? taughtClasses : salForm.classesCount;
                  setSalForm({
                    ...salForm,
                    teacherId: tid,
                    classesCount: autoClasses,
                    baseAmount: autoClasses * rate,
                    currency: t?.salaryCurrency || salForm.currency,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
              >
                <option value="">-- Select Teacher --</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Month</label>
              <input type="month" value={salForm.month} onChange={(e) => setSalForm({ ...salForm, month: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
            </div>
            <div>
              <label className="font-bold block mb-1">Classes & Auto-Calc Base</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0"
                  title="Classes taught"
                  value={salForm.classesCount}
                  onChange={(e) => {
                    const classesCount = Number(e.target.value);
                    const t = teachers.find((x) => x.id === salForm.teacherId);
                    const rate = Number(t?.perClassRate || 500);
                    setSalForm({ ...salForm, classesCount, baseAmount: classesCount * rate });
                  }}
                  className="w-16 px-2 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
                <input type="number" min="0" value={salForm.baseAmount} onChange={(e) => setSalForm({ ...salForm, baseAmount: Number(e.target.value) })} className="flex-1 min-w-0 px-2.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
              </div>
            </div>
            <div>
              <label className="font-bold block mb-1">Currency / Method</label>
              <select value={salForm.currency} onChange={(e) => setSalForm({ ...salForm, currency: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]">
                <option value="PKR">PKR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-900 text-white font-bold">
              Record Salary
            </button>
          </form>

          <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-gray-50 dark:bg-emerald-950/50 text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Month & Teacher</th>
                  <th className="px-4 py-3">Net Salary</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                {salaryLogs.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-500">No monthly salary records yet.</td></tr>
                ) : salaryLogs.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <p className="font-bold">{s.teacherName}</p>
                      <p className="text-[11px] text-gray-500">{s.month}</p>
                    </td>
                    <td className="px-4 py-3 font-bold">{s.currency} {s.netAmount}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${s.status === "paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {s.status} {s.paidDate ? `(${s.paidDate})` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.status !== "paid" && (
                        <button type="button" onClick={() => handleMarkSalaryPaid(s.id)} className="px-3 py-1 rounded-lg bg-emerald-900 text-white font-bold text-[11px]">
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "roster" && (
      <>
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
        <p className="leading-relaxed">
          <strong>Verification Policy:</strong> Only publish genuine teacher profiles with verified qualifications and consent. Placeholder templates remain hidden as Drafts unless replaced with authentic instructor data.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-emerald" />
          Loading teachers...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 p-12 text-center text-xs text-gray-500">
          No teacher profiles in Firebase yet. Click &quot;Add Verified Teacher&quot; to publish your first instructor.
        </div>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedTeachers.map((teacher) => {
            const assigned = studentsByTeacher[teacher.id] || [];
            return (
            <div
              key={teacher.id}
              className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {teacher.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={teacher.photoUrl}
                        alt={teacher.name}
                        className="w-12 h-12 rounded-xl object-cover border border-brand-gold/40"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-brand-deep text-brand-gold font-bold flex items-center justify-center">
                        {teacher.name?.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                        {teacher.name}
                      </h3>
                      <p className="text-[11px] text-brand-emerald dark:text-brand-gold font-medium">
                        {teacher.title}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => togglePublish(teacher)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      teacher.status === "published"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {teacher.status === "published" ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <EyeOff className="w-3 h-3" />
                    )}
                    <span>{teacher.status === "published" ? "Published" : "Draft"}</span>
                  </button>
                </div>

                {teacher.isPlaceholder && (
                  <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    Placeholder Profile
                  </span>
                )}

                <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3">
                  {teacher.bio}
                </p>

                <div className="text-[11px] text-gray-500 space-y-1">
                  <p>
                    <strong>Gender:</strong> {teacher.gender} • <strong>Exp:</strong>{" "}
                    {teacher.experienceYears}
                  </p>
                  <p>
                    <strong>Languages:</strong> {(teacher.languages || []).join(", ")}
                  </p>
                  <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    Class Load: {assigned.length} student{assigned.length === 1 ? "" : "s"}
                    {assigned.length > 0 ? ` (${assigned.map((s) => s.fullName).slice(0, 3).join(", ")}${assigned.length > 3 ? "…" : ""})` : ""}
                  </p>
                  {(() => {
                    const retained = assigned.filter((s) => s.status === "Active" || s.status === "Completed").length;
                    const retentionPct = assigned.length > 0 ? Math.round((retained / assigned.length) * 100) : 100;
                    const tLogs = attendanceLogs.filter((a) => a.teacherId === teacher.id);
                    const totalSched = tLogs.reduce((acc, a) => acc + Number(a.classesScheduled || 0), 0);
                    const totalTaught = tLogs.reduce((acc, a) => acc + Number(a.classesTaught || 0), 0);
                    const reliabilityPct = totalSched > 0 ? Math.round((totalTaught / totalSched) * 100) : 100;
                    return (
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold">
                          Retention: {retentionPct}%
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold">
                          Reliability: {reliabilityPct}%
                        </span>
                        {teacher.avgParentRating ? (
                          <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold">
                            ★ {teacher.avgParentRating.toFixed(1)}
                          </span>
                        ) : null}
                      </div>
                    );
                  })()}
                  {teacher.portalUsername && (
                    <p className="text-[10px] text-amber-700 dark:text-amber-400 font-mono flex items-center gap-1">
                      <Key className="w-3 h-3" /> Portal ID: <strong>{teacher.portalUsername}</strong>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-emerald-900/50">
                <span className="text-[10px] text-gray-400">Order #{teacher.displayOrder || 1}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openTeacherPreview(teacher.id)}
                    className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300"
                    title="Preview Teacher Portal (Read-Only)"
                    aria-label={`Preview teacher portal for ${teacher.name}`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setIsNew(false);
                      setGeneratedTempCreds(null);
                      setForm(teacher);
                      setModalOpen(true);
                    }}
                    className="p-2 rounded-lg bg-gray-100 dark:bg-emerald-950 hover:bg-brand-deep hover:text-white"
                    title="Edit Teacher Profile"
                    aria-label={`Edit teacher ${teacher.name}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(teacher)}
                    className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 hover:bg-red-600 hover:text-white text-red-600"
                    title="Delete Teacher Profile"
                    aria-label={`Delete teacher ${teacher.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
          })}
        </div>
        <PaginationBar
          page={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="teachers"
        />
        </div>
      )}
      </>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <h3 className="font-serif text-xl font-bold">
                {isNew ? "Add Verified Teacher" : "Edit Teacher Profile"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Full Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={form.englishName || form.name || ""}
                    onChange={(e) =>
                      setForm({ ...form, englishName: e.target.value, name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Urdu Name (Optional)</label>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.urduName || ""}
                    onChange={(e) => setForm({ ...form, urduName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Title / Role</label>
                  <input
                    type="text"
                    value={form.title || ""}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Gender</label>
                  <select
                    value={form.gender || "Male"}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as "Male" | "Female" })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Teaching Experience</label>
                  <input
                    type="text"
                    value={form.experienceYears || ""}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    placeholder="e.g. 6 Years Online"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Teacher Timezone</label>
                  <select
                    value={form.timezone || "Asia/Karachi"}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Structured Weekly Availability Slots */}
              <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-xs uppercase tracking-wider text-emerald-900 dark:text-amber-300">
                    Structured Weekly Availability
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        availabilitySlots: [
                          ...(form.availabilitySlots || []),
                          { day: "Mon", startTime: "16:00", endTime: "21:00" },
                        ],
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-900 text-white text-[11px] font-bold"
                  >
                    + Add Slot
                  </button>
                </div>
                {(form.availabilitySlots || []).map((slot: TeacherAvailabilitySlot, sIdx: number) => (
                  <div key={sIdx} className="grid grid-cols-4 gap-2 items-center">
                    <select
                      value={slot.day}
                      onChange={(e) => {
                        const next = [...(form.availabilitySlots || [])];
                        next[sIdx] = { ...slot, day: e.target.value };
                        setForm({ ...form, availabilitySlots: next });
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {WEEKDAY_KEYS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <select
                      value={slot.startTime}
                      onChange={(e) => {
                        const next = [...(form.availabilitySlots || [])];
                        next[sIdx] = { ...slot, startTime: e.target.value };
                        setForm({ ...form, availabilitySlots: next });
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {TIME_SLOTS.map((ts) => <option key={ts.value} value={ts.value}>{ts.label}</option>)}
                    </select>
                    <select
                      value={slot.endTime}
                      onChange={(e) => {
                        const next = [...(form.availabilitySlots || [])];
                        next[sIdx] = { ...slot, endTime: e.target.value };
                        setForm({ ...form, availabilitySlots: next });
                      }}
                      className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {TIME_SLOTS.map((ts) => <option key={ts.value} value={ts.value}>{ts.label}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          availabilitySlots: (form.availabilitySlots || []).filter((_, i) => i !== sIdx),
                        })
                      }
                      className="px-2 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <ImageUploader
                value={form.photoUrl || ""}
                onChange={(url) => setForm({ ...form, photoUrl: url })}
                folder="teachers"
                label="Teacher Profile Photo (Optional)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center p-3 rounded-xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800/60">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.photoConsent)}
                    onChange={(e) => setForm({ ...form, photoConsent: e.target.checked })}
                    className="w-4 h-4 accent-brand-emerald rounded"
                  />
                  <span>Written Photo Consent Recorded (Required to show photo publicly)</span>
                </label>
                <div>
                  <label className="font-semibold block mb-1 text-[11px]">Intro Video or Recitation Audio URL</label>
                  <input
                    type="url"
                    placeholder="https://... (MP3/MP4/YouTube)"
                    value={form.introMediaUrl || ""}
                    onChange={(e) => setForm({ ...form, introMediaUrl: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1">Per-Class Payroll Rate (Admin Only)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.perClassRate ?? 500}
                    onChange={(e) => setForm({ ...form, perClassRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Payroll Currency</label>
                  <select
                    value={form.salaryCurrency || "PKR"}
                    onChange={(e) => setForm({ ...form, salaryCurrency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="PKR">PKR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Professional Biography</label>
                <textarea
                  rows={3}
                  value={form.bio || ""}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Qualifications (1 per line)</label>
                  <textarea
                    rows={3}
                    value={(form.qualifications || []).join("\n")}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        qualifications: e.target.value.split("\n").filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Specializations (comma separated)</label>
                  <input
                    type="text"
                    value={(form.specialization || []).join(", ")}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        specialization: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] mb-3"
                  />
                  <label className="font-semibold block mb-1">Languages (comma separated)</label>
                  <input
                    type="text"
                    value={(form.languages || []).join(", ")}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        languages: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              </div>

              {/* Teacher Portal Login (WhatsApp One-Time Temporary Password) */}
              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-brand-emerald dark:text-brand-gold" />
                    <span className="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      Teacher Portal Access (WhatsApp One-Time Temp Password)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={issuingResetId !== null}
                    onClick={() =>
                      issueTeacherPasswordReset(
                        form.id,
                        form.portalUsername,
                        form.email || form.authEmail,
                        { saveModalFirst: true }
                      )
                    }
                    className="text-[11px] font-bold px-3 py-1 rounded-lg bg-brand-deep hover:bg-brand-emerald text-white flex items-center gap-1 disabled:opacity-50"
                  >
                    <Key className="w-3 h-3 text-brand-gold" />
                    <span>
                      {issuingResetId !== null
                        ? "Saving & Generating..."
                        : form.hasPortalAccount
                        ? "Save & Reset 1-Time Password"
                        : isNew || !form.id
                        ? "Save Teacher & Issue 1-Time Password"
                        : "Save & Generate 1-Time Password"}
                    </span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Portal Username / Login ID</label>
                    <input
                      type="text"
                      placeholder="e.g. qari.ahmad or teacher1"
                      value={form.portalUsername || ""}
                      onChange={(e) => setForm({ ...form, portalUsername: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Teacher Email (Internal Auth ID)</label>
                    <input
                      type="email"
                      placeholder="teacher@youracademy.com"
                      value={form.email || ""}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Teacher WhatsApp / Phone (Private Admin-Only)</label>
                    <input
                      type="text"
                      placeholder="+92 300 1234567"
                      value={form.phone || ""}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    />
                  </div>
                  <div className="flex items-end">
                    <div className="text-[11px] p-2 rounded-xl bg-white dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 w-full">
                      <span className="text-gray-400 block text-[10px]">Security Status:</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {form.hasPortalAccount
                          ? form.mustChangePassword
                            ? "Temp Password Pending 1st Login (24h)"
                            : "Firebase Auth Active"
                          : "Save teacher first, then issue 1-Time Password"}
                      </span>
                    </div>
                  </div>
                </div>
                {generatedTempCreds && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 space-y-2">
                    <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200 block">
                      One-Time Temporary Password (Shown ONCE — Expires in 24h or 1st Use):
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={`User: ${generatedTempCreds.portalUsername} | Temp Pass: ${generatedTempCreds.tempPassword}`}
                        className="flex-1 min-w-[200px] text-[10px] font-mono px-2.5 py-1.5 rounded bg-white dark:bg-[#05130e] border border-emerald-200 dark:border-emerald-800"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `Teacher Portal Login: ${generatedTempCreds.portalUsername}\nTemporary Password: ${generatedTempCreds.tempPassword}`
                          );
                          setCopiedResetLink(true);
                          setTimeout(() => setCopiedResetLink(false), 2000);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1"
                      >
                        {copiedResetLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedResetLink ? "Copied" : "Copy"}</span>
                      </button>
                      {generatedTempCreds.whatsappUrl && (
                        <a
                          href={generatedTempCreds.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>Send on WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {courses.length > 0 && (
                <div>
                  <label className="font-semibold block mb-1">Assigned Courses</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-32 overflow-y-auto p-2.5 rounded-xl border border-gray-200 dark:border-emerald-800">
                    {courses.map((c) => {
                      const checked = (form.assignedCourses || []).includes(c.title);
                      return (
                        <label key={c.id} className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const current = form.assignedCourses || [];
                              setForm({
                                ...form,
                                assignedCourses: e.target.checked
                                  ? [...current, c.title]
                                  : current.filter((x) => x !== c.title),
                              });
                            }}
                          />
                          <span className="truncate">{c.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-emerald-900">
                <select
                  value={form.status || "published"}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as "published" | "draft" })
                  }
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                >
                  <option value="published">Published on Website</option>
                  <option value="draft">Draft / Hidden</option>
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 font-semibold"
                  >
                    {generatedTempCreds ? "Done" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={saving || issuingResetId !== null}
                    className="px-5 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Teacher"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Teacher Profile"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </AdminShell>
  );
}
