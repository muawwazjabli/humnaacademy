"use client";

import React, { useState } from "react";
import {
  Key,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  MessageCircle,
  X,
  ShieldCheck,
  ArrowLeft,
} from "lucide-react";
import { buildWhatsAppLink } from "@/lib/constants";
import { usePublicData } from "./PublicDataContext";

export const PortalForgotPasswordPanel: React.FC<{
  role: "student" | "teacher";
  onBack: () => void;
}> = ({ role, onBack }) => {
  const { settings } = usePublicData();
  const roleLabel = role === "student" ? "Student / Parent" : "Teacher";
  const academyName = (settings?.academyName || "our academy").trim();
  const waMsg = `Assalamu Alaikum ${academyName}, I forgot my ${roleLabel} Portal password. Please issue a new one-time temporary password on WhatsApp.`;
  const waHref = buildWhatsAppLink("general", { customMessage: waMsg }, settings);
  const waDigits = (settings?.whatsappNumber || "").replace(/\D/g, "");
  const phoneLabel = settings?.phoneDisplay || (waDigits ? `+${waDigits}` : "");

  return (
    <div className="space-y-4">
      <div className="text-center space-y-1.5">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-brand-gold flex items-center justify-center mx-auto">
          <MessageCircle className="w-6 h-6" />
        </div>
        <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white">
          Forgot Password?
        </h2>
        <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
          For security, portal passwords are never reset via unverified email links. Contact academy administration on WhatsApp to receive a new 24-hour one-time temporary password.
        </p>
      </div>

      {waHref ? (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-colors"
        >
          <MessageCircle className="w-4 h-4 fill-white" />
          <span>Contact Academy on WhatsApp{phoneLabel ? ` (${phoneLabel})` : ""}</span>
        </a>
      ) : (
        <p className="text-xs text-center text-gray-500">
          Please contact your academy coordinator to request a temporary password.
        </p>
      )}

      <button
        type="button"
        onClick={onBack}
        className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-emerald dark:text-brand-gold hover:underline pt-1"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Sign In</span>
      </button>
    </div>
  );
};

export const PortalChangePasswordModal: React.FC<{
  open: boolean;
  forced?: boolean;
  role: "student" | "teacher";
  onClose?: () => void;
  onSuccess: () => void;
}> = ({ open, forced = false, role, onClose, onSuccess }) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 12) {
      setError("New password must be at least 12 characters long.");
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      setError(
        "Password must include at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol (e.g. !@#$%)."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("You must choose a new password different from your temporary password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Password update failed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onSuccess();
    } catch (err: any) {
      setError(err?.message || "Failed to update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5">
        <div className="flex items-start justify-between border-b border-gray-100 dark:border-emerald-900 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                {forced ? "Set Your New Password" : "Change Portal Password"}
              </h3>
              {forced && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                  Required immediately: your one-time temporary password expires on first use or in 24h
                </p>
              )}
            </div>
          </div>
          {!forced && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close password modal"
              title="Close"
              className="p-1 text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              {forced ? "One-Time Temporary Password" : "Current Password"}
            </label>
            <div className="relative">
              <input
                type={showCurrent ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                aria-label="Toggle current password visibility"
                title="Toggle visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="portal-new-pw" className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              New Password (min 12 chars: uppercase, lowercase, number &amp; symbol)
            </label>
            <div className="relative">
              <input
                id="portal-new-pw"
                type={showNew ? "text" : "password"}
                required
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-describedby="portal-pw-policy"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                aria-label="Toggle new password visibility"
                title="Toggle visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p id="portal-pw-policy" className="text-[11px] text-gray-500 dark:text-emerald-200/70 mt-1">
              Must include 12+ characters, uppercase (A–Z), lowercase (a–z), number (0–9), and symbol (e.g. !@#$%).
            </p>
          </div>

          <div>
            <label className="font-semibold text-gray-700 dark:text-gray-300 block mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={12}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <Key className="w-4 h-4 text-brand-gold" />
            <span>{forced ? "Activate My New Password" : "Update Password"}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
