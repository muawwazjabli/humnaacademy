"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { ExamRecord, ExamType, StudentRecord } from "@/types";
import { DEFAULT_ACADEMY_TIMEZONE, EXAM_TYPES } from "@/lib/constants";
import { getDateIsoInTimeZone } from "@/lib/schedule-utils";
import { PaginationBar } from "@/components/PaginationBar";
import { Award, Plus, Search, Trash2, Loader2, X, CheckCircle2, AlertCircle } from "lucide-react";

export default function AdminExamsPage() {
  const { globalSearch, showToast } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExamRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    studentId: "",
    type: "Qaida test" as ExamType,
    date: getDateIsoInTimeZone(new Date(), academyTz),
    score: "90/100",
    sabaqScore: "",
    sabqiScore: "",
    manzilScore: "",
    examinerNotes: "",
    result: "Pass" as "Pass" | "Needs work",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [eRes, sRes] = await Promise.all([
        fetch("/api/portal/exams?role=admin", { cache: "no-store" }),
        fetch("/api/admin/resource/students"),
      ]);
      const [eData, sData] = await Promise.all([eRes.json(), sRes.json()]);
      setExams(eData.exams || []);
      setStudents(sData.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/portal/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, requesterRole: "admin" }),
      });
      if (!res.ok) throw new Error("Failed to save assessment");
      setModalOpen(false);
      await loadAll();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/portal/exams?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      showToast("success", "Exam record deleted.");
      setDeleteTarget(null);
      await loadAll();
    } catch (err: any) {
      showToast("error", err?.message || "Could not delete exam record.");
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = (search || globalSearch || "").toLowerCase();
    return exams.filter((ex) => {
      if (typeFilter !== "all" && ex.type !== typeFilter) return false;
      if (resultFilter !== "all" && ex.result !== resultFilter) return false;
      if (q) {
        const match =
          ex.studentName.toLowerCase().includes(q) ||
          ex.type.toLowerCase().includes(q) ||
          (ex.examinerNotes || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [exams, typeFilter, resultFilter, search, globalSearch]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell
      title="Exams & Student Assessments"
      subtitle="Qaida, Nazra, Tajweed, Hifz (Sabaq / Sabqi / Manzil) & Monthly evaluations"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold shadow-md"
        >
          <Plus className="w-4 h-4" />
          Record Assessment
        </button>
      }
    >
      <div className="space-y-5">
        <div className="bg-white dark:bg-[#0b231b] p-4 rounded-2xl border border-gray-200 dark:border-emerald-800 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student or examiner notes..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-emerald-950/30"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
          >
            <option value="all">All Assessment Types</option>
            {EXAM_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={resultFilter}
            onChange={(e) => {
              setResultFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
          >
            <option value="all">All Results</option>
            <option value="Pass">Pass</option>
            <option value="Needs work">Needs work</option>
          </select>
        </div>

        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">No exam assessments recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-emerald-950/50 text-gray-600 dark:text-emerald-200 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Date & Student</th>
                    <th className="px-4 py-3">Assessment Type</th>
                    <th className="px-4 py-3">Score / Grade</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3">Examiner & Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                  {paginated.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 dark:text-white">{ex.studentName}</p>
                        <p className="text-[11px] text-gray-500">{ex.date}</p>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <p>{ex.type}</p>
                        {ex.sabaqScore && (
                          <p className="text-[10px] text-gray-500">
                            Sabaq: {ex.sabaqScore} • Sabqi: {ex.sabqiScore || "-"} • Manzil: {ex.manzilScore || "-"}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-emerald-800 dark:text-emerald-300">{ex.score}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            ex.result === "Pass"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {ex.result === "Pass" ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                          {ex.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-[11px] text-gray-500">{ex.teacherName || "Examiner"}</p>
                        <p className="truncate text-gray-700 dark:text-emerald-100">{ex.examinerNotes || "-"}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ex)}
                          aria-label="Delete assessment"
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
          <PaginationBar
            page={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="assessments"
          />
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                Record Student Exam / Assessment
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateExam} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Student *</label>
                <select
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                >
                  <option value="">-- Choose Student --</option>
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.selectedCourse})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Assessment Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as ExamType })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    {EXAM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Exam Date</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Score / Grade *</label>
                  <input
                    type="text"
                    required
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: e.target.value })}
                    placeholder="e.g. 92/100 or A"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Result</label>
                  <select
                    value={form.result}
                    onChange={(e) => setForm({ ...form, result: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    <option value="Pass">Pass</option>
                    <option value="Needs work">Needs work</option>
                  </select>
                </div>
              </div>
              {form.type.startsWith("Hifz") && (
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Sabaq Score"
                    value={form.sabaqScore}
                    onChange={(e) => setForm({ ...form, sabaqScore: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                  <input
                    type="text"
                    placeholder="Sabqi Score"
                    value={form.sabqiScore}
                    onChange={(e) => setForm({ ...form, sabqiScore: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                  <input
                    type="text"
                    placeholder="Manzil Score"
                    value={form.manzilScore}
                    onChange={(e) => setForm({ ...form, manzilScore: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
              )}
              <div>
                <label className="block font-bold mb-1">Examiner Notes</label>
                <textarea
                  rows={3}
                  value={form.examinerNotes}
                  onChange={(e) => setForm({ ...form, examinerNotes: e.target.value })}
                  placeholder="Feedback on Makharij, fluency, Tajweed rules, or revision areas..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-emerald-900 text-white font-bold">
                  {saving ? "Saving..." : "Save Exam Result"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Exam Assessment?"
        message={`This will permanently remove ${deleteTarget?.studentName}'s ${deleteTarget?.type || "exam"} record (${deleteTarget?.date || ""}).`}
        confirmLabel="Delete Assessment"
      />
    </AdminShell>
  );
}
