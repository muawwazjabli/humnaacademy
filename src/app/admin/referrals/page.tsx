"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { TrialRequestRecord } from "@/types";
import {
  Gift,
  CheckCircle2,
  Clock,
  MessageCircle,
  Copy,
  Check,
  Loader2,
  RefreshCw,
} from "lucide-react";

export default function AdminReferralsPage() {
  const { showToast } = useAdmin();
  const [trials, setTrials] = useState<TrialRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedTpl, setCopiedTpl] = useState(false);

  const [shareNote, setShareNote] = useState(
    "Assalamu Alaikum! If your family enjoys our 1-on-1 online Quran classes, share our Free Trial booking link with friends or relatives and ask them to mention your referral code."
  );

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/resource/trialRequests", { cache: "no-store" });
      if (res.ok) {
        const j = await res.json();
        const all: TrialRequestRecord[] = j.items || [];
        setTrials(all.filter((t) => Boolean(t.referralCode && t.referralCode.trim())));
      }
    } catch {
      showToast("error", "Could not load referral records.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const toggleRewardStatus = async (req: TrialRequestRecord) => {
    const nextStatus: "pending" | "credited" =
      req.referralRewardStatus === "credited" ? "pending" : "credited";
    setUpdatingId(req.id);
    try {
      const res = await fetch("/api/admin/resource/trialRequests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: req.id, referralRewardStatus: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      setTrials((prev) =>
        prev.map((item) =>
          item.id === req.id ? { ...item, referralRewardStatus: nextStatus } : item
        )
      );
      showToast("success", `Marked referral as ${nextStatus}.`);
    } catch {
      showToast("error", "Could not update referral status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminShell
      title="Parent Referrals & Follow-Ups"
      subtitle="Track families referred via referral codes, manually mark appreciation/rewards, and share referral templates on WhatsApp."
      actions={
        <button
          type="button"
          onClick={loadReferrals}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-deep text-white text-xs font-bold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Shareable WhatsApp Referral Template (No fake rewards by default) */}
        <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-3">
          <div className="flex items-center gap-2 font-serif font-bold text-base text-gray-900 dark:text-white">
            <Gift className="w-4 h-4 text-brand-emerald dark:text-brand-gold" />
            <span>Shareable WhatsApp Referral Message Template</span>
          </div>
          <p className="text-xs text-gray-500">
            Customize this neutral template before sharing. Add any academy-approved referral gift only if you decide to offer one.
          </p>
          <textarea
            rows={2}
            value={shareNote}
            onChange={(e) => setShareNote(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(shareNote);
                setCopiedTpl(true);
                setTimeout(() => setCopiedTpl(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-deep text-white text-xs font-bold"
            >
              {copiedTpl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedTpl ? "Copied!" : "Copy Template"}</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareNote)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25D366] text-white text-xs font-bold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share via WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Referrals List */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-900/50 overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-14 text-center text-xs text-gray-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-emerald" />
              Loading referral leads...
            </div>
          ) : trials.length === 0 ? (
            <div className="py-14 text-center text-xs text-gray-500 px-4">
              No trial bookings with a referral code yet. When parents enter a referral code in Step 3 of /book-trial, it appears here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-[#081d16] border-b border-gray-200 dark:border-emerald-900 text-[11px] uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Referred Student</th>
                    <th className="px-4 py-3">Referral Code</th>
                    <th className="px-4 py-3">Course &amp; Status</th>
                    <th className="px-4 py-3">Reward Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-emerald-900/40">
                  {trials.map((tr) => {
                    const isCredited = tr.referralRewardStatus === "credited";
                    return (
                      <tr key={tr.id}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-gray-900 dark:text-white">{tr.fullName}</p>
                          <p className="text-[11px] text-gray-500">
                            {tr.parentName || "Direct"} • {tr.whatsappNumber}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-brand-emerald dark:text-brand-gold">
                          {tr.referralCode}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{tr.preferredCourse}</p>
                          <span className="text-[10px] text-gray-500 uppercase">{tr.status}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isCredited
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {isCredited ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                            {isCredited ? "Credited" : "Pending"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={updatingId === tr.id}
                            onClick={() => toggleRewardStatus(tr)}
                            className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          >
                            {isCredited ? "Mark Pending" : "Mark Credited"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
