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
    description: "Upload your academy's official logo and favicon instead of the sample Humna Academy emblem.",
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
    id: "stats",
    title: "3. Configure Homepage Statistics & Trust Figures",
    description: "Replace or hide sample numbers (4.9/5, 200+ families, 15+ countries) and choose Firestore live counts or your verified stats.",
    href: "/admin/website-settings?tab=hero",
    linkLabel: "Edit Homepage Stats & Trust Badges",
  },
  {
    id: "teachers",
    title: "4. Publish Real Teachers & Remove Sample Profiles",
    description: "Add your own verified male/female instructors, weekly availability, and qualifications. Unpublish or delete sample teachers.",
    href: "/admin/teachers",
    linkLabel: "Manage Teachers",
  },
  {
    id: "courses",
    title: "5. Review Courses & Curriculum Modules",
    description: "Customize course prices, age ranges, expected duration, curriculum modules, and audio/video previews.",
    href: "/admin/courses",
    linkLabel: "Edit Courses",
  },
  {
    id: "prices",
    title: "6. Confirm Monthly Pricing Plans & Currencies",
    description: "Adjust plan fees across USD, GBP, CAD, AUD, PKR, and update sibling discount guidelines.",
    href: "/admin/pricing",
    linkLabel: "Manage Pricing Plans",
  },
  {
    id: "whatsapp_email",
    title: "7. Set Official WhatsApp Number & Contact Email",
    description: "Update WhatsApp raw number, display phone, email inbox, and business hours across forms and footer.",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Edit Contact Details",
  },
  {
    id: "social",
    title: "8. Update Social Media Handles",
    description: "Replace @humnaacademy Facebook, YouTube, TikTok, and Instagram links with your official channels.",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Update Social Links",
  },
  {
    id: "domain_seo",
    title: "9. Verify Domain, Sitemap & Robots.txt",
    description: "Confirm your SITE_URL matches your custom domain or Vercel URL so sitemap.xml and Open Graph tags point cleanly.",
    href: "/admin/website-settings?tab=general",
    linkLabel: "Verify Site URL & SEO",
  },
  {
    id: "policies",
    title: "10. Review Privacy Policy, Terms & Safeguarding Rules",
    description: "Customize cookies, data retention, child safeguarding, refund rules, and makeup class terms for your academy.",
    href: "/admin/website-settings?tab=contact",
    linkLabel: "Open Policy Settings",
  },
];

export default function TemplateSetupChecklistPage() {
  const { showToast, admin } = useAdmin();
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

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
            <h3 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
              Launch Readiness Progress
            </h3>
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
