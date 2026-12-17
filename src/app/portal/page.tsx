"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, BookOpen, Shield, ArrowRight, Sparkles, PlayCircle, Loader2, Eye } from "lucide-react";
import { usePublicData } from "@/components/PublicDataContext";

export default function UnifiedPortalHubPage() {
  const router = useRouter();
  const { settings } = usePublicData();
  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const [launchingDemo, setLaunchingDemo] = useState<"student" | "teacher" | null>(null);
  const [demoError, setDemoError] = useState("");
  const [confirmOverwrite, setConfirmOverwrite] = useState<{ role: "student" | "teacher"; message: string } | null>(null);

  const launchDemo = async (role: "student" | "teacher", overwriteConfirmed = false) => {
    setLaunchingDemo(role);
    setDemoError("");
    setConfirmOverwrite(null);
    try {
      const res = await fetch("/api/portal/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, overwriteConfirmed }),
      });
      const json = await res.json();
      if (res.status === 409 && json.requiresConfirmation) {
        setConfirmOverwrite({
          role,
          message: `${json.error} Replace your current portal session with the Demo session?`,
        });
        setLaunchingDemo(null);
        return;
      }
      if (!res.ok) throw new Error(json.error || "Could not start demo session.");
      router.push(role === "student" ? "/portal/student" : "/portal/teacher");
    } catch (err: any) {
      setDemoError(err?.message || "Demo unavailable right now.");
      setLaunchingDemo(null);
    }
  };

  return (
    <div className="py-14 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 animate-fadeIn">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-deep/5 dark:bg-emerald-950/60 text-brand-emerald dark:text-brand-gold text-xs font-bold border border-brand-emerald/20">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{academyName} Portals</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white">
          Academy Learning &amp; Management Portals
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
          Sign in with your academy portal ID, or explore the isolated Read-Only Demo Showcase below.
        </p>
      </div>

      {/* Live Demo Showcase Strip */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-brand-deep to-emerald-900 text-white shadow-xl border border-emerald-700/60 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-gold text-brand-deep text-[10px] font-extrabold uppercase tracking-wider">
              <PlayCircle className="w-3 h-3" /> Interactive Demo Showcase (Read-Only)
            </span>
            <h2 className="font-serif text-xl font-bold mt-2">
              Try the Complete Academy System With One Click
            </h2>
            <p className="text-xs text-emerald-100 mt-0.5">
              Opens isolated sample accounts (timetables, Sabaq Diary, Hifz 30-Juz grid, exams, fee receipts, and monthly parent reports). Real student data stays completely hidden.
            </p>
          </div>
        </div>
        {demoError && (
          <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-500 text-xs text-rose-100">
            {demoError}
          </div>
        )}
        {confirmOverwrite && (
          <div className="p-3 rounded-xl bg-amber-950/90 border border-amber-400 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{confirmOverwrite.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmOverwrite(null)}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-bold"
              >
                Keep Current Session
              </button>
              <button
                type="button"
                onClick={() => launchDemo(confirmOverwrite.role, true)}
                className="px-3 py-1 rounded-lg bg-brand-gold text-brand-deep font-bold"
              >
                Switch to Demo
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={launchingDemo !== null}
            onClick={() => launchDemo("student")}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white text-brand-deep font-bold text-xs hover:bg-brand-gold transition-colors disabled:opacity-60"
          >
            {launchingDemo === "student" ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
            <span>Try Demo Parent / Student</span>
          </button>
          <button
            type="button"
            disabled={launchingDemo !== null}
            onClick={() => launchDemo("teacher")}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-800/90 hover:bg-brand-gold hover:text-brand-deep text-white font-bold text-xs border border-emerald-600 transition-colors disabled:opacity-60"
          >
            {launchingDemo === "teacher" ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            <span>Try Demo Teacher</span>
          </button>
          <Link
            href="/portal/demo-admin"
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500/20 hover:bg-brand-gold hover:text-brand-deep text-brand-gold font-bold text-xs border border-brand-gold/50 transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>View Demo Admin (Read-Only)</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Student Portal Card */}
        <Link
          href="/portal/student"
          className="group p-8 rounded-3xl bg-white dark:bg-[#0b231b] border-2 border-gray-200 dark:border-emerald-800/60 hover:border-brand-emerald dark:hover:border-brand-gold transition-all duration-300 shadow-lg hover:shadow-2xl flex flex-col justify-between space-y-6"
        >
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold flex items-center justify-center group-hover:scale-110 transition-transform">
              <GraduationCap className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-emerald dark:text-brand-gold block">
                Learner &amp; Parent
              </span>
              <h2 className="font-serif text-2xl font-bold text-gray-900 dark:text-white group-hover:text-brand-emerald transition-colors">
                Student Portal
              </h2>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              View live Zoom links, sibling switcher, daily Sabaq Diary, micro-homework, 30-Juz progress, exam results, and fee receipts.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-brand-deep dark:text-brand-gold group-hover:gap-3 transition-all">
            <span>Student Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </Link>

        {/* Teacher Portal Card */}
        <Link
          href="/portal/teacher"
          className="group p-8 rounded-3xl bg-white dark:bg-[#0b231b] border-2 border-gray-200 dark:border-emerald-800/60 hover:border-brand-emerald dark:hover:border-brand-gold transition-all duration-300 shadow-lg hover:shadow-2xl flex flex-col justify-between space-y-6"
        >
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-brand-gold flex items-center justify-center group-hover:scale-110 transition-transform">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-brand-gold block">
                Instructors &amp; Qaris
              </span>
              <h2 className="font-serif text-2xl font-bold text-gray-900 dark:text-white group-hover:text-amber-700 transition-colors">
                Teacher Portal
              </h2>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Manage assigned students, mark daily attendance, record Sabaq &amp; homework, enter exams, and update weekly availability.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-brand-gold group-hover:gap-3 transition-all">
            <span>Teacher Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </Link>

        {/* Admin Portal Card */}
        <Link
          href="/admin/login"
          className="group p-8 rounded-3xl bg-white dark:bg-[#0b231b] border-2 border-gray-200 dark:border-emerald-800/60 hover:border-brand-deep dark:hover:border-brand-gold transition-all duration-300 shadow-lg hover:shadow-2xl flex flex-col justify-between space-y-6"
        >
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-950 text-brand-gold flex items-center justify-center group-hover:scale-110 transition-transform">
              <Shield className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                Administration
              </span>
              <h2 className="font-serif text-2xl font-bold text-gray-900 dark:text-white group-hover:text-brand-deep transition-colors">
                Admin Panel
              </h2>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Manage trial leads, admissions, Today operations desk, substitute teachers, fee ledgers, reports, CMS, and template setup.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-brand-deep dark:text-brand-gold group-hover:gap-3 transition-all">
            <span>Admin Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </Link>
      </div>
    </div>
  );
}
