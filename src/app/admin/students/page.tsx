"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Download,
  Edit3,
  Trash2,
  Eye,
  MessageCircle,
  X,
  Loader2,
  UserCheck,
  Clock,
  Calendar,
  Key,
  Video,
  Copy,
  Check,
  Award,
  BookOpen,
  DollarSign,
  Star,
  Send,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { CertificateModal } from "@/components/CertificateModal";
import { exportRecordsToCSV } from "@/lib/csv-export";
import { Course, FeeRecord, StudentRecord, StudentStatus, TeacherProfile, DailyClassReport } from "@/types";
import { COMMON_TIMEZONES, COUNTRIES_LIST, DEFAULT_ACADEMY_TIMEZONE, DURATION_OPTIONS } from "@/lib/constants";
import { WEEKDAY_KEYS, extractStudentSchedule, format24hTo12h, getDateIsoInTimeZone, getHalfHourTimeOptions } from "@/lib/schedule-utils";
import { PaginationBar } from "@/components/PaginationBar";

const TIME_SLOTS = getHalfHourTimeOptions();

const STUDENT_STATUSES: StudentStatus[] = ["Active", "Pending", "Completed", "Inactive"];

const EMPTY_STUDENT: Partial<StudentRecord> = {
  fullName: "",
  parentName: "",
  email: "",
  whatsappNumber: "",
  country: "United Kingdom",
  timeZone: "Asia/Karachi",
  age: "",
  gender: "Prefer not to say",
  selectedCourse: "Quran Reading Course (Nazra)",
  assignedTeacherId: "",
  assignedTeacherName: "",
  weekdays: ["Mon", "Wed", "Fri"],
  startTime: "17:00",
  durationMinutes: 30,
  classTime: "05:00 PM",
  classDays: "Mon, Wed, Fri",
  classDuration: "30 mins",
  meetingLink: "",
  portalUsername: "",
  monthlyFee: "45",
  feeCurrency: "USD",
  feeDueDay: 5,
  siblingDiscountPct: 0,
  discountAmount: 0,
  familyId: "",
  enrollmentDate: new Date().toISOString().slice(0, 10),
  status: "Active",
  adminNotes: "",
};

export default function AdminStudentsPage() {
  const { showToast, globalSearch } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [feesByStudent, setFeesByStudent] = useState<Record<string, FeeRecord>>({});
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [courseFilter, setCourseFilter] = useState("All");
  const [feeFilter, setFeeFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [modalOpen, setModalOpen] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [form, setForm] = useState<Partial<StudentRecord>>(EMPTY_STUDENT);
  const [saving, setSaving] = useState(false);

  const [issuingResetId, setIssuingResetId] = useState<string | null>(null);
  const [generatedTempCreds, setGeneratedTempCreds] = useState<{
    tempPassword: string;
    expiresAt: string;
    whatsappUrl: string;
    portalUsername: string;
  } | null>(null);
  const [copiedResetLink, setCopiedResetLink] = useState(false);
  const [linkParentStudentId, setLinkParentStudentId] = useState("");

  const persistStudentRecord = async (): Promise<StudentRecord | null> => {
    if (!form.fullName || !form.whatsappNumber) {
      showToast("error", "Student name and WhatsApp number are required.");
      return null;
    }

    const weekdays = form.weekdays && form.weekdays.length > 0 ? form.weekdays : ["Mon", "Wed", "Fri"];
    const startTime = form.startTime || "17:00";
    const durationMinutes = Number(form.durationMinutes || 30);

    const cleanUsername = String(form.portalUsername || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");
    const cleanEmail = String(form.email || "").trim().toLowerCase();

    // Strip server-managed Firebase Auth lifecycle fields so Save Student never invalidates an issued temp password or active session
    const safeForm = { ...form } as Record<string, any>;
    delete safeForm.hasPortalAccount;
    delete safeForm.mustChangePassword;
    delete safeForm.tempPasswordExpiresAt;
    delete safeForm.authUid;
    delete safeForm.authEmail;
    delete safeForm.sessionVersion;
    delete safeForm.passwordUpdatedAt;
    if (cleanUsername) {
      safeForm.portalUsername = cleanUsername;
    } else if (!isNew || form.hasPortalAccount) {
      delete safeForm.portalUsername;
    }
    if (cleanEmail) {
      safeForm.email = cleanEmail;
    }

    const syncedPayload = {
      ...safeForm,
      weekdays,
      startTime,
      durationMinutes,
      classDays: weekdays.join(", "),
      classTime: format24hTo12h(startTime),
      classDuration: `${durationMinutes} mins`,
    };

    const res = await fetch("/api/admin/resource/students", {
      method: isNew || !form.id ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(syncedPayload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to save student.");
    const resolvedId = json.item?.id || json.id || form.id || "";
    const saved = {
      ...(json.item || form),
      id: resolvedId,
    } as StudentRecord;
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

  const issueStudentPasswordReset = async (
    studentId?: string,
    portalUsername?: string,
    email?: string,
    existingParentId?: string,
    options?: { saveModalFirst?: boolean }
  ) => {
    const workingId = studentId || form.id || "";
    setIssuingResetId(workingId || "saving-new");
    setGeneratedTempCreds(null);
    try {
      let targetId = workingId;
      let targetHasAccount = Boolean((students.find((s) => s.id === targetId) || form)?.hasPortalAccount);
      let targetUsername = portalUsername;
      let targetEmail = email;

      // Save student first whenever triggered from the modal so temp credentials bind to a persisted Firestore doc
      if (options?.saveModalFirst || !targetId) {
        const saved = await persistStudentRecord();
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
          role: "student",
          recordId: targetId,
          portalUsername: targetUsername,
          portalEmail: targetEmail,
          linkSiblingStudentId: existingParentId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate temporary password.");

      // Sync modal, list, and profile state immediately so subsequent Save Student never reverts portalUsername or Auth metadata
      const syncedUsername = json.portalUsername || targetUsername || "";
      const syncedAuthEmail = json.authEmail || targetEmail || "";
      const syncedMustChange = json.mustChangePassword ?? !json.linkedParentAccount;
      setForm((prev) => ({
        ...prev,
        id: targetId,
        portalUsername: syncedUsername,
        authEmail: syncedAuthEmail,
        hasPortalAccount: true,
        mustChangePassword: syncedMustChange,
        sessionVersion: json.sessionVersion ?? prev.sessionVersion,
      }));
      setStudents((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? {
                ...s,
                portalUsername: syncedUsername,
                authEmail: syncedAuthEmail,
                hasPortalAccount: true,
                mustChangePassword: syncedMustChange,
                sessionVersion: json.sessionVersion ?? s.sessionVersion,
              }
            : s
        )
      );
      setProfileView((prev) =>
        prev && prev.id === targetId
          ? {
              ...prev,
              portalUsername: syncedUsername,
              authEmail: syncedAuthEmail,
              hasPortalAccount: true,
              mustChangePassword: syncedMustChange,
              sessionVersion: json.sessionVersion ?? prev.sessionVersion,
            }
          : prev
      );

      if (json.tempPassword) {
        setGeneratedTempCreds({
          tempPassword: json.tempPassword,
          expiresAt: json.expiresAt || "",
          whatsappUrl: json.whatsappUrl || "",
          portalUsername: json.portalUsername || targetUsername || "",
        });
      }
      showToast("success", json.message || "One-time temporary password generated.");
      await loadData();
    } catch (err: any) {
      showToast("error", err?.message || "Could not issue temporary password.");
    } finally {
      setIssuingResetId(null);
    }
  };

  const openStudentPreview = async (studentId: string) => {
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "student", id: studentId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Preview failed");
      window.open(json.redirectUrl, "_blank");
    } catch (err: any) {
      showToast("error", err?.message || "Could not launch student preview.");
    }
  };

  const [profileView, setProfileView] = useState<StudentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [certificateStudent, setCertificateStudent] = useState<StudentRecord | null>(null);
  const [reportStudent, setReportStudent] = useState<StudentRecord | null>(null);
  const [studentReports, setStudentReports] = useState<DailyClassReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  const viewStudentReports = async (student: StudentRecord) => {
    setReportStudent(student);
    setLoadingReports(true);
    try {
      const res = await fetch(`/api/portal/daily-reports?role=admin&studentId=${student.id}`);
      if (res.ok) {
        const j = await res.json();
        setStudentReports(j.reports || []);
      }
    } catch {
      showToast("error", "Failed to load student daily reports.");
    } finally {
      setLoadingReports(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, tRes, cRes, fRes] = await Promise.all([
        fetch("/api/admin/resource/students", { cache: "no-store" }),
        fetch("/api/admin/resource/teachers", { cache: "no-store" }),
        fetch("/api/admin/resource/courses", { cache: "no-store" }),
        fetch("/api/portal/fees?role=admin", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        const j = await sRes.json();
        setStudents(j.items || []);
      }
      if (tRes.ok) {
        const j = await tRes.json();
        setTeachers(j.items || []);
      }
      if (cRes.ok) {
        const j = await cRes.json();
        setCourses(j.items || []);
      }
      if (fRes.ok) {
        const fj = await fRes.json();
        const map: Record<string, FeeRecord> = {};
        for (const f of (fj.fees || []) as FeeRecord[]) {
          if (!map[f.studentId]) map[f.studentId] = f;
        }
        setFeesByStudent(map);
      }
    } catch {
      showToast("error", "Failed to load student records.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleIssueCertificate = async (st: StudentRecord) => {
    const certId = `CERT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const newCert: NonNullable<StudentRecord["certificates"]>[number] = {
      id: certId,
      courseName: st.selectedCourse,
      issuedAt: getDateIsoInTimeZone(new Date(), academyTz),
      referenceId: certId,
      status: "active",
    };
    const nextCerts = [...(st.certificates || []), newCert];
    try {
      const res = await fetch("/api/admin/resource/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: st.id, certificates: nextCerts }),
      });
      if (!res.ok) throw new Error("Failed");
      const updated = { ...st, certificates: nextCerts };
      setProfileView(updated);
      setStudents((prev) => prev.map((x) => (x.id === st.id ? updated : x)));
      showToast("success", `Certificate ${certId} issued to ${st.fullName}.`);
    } catch {
      showToast("error", "Could not issue certificate.");
    }
  };

  const handleToggleRevokeCertificate = async (st: StudentRecord, certId: string) => {
    const nextCerts: NonNullable<StudentRecord["certificates"]> = (st.certificates || []).map((c) =>
      c.id === certId ? { ...c, status: c.status === "revoked" ? "active" : "revoked" } : c
    );
    try {
      const res = await fetch("/api/admin/resource/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: st.id, certificates: nextCerts }),
      });
      if (!res.ok) throw new Error("Failed");
      const updated = { ...st, certificates: nextCerts };
      setProfileView(updated);
      setStudents((prev) => prev.map((x) => (x.id === st.id ? updated : x)));
      showToast("success", "Certificate status updated.");
    } catch {
      showToast("error", "Could not update certificate.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await persistStudentRecord();
      if (!saved) {
        setSaving(false);
        return;
      }
      showToast("success", `Student "${form.fullName}" saved.`);
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      showToast("error", err?.message || "Failed to save student.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/resource/students?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      showToast("success", "Student record deleted.");
      setDeleteTarget(null);
      await loadData();
    } catch {
      showToast("error", "Could not delete student.");
    } finally {
      setDeleting(false);
    }
  };

  const q = (search || globalSearch).toLowerCase().trim();
  const filtered = students.filter((s) => {
    if (statusFilter !== "All" && s.status !== statusFilter) return false;
    if (courseFilter !== "All" && s.selectedCourse !== courseFilter) return false;
    if (feeFilter !== "All") {
      const latestFee = feesByStudent[s.id];
      const effStatus = latestFee?.status || "due";
      if (feeFilter !== effStatus) return false;
    }
    if (q) {
      const hay = `${s.fullName} ${s.parentName || ""} ${s.email || ""} ${s.whatsappNumber} ${s.country} ${s.selectedCourse}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const paginatedStudents = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExport = () => {
    exportRecordsToCSV(
      "academy-students",
      [
        { key: "fullName", label: "Student Name" },
        { key: "parentName", label: "Parent/Guardian" },
        { key: "age", label: "Age" },
        { key: "gender", label: "Gender" },
        { key: "email", label: "Email" },
        { key: "whatsappNumber", label: "WhatsApp" },
        { key: "country", label: "Country" },
        { key: "timeZone", label: "Time Zone" },
        { key: "selectedCourse", label: "Course" },
        { key: "assignedTeacherName", label: "Teacher" },
        { key: "enrollmentDate", label: "Enrollment Date" },
        { key: "status", label: "Status" },
      ],
      filtered
    );
  };

  return (
    <AdminShell
      title="Student Management"
      subtitle="Manage enrolled students, teacher assignments, enrollment history, and notes."
      actions={
        <>
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => {
              setIsNew(true);
              setGeneratedTempCreds(null);
              setLinkParentStudentId("");
              setForm({ ...EMPTY_STUDENT, enrollmentDate: getDateIsoInTimeZone(new Date(), academyTz) });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Add Student</span>
          </button>
        </>
      }
    >
      {/* Filters */}
      <div className="bg-white dark:bg-[#0b231b] p-4 rounded-2xl border border-gray-200 dark:border-emerald-900/50 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search student, parent, phone..."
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
          {STUDENT_STATUSES.map((s) => (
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
          {Array.from(new Set(students.map((s) => s.selectedCourse).filter(Boolean))).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={feeFilter}
          onChange={(e) => {
            setFeeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
        >
          <option value="All">All Fee Statuses</option>
          <option value="due">Fee: Due</option>
          <option value="overdue">Fee: Overdue</option>
          <option value="paid">Fee: Paid</option>
          <option value="verifying">Fee: Verifying</option>
          <option value="waived">Fee: Waived</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 dark:bg-[#081d16] border-b border-gray-200 dark:border-emerald-900/60 uppercase text-[10px] text-gray-600 dark:text-gray-300">
              <tr>
                <th className="px-4 py-3.5 font-bold">Student</th>
                <th className="px-4 py-3.5 font-bold">Contact</th>
                <th className="px-4 py-3.5 font-bold">Course & Teacher</th>
                <th className="px-4 py-3.5 font-bold">Enrolled</th>
                <th className="px-4 py-3.5 font-bold">Status</th>
                <th className="px-4 py-3.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-emerald" />
                    Loading student records...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                    No students recorded yet. Click &quot;Add Student&quot; or convert a Trial Request.
                  </td>
                </tr>
              ) : (
                paginatedStudents.map((student) => {
                  const latestFee = feesByStudent[student.id];
                  return (
                  <tr key={student.id} className="hover:bg-gray-50/70 dark:hover:bg-emerald-950/30">
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-gray-900 dark:text-white text-sm block">
                        {student.fullName}
                      </span>
                      <span className="text-[11px] text-gray-500 block">
                        {student.parentName ? `Parent: ${student.parentName} • ` : ""}
                        {student.country}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <a
                        href={`https://wa.me/${String(student.whatsappNumber || "").replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{student.whatsappNumber}</span>
                      </a>
                      {student.email && (
                        <span className="block text-[11px] text-gray-500">{student.email}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-gray-900 dark:text-white block">
                        {student.selectedCourse}
                      </span>
                      <span className="text-[11px] text-gray-500 block">
                        Teacher: {student.assignedTeacherName || "Unassigned"}
                      </span>
                      {student.classTime && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-brand-emerald dark:text-brand-gold font-medium mt-0.5">
                          <Clock className="w-3 h-3" /> {student.classTime} {student.classDays ? `(${student.classDays})` : ""}
                        </span>
                      )}
                      {student.monthlyFee && (
                        <span className="inline-flex items-center gap-1.5 text-[10px] text-blue-700 dark:text-blue-300 font-semibold block">
                          <span>Fee: {student.feeCurrency || "USD"} {student.monthlyFee}/mo</span>
                          {latestFee && (
                            <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${
                              latestFee.status === "paid"
                                ? "bg-emerald-100 text-emerald-800"
                                : latestFee.status === "overdue"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}>
                              {latestFee.status}
                            </span>
                          )}
                        </span>
                      )}
                      {student.portalUsername && (
                        <span className="block text-[10px] text-amber-700 dark:text-amber-400 font-mono">
                          ID: {student.portalUsername}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-gray-500 whitespace-nowrap">
                      {student.enrollmentDate || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          student.status === "Active"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : student.status === "Completed"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                            : student.status === "Pending"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                        }`}
                      >
                        {student.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openStudentPreview(student.id)}
                          className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 hover:text-white text-blue-700 dark:text-blue-300"
                          title="Preview Student Portal (Read-Only)"
                          aria-label={`Preview student view for ${student.fullName}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => viewStudentReports(student)}
                          className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300"
                          title="View Sabaq Diary"
                          aria-label={`View Sabaq Diary for ${student.fullName}`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setCertificateStudent(student)}
                          className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-500 hover:text-white text-amber-700 dark:text-amber-300"
                          title="Generate Certificate"
                          aria-label={`Generate Certificate for ${student.fullName}`}
                        >
                          <Award className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setProfileView(student)}
                          className="p-2 rounded-lg bg-gray-100 dark:bg-emerald-950 hover:bg-brand-emerald hover:text-white"
                          title="View Student Profile"
                          aria-label={`View profile for ${student.fullName}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            setIsNew(false);
                            setGeneratedTempCreds(null);
                            setLinkParentStudentId("");
                            const sch = extractStudentSchedule(student);
                            setForm({
                              ...student,
                              weekdays: sch.weekdays,
                              startTime: sch.startTime,
                              durationMinutes: sch.durationMinutes,
                            });
                            setModalOpen(true);
                          }}
                          className="p-2 rounded-lg bg-gray-100 dark:bg-emerald-950 hover:bg-brand-deep hover:text-white"
                          title="Edit Student"
                          aria-label={`Edit student ${student.fullName}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(student)}
                          className="p-2 rounded-lg bg-red-50 dark:bg-red-950/50 hover:bg-red-600 hover:text-white text-red-600"
                          title="Delete Student"
                          aria-label={`Delete student ${student.fullName}`}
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
        <PaginationBar
          page={page}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="students"
        />
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <h3 className="font-serif text-xl font-bold">
                {isNew ? "Add New Student" : `Edit Student: ${form.fullName}`}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.fullName || ""}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Parent / Guardian Name</label>
                  <input
                    type="text"
                    value={form.parentName || ""}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">WhatsApp Number *</label>
                  <input
                    type="text"
                    required
                    value={form.whatsappNumber || ""}
                    onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Country</label>
                  <select
                    value={form.country || ""}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Select Country --</option>
                    {COUNTRIES_LIST.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Time Zone</label>
                  <select
                    value={form.timeZone || "Asia/Karachi"}
                    onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Age (Optional)</label>
                  <input
                    type="text"
                    value={form.age || ""}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Gender (Voluntary)</label>
                  <select
                    value={form.gender || "Prefer not to say"}
                    onChange={(e) =>
                      setForm({ ...form, gender: e.target.value as StudentRecord["gender"] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="Prefer not to say">Prefer not to say</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Selected Course</label>
                  <select
                    value={form.selectedCourse || ""}
                    onChange={(e) => setForm({ ...form, selectedCourse: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.title}>
                        {c.title}
                      </option>
                    ))}
                    <option value="Quran Reading Course (Nazra)">Quran Reading Course (Nazra)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Assigned Teacher</label>
                  <select
                    value={form.assignedTeacherId || ""}
                    onChange={(e) => {
                      const t = teachers.find((x) => x.id === e.target.value);
                      setForm({
                        ...form,
                        assignedTeacherId: e.target.value,
                        assignedTeacherName: t ? t.name : "",
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="">-- Unassigned --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Enrollment Date</label>
                  <input
                    type="date"
                    value={form.enrollmentDate || ""}
                    onChange={(e) => setForm({ ...form, enrollmentDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Student Status</label>
                  <select
                    value={form.status || "Active"}
                    onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    {STUDENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Monthly Tuition Fee</label>
                  <div className="flex gap-2">
                    <select
                      value={form.feeCurrency || "USD"}
                      onChange={(e) => setForm({ ...form, feeCurrency: e.target.value })}
                      className="w-24 px-2 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="PKR">PKR (Rs)</option>
                      <option value="CAD">CAD (C$)</option>
                      <option value="AUD">AUD (A$)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      placeholder="45"
                      value={form.monthlyFee || ""}
                      onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="font-semibold block mb-1">Due Day (1–28)</label>
                    <input
                      type="number"
                      min="1"
                      max="28"
                      value={form.feeDueDay ?? 5}
                      onChange={(e) => setForm({ ...form, feeDueDay: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Sibling Disc %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={form.siblingDiscountPct ?? 0}
                      onChange={(e) => setForm({ ...form, siblingDiscountPct: Number(e.target.value) })}
                      className="w-full px-2.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Family ID (Link Siblings)</label>
                    <input
                      type="text"
                      placeholder="FAM-01"
                      value={form.familyId || ""}
                      onChange={(e) => setForm({ ...form, familyId: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                    <select
                      aria-label="Link existing sibling family"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setForm({ ...form, familyId: e.target.value });
                      }}
                      className="mt-1 w-full px-2 py-1 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] text-[10px]"
                    >
                      <option value="">Link to existing family...</option>
                      {Array.from(
                        new Map(
                          students
                            .filter((x) => x.familyId && x.id !== form.id && !x.isDemo)
                            .map((x) => [x.familyId!, `${x.familyId} (${x.parentName || x.fullName})`])
                        ).entries()
                      ).map(([fid, label]) => (
                        <option key={fid} value={fid}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Structured Class Schedule */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/50 space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-brand-emerald dark:text-brand-gold" />
                  <span className="font-bold text-xs uppercase tracking-wider text-brand-deep dark:text-brand-gold">
                    Structured Class Schedule
                  </span>
                </div>
                <div>
                  <label className="font-semibold block mb-1.5">Class Weekdays (Select multiple)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAY_KEYS.map((day) => {
                      const active = (form.weekdays || []).includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const cur = form.weekdays || [];
                            const next = active ? cur.filter((d) => d !== day) : [...cur, day];
                            setForm({ ...form, weekdays: next, classDays: next.join(", ") });
                          }}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                            active
                              ? "bg-emerald-900 text-white border-emerald-900"
                              : "bg-white dark:bg-[#081d16] text-gray-700 dark:text-emerald-200 border-gray-200 dark:border-emerald-800"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Start Time ({form.timeZone || "Student TZ"})</label>
                    <select
                      value={form.startTime || "17:00"}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          startTime: e.target.value,
                          classTime: format24hTo12h(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Duration</label>
                    <select
                      value={Number(form.durationMinutes || 30)}
                      onChange={(e) => {
                        const mins = Number(e.target.value);
                        setForm({
                          ...form,
                          durationMinutes: mins,
                          classDuration: `${mins} mins`,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    >
                      {DURATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Live Class Meeting Link (Zoom / Google Meet URL)</label>
                  <input
                    type="url"
                    placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                    value={form.meetingLink || ""}
                    onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                </div>
              </div>

              {/* Learning Progress, Sibling Family & Referral */}
              <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800/60 space-y-3">
                <span className="font-bold text-xs uppercase tracking-wider text-brand-emerald dark:text-brand-gold block">
                  Quran Progress Metrics, Family Link & Referral
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">Qaida Lesson (1–28)</label>
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={form.qaidaLesson ?? 0}
                      onChange={(e) => setForm({ ...form, qaidaLesson: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">Nazra Current Juz (1–30)</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={form.nazraJuz ?? 0}
                      onChange={(e) => setForm({ ...form, nazraJuz: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">Attendance Streak</label>
                    <input
                      type="number"
                      min={0}
                      value={form.attendanceStreak ?? 0}
                      onChange={(e) => setForm({ ...form, attendanceStreak: Number(e.target.value) })}
                      className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">Completed Hifz Juz (comma-sep 1–30)</label>
                    <input
                      type="text"
                      placeholder="e.g. 30, 29, 1"
                      value={(form.hifzCompletedJuz || []).join(", ")}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          hifzCompletedJuz: e.target.value
                            .split(",")
                            .map((s) => Number(s.trim()))
                            .filter((n) => n >= 1 && n <= 30),
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">Referral Code (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. FAM-HAMNA10"
                      value={form.referralCode || ""}
                      onChange={(e) => setForm({ ...form, referralCode: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                </div>
              </div>

              {/* Student Portal Login (WhatsApp One-Time Temporary Password) */}
              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-brand-emerald dark:text-brand-gold" />
                    <span className="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-300">
                      Parent / Student Portal Access (WhatsApp One-Time Temp Password)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={issuingResetId !== null}
                    onClick={() =>
                      issueStudentPasswordReset(
                        form.id,
                        form.portalUsername,
                        form.email || form.authEmail,
                        linkParentStudentId || undefined,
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
                        : linkParentStudentId
                        ? "Save & Link to Parent Login"
                        : isNew || !form.id
                        ? "Save Student & Issue 1-Time Password"
                        : "Save & Generate 1-Time Admission Password"}
                    </span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Portal Username / Login ID</label>
                    <input
                      type="text"
                      placeholder="e.g. parent.ali"
                      value={form.portalUsername || ""}
                      onChange={(e) => setForm({ ...form, portalUsername: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Firebase Auth Status</label>
                    <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 text-[11px]">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {form.hasPortalAccount
                          ? form.mustChangePassword
                            ? "Temp Password Issued (24h — Must Change on 1st Login)"
                            : "Firebase Auth Active (Parent-Owned Password)"
                          : isNew
                          ? "Save student first to issue admission password"
                          : "No portal account yet — Generate 1-Time Password"}
                      </span>
                    </div>
                  </div>
                </div>
                {!isNew && !form.hasPortalAccount && (
                  <div>
                    <label className="font-semibold block mb-1 text-[11px]">
                      Or Link Sibling Under an Existing Parent Portal Account (Optional)
                    </label>
                    <select
                      value={linkParentStudentId}
                      onChange={(e) => setLinkParentStudentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16] text-xs"
                    >
                      <option value="">-- Create New Standalone Parent Login --</option>
                      {students
                        .filter((s) => s.id !== form.id && s.hasPortalAccount && !s.isDemo)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.parentName || s.fullName} ({s.portalUsername || s.email || s.id.slice(0, 8)})
                          </option>
                        ))}
                    </select>
                  </div>
                )}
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
                        className="flex-1 min-w-[200px] text-[11px] font-mono px-2.5 py-1.5 rounded bg-white dark:bg-[#05130e] border border-emerald-200 dark:border-emerald-800"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `Portal Login: ${generatedTempCreds.portalUsername}\nTemporary Password: ${generatedTempCreds.tempPassword}`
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
                <p className="text-[11px] text-gray-500">
                  Security Policy: Temporary passwords expire on first login or within 24 hours. Parent sets their own permanent password immediately and Admin never sees it.
                </p>
              </div>

              <div>
                <label className="font-semibold block mb-1">Administrative Notes</label>
                <textarea
                  rows={3}
                  value={form.adminNotes || ""}
                  onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-emerald-900">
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
                  {saving ? "Saving..." : "Save Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Profile Drawer/Modal */}
      {profileView && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-xl w-full p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-brand-deep text-brand-gold flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-bold">{profileView.fullName}</h3>
                  <p className="text-xs text-gray-500">
                    {profileView.status} • Enrolled {profileView.enrollmentDate}
                  </p>
                </div>
              </div>
              <button onClick={() => setProfileView(null)} className="p-1 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50 dark:bg-[#081d16] p-4 rounded-2xl border border-gray-100 dark:border-emerald-900/40">
              <div>
                <span className="text-gray-400 block">Parent/Guardian</span>
                <span className="font-semibold">{profileView.parentName || "—"}</span>
              </div>
              <div>
                <span className="text-gray-400 block">WhatsApp</span>
                <span className="font-semibold">{profileView.whatsappNumber}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Email</span>
                <span className="font-semibold">{profileView.email || "—"}</span>
              </div>
              <div>
                <span className="text-gray-400 block">Country & Time Zone</span>
                <span className="font-semibold">
                  {profileView.country} ({profileView.timeZone})
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Selected Course</span>
                <span className="font-semibold text-brand-emerald dark:text-brand-gold">
                  {profileView.selectedCourse}
                </span>
              </div>
              <div>
                <span className="text-gray-400 block">Assigned Teacher</span>
                <span className="font-semibold">{profileView.assignedTeacherName || "Unassigned"}</span>
              </div>
              <div className="col-span-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40">
                <span className="text-gray-500 dark:text-emerald-300 block font-bold mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Class Schedule & Timing
                </span>
                <p className="font-semibold text-emerald-900 dark:text-emerald-100">
                  {profileView.classTime || "Timing not set"} • {profileView.classDays || "Days not set"} ({profileView.classDuration || "30 mins"})
                </p>
                {profileView.meetingLink && (
                  <a
                    href={profileView.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                  >
                    <Video className="w-3 h-3" /> Join Live Class
                  </a>
                )}
              </div>
              <div className="col-span-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Student Portal Access (Firebase Auth)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openStudentPreview(profileView.id)}
                      className="text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:underline flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Preview Student View
                    </button>
                    <button
                      type="button"
                      disabled={issuingResetId === profileView.id}
                      onClick={() =>
                        issueStudentPasswordReset(
                          profileView.id,
                          profileView.portalUsername,
                          profileView.email || profileView.authEmail
                        )
                      }
                      className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <Key className="w-3 h-3" />
                      {issuingResetId === profileView.id ? "Generating..." : "Issue 1-Time Temp Password"}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-gray-400 block text-[10px]">Portal Username:</span>
                    <span className="font-mono font-bold">{profileView.portalUsername || "Not set"}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px]">Account Status:</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {profileView.hasPortalAccount
                        ? profileView.mustChangePassword
                          ? "Temp Password Pending 1st Login"
                          : "Firebase Auth Active"
                        : "Not Provisioned"}
                    </span>
                  </div>
                </div>
                {generatedTempCreds && (
                  <div className="pt-2 border-t border-amber-200/70 dark:border-amber-800/40 space-y-1.5">
                    <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 block">
                      One-Time Temp Password (Shown once — expires in 24h or 1st use):
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={`User: ${generatedTempCreds.portalUsername} | Pass: ${generatedTempCreds.tempPassword}`}
                        className="flex-1 min-w-[180px] text-[10px] font-mono px-2 py-1 rounded bg-white dark:bg-[#05130e]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `Portal Login: ${generatedTempCreds.portalUsername}\nTemporary Password: ${generatedTempCreds.tempPassword}`
                          );
                          setCopiedResetLink(true);
                          setTimeout(() => setCopiedResetLink(false), 2000);
                        }}
                        className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-bold"
                      >
                        {copiedResetLink ? "Copied!" : "Copy"}
                      </button>
                      {generatedTempCreds.whatsappUrl && (
                        <a
                          href={generatedTempCreds.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded bg-[#25D366] text-white text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3 h-3" /> Send WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
              {profileView.monthlyFee && (
                <div className="col-span-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <div>
                      <span className="text-[10px] text-gray-400 uppercase font-bold block">Monthly Tuition Fee</span>
                      <span className="font-bold text-sm text-blue-900 dark:text-blue-100">
                        {profileView.feeCurrency || "USD"} {profileView.monthlyFee} / Month
                      </span>
                    </div>
                  </div>
                </div>
              )}
              {profileView.trialReferenceId && (
                <div className="col-span-2">
                  <span className="text-gray-400 block">Trial History Reference</span>
                  <span className="font-mono font-bold">{profileView.trialReferenceId}</span>
                </div>
              )}
            </div>

            {profileView.adminNotes && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-xs">
                <span className="font-bold block mb-1">Admin Notes:</span>
                <p>{profileView.adminNotes}</p>
              </div>
            )}

            {/* Earned Course Certificates (Issue / Revoke) */}
            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-800 dark:text-white">
                  Issued Certificates ({(profileView.certificates || []).length})
                </span>
                <button
                  type="button"
                  onClick={() => handleIssueCertificate(profileView)}
                  className="px-2.5 py-1 rounded-lg bg-brand-deep text-white font-bold text-[11px] hover:bg-brand-emerald"
                >
                  + Issue Official Certificate
                </button>
              </div>
              {(profileView.certificates || []).length > 0 && (
                <div className="space-y-1.5">
                  {(profileView.certificates || []).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800"
                    >
                      <div>
                        <span className="font-bold">{c.courseName}</span>
                        <span className="text-[10px] text-gray-500 block">
                          {c.issuedAt} • Ref: {c.referenceId} {c.status === "revoked" ? "• REVOKED" : ""}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleRevokeCertificate(profileView, c.id)}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          c.status === "revoked"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {c.status === "revoked" ? "Reissue" : "Revoke"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-emerald-900">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const st = profileView;
                    setProfileView(null);
                    viewStudentReports(st);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-xs font-bold hover:bg-emerald-200 flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Sabaq Diary
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const st = profileView;
                    setProfileView(null);
                    setCertificateStudent(st);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-200 flex items-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5" /> Certificate
                </button>
              </div>
              <button
                onClick={() => setProfileView(null)}
                className="px-4 py-2 rounded-xl bg-brand-deep text-white text-xs font-semibold"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Sabaq Reports Modal */}
      {reportStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-brand-emerald" />
                <h3 className="font-serif text-lg font-bold">
                  Daily Sabaq Diary: {reportStudent.fullName}
                </h3>
              </div>
              <button onClick={() => setReportStudent(null)} className="p-1 text-gray-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {loadingReports ? (
                <div className="py-12 text-center text-xs text-gray-500">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-emerald mb-2" />
                  Loading diary reports...
                </div>
              ) : studentReports.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-400">
                  No daily class reports logged yet for this student.
                </div>
              ) : (
                studentReports.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900/50 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-brand-emerald" /> {r.date}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.attendance === "Present"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : r.attendance === "Absent"
                            ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {r.attendance}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white dark:bg-[#05130e] p-2.5 rounded-xl border border-gray-100 dark:border-emerald-900/30">
                      <div>
                        <span className="text-[10px] text-gray-400 block font-bold">سبق (Sabaq)</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">{r.sabaq || "—"}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 block font-bold">سبقی (Sabqi)</span>
                        <span className="font-semibold">{r.sabqi || "—"}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 block font-bold">منزل (Manzil)</span>
                        <span className="font-semibold">{r.manzil || "—"}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
                      <span>Tajweed Mistakes: <strong className="text-red-500">{r.tajweedMistakes ?? 0}</strong></span>
                      <div className="flex items-center gap-1 text-amber-500">
                        <Star className="w-3 h-3 fill-amber-500" />
                        <span className="font-bold">{r.rating}/5</span>
                      </div>
                    </div>
                    {r.teacherNotes && (
                      <p className="text-[11px] italic bg-amber-50/50 dark:bg-amber-950/20 p-2 rounded-lg text-amber-900 dark:text-amber-300">
                        Teacher: {r.teacherNotes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-100 dark:border-emerald-900">
              <button
                onClick={() => setReportStudent(null)}
                className="px-4 py-2 rounded-xl bg-brand-deep text-white text-xs font-semibold"
              >
                Close Diary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Course Completion Certificate Modal */}
      {certificateStudent && (
        <CertificateModal
          open={Boolean(certificateStudent)}
          onClose={() => setCertificateStudent(null)}
          studentName={certificateStudent.fullName}
          courseName={certificateStudent.selectedCourse}
        />
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Student Record"
        message={`Are you sure you want to delete "${deleteTarget?.fullName}"?`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </AdminShell>
  );
}
