"use client";

import React from "react";
import { X, Printer, CheckCircle2, Award, Calendar, User, Wallet } from "lucide-react";
import type { FeeRecord, MonthlyParentReport } from "@/types";
import { DEFAULT_ACADEMY_TIMEZONE, resolveSiteUrl } from "@/lib/constants";
import { getDateIsoInTimeZone } from "@/lib/schedule-utils";
import { usePublicData } from "./PublicDataContext";

function openPrintWindow(title: string, htmlBody: string) {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; padding: 32px; max-width: 760px; margin: 0 auto; }
  .header { border-bottom: 3px solid #064e3b; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
  .brand { font-size: 22px; font-weight: bold; color: #064e3b; }
  .meta { font-size: 12px; color: #4b5563; text-align: right; }
  h2 { font-size: 16px; color: #064e3b; margin: 18px 0 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: 13px; }
  th, td { border: 1px solid #e5e7eb; padding: 8px 10px; text-align: left; }
  th { background: #f3f4f6; font-weight: 600; }
  .badge { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: bold; background: #d1fae5; color: #065f46; }
  .footer { margin-top: 28px; font-size: 11px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 10px; text-align: center; }
  @media print { body { padding: 12px; } }
</style>
</head>
<body>
${htmlBody}
<script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function FeeReceiptModal({
  fee,
  onClose,
}: {
  fee: FeeRecord | null;
  onClose: () => void;
}) {
  const { settings } = usePublicData();
  if (!fee) return null;

  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const academyTz = settings?.academyTimezone || DEFAULT_ACADEMY_TIMEZONE;
  const siteUrl = resolveSiteUrl(settings?.siteUrl);
  const gross = fee.grossAmount ?? Number(String(fee.amount || "0").replace(/[^0-9.]/g, ""));
  const net = fee.netAmount ?? Number(String(fee.amount || "0").replace(/[^0-9.]/g, ""));
  const isPaid = fee.status === "paid" || fee.status === "waived";
  const remainingBalance = isPaid ? 0 : net;
  const docLabel = isPaid ? "Official Tuition Payment Receipt" : "Monthly Tuition Invoice";
  const receiptNo =
    fee.receiptNumber ||
    `${isPaid ? "REC" : "INV"}-${fee.id.slice(-6).toUpperCase()}`;
  const academyToday = getDateIsoInTimeZone(new Date(), academyTz);
  const receiptDate =
    fee.paymentDate ||
    (fee.paidAt ? getDateIsoInTimeZone(new Date(fee.paidAt), academyTz) : academyToday);

  const handlePrint = () => {
    openPrintWindow(
      `${isPaid ? "Receipt" : "Invoice"} ${receiptNo} - ${fee.studentName}`,
      `
      <div class="header">
        <div>
          <div class="brand">${academyName}</div>
          <div style="font-size:12px;color:#4b5563;">${docLabel}</div>
        </div>
        <div class="meta">
          <div><strong>${isPaid ? "Receipt" : "Invoice"} #:</strong> ${receiptNo}</div>
          <div><strong>Date (${academyTz}):</strong> ${receiptDate}</div>
        </div>
      </div>
      <table>
        <tr><th>Student Name</th><td>${fee.studentName}</td></tr>
        <tr><th>Billing Period</th><td>${fee.month}</td></tr>
        <tr><th>Due Date</th><td>${fee.dueDate || "Monthly"}</td></tr>
        <tr><th>Payment Status</th><td><span class="badge">${fee.status.toUpperCase()}</span></td></tr>
        <tr><th>Payment Method</th><td>${fee.paymentMethod || (isPaid ? "Recorded by Academy" : "Pending Payment")}</td></tr>
        <tr><th>Gross Tuition Fee</th><td>${fee.currency} ${gross}</td></tr>
        ${fee.siblingDiscountPct ? `<tr><th>Sibling Discount</th><td>${fee.siblingDiscountPct}%</td></tr>` : ""}
        ${fee.discountAmount ? `<tr><th>Additional Discount</th><td>-${fee.currency} ${fee.discountAmount}</td></tr>` : ""}
        <tr><th>Net Tuition Amount</th><td><strong>${fee.currency} ${net}</strong></td></tr>
        <tr><th>Remaining Balance</th><td><strong>${fee.currency} ${remainingBalance}</strong></td></tr>
        ${fee.notes ? `<tr><th>Notes</th><td>${fee.notes}</td></tr>` : ""}
      </table>
      <div class="footer">${academyName}${siteUrl ? ` • ${siteUrl}` : ""} • Thank you.</div>
      `
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-[#0b231b] rounded-3xl border border-emerald-200 dark:border-emerald-800 shadow-2xl overflow-hidden">
        <div className="bg-emerald-900 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-emerald-200">
              {isPaid ? "Official Receipt" : "Tuition Invoice"}
            </p>
            <h3 className="text-lg font-bold font-serif">{receiptNo}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            title="Close"
            className="p-1.5 rounded-lg hover:bg-emerald-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4 text-sm">
          <div className="flex justify-between items-start border-b border-gray-100 dark:border-emerald-900/50 pb-3">
            <div>
              <p className="text-xs text-gray-500">Student</p>
              <p className="font-bold text-gray-900 dark:text-white text-base">{fee.studentName}</p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-emerald-100 text-emerald-800">
              {fee.status}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-gray-500">Invoice / Receipt #</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">{receiptNo}</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-gray-500">Billing Month</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">{fee.month}</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-gray-500">Date ({academyTz})</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">
                {receiptDate}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-gray-500">Payment Method</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">
                {fee.paymentMethod || (isPaid ? "Recorded by Academy" : "Pending Payment")}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/40">
              <p className="text-emerald-700 dark:text-emerald-300">Net Total</p>
              <p className="font-bold text-emerald-900 dark:text-white text-base mt-0.5">
                {fee.currency} {net}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-emerald-950/40">
              <p className="text-gray-600 dark:text-emerald-300">Remaining Balance</p>
              <p className="font-bold text-gray-900 dark:text-white text-base mt-0.5">
                {fee.currency} {remainingBalance}
              </p>
            </div>
          </div>
          {(fee.siblingDiscountPct || fee.discountAmount) ? (
            <p className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 p-2.5 rounded-xl">
              Gross: {fee.currency} {gross}
              {fee.siblingDiscountPct ? ` • Sibling Discount: ${fee.siblingDiscountPct}%` : ""}
              {fee.discountAmount ? ` • Flat Discount: ${fee.currency} ${fee.discountAmount}` : ""}
            </p>
          ) : null}
          {fee.notes && (
            <p className="text-xs text-gray-600 dark:text-emerald-200/80 italic">Notes: {fee.notes}</p>
          )}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 text-xs font-bold"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ParentReportPrintModal({
  report,
  onClose,
}: {
  report: MonthlyParentReport | null;
  onClose: () => void;
}) {
  const { settings } = usePublicData();
  if (!report) return null;

  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const siteUrl = resolveSiteUrl(settings?.siteUrl);

  const handlePrint = () => {
    const examRows =
      report.examSummaries && report.examSummaries.length > 0
        ? `<table>
            <thead><tr><th>Date</th><th>Assessment</th><th>Score</th><th>Result</th><th>Notes</th></tr></thead>
            <tbody>
              ${report.examSummaries
                .map(
                  (e) =>
                    `<tr><td>${e.date}</td><td>${e.type}</td><td>${e.score}</td><td>${e.result}</td><td>${e.examinerNotes || "-"}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>`
        : `<p style="font-size:13px;color:#4b5563;">No formal exams scheduled during this month.</p>`;

    openPrintWindow(
      `Monthly Progress Report - ${report.studentName} (${report.month})`,
      `
      <div class="header">
        <div>
          <div class="brand">${academyName}</div>
          <div style="font-size:12px;color:#4b5563;">Monthly Student Progress & Parent Report Card</div>
        </div>
        <div class="meta">
          <div><strong>Month:</strong> ${report.month}</div>
          <div><strong>Generated:</strong> ${report.generatedAt.slice(0, 10)}</div>
        </div>
      </div>
      <table>
        <tr><th>Student Name</th><td>${report.studentName}</td><th>Parent / Guardian</th><td>${report.parentName || "-"}</td></tr>
        <tr><th>Course</th><td>${report.courseName}</td><th>Assigned Teacher</th><td>${report.teacherName || "-"}</td></tr>
      </table>
      <h2>1. Attendance & Punctuality</h2>
      <table>
        <tr><th>Classes Held</th><th>Attended</th><th>Leave / Absent</th><th>Attendance Rate</th><th>Avg Recitation Rating</th></tr>
        <tr>
          <td>${report.classesHeld}</td>
          <td>${report.classesAttended}</td>
          <td>${report.classesLeave} Leave / ${report.classesAbsent} Absent</td>
          <td><strong>${report.attendanceRatePct}%</strong></td>
          <td><strong>${report.averageRating} / 5</strong></td>
        </tr>
      </table>
      <h2>2. Sabaq &amp; Lesson Progress Summary</h2>
      <p style="font-size:13px;line-height:1.6;background:#f9fafb;padding:12px;border-radius:8px;border:1px solid #e5e7eb;">${report.sabaqSummary}</p>
      ${report.progressSnapshot ? `
      <h2>2b. Quran Milestones &amp; Attendance Streak</h2>
      <table>
        <tr>
          <th>Qaida Lesson</th>
          <th>Nazra Juz</th>
          <th>Hifz Completed Juz</th>
          <th>Attendance Streak</th>
        </tr>
        <tr>
          <td>Lesson ${report.progressSnapshot.qaidaLesson ?? 0} / 28</td>
          <td>Juz ${report.progressSnapshot.nazraJuz ?? 0} / 30</td>
          <td>${(report.progressSnapshot.hifzCompletedJuz || []).length} Juz (${(report.progressSnapshot.hifzCompletedJuz || []).join(", ") || "In Progress"})</td>
          <td>${report.progressSnapshot.attendanceStreak ?? 0} consecutive classes</td>
        </tr>
      </table>` : ""}
      <h2>3. Assessments &amp; Exam Results</h2>
      ${examRows}
      <h2>4. Monthly Fee Status</h2>
      <p style="font-size:13px;">${report.feeDetails || report.feeStatus}</p>
      <h2>5. Teacher & Academy Remarks</h2>
      <p style="font-size:13px;line-height:1.6;">${report.teacherComment}</p>
      <div class="footer">${academyName}${siteUrl ? ` • ${siteUrl}` : ""} • Monthly Parent Report</div>
      `
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0b231b] rounded-3xl border border-emerald-200 dark:border-emerald-800 shadow-2xl">
        <div className="bg-emerald-950 text-white px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-amber-300">Monthly Parent Progress Card</p>
            <h3 className="text-lg font-bold font-serif">
              {report.studentName} — {report.month}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report"
            title="Close"
            className="p-1.5 rounded-lg hover:bg-emerald-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
              <p className="text-[11px] text-gray-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> Attendance</p>
              <p className="text-lg font-bold text-emerald-900 dark:text-white mt-0.5">
                {report.classesAttended}/{report.classesHeld} ({report.attendanceRatePct}%)
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30">
              <p className="text-[11px] text-gray-500 flex items-center gap-1"><Award className="w-3 h-3" /> Avg Rating</p>
              <p className="text-lg font-bold text-amber-800 dark:text-amber-300 mt-0.5">{report.averageRating} / 5</p>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-[11px] text-gray-500 flex items-center gap-1"><User className="w-3 h-3" /> Teacher</p>
              <p className="text-xs font-bold text-gray-900 dark:text-white mt-1 truncate">{report.teacherName}</p>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-emerald-950/30">
              <p className="text-[11px] text-gray-500 flex items-center gap-1"><Wallet className="w-3 h-3" /> Fee Status</p>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-1 uppercase">{report.feeStatus}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-emerald-950/30 border border-gray-100 dark:border-emerald-900/50 space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Sabaq Progress Summary
            </h4>
            <p className="text-xs text-gray-700 dark:text-emerald-100/90 leading-relaxed">{report.sabaqSummary}</p>
            {report.progressSnapshot && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-200 dark:border-emerald-800/50 text-[11px]">
                <div><span className="text-gray-400 block">Qaida</span><strong>Lesson {report.progressSnapshot.qaidaLesson ?? 0}/28</strong></div>
                <div><span className="text-gray-400 block">Nazra</span><strong>Juz {report.progressSnapshot.nazraJuz ?? 0}/30</strong></div>
                <div><span className="text-gray-400 block">Hifz Completed</span><strong>{(report.progressSnapshot.hifzCompletedJuz || []).length}/30 Juz</strong></div>
                <div><span className="text-gray-400 block">Streak</span><strong>{report.progressSnapshot.attendanceStreak ?? 0} Days</strong></div>
              </div>
            )}
          </div>

          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-2">
              Assessments & Exam Results
            </h4>
            {report.examSummaries && report.examSummaries.length > 0 ? (
              <div className="space-y-2">
                {report.examSummaries.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-gray-200 dark:border-emerald-800 text-xs"
                  >
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white">{ex.type}</p>
                      <p className="text-gray-500">{ex.date} {ex.examinerNotes ? `• ${ex.examinerNotes}` : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">{ex.score}</p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> {ex.result}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500 italic">No formal exam results included for this month.</p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40">
            <h4 className="font-bold text-xs uppercase tracking-wider text-amber-900 dark:text-amber-300 mb-1">
              Fee & Teacher Remark
            </h4>
            <p className="text-xs text-gray-700 dark:text-amber-100 mb-2">
              <strong>Fee:</strong> {report.feeDetails || report.feeStatus}
            </p>
            <p className="text-xs text-gray-700 dark:text-amber-100/90 leading-relaxed">
              <strong>Remark:</strong> {report.teacherComment}
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 text-xs font-bold"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold"
            >
              <Printer className="w-4 h-4" />
              Print / Download PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
