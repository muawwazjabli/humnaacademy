"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  Users,
  GraduationCap,
  BookOpen,
  Receipt,
  Award,
  FileBarChart,
  MessageSquare,
  Calendar,
  ArrowLeft,
  Lock,
  Loader2,
  ExternalLink,
} from "lucide-react";
import {
  DailyClassReport,
  ExamRecord,
  FeeRecord,
  MakeupClassRecord,
  MonthlyParentReport,
  PortalMessageRecord,
  StudentRecord,
  TeacherProfile,
} from "@/types";

export default function DemoAdminShowcasePage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    lastResetAt?: string;
    demoStudent: StudentRecord | null;
    demoTeacher: TeacherProfile | null;
    dailyReports: DailyClassReport[];
    fees: FeeRecord[];
    exams: ExamRecord[];
    makeups: MakeupClassRecord[];
    parentReports: MonthlyParentReport[];
    portalMessages: PortalMessageRecord[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/portal/demo-admin", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-sm text-gray-500">
        <Loader2 className="w-6 h-6 animate-spin text-brand-emerald" />
        <span>Loading isolated Read-Only Demo Admin Showcase...</span>
      </div>
    );
  }

  return (
    <div className="py-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-fadeIn">
      {/* Strict Read-Only Demo Banner */}
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-300 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-amber-700 text-white text-[10px] font-extrabold uppercase tracking-wider">
                DEMO MODE — READ-ONLY
              </span>
              <h1 className="font-serif text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                Academy Admin Showcase (Isolated Sample Dataset)
              </h1>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
              Explore how an online Quran academy tracks schedules, fee ledgers, Sabaq diaries, exams, parent reports, and safeguarded chat on isolated sample data. Real academy records and leads are never accessible here. Resets daily.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/portal"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#081d16] text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Portal Hub
          </Link>
          <Link
            href="/book-trial"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-deep text-white text-xs font-bold"
          >
            <span>Book Free Trial</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
          <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-brand-emerald" /> Demo Student
          </p>
          <p className="font-bold text-base mt-1">{data?.demoStudent?.fullName || "Demo Student (Sample)"}</p>
          <p className="text-[11px] text-gray-500">{data?.demoStudent?.selectedCourse || "Nazra"}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
          <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-600" /> Demo Teacher
          </p>
          <p className="font-bold text-base mt-1">{data?.demoTeacher?.name || "Demo Teacher (Sample)"}</p>
          <p className="text-[11px] text-gray-500">{data?.demoTeacher?.availability || "Mon, Wed, Fri"}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
          <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-blue-600" /> Sample Fee Status
          </p>
          <p className="font-bold text-base mt-1">
            {data?.fees?.[0] ? `${data.fees[0].currency} ${data.fees[0].netAmount ?? data.fees[0].amount}` : "USD 50"}
          </p>
          <p className="text-[11px] uppercase font-bold text-amber-600">{data?.fees?.[0]?.status || "due"}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50">
          <p className="text-[11px] font-bold uppercase text-gray-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Attendance Streak
          </p>
          <p className="font-bold text-base mt-1">{data?.demoStudent?.attendanceStreak ?? 14} Days</p>
          <p className="text-[11px] text-gray-500">Makeup Credits: {data?.demoStudent?.makeupBalance ?? 1}</p>
        </div>
      </div>

      {/* Two-Column Showcase Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50 space-y-3">
          <h2 className="font-serif text-base font-bold flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-emerald" /> Recent Sample Sabaq Diary Logs
          </h2>
          {(data?.dailyReports || []).map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-gray-50 dark:bg-[#081d16] border border-gray-100 dark:border-emerald-900 text-xs space-y-1">
              <div className="flex justify-between font-bold">
                <span>{r.date} • {r.attendance}</span>
                <span className="text-amber-600">★ {r.rating}/5</span>
              </div>
              <p><strong>Sabaq:</strong> {r.sabaq}</p>
              {r.homeworkTask && (
                <p className="text-emerald-700 dark:text-emerald-300">
                  <strong>Micro-Homework:</strong> {r.homeworkTask} ({r.homeworkDoneByParent ? "Parent marked Done" : "Pending"})
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-900/50 space-y-3">
          <h2 className="font-serif text-base font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-brand-gold" /> Exams, Reports & Parent↔Teacher Log
          </h2>
          {(data?.exams || []).map((ex) => (
            <div key={ex.id} className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs">
              <p className="font-bold">{ex.type} — {ex.score} ({ex.result})</p>
              <p className="text-gray-600 dark:text-gray-300">{ex.examinerNotes}</p>
            </div>
          ))}
          {(data?.parentReports || []).map((pr) => (
            <div key={pr.id} className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 text-xs">
              <p className="font-bold flex items-center gap-1.5">
                <FileBarChart className="w-3.5 h-3.5" /> Monthly Report ({pr.month}) — {pr.attendanceRatePct}% Attendance
              </p>
              <p className="text-gray-600 dark:text-gray-300 mt-0.5">{pr.teacherComment}</p>
            </div>
          ))}
          {(data?.portalMessages || []).map((pm) => (
            <div key={pm.id} className="p-3 rounded-xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 text-xs">
              <p className="font-bold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-brand-emerald" /> {pm.senderName} ({pm.senderRole})
              </p>
              <p className="text-gray-600 dark:text-gray-300 mt-0.5">{pm.message}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-brand-deep text-white flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-brand-gold" />
          <span>Want to manage a real academy? Sign in to the password-protected Admin Console.</span>
        </div>
        <Link href="/admin/login" className="px-4 py-2 rounded-xl bg-brand-gold text-brand-deep font-bold">
          Owner Admin Sign In
        </Link>
      </div>
    </div>
  );
}
