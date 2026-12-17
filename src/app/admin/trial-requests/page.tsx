"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Download,
  MessageCircle,
  Mail,
  Eye,
  Trash2,
  Edit3,
  UserPlus,
  X,
  Filter,
  Loader2,
  Key,
  Copy,
  Check,
  TrendingUp,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { exportRecordsToCSV } from "@/lib/csv-export";
import { Course, StudentRecord, TeacherProfile, TrialRequestRecord, TrialStatus } from "@/types";
import { COMMON_TIMEZONES, COUNTRIES_LIST, DEFAULT_ACADEMY_TIMEZONE, TRIAL_SOURCES } from "@/lib/constants";
import { format24hTo12h, getDateIsoInTimeZone, getHalfHourTimeOptions, getMonthIsoInTimeZone, normalizeTo24h } from "@/lib/schedule-utils";

const TRIAL_TIME_SLOTS = getHalfHourTimeOptions();

const TRIAL_STATUSES: TrialStatus[] = [
  "New",
  "Contacted",
  "Scheduled",
  "Trial Completed",
  "Enrolled",
  "Not Interested",
  "Cancelled",
];

function TrialRequestsContent() {
  const { showToast, globalSearch } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const searchParams = useSearchParams();
  const initialViewId = searchParams.get("view");

  const [requests, setRequests] = useState<TrialRequestRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [courseFilter, setCourseFilter] = useState<string>("All");
  const [countryFilter, setCountryFilter] = useState<string>("All");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [quickPending, setQuickPending] = useState(false);
  const [followUpOnly, setFollowUpOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selectedReq, setSelectedReq] = useState<TrialRequestRecord | null>(null);
  const [editForm, setEditForm] = useState<Partial<TrialRequestRecord>>({});
  const [saving, setSaving] = useState(false);

  const [admitCredsModal, setAdmitCredsModal] = useState<{
    studentName: string;
    portalUsername: string;
    tempPassword: string;
    expiresAt: string;
    whatsappUrl: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TrialRequestRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, teacherRes, courseRes, studentRes] = await Promise.all([
        fetch("/api/admin/resource/trial-requests", { cache: "no-store" }),
        fetch("/api/admin/resource/teachers", { cache: "no-store" }),
        fetch("/api/admin/resource/courses", { cache: "no-store" }),
        fetch("/api/admin/resource/students", { cache: "no-store" }),
      ]);
      if (reqRes.ok) {
        const j = await reqRes.json();
        const items: TrialRequestRecord[] = (j.items || []).map((r: any) => ({
          ...r,
          status:
            !r.status || r.status.toLowerCase() === "new"
              ? "New"
              : r.status,
        }));
        setRequests(items);
        if (initialViewId) {
          const found = items.find((item) => item.id === initialViewId);
          if (found) {
            setSelectedReq(found);
            setEditForm(found);
          }
        }
      }
      if (teacherRes.ok) {
        const t = await teacherRes.json();
        setTeachers(t.items || []);
      }
      if (courseRes.ok) {
        const c = await courseRes.json();
        setCourses(c.items || []);
      }
      if (studentRes.ok) {
        const s = await studentRes.json();
        setStudents(s.items || []);
      }
    } catch {
      showToast("error", "Failed to load trial requests.");
    } finally {
      setLoading(false);
    }
  }, [initialViewId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const uniqueCourses = Array.from(new Set(requests.map((r) => r.preferredCourse).filter(Boolean)));
  const uniqueCountries = Array.from(new Set(requests.map((r) => r.country).filter(Boolean)));

  const effectiveSearch = (search || globalSearch).toLowerCase().trim();

  const filtered = requests.filter((r) => {
    const ageDays = r.createdAt
      ? Math.max(0, Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 86400000))
      : 0;
    if (quickPending && !["New", "Contacted", "Scheduled"].includes(r.status)) return false;
    if (followUpOnly && !(ageDays >= 2 && ["New", "Contacted"].includes(r.status))) return false;
    if (statusFilter !== "All" && r.status !== statusFilter) return false;
    if (courseFilter !== "All" && r.preferredCourse !== courseFilter) return false;
    if (countryFilter !== "All" && r.country !== countryFilter) return false;
    if (dateFilter && r.createdAt && !r.createdAt.startsWith(dateFilter)) return false;
    if (effectiveSearch) {
      const hay = `${r.fullName} ${r.parentName || ""} ${r.email || ""} ${r.whatsappNumber} ${r.preferredCourse} ${r.country} ${r.referenceId}`.toLowerCase();
      if (!hay.includes(effectiveSearch)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/resource/trial-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedReq.id,
          fullName: editForm.fullName,
          parentName: editForm.parentName,
          email: editForm.email,
          whatsappNumber: editForm.whatsappNumber,
          country: editForm.country,
          timeZone: editForm.timeZone,
          studentAge: editForm.studentAge,
          preferredCourse: editForm.preferredCourse,
          preferredTeacher: editForm.preferredTeacher,
          preferredTime: editForm.preferredTime,
          trialDate: editForm.trialDate || "",
          trialTime: editForm.trialTime || "",
          trialTimezone: editForm.trialTimezone || editForm.timeZone || "Asia/Karachi",
          meetingLink: editForm.meetingLink || "",
          source: editForm.source || "Homepage",
          status: editForm.status,
          assignedTeacherId: editForm.assignedTeacherId || "",
          assignedTeacherName: editForm.assignedTeacherName || "",
          internalNotes: editForm.internalNotes || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Update failed");
      showToast("success", "Trial request updated successfully.");
      setSelectedReq(null);
      await loadData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to update request.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (id: string, status: TrialStatus) => {
    try {
      const res = await fetch("/api/admin/resource/trial-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error("Failed");
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      showToast("success", `Status changed to ${status}`);
    } catch {
      showToast("error", "Could not update status.");
    }
  };

  const handleConvertToStudent = async (req: TrialRequestRecord) => {
    try {
      const weekdays =
        Array.isArray(req.preferredDays) && req.preferredDays.length > 0
          ? req.preferredDays.slice(0, 3)
          : ["Mon", "Wed", "Fri"];
      const startTime = normalizeTo24h(req.trialTime || req.preferredTime || "17:00");
      const res = await fetch("/api/admin/resource/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: req.fullName,
          parentName: req.parentName || "",
          email: req.email || "",
          whatsappNumber: req.whatsappNumber,
          country: req.country || "United Kingdom",
          timeZone: req.trialTimezone || req.timeZone || "Asia/Karachi",
          age: req.studentAge || "",
          selectedCourse: req.preferredCourse,
          assignedTeacherId: req.assignedTeacherId || "",
          assignedTeacherName: req.assignedTeacherName || "",
          weekdays,
          startTime,
          durationMinutes: 30,
          classDays: weekdays.join(", "),
          classTime: format24hTo12h(startTime),
          classDuration: "30 mins",
          meetingLink: req.meetingLink || "",
          monthlyFee: "45",
          feeCurrency: "USD",
          feeDueDay: 5,
          enrollmentDate: getDateIsoInTimeZone(new Date(), academyTz),
          status: "Active",
          referralCode: req.referralCode || "",
          trialReferenceId: req.referenceId,
          adminNotes: `Converted from Trial Request ${req.referenceId}. ${req.internalNotes || ""}`,
        }),
      });
      const stJson = await res.json();
      if (!res.ok) throw new Error("Conversion failed");

      // Automatically generate initial monthly fee invoice & one-time WhatsApp parent portal credentials
      if (stJson?.item?.id) {
        await fetch("/api/portal/fees?role=admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requesterRole: "admin",
            studentId: stJson.item.id,
            month: getMonthIsoInTimeZone(new Date(), academyTz),
            grossAmount: 45,
            currency: "USD",
            dueDay: 5,
            status: "due",
            notes: `Initial tuition invoice upon enrollment (${req.referenceId})`,
            adminWrite: true,
          }),
        });

        const matchingSibling = students.find(
          (s) => s.hasPortalAccount && !s.isDemo && s.whatsappNumber && s.whatsappNumber === req.whatsappNumber
        );
        const credRes = await fetch("/api/admin/portal-credentials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "admit",
            role: "student",
            recordId: stJson.item.id,
            portalEmail: req.email || "",
            linkSiblingStudentId: matchingSibling?.id || undefined,
          }),
        });
        const credJson = await credRes.json().catch(() => ({}));
        if (credRes.ok && credJson.tempPassword) {
          setCopiedCreds(false);
          setAdmitCredsModal({
            studentName: req.fullName,
            portalUsername: credJson.portalUsername || "",
            tempPassword: credJson.tempPassword,
            expiresAt: credJson.expiresAt || "",
            whatsappUrl: credJson.whatsappUrl || "",
          });
        }
      }

      await handleQuickStatus(req.id, "Enrolled");
      await loadData();
      showToast("success", `${req.fullName} admitted with structured schedule, invoice & temporary portal password!`);
    } catch {
      showToast("error", "Could not convert trial to student.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/resource/trial-requests?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      showToast("success", "Trial request deleted.");
      setDeleteTarget(null);
      if (selectedReq?.id === deleteTarget.id) setSelectedReq(null);
      await loadData();
    } catch {
      showToast("error", "Failed to delete request.");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    exportRecordsToCSV(
      "humna-academy-trial-requests",
      [
        { key: "referenceId", label: "Reference ID" },
        { key: "fullName", label: "Student Name" },
        { key: "parentName", label: "Parent Name" },
        { key: "ageGroup", label: "Age Group" },
        { key: "studentAge", label: "Age" },
        { key: "email", label: "Email" },
        { key: "whatsappNumber", label: "WhatsApp" },
        { key: "country", label: "Country" },
        { key: "timeZone", label: "Time Zone" },
        { key: "preferredCourse", label: "Course" },
        { key: "preferredTeacher", label: "Teacher Pref" },
        { key: "preferredDays", label: "Days" },
        { key: "preferredTime", label: "Preferred Time" },
        { key: "status", label: "Status" },
        { key: "assignedTeacherName", label: "Assigned Teacher" },
        { key: "createdAt", label: "Submitted At" },
      ],
      filtered
    );
  };

  return (
    <AdminShell
      title="Free Trial Requests"
      subtitle="Manage incoming student trial inquiries, assign teachers, and contact via WhatsApp or Email."
      actions={
        <>
          <button
            onClick={() => setFollowUpOnly(!followUpOnly)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              followUpOnly
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-white dark:bg-[#0b231b] border-gray-200 dark:border-emerald-800 text-gray-700 dark:text-gray-200"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Follow-Up Due (2d+)</span>
          </button>
          <button
            onClick={() => setQuickPending(!quickPending)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              quickPending
                ? "bg-brand-gold text-brand-deep border-brand-gold"
                : "bg-white dark:bg-[#0b231b] border-gray-200 dark:border-emerald-800 text-gray-700 dark:text-gray-200"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>New & Pending Only</span>
          </button>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </>
      }
    >
      {/* Conversion & Lead Aging Analytics */}
      {(() => {
        const total = requests.length;
        const enrolledCount = requests.filter((r) => r.status === "Enrolled").length;
        const followUpCount = requests.filter((r) => {
          const age = r.createdAt ? Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 86400000) : 0;
          return age >= 2 && ["New", "Contacted"].includes(r.status);
        }).length;
        const byTeacher: Record<string, { total: number; enrolled: number }> = {};
        const bySource: Record<string, { total: number; enrolled: number }> = {};
        for (const r of requests) {
          const tk = r.assignedTeacherName || "Unassigned";
          if (!byTeacher[tk]) byTeacher[tk] = { total: 0, enrolled: 0 };
          byTeacher[tk].total += 1;
          if (r.status === "Enrolled") byTeacher[tk].enrolled += 1;
          const sk = r.source || "Homepage";
          if (!bySource[sk]) bySource[sk] = { total: 0, enrolled: 0 };
          bySource[sk].total += 1;
          if (r.status === "Enrolled") bySource[sk].enrolled += 1;
        }
        return (
          <div className="bg-white dark:bg-[#0b231b] p-4 rounded-2xl border border-gray-200 dark:border-emerald-900/50 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold text-gray-500">Trial → Enrolled Conversion</p>
                <p className="text-lg font-extrabold text-brand-deep dark:text-white">
                  {total > 0 ? Math.round((enrolledCount / total) * 100) : 0}%{" "}
                  <span className="text-xs font-normal text-gray-500">({enrolledCount}/{total})</span>
                </p>
                <p className="text-[10px] text-rose-600 font-semibold">{followUpCount} follow-ups overdue (2d+)</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-500 mb-1">Conversion by Teacher</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(byTeacher).slice(0, 4).map(([name, stat]) => (
                  <span key={name} className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-emerald-950/60 text-[10px] font-semibold">
                    {name}: {Math.round((stat.enrolled / stat.total) * 100)}% ({stat.enrolled}/{stat.total})
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-gray-500 mb-1">Conversion by Source</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(bySource).slice(0, 4).map(([src, stat]) => (
                  <span key={src} className="px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 text-[10px] font-semibold">
                    {src}: {Math.round((stat.enrolled / stat.total) * 100)}% ({stat.enrolled}/{stat.total})
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Filters Bar */}
      <div className="bg-white dark:bg-[#0b231b] p-4 rounded-2xl border border-gray-200 dark:border-emerald-900/50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, ref..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
        >
          <option value="All">All Statuses</option>
          {TRIAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={courseFilter}
          onChange={(e) => {
            setCourseFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
        >
          <option value="All">All Courses</option>
          {uniqueCourses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
        >
          <option value="All">All Countries</option>
          {uniqueCountries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-[#081d16] border-b border-gray-200 dark:border-emerald-900/60 text-gray-600 dark:text-gray-300 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3.5 font-bold">Ref / Student</th>
                <th className="px-4 py-3.5 font-bold">WhatsApp & Email</th>
                <th className="px-4 py-3.5 font-bold">Course & Level</th>
                <th className="px-4 py-3.5 font-bold">Schedule & Country</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-emerald" />
                    Loading requests from Firebase...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No matching trial requests found.
                  </td>
                </tr>
              ) : (
                paginated.map((req) => {
                  const waClean = String(req.whatsappNumber || "").replace(/\D/g, "");
                  const ageDays = req.createdAt
                    ? Math.max(0, Math.floor((Date.now() - new Date(req.createdAt).getTime()) / 86400000))
                    : 0;
                  const bucketLabel = ageDays <= 1 ? "0–1d Fresh" : ageDays <= 3 ? "2–3d Due" : `${ageDays}d+ Stale`;
                  const isDue = ageDays >= 2 && ["New", "Contacted"].includes(req.status);
                  const isStale = ageDays >= 4 && ["New", "Contacted"].includes(req.status);
                  return (
                    <tr
                      key={req.id}
                      className={`hover:bg-gray-50/70 dark:hover:bg-emerald-950/30 ${
                        isStale ? "bg-rose-50/40 dark:bg-rose-950/15" : isDue ? "bg-amber-50/30 dark:bg-amber-950/10" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono font-bold text-brand-emerald dark:text-brand-gold">
                            {req.referenceId || req.id.slice(0, 8)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              isStale
                                ? "bg-rose-100 text-rose-700"
                                : isDue
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            {bucketLabel}
                          </span>
                        </div>
                        <span className="font-bold text-gray-900 dark:text-white text-sm block mt-0.5">
                          {req.fullName}
                        </span>
                        <span className="text-[11px] text-gray-500 block">
                          {req.ageGroup === "child" ? "Child" : "Adult"}
                          {req.studentAge ? ` (${req.studentAge} yrs)` : ""}
                          {req.parentName ? ` • Parent: ${req.parentName}` : ""}
                        </span>
                        {req.source && (
                          <span className="text-[10px] text-gray-400 block">Source: {req.source}</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 space-y-1">
                        <a
                          href={`https://wa.me/${waClean}?text=${encodeURIComponent(
                            `Assalamu Alaikum ${req.fullName}, regarding your free trial request (${req.referenceId || ""}) for ${req.preferredCourse}.`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{req.whatsappNumber}</span>
                        </a>
                        {req.email && (
                          <a
                            href={`mailto:${req.email}`}
                            className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-brand-emerald"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{req.email}</span>
                          </a>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-semibold text-gray-900 dark:text-white block">
                          {req.preferredCourse}
                        </span>
                        <span className="text-[11px] text-gray-500 block">
                          Level: {req.readingLevel} • Teacher: {req.preferredTeacher}
                        </span>
                        {req.assignedTeacherName && (
                          <span className="text-[10px] text-brand-emerald dark:text-brand-gold font-bold block mt-0.5">
                            Assigned: {req.assignedTeacherName}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-medium text-gray-800 dark:text-gray-200 block">
                          {req.country || "Not specified"} ({req.timeZone})
                        </span>
                        <span className="text-[11px] text-gray-500 block">
                          {Array.isArray(req.preferredDays) ? req.preferredDays.join(", ") : ""} •{" "}
                          {req.preferredTime}
                        </span>
                        <span className="text-[10px] text-gray-400 block mt-0.5">
                          {req.createdAt ? new Date(req.createdAt).toLocaleString() : ""}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <select
                          value={req.status}
                          onChange={(e) => handleQuickStatus(req.id, e.target.value as TrialStatus)}
                          className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16] text-xs font-semibold"
                        >
                          {TRIAL_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedReq(req);
                              setEditForm(req);
                            }}
                            className="p-2 rounded-lg bg-gray-100 dark:bg-emerald-950 hover:bg-brand-deep hover:text-white text-gray-700 dark:text-gray-200"
                            title="View / Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleConvertToStudent(req)}
                            className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-brand-emerald hover:text-white text-brand-emerald"
                            title="Convert to Enrolled Student"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(req)}
                            className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 hover:bg-red-600 hover:text-white text-red-600"
                            title="Delete Request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 dark:border-emerald-900/60 flex items-center justify-between text-xs">
            <span className="text-gray-500">
              Showing {paginated.length} of {filtered.length} requests
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded-lg border border-gray-200 dark:border-emerald-800 disabled:opacity-50"
              >
                Prev
              </button>
              <span className="font-semibold">
                {page} / {totalPages}
              </span>
              <button
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded-lg border border-gray-200 dark:border-emerald-800 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View / Edit Modal */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <div>
                <span className="text-[11px] font-mono text-brand-emerald dark:text-brand-gold font-bold">
                  {selectedReq.referenceId}
                </span>
                <h3 className="font-serif text-xl font-bold text-gray-900 dark:text-white">
                  Trial Request Details & Assignment
                </h3>
              </div>
              <button onClick={() => setSelectedReq(null)} className="p-1.5 text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveChanges} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Student Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName || ""}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Parent / Guardian</label>
                  <input
                    type="text"
                    value={editForm.parentName || ""}
                    onChange={(e) => setEditForm({ ...editForm, parentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">WhatsApp Number</label>
                  <input
                    type="text"
                    required
                    value={editForm.whatsappNumber || ""}
                    onChange={(e) => setEditForm({ ...editForm, whatsappNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email || ""}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Course *</label>
                  <select
                    required
                    value={editForm.preferredCourse || ""}
                    onChange={(e) => setEditForm({ ...editForm, preferredCourse: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Select Course --</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.title}>{c.title}</option>
                    ))}
                    {editForm.preferredCourse && !courses.some((c) => c.title === editForm.preferredCourse) && (
                      <option value={editForm.preferredCourse}>{editForm.preferredCourse}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Country *</label>
                  <select
                    required
                    value={editForm.country || ""}
                    onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Select Country --</option>
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Student Age</label>
                  <input
                    type="text"
                    value={editForm.studentAge || ""}
                    onChange={(e) => setEditForm({ ...editForm, studentAge: e.target.value })}
                    placeholder="e.g. 9 years"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Lead Source</label>
                  <select
                    value={editForm.source || "Homepage"}
                    onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {TRIAL_SOURCES.map((src) => (
                      <option key={src} value={src}>{src}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Request Status</label>
                  <select
                    value={editForm.status || "New"}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as TrialStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {TRIAL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Assign Teacher (Published Teachers Only)</label>
                  <select
                    value={editForm.assignedTeacherId || ""}
                    onChange={(e) => {
                      const t = teachers.find((x) => x.id === e.target.value);
                      setEditForm({
                        ...editForm,
                        assignedTeacherId: e.target.value,
                        assignedTeacherName: t ? t.name : "",
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Unassigned --</option>
                    {teachers
                      .filter((t) => t.status === "published")
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.gender})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Scheduled Trial Date</label>
                  <input
                    type="date"
                    value={editForm.trialDate || ""}
                    onChange={(e) => setEditForm({ ...editForm, trialDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Scheduled Trial Time</label>
                  <select
                    value={editForm.trialTime || "17:00"}
                    onChange={(e) => setEditForm({ ...editForm, trialTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {TRIAL_TIME_SLOTS.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Trial Timezone</label>
                  <select
                    value={editForm.trialTimezone || editForm.timeZone || "Asia/Karachi"}
                    onChange={(e) => setEditForm({ ...editForm, trialTimezone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>{tz.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Trial Meeting Link (Zoom / Meet)</label>
                  <input
                    type="url"
                    placeholder="https://zoom.us/j/..."
                    value={editForm.meetingLink || ""}
                    onChange={(e) => setEditForm({ ...editForm, meetingLink: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                {editForm.referralCode && (
                  <div>
                    <label className="font-semibold block mb-1">
                      Referral ({editForm.referralCode}) Reward Status
                    </label>
                    <select
                      value={editForm.referralRewardStatus || "pending"}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          referralRewardStatus: e.target.value === "credited" ? "credited" : "pending",
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    >
                      <option value="pending">Pending</option>
                      <option value="credited">Credited</option>
                    </select>
                  </div>
                )}
              </div>

              {/* One-Click WhatsApp Follow-Up Templates */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 space-y-2">
                <span className="font-bold text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 block">
                  One-Click WhatsApp Follow-Up Templates
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    {
                      label: "Confirm Trial Slot",
                      msg: `Assalamu Alaikum ${editForm.parentName || editForm.fullName}, your Free Trial class for ${editForm.preferredCourse} is scheduled on ${editForm.trialDate || "[Date]"} at ${format24hTo12h(editForm.trialTime || "17:00")} (${editForm.trialTimezone || editForm.timeZone})${editForm.assignedTeacherName ? ` with ${editForm.assignedTeacherName}` : ""}.${editForm.meetingLink ? ` Join here: ${editForm.meetingLink}` : ""}`,
                    },
                    {
                      label: "1-Hour Reminder",
                      msg: `Assalamu Alaikum ${editForm.parentName || editForm.fullName}, reminder that ${editForm.fullName}'s Free Trial Quran session starts shortly.${editForm.meetingLink ? ` Link: ${editForm.meetingLink}` : ""}`,
                    },
                    {
                      label: "Stale Lead Follow-Up",
                      msg: `Assalamu Alaikum ${editForm.parentName || editForm.fullName}, checking in regarding your trial inquiry (${selectedReq.referenceId}). Would you like us to reserve a time slot this week?`,
                    },
                    {
                      label: "Post-Trial Enrollment",
                      msg: `Assalamu Alaikum ${editForm.parentName || editForm.fullName}, JazakAllah Khair for attending the trial! Let us know if you would like to confirm weekly class days and enroll ${editForm.fullName}.`,
                    },
                  ].map((tpl) => (
                    <a
                      key={tpl.label}
                      href={`https://wa.me/${String(editForm.whatsappNumber || "").replace(/\D/g, "")}?text=${encodeURIComponent(tpl.msg)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white font-bold text-[11px] hover:opacity-90"
                    >
                      <MessageCircle className="w-3 h-3" />
                      {tpl.label}
                    </a>
                  ))}
                </div>
              </div>

              {selectedReq.additionalMessage && (
                <div className="p-3 rounded-xl bg-brand-cream/40 dark:bg-[#081d16] border border-brand-border">
                  <span className="font-bold block mb-1">Applicant Message:</span>
                  <p className="text-gray-700 dark:text-gray-300">{selectedReq.additionalMessage}</p>
                </div>
              )}

              <div>
                <label className="font-semibold block mb-1">Internal Admin Notes</label>
                <textarea
                  rows={3}
                  value={editForm.internalNotes || ""}
                  onChange={(e) => setEditForm({ ...editForm, internalNotes: e.target.value })}
                  placeholder="Teacher feedback, scheduled trial Zoom link, follow-up notes..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-emerald-900">
                <a
                  href={`https://wa.me/${String(editForm.whatsappNumber || "").replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25D366] text-white font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open WhatsApp</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReq(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold"
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Trial Request"
        message={`Are you sure you want to permanently delete the trial request from "${deleteTarget?.fullName}"?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      {admitCredsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-emerald-200 dark:border-emerald-800 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-brand-emerald dark:text-brand-gold" />
                <h3 className="font-serif text-lg font-bold">
                  Admission Portal Credentials
                </h3>
              </div>
              <button onClick={() => setAdmitCredsModal(null)} aria-label="Close" className="p-1 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              <strong>{admitCredsModal.studentName}</strong> is now enrolled! Share this{" "}
              <strong>one-time temporary password</strong> with the parent via WhatsApp. It expires on first login or after 24 hours, and will not be shown again.
            </p>
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-mono text-xs space-y-1.5">
              <div><span className="text-gray-500">Login ID:</span> <strong>{admitCredsModal.portalUsername}</strong></div>
              <div><span className="text-gray-500">Temp Password:</span> <strong>{admitCredsModal.tempPassword}</strong></div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `Parent Portal\nUsername: ${admitCredsModal.portalUsername}\nTemporary Password: ${admitCredsModal.tempPassword}\n(Please change your password on first login.)`
                  );
                  setCopiedCreds(true);
                  setTimeout(() => setCopiedCreds(false), 2000);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold"
              >
                {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCreds ? "Copied!" : "Copy Credentials"}</span>
              </button>
              {admitCredsModal.whatsappUrl && (
                <a
                  href={admitCredsModal.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] text-white text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send on WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

export default function AdminTrialRequestsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading...</div>}>
      <TrialRequestsContent />
    </Suspense>
  );
}
