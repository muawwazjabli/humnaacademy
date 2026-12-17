"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { DEFAULT_ACADEMY_TIMEZONE } from "@/lib/constants";
import { getMonthIsoInTimeZone } from "@/lib/schedule-utils";
import { MonthlyParentReport, StudentRecord } from "@/types";
import { ParentReportPrintModal } from "@/components/ReceiptAndReportModals";
import { FileBarChart, Printer, Loader2, Sparkles, Trash2, CheckCircle2, MessageCircle } from "lucide-react";

export default function AdminParentReportsPage() {
  const { showToast } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [reports, setReports] = useState<MonthlyParentReport[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [month, setMonth] = useState(getMonthIsoInTimeZone(new Date(), academyTz));
  const [teacherComment, setTeacherComment] = useState("");
  const [previewReport, setPreviewReport] = useState<MonthlyParentReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MonthlyParentReport | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, sRes] = await Promise.all([
        fetch("/api/portal/parent-reports?role=admin", { cache: "no-store" }),
        fetch("/api/admin/resource/students"),
      ]);
      const [rData, sData] = await Promise.all([rRes.json(), sRes.json()]);
      setReports(rData.reports || []);
      setStudents(sData.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleGenerateOne = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/portal/parent-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requesterRole: "admin",
          studentId: selectedStudentId,
          month,
          teacherComment,
          published: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate report");
      setTeacherComment("");
      await loadAll();
      setPreviewReport(data.report);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/portal/parent-reports?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete report");
      showToast("success", "Monthly report deleted.");
      setDeleteTarget(null);
      await loadAll();
    } catch (err: any) {
      showToast("error", err?.message || "Could not delete monthly report.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="Monthly Parent Reports"
      subtitle="One-click aggregated attendance, Sabaq progress, exam results & fee summary for parents (printable PDF & Student Portal)"
    >
      <div className="space-y-6">
        {/* Generator Card */}
        <form
          onSubmit={handleGenerateOne}
          className="bg-white dark:bg-[#0b231b] rounded-2xl border border-emerald-200 dark:border-emerald-800 p-5 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-amber-300">
            <Sparkles className="w-4 h-4" />
            One-Click Monthly Report Generator
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="md:col-span-2">
              <label className="block font-bold mb-1">Student *</label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
              >
                <option value="">-- Select Student --</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.selectedCourse})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Month *</label>
              <input
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={generating}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileBarChart className="w-4 h-4" />}
                Generate Report
              </button>
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-bold mb-1">Teacher / Academy Comment (optional — auto-drafted if blank)</label>
            <input
              type="text"
              value={teacherComment}
              onChange={(e) => setTeacherComment(e.target.value)}
              placeholder="Optional personal note for the parent report card..."
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
            />
          </div>
        </form>

        {/* Generated Reports Table */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
            </div>
          ) : reports.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No monthly parent reports generated yet. Select a student above to generate one in one click.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-emerald-950/50 text-gray-600 dark:text-emerald-200 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Student & Month</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Exams</th>
                    <th className="px-4 py-3">Fee Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                  {reports.map((rep) => (
                    <tr key={rep.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 dark:text-white">{rep.studentName}</p>
                        <p className="text-[11px] text-gray-500">
                          {rep.month} • {rep.courseName}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          {rep.classesAttended}/{rep.classesHeld} ({rep.attendanceRatePct}%)
                        </span>
                        <p className="text-[10px] text-gray-400">Avg Rating: {rep.averageRating}/5</p>
                      </td>
                      <td className="px-4 py-3">{rep.examSummaries?.length || 0} exam(s)</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase">
                          <CheckCircle2 className="w-3 h-3" />
                          {rep.feeStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewReport(rep)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900 text-white font-bold text-[11px]"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          View / Print PDF
                        </button>
                        {(() => {
                          const st = students.find((x) => x.id === rep.studentId);
                          const waNum = String(st?.whatsappNumber || "").replace(/\D/g, "");
                          if (!waNum) return null;
                          const msg = `Assalamu Alaikum ${rep.parentName || rep.studentName}, here is ${rep.studentName}'s ${rep.month} Progress Summary: Attendance ${rep.classesAttended}/${rep.classesHeld} (${rep.attendanceRatePct}%), Avg Rating ${rep.averageRating}/5, Fee Status: ${rep.feeStatus}. Remarks: ${rep.teacherComment || "Ma sha Allah steady progress."}`;
                          return (
                            <a
                              href={`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white font-bold text-[11px]"
                              title="Share summary on WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rep)}
                          aria-label="Delete report"
                          title="Delete"
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ParentReportPrintModal report={previewReport} onClose={() => setPreviewReport(null)} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Monthly Parent Report?"
        message={`This will permanently remove ${deleteTarget?.studentName}'s ${deleteTarget?.month || ""} report.`}
        confirmLabel="Delete Report"
      />
    </AdminShell>
  );
}
