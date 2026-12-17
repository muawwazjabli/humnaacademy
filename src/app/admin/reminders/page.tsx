"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { ReminderRecord, StudentRecord } from "@/types";
import { BellRing, Send, MessageCircle, Loader2, CheckCircle2, Trash2 } from "lucide-react";

export default function AdminRemindersPage() {
  const { showToast } = useAdmin();
  const [dueQueue, setDueQueue] = useState<Omit<ReminderRecord, "id" | "status" | "createdAt">[]>([]);
  const [history, setHistory] = useState<ReminderRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReminderRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [manualForm, setManualForm] = useState({
    studentId: "",
    title: "Class & Study Reminder",
    message: "",
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, sRes] = await Promise.all([
        fetch("/api/admin/reminders"),
        fetch("/api/admin/resource/students"),
      ]);
      const [rData, sData] = await Promise.all([rRes.json(), sRes.json()]);
      setDueQueue(rData.dueQueue || []);
      setHistory(rData.reminders || []);
      setStudents(sData.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const dispatchReminder = async (
    item: Omit<ReminderRecord, "id" | "status" | "createdAt">,
    openWhatsApp: boolean
  ) => {
    const key = `${item.targetId}-${item.reminderType}`;
    setSendingKey(key);
    try {
      const res = await fetch("/api/admin/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...item,
          channel: openWhatsApp ? "whatsapp" : "in_app",
          sendInAppNotification: true,
        }),
      });
      const data = await res.json();
      if (openWhatsApp && data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
      }
      await loadAll();
    } finally {
      setSendingKey(null);
    }
  };

  const handleManualSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === manualForm.studentId);
    if (!st || !manualForm.message.trim()) return;
    await dispatchReminder(
      {
        targetType: "student",
        targetId: st.id,
        targetName: st.fullName,
        whatsappNumber: st.whatsappNumber,
        email: st.email,
        reminderType: "manual",
        channel: "in_app",
        title: manualForm.title,
        message: manualForm.message.trim(),
      },
      false
    );
    setManualForm({ studentId: "", title: "Class & Study Reminder", message: "" });
  };

  const handleConfirmDeleteLog = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/reminders?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      showToast("success", "Reminder log deleted.");
      setDeleteTarget(null);
      await loadAll();
    } catch {
      showToast("error", "Could not delete reminder log.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="Automated Reminder Center"
      subtitle="Trial (1 day & 1 hour before), class schedule & fee reminders (2 days before & overdue) — in-app + WhatsApp dispatch"
    >
      <div className="space-y-6">
        {/* Rule Queue */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-amber-200 dark:border-amber-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-amber-900 dark:text-amber-300 flex items-center gap-2">
              <BellRing className="w-4 h-4" />
              Scheduled & Due Reminders ({dueQueue.length})
            </h3>
            <span className="text-[11px] text-gray-500">
              Auto-scanned from trial dates, today&apos;s classes, and fee due dates
            </span>
          </div>

          {loading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
            </div>
          ) : dueQueue.length === 0 ? (
            <p className="text-xs text-gray-500 py-4 text-center">
              All caught up! No urgent trial (1d/1h) or fee (2d/overdue) reminders pending right now.
            </p>
          ) : (
            <div className="space-y-3">
              {dueQueue.map((item, idx) => {
                const key = `${item.targetId}-${item.reminderType}`;
                return (
                  <div
                    key={`${key}-${idx}`}
                    className="p-4 rounded-2xl bg-amber-50/50 dark:bg-emerald-950/30 border border-amber-100 dark:border-emerald-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800">
                          {item.reminderType.replace("_", " ")}
                        </span>
                        <p className="font-bold text-gray-900 dark:text-white">{item.title}</p>
                      </div>
                      <p className="text-gray-600 dark:text-emerald-200/80 leading-relaxed">{item.message}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={sendingKey === key}
                        onClick={() => dispatchReminder(item, false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send In-App
                      </button>
                      {item.whatsappNumber && (
                        <button
                          type="button"
                          disabled={sendingKey === key}
                          onClick={() => dispatchReminder(item, true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-900 text-white font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp + Log
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manual Student Portal Message */}
        <form
          onSubmit={handleManualSend}
          className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 p-5 space-y-3 text-xs"
        >
          <h3 className="font-bold text-sm text-gray-900 dark:text-white">
            Send Direct Academy Message / Reminder to Student Portal
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              required
              value={manualForm.studentId}
              onChange={(e) => setManualForm({ ...manualForm, studentId: e.target.value })}
              className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
            >
              <option value="">-- Select Student --</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>{st.fullName}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={manualForm.title}
              onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
              placeholder="Subject / Title"
              className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-emerald-900 text-white font-bold">
              Send to Student Portal
            </button>
          </div>
          <textarea
            rows={2}
            required
            value={manualForm.message}
            onChange={(e) => setManualForm({ ...manualForm, message: e.target.value })}
            placeholder="Write message or reminder visible in Student Portal -> Messages..."
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0c271d]"
          />
        </form>

        {/* Reminder Log */}
        <div className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-emerald-900/50">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white">Sent Reminders Log ({history.length})</h3>
          </div>
          {history.length === 0 ? (
            <p className="p-8 text-center text-xs text-gray-500">No reminders logged yet.</p>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-emerald-900/40">
              {history.slice(0, 30).map((rem) => (
                <div key={rem.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="font-bold text-gray-900 dark:text-white">{rem.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-gray-100 dark:bg-emerald-950 font-semibold">
                        {rem.channel}
                      </span>
                    </div>
                    <p className="text-gray-600 dark:text-emerald-200/80 mt-0.5">{rem.message}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      To: {rem.targetName} • {rem.sentAt?.slice(0, 16).replace("T", " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rem)}
                    aria-label="Delete reminder log"
                    title="Delete"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteLog}
        loading={deleting}
        title="Delete Reminder Log?"
        message={`This will permanently remove the logged reminder "${deleteTarget?.title || ""}" for ${deleteTarget?.targetName || "recipient"}.`}
        confirmLabel="Delete Log"
      />
    </AdminShell>
  );
}
