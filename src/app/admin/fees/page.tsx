"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { usePublicData } from "@/components/PublicDataContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { FeeRecord, StudentRecord } from "@/types";
import { DEFAULT_ACADEMY_TIMEZONE, PAYMENT_METHODS } from "@/lib/constants";
import { computeNetFee, getDateIsoInTimeZone, getMonthIsoInTimeZone, getSiblingDiscountPct } from "@/lib/schedule-utils";
import { FeeReceiptModal } from "@/components/ReceiptAndReportModals";
import { PaginationBar } from "@/components/PaginationBar";
import {
  Plus,
  Search,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Clock,
  Loader2,
  Trash2,
  X,
  MessageCircle,
} from "lucide-react";

export default function AdminFeesPage() {
  const { globalSearch, showToast } = useAdmin();
  const { settings } = usePublicData();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [summary, setSummary] = useState({
    collectedThisMonth: 0,
    totalCollected: 0,
    paidCount: 0,
    outstandingAmount: 0,
    overdueCount: 0,
    dueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [receiptFee, setReceiptFee] = useState<FeeRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [payModalFee, setPayModalFee] = useState<FeeRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);

  const defaultMonth = getMonthIsoInTimeZone(new Date(), academyTz);
  const defaultToday = getDateIsoInTimeZone(new Date(), academyTz);

  const [form, setForm] = useState({
    studentId: "",
    month: defaultMonth,
    grossAmount: "45",
    currency: "USD",
    dueDay: 5,
    dueDate: `${defaultMonth}-05`,
    siblingDiscountPct: 0,
    discountAmount: 0,
    status: "due" as FeeRecord["status"],
    paymentMethod: "Bank Transfer",
    notes: "",
  });

  const [payForm, setPayForm] = useState({
    status: "paid" as FeeRecord["status"],
    paymentDate: defaultToday,
    paymentMethod: "Bank Transfer",
    notes: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [feeRes, stRes] = await Promise.all([
        fetch("/api/portal/fees?role=admin", { cache: "no-store" }),
        fetch("/api/admin/resource/students", { cache: "no-store" }),
      ]);
      const feeData = await feeRes.json();
      const stData = await stRes.json();
      if (feeRes.ok) {
        setFees(feeData.fees || []);
        if (feeData.summary) setSummary(feeData.summary);
      }
      if (stRes.ok) {
        setStudents(stData.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectStudent = (sid: string) => {
    const st = students.find((s) => s.id === sid);
    const dueDay = Number(st?.feeDueDay || 5);
    const monthPrefix = form.month.slice(0, 7);
    const famCount = st?.familyId
      ? students.filter((x) => x.familyId && x.familyId === st.familyId && !x.isDemo).length
      : 1;
    const autoSiblingPct = getSiblingDiscountPct(famCount, settings);
    setForm((prev) => ({
      ...prev,
      studentId: sid,
      grossAmount: st?.monthlyFee || prev.grossAmount || "45",
      currency: st?.feeCurrency || prev.currency || "USD",
      dueDay,
      dueDate: `${monthPrefix}-${String(Math.min(28, Math.max(1, dueDay))).padStart(2, "0")}`,
      siblingDiscountPct: Number(st?.siblingDiscountPct ? st.siblingDiscountPct : autoSiblingPct),
      discountAmount: Number(st?.discountAmount || 0),
    }));
  };

  const handleCreateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/portal/fees?role=admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, requesterRole: "admin", adminWrite: true }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed to create invoice");
      }
      setCreateOpen(false);
      showToast("success", "Fee invoice created.");
      await loadAll();
    } catch (err: any) {
      showToast("error", err.message || "Failed to create invoice.");
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalFee) return;
    setSaving(true);
    try {
      const res = await fetch("/api/portal/fees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: payModalFee.id, ...payForm }),
      });
      if (!res.ok) throw new Error("Failed to update payment");
      setPayModalFee(null);
      showToast("success", "Fee payment recorded.");
      await loadAll();
    } catch (err: any) {
      showToast("error", err.message || "Failed to update payment.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/portal/fees?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete invoice.");
      showToast("success", "Fee invoice deleted.");
      setDeleteTarget(null);
      await loadAll();
    } catch (err: any) {
      showToast("error", err?.message || "Could not delete fee invoice.");
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    const q = (search || globalSearch || "").toLowerCase();
    return fees.filter((f) => {
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (q) {
        const match =
          f.studentName.toLowerCase().includes(q) ||
          (f.month || "").toLowerCase().includes(q) ||
          (f.receiptNumber || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [fees, statusFilter, search, globalSearch]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const computedPreviewNet = computeNetFee(
    Number(form.grossAmount || 0),
    Number(form.siblingDiscountPct || 0),
    Number(form.discountAmount || 0)
  );

  return (
    <AdminShell
      title="Fee Ledger & Receipts"
      subtitle="Monthly student tuition invoices, sibling discounts, due/overdue tracking & printable receipts"
      actions={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold shadow-md"
        >
          <Plus className="w-4 h-4" />
          New Fee Invoice
        </button>
      }
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase">Collected This Month</p>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                ${summary.collectedThisMonth}
              </p>
              <p className="text-[11px] text-gray-400">
                All-time paid: ${summary.totalCollected ?? 0} ({summary.paidCount ?? 0} invoices)
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-amber-200 dark:border-amber-800 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase">Outstanding Balance</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">
                ${summary.outstandingAmount}
              </p>
              <p className="text-[11px] text-gray-400">{summary.dueCount} pending invoices</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-900/40 flex items-center justify-center text-amber-700">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-rose-200 dark:border-rose-900/60 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase">Overdue Invoices</p>
              <p className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1">
                {summary.overdueCount}
              </p>
              <p className="text-[11px] text-gray-400">Requires reminder follow-up</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Filters */}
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
              placeholder="Search student, month (2026-12), or receipt #..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-emerald-950/30"
            />
          </div>
          <select
            aria-label="Filter fee invoices by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d] font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="due">Due</option>
            <option value="overdue">Overdue</option>
            <option value="verifying">Verifying Proof</option>
            <option value="paid">Paid</option>
            <option value="waived">Waived</option>
          </select>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-500 dark:text-emerald-200/70">
            <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-emerald-950/60">
              Showing {filtered.length} of {fees.length} invoices
              {statusFilter !== "all" ? ` • Status: ${statusFilter}` : ""}
            </span>
            {(statusFilter !== "all" || search) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setSearch("");
                  setPage(1);
                }}
                className="text-emerald-800 dark:text-emerald-300 underline hover:no-underline"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-700" />
            </div>
          ) : paginated.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No fee records match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-gray-50 dark:bg-emerald-950/50 text-gray-600 dark:text-emerald-200 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Month / Due Date</th>
                    <th className="px-4 py-3">Amount & Discounts</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Payment Details</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                  {paginated.map((fee) => (
                    <tr key={fee.id} className="hover:bg-gray-50/70 dark:hover:bg-emerald-950/20">
                      <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">{fee.studentName}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800 dark:text-emerald-100">{fee.month}</p>
                        <p className="text-[11px] text-gray-500">Due: {fee.dueDate || "Monthly"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 dark:text-white">
                          {fee.currency} {fee.netAmount ?? fee.amount}
                        </p>
                        {(fee.siblingDiscountPct || fee.discountAmount) ? (
                          <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                            {fee.siblingDiscountPct ? `Sibling ${fee.siblingDiscountPct}% ` : ""}
                            {fee.discountAmount ? `Disc -${fee.currency}${fee.discountAmount}` : ""}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            fee.status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : fee.status === "overdue"
                              ? "bg-rose-100 text-rose-800"
                              : fee.status === "waived"
                              ? "bg-gray-100 text-gray-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {fee.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-emerald-200/80">
                        {fee.paymentDate ? (
                          <>
                            <p>{fee.paymentDate}</p>
                            <p className="text-[10px] text-gray-400">
                              {fee.paymentMethod || "Manual"} {fee.receiptNumber ? `• ${fee.receiptNumber}` : ""}
                            </p>
                          </>
                        ) : (
                          <span className="text-gray-400 italic">Not recorded</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {fee.status !== "paid" && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayModalFee(fee);
                                setPayForm({
                                  status: "paid",
                                  paymentDate: getDateIsoInTimeZone(new Date(), academyTz),
                                  paymentMethod: fee.paymentMethod || "Bank Transfer",
                                  notes: fee.notes || "",
                                });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-900 text-white font-bold hover:bg-emerald-800 text-[11px]"
                            >
                              Record Payment
                            </button>
                          )}
                          {fee.status !== "paid" && fee.status !== "waived" && (() => {
                            const st = students.find((x) => x.id === fee.studentId);
                            const waNum = String(st?.whatsappNumber || "").replace(/\D/g, "");
                            if (!waNum) return null;
                            const msg = `Assalamu Alaikum ${st?.parentName || fee.studentName}, gentle reminder regarding ${fee.studentName}'s tuition fee (${fee.month}: ${fee.currency} ${fee.netAmount ?? fee.amount}, due ${fee.dueDate || "monthly"}). Please let us know once paid.`;
                            return (
                              <a
                                href={`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Send WhatsApp fee reminder"
                                title="Send WhatsApp Due Reminder"
                                className="p-1.5 rounded-lg bg-[#25D366] text-white hover:opacity-90"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => setReceiptFee(fee)}
                            aria-label={fee.status === "paid" || fee.status === "waived" ? "Print fee receipt" : "Print tuition invoice"}
                            title={fee.status === "paid" || fee.status === "waived" ? "View / Print Receipt" : "View / Print Invoice"}
                            className="p-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 hover:bg-gray-100 dark:hover:bg-emerald-900/50"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(fee)}
                            aria-label="Delete invoice"
                            title="Delete Invoice"
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
            itemLabel="invoices"
          />
        </div>
      </div>

      {/* Create Invoice Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-400" />
                Create Monthly Fee Invoice
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFee} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1">Select Student *</label>
                <select
                  required
                  value={form.studentId}
                  onChange={(e) => handleSelectStudent(e.target.value)}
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
                  <label className="block font-bold mb-1">Month (YYYY-MM)</label>
                  <input
                    type="month"
                    value={form.month.slice(0, 7)}
                    onChange={(e) => setForm({ ...form, month: e.target.value, dueDate: `${e.target.value}-${String(form.dueDay).padStart(2, "0")}` })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">Gross Amount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.grossAmount}
                    onChange={(e) => setForm({ ...form, grossAmount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Currency</label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                    <option value="CAD">CAD</option>
                    <option value="AUD">AUD</option>
                    <option value="PKR">PKR</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Initial Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  >
                    <option value="due">Due</option>
                    <option value="paid">Paid</option>
                    <option value="waived">Waived</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Sibling Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.siblingDiscountPct}
                    onChange={(e) => setForm({ ...form, siblingDiscountPct: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Flat Student Discount</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discountAmount}
                    onChange={(e) => setForm({ ...form, discountAmount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 font-bold text-emerald-900 dark:text-emerald-200">
                Net Payable Amount: {form.currency} {computedPreviewNet}
              </div>
              <div>
                <label className="block font-bold mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional billing or family note..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-900 text-white font-bold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {payModalFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Record Payment — {payModalFee.studentName}</h3>
              <button type="button" onClick={() => setPayModalFee(null)} aria-label="Close" title="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-emerald-950/30">
                <p>Period: <strong>{payModalFee.month}</strong></p>
                <p>Amount: <strong>{payModalFee.currency} {payModalFee.netAmount ?? payModalFee.amount}</strong></p>
              </div>
              <div>
                <label className="block font-bold mb-1">New Status</label>
                <select
                  value={payForm.status}
                  onChange={(e) => setPayForm({ ...payForm, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                >
                  <option value="paid">Paid</option>
                  <option value="waived">Waived</option>
                  <option value="due">Due</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Payment Date</label>
                <input
                  type="date"
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Payment Method</label>
                <select
                  value={payForm.paymentMethod}
                  onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Notes</label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayModalFee(null)} className="px-4 py-2 rounded-xl border font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-emerald-900 text-white font-bold">
                  {saving ? "Saving..." : "Confirm & Issue Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <FeeReceiptModal fee={receiptFee} onClose={() => setReceiptFee(null)} />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Fee Invoice?"
        message={`This will permanently remove ${deleteTarget?.studentName}'s fee invoice (${deleteTarget?.month || ""}).`}
        confirmLabel="Delete Invoice"
      />
    </AdminShell>
  );
}
