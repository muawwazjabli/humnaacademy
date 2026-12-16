"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, Sparkles, ArrowRight, RotateCcw } from "lucide-react";
import { useLanguage } from "./LanguageContext";
import { usePublicData } from "./PublicDataContext";

export const CourseFinder: React.FC = () => {
  const { t } = useLanguage();
  const { courses } = usePublicData();
  const [age, setAge] = useState<"child" | "teen" | "adult">("child");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "fluent">("beginner");
  const [goal, setGoal] = useState<"qaida" | "nazra" | "hifz" | "tafseer">("qaida");

  const recommendation = useMemo(() => {
    let targetSlug = "noorani-qaida";
    let reason =
      "Builds strong Arabic alphabet, vowel, and Makharij foundations before reading the Mushaf.";

    if (goal === "hifz") {
      targetSlug = "hifz-ul-quran";
      reason = "Structured Sabaq, Sabqi & Manzil memorization track tailored to your daily pace.";
    } else if (goal === "tafseer") {
      targetSlug = "tafseer-quran";
      reason = "Connects fluent recitation with verse-by-verse understanding, Hadith & daily life.";
    } else if (goal === "nazra" || level === "intermediate" || level === "fluent") {
      targetSlug = level === "fluent" ? "tajweed-ul-quran" : "quran-reading-nazra";
      reason =
        level === "fluent"
          ? "Refines articulation points (Makharij) and advanced Tajweed mastery while reading."
          : "Guides step-by-step fluent Mushaf reading with gentle real-time Tajweed correction.";
    } else if (age === "adult" && level === "beginner") {
      targetSlug = "noorani-qaida-adults";
      reason = "Respectful, clear-paced Arabic reading foundation crafted specifically for adult beginners.";
    } else if (age === "child" && level === "beginner") {
      targetSlug = "noorani-qaida";
      reason = "Engaging child-friendly Noorani Qaida lessons with visual cues and warm encouragement.";
    }

    const matched =
      courses.find((c) => c.slug === targetSlug) ||
      courses.find((c) => c.slug.includes(goal)) ||
      courses[0];

    return { matched, reason };
  }, [age, level, goal, courses]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/50 dark:from-[#0b231b] dark:via-[#081d16] dark:to-[#0d2a20] rounded-3xl p-6 sm:p-10 border border-brand-border dark:border-emerald-800/70 shadow-lg space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-emerald dark:text-brand-gold">
              <Compass className="w-4 h-4" />
              {t("Quick 3-Step Course Finder", "صرف 3 سوالوں میں درست کورس منتخب کریں")}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mt-1">
              {t("Not Sure Which Course Fits Best?", "سمجھ نہیں آ رہا کون سا کورس بہتر ہے؟")}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setAge("child");
              setLevel("beginner");
              setGoal("qaida");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-brand-emerald self-start sm:self-center"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 space-y-2">
              <p className="font-bold text-gray-900 dark:text-white">1. Learner Age</p>
              {[
                { id: "child", label: "Child (4–12 yrs)" },
                { id: "teen", label: "Teen (13–17 yrs)" },
                { id: "adult", label: "Adult (18+ yrs)" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAge(opt.id as any)}
                  className={`w-full text-left px-3 py-2 rounded-xl font-semibold transition-colors ${
                    age === opt.id
                      ? "bg-brand-deep text-white"
                      : "bg-gray-50 dark:bg-[#0b231b] text-gray-700 dark:text-gray-300 hover:bg-emerald-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 space-y-2">
              <p className="font-bold text-gray-900 dark:text-white">2. Reading Level</p>
              {[
                { id: "beginner", label: "Complete Beginner" },
                { id: "intermediate", label: "Reads Slowly" },
                { id: "fluent", label: "Fluent / Needs Tajweed" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLevel(opt.id as any)}
                  className={`w-full text-left px-3 py-2 rounded-xl font-semibold transition-colors ${
                    level === opt.id
                      ? "bg-brand-deep text-white"
                      : "bg-gray-50 dark:bg-[#0b231b] text-gray-700 dark:text-gray-300 hover:bg-emerald-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#081d16] border border-gray-200 dark:border-emerald-900 space-y-2">
              <p className="font-bold text-gray-900 dark:text-white">3. Main Goal</p>
              {[
                { id: "qaida", label: "Learn Qaida Basics" },
                { id: "nazra", label: "Fluent Quran & Tajweed" },
                { id: "hifz", label: "Memorization (Hifz)" },
                { id: "tafseer", label: "Meaning & Tafseer" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGoal(opt.id as any)}
                  className={`w-full text-left px-3 py-2 rounded-xl font-semibold transition-colors ${
                    goal === opt.id
                      ? "bg-brand-deep text-white"
                      : "bg-gray-50 dark:bg-[#0b231b] text-gray-700 dark:text-gray-300 hover:bg-emerald-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 p-6 rounded-2xl bg-brand-deep text-white flex flex-col justify-between space-y-4 shadow-xl">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-gold text-brand-deep text-[10px] font-extrabold uppercase">
                <Sparkles className="w-3 h-3" /> Recommended Path
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-bold">
                {recommendation.matched?.title || "Noorani Qaida"}
              </h3>
              <p className="text-xs text-emerald-100 leading-relaxed">{recommendation.reason}</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href={`/book-trial?course=${encodeURIComponent(recommendation.matched?.slug || "noorani-qaida")}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-gold text-brand-deep font-bold text-xs hover:bg-amber-300 transition-colors"
              >
                <span>{t("Book Free Trial for This Course", "اس کورس کا مفت ٹرائل بک کریں")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              {recommendation.matched && (
                <Link
                  href={`/courses/${recommendation.matched.slug}`}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs"
                >
                  Syllabus
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
