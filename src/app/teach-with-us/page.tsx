"use client";

import React, { useState } from "react";
import Link from "next/link";
import { GraduationCap, CheckCircle2, ShieldCheck, Send, Loader2 } from "lucide-react";
import { TEACHING_LANGUAGES } from "@/lib/constants";

export default function TeachWithUsPage() {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    gender: "Female",
    qualifications: "",
    languages: "English, Urdu",
    experienceYears: "",
    availability: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          email: form.email,
          subject: `Teacher Application (${form.gender}) — ${form.experienceYears || "Qualified Instructor"}`,
          message: `Teacher Recruitment Application\nGender: ${form.gender}\nLanguages: ${form.languages}\nExperience: ${form.experienceYears}\nAvailability: ${form.availability}\nQualifications & Sanad: ${form.qualifications}`,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Could not submit application.");
      }
      setSubmitted(true);
    } catch (err: any) {
      setError(err?.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-12 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold text-xs font-bold border border-emerald-200 dark:border-emerald-800">
          <GraduationCap className="w-4 h-4" />
          Faculty Careers
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white">
          Teach Quran Online With Us
        </h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Join our verified team of male and female Qaris, Huffaz, and Islamic Studies instructors serving international students 1-on-1.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-4 bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 p-6 h-fit">
          <h2 className="font-serif text-lg font-bold text-gray-900 dark:text-white">
            Instructor Requirements
          </h2>
          <ul className="space-y-3 text-xs text-gray-600 dark:text-gray-300">
            {[
              "Fluency in Quranic recitation with verified Tajweed & Makharij mastery.",
              "Ijazah / Shahadat-ul-Hifz / Alimiyyah / Tajweed certification preferred.",
              "Strong English communication skills for UK, US, Canada & Australian kids.",
              "Reliable fiber/4G internet, quiet teaching space & clear headset mic.",
              "Full adherence to our Child Safeguarding & Punctuality Standards.",
            ].map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-brand-emerald shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="pt-3 border-t border-gray-100 dark:border-emerald-900 text-xs">
            <Link href="/safeguarding" className="inline-flex items-center gap-1.5 font-bold text-brand-emerald dark:text-brand-gold hover:underline">
              <ShieldCheck className="w-4 h-4" />
              Review Safeguarding Policy →
            </Link>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 p-6 sm:p-8 shadow-sm">
          {submitted ? (
            <div className="py-12 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="font-serif text-2xl font-bold text-gray-900 dark:text-white">
                Application Received!
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 max-w-md mx-auto">
                JazakAllah Khair for applying. Our academic board will review your Tajweed and communication profile and contact you on WhatsApp for a live recitation evaluation.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white">
                Instructor Application Form
              </h2>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 font-semibold">{error}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">WhatsApp Number *</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="Female">Female Teacher</option>
                    <option value="Male">Male Teacher</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Teaching Languages</label>
                  <input
                    type="text"
                    value={form.languages}
                    onChange={(e) => setForm({ ...form, languages: e.target.value })}
                    placeholder={TEACHING_LANGUAGES.join(", ")}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Experience</label>
                  <input
                    type="text"
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    placeholder="e.g. 4 Years Online"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">Qualifications, Hifz/Ijazah & Availability *</label>
                <textarea
                  rows={4}
                  required
                  value={form.qualifications}
                  onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                  placeholder="Mention your Madrasa/University credentials, Tajweed/Hifz sanad, and preferred time slots..."
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Submit Teacher Application
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
