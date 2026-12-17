"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Trash2,
  Loader2,
  Eye,
  GraduationCap,
  Users,
  ShieldAlert,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { TEMPLATE_VERSION } from "@/lib/constants";

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "logo",
    title: "1. Replace Academy Logo & Favicon",
    description: "Upload your academy's official logo and favicon instead of the sample template emblem.",
    href: "/admin/website-settings?tab=general",
    linkLabel: "Open Brand & Logo Settings",
  },
  {
    id: "academy_name",
    title: "2. Update Academy Name, Tagline & SITE_URL",
    description: "Set your academy name, site title, meta description, and deployed domain URL (used for sitemap, SEO & receipts).",
    href: "/admin/website-settings?tab=general",
    linkLabel: "Open General Settings",
  },
  {
    id: "trial_test",
    title: "3. Verify Trial Lead Saving Works End-to-End",
    description: "Run the automated Trial Save Self-Test above so no student/parent inquiry is ever silently dropped.",
    href: "/admin/setup-checklist",
    linkLabel: "Run Self-Test Above",
  },
  {
    id: "whatsapp_email",
    title: "4. Set Official WhatsApp Number & Contact Email",
    description: "Update WhatsApp raw number, display phone, email inbox, and business hours across forms and footer.",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Edit Contact Details",
  },
  {
    id: "social",
    title: "5. Configure Official Social Media Channels",
    description: "Add your official Facebook, Instagram, YouTube, TikTok, X, and LinkedIn URLs (empty fields stay hidden automatically).",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Update Social Links",
  },
  {
    id: "policies",
    title: "6. Review Privacy, Terms, Refund, Makeup & Safeguarding Policies",
    description: "Replace starter draft wording with your real refund, cancellation, teacher vetting, and recording rules, then check 'Policies Reviewed'.",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Review & Publish Policies",
  },
  {
    id: "stats",
    title: "7. Configure Homepage Statistics & Commercial Badges",
    description: "Replace or keep hidden sample figures, payment channel badges, and trial guarantees in Content & Settings.",
    href: "/admin/website-settings?tab=hero",
    linkLabel: "Edit Homepage Stats & Badges",
  },
  {
    id: "teachers",
    title: "8. Publish Real Teachers & Unpublish Sample Profiles",
    description: "Add your verified male/female instructors with weekly availability; unpublish or delete sample teachers.",
    href: "/admin/teachers",
    linkLabel: "Manage Teachers",
  },
  {
    id: "testimonials_samples",
    title: "9. Replace Sample Testimonials & Gallery Highlights",
    description: "Replace any sample family testimonials or demo gallery photos with real parent feedback shared with permission.",
    href: "/admin/testimonials",
    linkLabel: "Manage Testimonials",
  },
  {
    id: "courses",
    title: "10. Review Courses & Monthly Pricing Currencies",
    description: "Customize course fees, durations, curriculum modules, and USD/GBP/CAD/AUD/PKR pricing tiers.",
    href: "/admin/courses",
    linkLabel: "Edit Courses",
  },
  {
    id: "uploads_mode",
    title: "11. Image Hosting Mode (Spark Free URL vs Blaze Storage)",
    description: "On Firebase Spark free plan, paste direct HTTPS image URLs in uploaders. Enable Firebase Storage billing only if uploading raw files directly.",
    href: "/admin/gallery",
    linkLabel: "Open Media Uploader",
  },
  {
    id: "security_console",
    title: "12. Enforce App Check, Rotate Secrets & Weekly Backups",
    description: "Confirm NEXT_PUBLIC_RECAPTCHA_SITE_KEY in Vercel, Production-only secrets, and schedule weekly Firestore data exports (see README).",
    href: "/admin/website-settings?tab=general",
    linkLabel: "Verify Site URL & SEO",
  },
  {
    id: "api_key_restriction",
    title: "13. Admin Login Works After API-Key Restrictions",
    description: "Ensure server-only FIREBASE_API_KEY is configured in Vercel (unrestricted) before applying HTTP referrer limits to NEXT_PUBLIC_FIREBASE_API_KEY in GCP Console.",
    href: "/admin/website-settings?tab=general",
    linkLabel: "Open General Settings & Security Notes",
  },
];

interface ChecklistDiagnostics {
  isFirebaseConfigured?: boolean;
  hasServerApiKey?: boolean;
  hasServiceAccount?: boolean;
  quotaExhausted?: boolean;
  firestoreError?: string | null;
  hasRecaptchaSiteKey?: boolean;
  whatsappConfigured?: boolean;
  siteUrlConfigured?: boolean;
  policiesReviewed?: boolean;
  anySocialConfigured?: boolean;
  sampleTeachersCount?: number;
  lastTrialSaveAt?: string;
  lastSelfTestOk?: boolean;
  lastSelfTestAt?: string;
  publicFallbackReason?: string;
}

export default function TemplateSetupChecklistPage() {
  const { showToast, admin } = useAdmin();
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [diagnostics, setDiagnostics] = useState<ChecklistDiagnostics>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [testingTrial, setTestingTrial] = useState(false);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [launchingPreview, setLaunchingPreview] = useState<"student" | "teacher" | null>(null);

  const loadChecklist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/template-checklist", { cache: "no-store" });
      if (res.ok) {
        const j = await res.json();
        setCompleted(j.completed || {});
        setDiagnostics(j.diagnostics || {});
      }
    } catch {
      showToast("error", "Could not load template checklist.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadChecklist();
  }, [loadChecklist]);

  const handleTestTrialSave = async () => {
    setTestingTrial(true);
    try {
      const res = await fetch("/api/admin/template-checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_trial_save" }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Trial save self-test failed");
      showToast("success", j.message || "Trial save & delete self-test passed!");
      await loadChecklist();
    } catch (err: any) {
      showToast("error", err?.message || "Trial saving is failing! Check Firestore rules / service account.");
      await loadChecklist();
    } finally {
      setTestingTrial(false);
    }
  };

  const toggleItem = async (id: string) => {
    const next = { ...completed, [id]: !completed[id] };
    setCompleted(next);
    setSavingId(id);
    try {
      const res = await fetch("/api/admin/template-checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: next }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setCompleted(completed);
      showToast("error", "Could not save checklist progress.");
    } finally {
      setSavingId(null);
    }
  };

  const handleClearDemoData = async () => {
    setClearingDemo(true);
    try {
      const res = await fetch("/api/admin/clear-demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      showToast("success", data.message || "Demo data cleared cleanly!");
      setClearModalOpen(false);
    } catch (err: any) {
      showToast("error", err?.message || "Failed to clear demo data.");
    } finally {
      setClearingDemo(false);
    }
  };

  const handleSeedDemoData = async () => {
    setSeedingDemo(true);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      showToast("success", "Default catalog & demo accounts (Demo Student / Demo Teacher) synced.");
    } catch (err: any) {
      showToast("error", err?.message || "Failed to sync demo data.");
    } finally {
      setSeedingDemo(false);
    }
  };

  const handlePreviewPortal = async (role: "student" | "teacher") => {
    setLaunchingPreview(role);
    try {
      const id = role === "student" ? "student-demo" : "teacher-demo";
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || `Demo ${role} record not found. Click "Sync Demo Accounts" first.`
        );
      }
      window.open(data.redirectUrl, "_blank");
    } catch (err: any) {
      showToast("error", err?.message || "Preview failed.");
    } finally {
      setLaunchingPreview(null);
    }
  };

  const doneCount = CHECKLIST_ITEMS.filter((i) => Boolean(completed[i.id])).length;
  const pct = Math.round((doneCount / CHECKLIST_ITEMS.length) * 100);

  return (
    <AdminShell
      title="Template Setup Checklist & Demo Tools"
      subtitle="Step-by-step guide to customize this model academy template for your own real school."
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={handleSeedDemoData}
            disabled={seedingDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] text-xs font-bold hover:bg-gray-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${seedingDemo ? "animate-spin" : ""}`} />
            <span>{seedingDemo ? "Syncing..." : "Restore Demo Accounts"}</span>
          </button>

          {(admin?.role === "super_admin" || admin?.role === "admin") && (
            <button
              onClick={() => setClearModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Demo Data</span>
            </button>
          )}
        </div>
      }
    >
      {/* Progress Overview */}
      <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                Launch Readiness Progress
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-brand-deep text-brand-gold font-mono text-[11px] font-bold">
                Template {TEMPLATE_VERSION}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Complete these items before advertising your academy website publicly.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold font-bold text-xs">
            {doneCount} / {CHECKLIST_ITEMS.length} Completed ({pct}%)
          </span>
        </div>
        <div className="w-full h-2.5 bg-gray-100 dark:bg-emerald-950 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-deep to-brand-emerald transition-all duration-300 rounded-full"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Live Environment & Lead-Save Diagnostics */}
      <div className="bg-white dark:bg-[#0b231b] p-5 rounded-2xl border border-gray-200 dark:border-emerald-900/50 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-serif font-bold text-base text-gray-900 dark:text-white">
              Live Template Diagnostics &amp; Lead-Save Test
            </h3>
            <p className="text-xs text-gray-500">
              Automatically checks Firebase writes, environment configuration, and Spark free-tier readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestTrialSave}
            disabled={testingTrial}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm disabled:opacity-60 shrink-0"
          >
            {testingTrial ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{testingTrial ? "Testing Save..." : "Test Trial Lead Saving"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-[11px]">
          {[
            { label: "Firebase Config", ok: Boolean(diagnostics.isFirebaseConfigured) },
            { label: "Firestore Healthy", ok: !diagnostics.quotaExhausted && !diagnostics.firestoreError },
            { label: "Server Auth Key (FIREBASE_API_KEY)", ok: Boolean(diagnostics.hasServerApiKey) },
            { label: "Trial Save Healthy", ok: diagnostics.lastSelfTestOk !== false },
            { label: "WhatsApp Configured", ok: Boolean(diagnostics.whatsappConfigured) },
            { label: "Social Links Set", ok: Boolean(diagnostics.anySocialConfigured) },
            { label: "Policies Reviewed", ok: Boolean(diagnostics.policiesReviewed) },
            { label: "Site URL Customised", ok: Boolean(diagnostics.siteUrlConfigured) },
            { label: "App Check Key", ok: Boolean(diagnostics.hasRecaptchaSiteKey) },
            { label: "Admin SDK Key", ok: Boolean(diagnostics.hasServiceAccount) },
          ].map((d) => (
            <div
              key={d.label}
              className={`px-3 py-2 rounded-xl border font-bold flex items-center justify-between ${
                d.ok
                  ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                  : "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
              }`}
            >
              <span>{d.label}</span>
              <span>{d.ok ? "OK" : "Pending"}</span>
            </div>
          ))}
        </div>

        {!loading && diagnostics.quotaExhausted && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200">
            <strong>Firestore Quota Exhausted:</strong> Cloud Firestore returned HTTP 429 / <code>RESOURCE_EXHAUSTED</code>.
            Public pages fall back to cached catalog + bundled defaults until Spark daily quota resets.
          </div>
        )}

        {!loading && diagnostics.hasServerApiKey === false && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200">
            <strong>Server Authentication Key Missing:</strong> <code>FIREBASE_API_KEY</code> is not set on the server.
            Admin, student, and teacher logins fail closed when browser keys are referrer-restricted. Add an unrestricted server Web API Key as <code>FIREBASE_API_KEY</code> in Vercel Production env variables.
          </div>
        )}

        {diagnostics.publicFallbackReason && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
            Public Bundle Fallback Notice: {diagnostics.publicFallbackReason}
          </div>
        )}
        {diagnostics.lastSelfTestOk === false && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
            Warning: Trial lead saving test failed. Deploy firestore.rules or verify Firebase project connectivity before sharing the trial form.
          </div>
        )}
        <p className="text-[11px] text-gray-500">
          Free-Tier Notes: Image upload uses direct URLs by default on Spark plan (Blaze optional for Storage). Web push notifications are omitted so zero paid/third-party VAPID accounts are needed; use in-app &amp; WhatsApp reminders instead. Back up collections weekly from Firebase / Admin export.
        </p>
      </div>

      {/* Admin Portal Preview Box (Read-Only Impersonation — No Passwords Exposed) */}
      <div className="bg-gradient-to-r from-emerald-50 to-amber-50/50 dark:from-emerald-950/40 dark:to-amber-950/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-bold text-sm text-brand-deep dark:text-brand-gold">
            <Sparkles className="w-4 h-4" />
            <span>Preview Student & Teacher Portals (Read-Only Admin Preview)</span>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-300">
            Inspect the seeded Demo Student (schedule, Sabaq Diary, fee record) and Demo Teacher workspace without exposing any credentials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handlePreviewPortal("student")}
            disabled={launchingPreview !== null}
            className="px-4 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            {launchingPreview === "student" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <GraduationCap className="w-3.5 h-3.5 text-brand-gold" />
            )}
            <span>Preview Student View</span>
          </button>
          <button
            type="button"
            onClick={() => handlePreviewPortal("teacher")}
            disabled={launchingPreview !== null}
            className="px-4 py-2 rounded-xl bg-white dark:bg-[#0b231b] border border-emerald-300 dark:border-emerald-800 text-brand-deep dark:text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:bg-emerald-50"
          >
            {launchingPreview === "teacher" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Users className="w-3.5 h-3.5 text-brand-emerald" />
            )}
            <span>Preview Teacher View</span>
          </button>
        </div>
      </div>

      {/* Checklist Items */}
      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-emerald" />
          Loading setup checklist...
        </div>
      ) : (
        <div className="space-y-3">
          {CHECKLIST_ITEMS.map((item) => {
            const isDone = Boolean(completed[item.id]);
            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDone
                    ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50"
                    : "bg-white dark:bg-[#0b231b] border-gray-200 dark:border-emerald-900/50 shadow-sm"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleItem(item.id)}
                    disabled={savingId === item.id}
                    aria-label={`Mark ${item.title} as ${isDone ? "incomplete" : "complete"}`}
                    title={isDone ? "Mark incomplete" : "Mark complete"}
                    className="mt-0.5 text-brand-emerald dark:text-brand-gold shrink-0 hover:scale-110 transition-transform"
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-6 h-6 fill-emerald-100 dark:fill-emerald-900" />
                    ) : (
                      <Circle className="w-6 h-6 text-gray-300 dark:text-emerald-800" />
                    )}
                  </button>
                  <div>
                    <h4
                      className={`font-bold text-sm ${
                        isDone
                          ? "line-through text-gray-500 dark:text-gray-400"
                          : "text-gray-900 dark:text-white"
                      }`}
                    >
                      {item.title}
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-emerald-950 hover:bg-brand-deep hover:text-white text-xs font-semibold shrink-0 transition-colors self-start sm:self-center"
                >
                  <span>{item.linkLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Clear Demo Data Explanation Box */}
      <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-xs text-red-900 dark:text-red-200">
        <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block">Before Launch — Clear Demo Data</span>
          <span>
            Clicking <strong>Clear Demo Data</strong> removes sample students, sample/placeholder teachers, demo trial requests, testimonials, Sabaq reports, fees, and notifications — while preserving all your Courses, Pricing Plans, FAQs, Blog articles, and Website Settings.
          </span>
        </div>
      </div>

      <ConfirmModal
        open={clearModalOpen}
        title="Clear All Demo Data?"
        message="This will delete demo/sample students, sample/placeholder teachers, trial inquiries, testimonials, Sabaq reports, and fee records. Courses, Pricing Plans, FAQs, Blogs, and Settings will remain intact."
        confirmLabel="Yes, Clear Demo Data"
        loading={clearingDemo}
        onCancel={() => setClearModalOpen(false)}
        onConfirm={handleClearDemoData}
      />
    </AdminShell>
  );
}
