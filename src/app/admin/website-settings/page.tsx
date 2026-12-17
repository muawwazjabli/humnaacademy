"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Save, Loader2, Plus, Trash2, AlertTriangle } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { DEFAULT_WEBSITE_CONTENT, DEFAULT_WEBSITE_SETTINGS } from "@/lib/default-content";
import { Language, ThemePreset, WebsiteContentData, WebsiteSettingsData } from "@/types";
import { SocialPostGenerator } from "@/components/SocialPostGenerator";

export default function AdminWebsiteSettingsPage() {
  const { showToast, can } = useAdmin();
  const [tab, setTab] = useState<"hero" | "about" | "contact" | "general">("hero");
  const [content, setContent] = useState<WebsiteContentData>(DEFAULT_WEBSITE_CONTENT);
  const [settings, setSettings] = useState<WebsiteSettingsData>(DEFAULT_WEBSITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = can("settings");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch("/api/admin/resource/website-content?id=main", { cache: "no-store" }),
        isSuperAdmin
          ? fetch("/api/admin/resource/settings?id=general", { cache: "no-store" })
          : Promise.resolve(null),
      ]);

      if (cRes && cRes.ok) {
        const j = await cRes.json();
        if (j.item) {
          setContent({
            ...DEFAULT_WEBSITE_CONTENT,
            ...j.item,
            hero: { ...DEFAULT_WEBSITE_CONTENT.hero, ...(j.item.hero || {}) },
            announcement: {
              ...DEFAULT_WEBSITE_CONTENT.announcement,
              ...(j.item.announcement || {}),
            },
            about: { ...DEFAULT_WEBSITE_CONTENT.about, ...(j.item.about || {}) },
          });
        }
      }

      if (sRes && sRes.ok) {
        const j = await sRes.json();
        if (j.item) {
          setSettings({
            ...DEFAULT_WEBSITE_SETTINGS,
            ...j.item,
            social: { ...DEFAULT_WEBSITE_SETTINGS.social, ...(j.item.social || {}) },
          });
        }
      }
    } catch {
      showToast("error", "Could not load website content/settings.");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const contentSave = await fetch("/api/admin/resource/website-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...content, id: "main" }),
      });

      if (!contentSave.ok) throw new Error("Failed to save website content");

      if (isSuperAdmin) {
        const settingsSave = await fetch("/api/admin/resource/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...settings, id: "general" }),
        });
        if (!settingsSave.ok) throw new Error("Failed to save general settings");
      }

      showToast("success", "Website content & settings saved! Changes are live.");
    } catch (err: any) {
      showToast("error", err?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Website Content & Settings"
      subtitle="Dynamically customize homepage hero, slides, about text, contact info, social links, and SEO settings."
      actions={
        <button
          onClick={handleSaveAll}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold shadow-md disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? "Publishing..." : "Save & Publish Changes"}</span>
        </button>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-emerald-900 pb-3">
        {[
          { key: "hero", label: "Hero, Slides & Announcement" },
          { key: "about", label: "About, Why Us & Steps" },
          { key: "contact", label: "Contact, Social & Footer" },
          ...(isSuperAdmin ? [{ key: "general", label: "Brand, SEO & System Settings" }] : []),
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              tab === t.key
                ? "bg-brand-deep text-white"
                : "bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 text-gray-700 dark:text-gray-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-emerald" />
          Loading website configuration...
        </div>
      ) : (
        <form onSubmit={handleSaveAll} className="space-y-6 text-xs">
          {/* TAB 1: HERO, SLIDES & ANNOUNCEMENT */}
          {tab === "hero" && (
            <div className="space-y-6">
              {/* Announcement Bar */}
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-bold text-lg">Announcement Bar</h3>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={content.announcement.enabled}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          announcement: { ...content.announcement, enabled: e.target.checked },
                        })
                      }
                    />
                    <span>Show Announcement Bar</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold block mb-1">Announcement Text (English)</label>
                    <input
                      type="text"
                      value={content.announcement.textEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          announcement: { ...content.announcement, textEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Announcement Text (Urdu)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={content.announcement.textUr}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          announcement: { ...content.announcement, textUr: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                    />
                  </div>
                </div>
              </div>

              {/* Hero Section */}
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
                <h3 className="font-serif font-bold text-lg">Homepage Hero Copy</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold block mb-1">Main Heading (English)</label>
                    <input
                      type="text"
                      value={content.hero.headingEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, headingEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Main Heading (Urdu)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={content.hero.headingUr}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, headingUr: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Subtitle (English)</label>
                    <textarea
                      rows={2}
                      value={content.hero.subtitleEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, subtitleEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Subtitle (Urdu)</label>
                    <textarea
                      rows={2}
                      dir="rtl"
                      value={content.hero.subtitleUr}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, subtitleUr: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Primary CTA Text</label>
                    <input
                      type="text"
                      value={content.hero.ctaTextEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, ctaTextEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Primary CTA Link</label>
                    <input
                      type="text"
                      value={content.hero.ctaLink}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: { ...content.hero, ctaLink: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                </div>
              </div>

              {/* Homepage Banner Slides */}
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-serif font-bold text-lg">Homepage Banner Slides</h3>
                    <p className="text-[11px] text-gray-500">
                      Manage the widescreen hero carousel images displayed at the top of the homepage.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setContent({
                        ...content,
                        hero: {
                          ...content.hero,
                          slides: [
                            ...content.hero.slides,
                            { imageUrl: "", altEn: "Academy Banner Slide", altUr: "اکیڈمی بینر سلائیڈ" },
                          ],
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-deep text-white font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Slide</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(content.hero.slides || []).map((slide, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">Slide #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setContent({
                              ...content,
                              hero: {
                                ...content.hero,
                                slides: content.hero.slides.filter((_, i) => i !== idx),
                              },
                            })
                          }
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <ImageUploader
                        value={slide.imageUrl}
                        onChange={(url) => {
                          const updated = [...content.hero.slides];
                          updated[idx] = { ...updated[idx], imageUrl: url };
                          setContent({ ...content, hero: { ...content.hero, slides: updated } });
                        }}
                        folder="slides"
                        label="Slide Image"
                      />
                      <input
                        type="text"
                        value={slide.altEn}
                        onChange={(e) => {
                          const updated = [...content.hero.slides];
                          updated[idx] = { ...updated[idx], altEn: e.target.value };
                          setContent({ ...content, hero: { ...content.hero, slides: updated } });
                        }}
                        placeholder="Alt text (English)"
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Homepage Statistics & Trust Badges Editor */}
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="font-serif font-bold text-lg">Homepage Statistics & Trust Figures</h3>
                    <p className="text-[11px] text-gray-500">
                      Control visible stats on the homepage. Toggle hidden or mark promotional placeholders as Sample until replaced with real metrics.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setContent({
                        ...content,
                        statistics: [
                          ...(content.statistics || []),
                          {
                            id: `stat-${Date.now()}`,
                            labelEn: "New Metric",
                            labelUr: "نیا شماریات",
                            value: "0",
                            enabled: true,
                            isSample: true,
                            source: "manual",
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-deep text-white font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Statistic</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {(content.statistics || []).map((st, idx) => (
                    <div
                      key={st.id || idx}
                      className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
                    >
                      <div className="md:col-span-2">
                        <label className="text-[11px] font-semibold block mb-1">Label (EN)</label>
                        <input
                          type="text"
                          value={st.labelEn}
                          onChange={(e) => {
                            const next = [...content.statistics];
                            next[idx] = { ...next[idx], labelEn: e.target.value };
                            setContent({ ...content, statistics: next });
                          }}
                          className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold block mb-1">Source</label>
                        <select
                          value={st.source || "manual"}
                          onChange={(e) => {
                            const next = [...content.statistics];
                            next[idx] = { ...next[idx], source: e.target.value as any };
                            setContent({ ...content, statistics: next });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                        >
                          <option value="manual">Manual Text</option>
                          <option value="firestore_courses">Live Firestore Courses</option>
                          <option value="firestore_students">Live Firestore Students</option>
                          <option value="firestore_teachers">Live Firestore Teachers</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold block mb-1">Manual Value</label>
                        <input
                          type="text"
                          disabled={st.source && st.source !== "manual"}
                          value={st.value}
                          onChange={(e) => {
                            const next = [...content.statistics];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setContent({ ...content, statistics: next });
                          }}
                          className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] disabled:opacity-50"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5 text-[11px]">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                          <input
                            type="checkbox"
                            checked={st.enabled !== false}
                            onChange={(e) => {
                              const next = [...content.statistics];
                              next[idx] = { ...next[idx], enabled: e.target.checked };
                              setContent({ ...content, statistics: next });
                            }}
                          />
                          <span>Show on Homepage</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-amber-700 dark:text-amber-300 font-semibold">
                          <input
                            type="checkbox"
                            checked={Boolean(st.isSample)}
                            onChange={(e) => {
                              const next = [...content.statistics];
                              next[idx] = { ...next[idx], isSample: e.target.checked };
                              setContent({ ...content, statistics: next });
                            }}
                          />
                          <span>Sample Label</span>
                        </label>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setContent({
                              ...content,
                              statistics: content.statistics.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="Delete statistic"
                          title="Delete statistic"
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Trust Banner Toggle */}
                {content.trustBadges && (
                  <div className="pt-4 border-t border-gray-100 dark:border-emerald-900 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-sm">Promotional Trust & Rating Banner</h4>
                        <p className="text-[11px] text-gray-500">
                          Hidden by default for template honesty (contains &quot;4.9/5&quot;, &quot;200+ Families&quot;, &quot;100% Satisfaction Guarantee&quot;). Enable only when verified or keep Sample Notice visible.
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(content.trustBadges.enabled)}
                            onChange={(e) =>
                              setContent({
                                ...content,
                                trustBadges: {
                                  ...content.trustBadges!,
                                  enabled: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Show Trust Banner</span>
                        </label>
                        <label className="inline-flex items-center gap-2 font-semibold cursor-pointer text-amber-700 dark:text-amber-300">
                          <input
                            type="checkbox"
                            checked={content.trustBadges.showSampleLabel !== false}
                            onChange={(e) =>
                              setContent({
                                ...content,
                                trustBadges: {
                                  ...content.trustBadges!,
                                  showSampleLabel: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Show &quot;Sample figures&quot; Label</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* Intro Video Editor */}
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold text-sm">Homepage Intro Video Section</h4>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={content.introVideo?.enabled !== false}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            introVideo: {
                              ...(content.introVideo || {
                                enabled: true,
                                titleEn: "How Our 1-on-1 Online Quran Classes Work",
                                titleUr: "ہماری آن لائن ون ٹو ون قرآن کلاسز کیسے کام کرتی ہیں",
                                subtitleEn: "A walkthrough of our live online classroom.",
                                videoUrl: "",
                                isSamplePlaceholder: true,
                              }),
                              enabled: e.target.checked,
                            },
                          })
                        }
                      />
                      <span>Show on Homepage</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="font-semibold block mb-1">Video Section Heading (EN)</label>
                      <input
                        type="text"
                        value={content.introVideo?.titleEn || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            introVideo: {
                              ...(content.introVideo || {
                                enabled: true,
                                titleEn: "",
                                titleUr: "",
                                subtitleEn: "",
                                videoUrl: "",
                                isSamplePlaceholder: true,
                              }),
                              titleEn: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Embed Video URL (YouTube / Vimeo / MP4)</label>
                      <input
                        type="url"
                        placeholder="https://www.youtube.com/embed/..."
                        value={content.introVideo?.videoUrl || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            introVideo: {
                              ...(content.introVideo || {
                                enabled: true,
                                titleEn: "How Our 1-on-1 Online Quran Classes Work",
                                titleUr: "ہماری آن لائن ون ٹو ون قرآن کلاسز",
                                subtitleEn: "",
                                videoUrl: "",
                                isSamplePlaceholder: false,
                              }),
                              videoUrl: e.target.value,
                              isSamplePlaceholder: !e.target.value.trim(),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                      />
                    </div>
                  </div>
                </div>

                {/* Free Resources Manager */}
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm">Free Resources (Qaida PDFs, Duas &amp; Guides)</h4>
                      <p className="text-[11px] text-gray-500">Displayed in the Free Resources section on Homepage.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setContent({
                          ...content,
                          freeResources: [
                            ...(content.freeResources || []),
                            {
                              id: `res-${Date.now()}`,
                              title: "New Learning Resource",
                              category: "Qaida / Tajweed",
                              description: "Helpful printable study guide.",
                              downloadUrl: "/portal/student",
                              fileType: "PDF",
                              enabled: true,
                            },
                          ],
                        })
                      }
                      className="px-3 py-1 rounded-lg bg-brand-deep text-white text-xs font-bold"
                    >
                      + Add Resource
                    </button>
                  </div>
                  {(content.freeResources || []).map((resItem, rIdx) => (
                    <div key={resItem.id || rIdx} className="p-3 rounded-xl bg-white dark:bg-[#0b231b] border border-gray-200 dark:border-emerald-800 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      <input
                        type="text"
                        value={resItem.title}
                        onChange={(e) => {
                          const next = [...(content.freeResources || [])];
                          next[rIdx] = { ...resItem, title: e.target.value };
                          setContent({ ...content, freeResources: next });
                        }}
                        placeholder="Title"
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800"
                      />
                      <input
                        type="text"
                        value={resItem.category}
                        onChange={(e) => {
                          const next = [...(content.freeResources || [])];
                          next[rIdx] = { ...resItem, category: e.target.value };
                          setContent({ ...content, freeResources: next });
                        }}
                        placeholder="Category"
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800"
                      />
                      <input
                        type="text"
                        value={resItem.downloadUrl}
                        onChange={(e) => {
                          const next = [...(content.freeResources || [])];
                          next[rIdx] = { ...resItem, downloadUrl: e.target.value };
                          setContent({ ...content, freeResources: next });
                        }}
                        placeholder="Download URL or /path"
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setContent({
                            ...content,
                            freeResources: (content.freeResources || []).filter((_, i) => i !== rIdx),
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 font-bold"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                {/* Academy Policies Markdown Editor */}
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-3 text-xs">
                  <h4 className="font-bold text-sm">Legal &amp; Safeguarding Policies (Markdown Editable)</h4>
                  <p className="text-[11px] text-gray-500">
                    Controls /privacy-policy, /terms, and /safeguarding pages. Edit refund amounts, retention rules, and governing law here.
                  </p>
                  <div>
                    <label className="font-semibold block mb-1">Privacy Policy Markdown</label>
                    <textarea
                      rows={5}
                      value={content.policies?.privacyPolicyMarkdown || ""}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          policies: {
                            ...(content.policies || {
                              privacyPolicyMarkdown: "",
                              termsPolicyMarkdown: "",
                              safeguardingPolicyMarkdown: "",
                            }),
                            privacyPolicyMarkdown: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Terms &amp; Refund/Makeup Policy Markdown</label>
                    <textarea
                      rows={5}
                      value={content.policies?.termsPolicyMarkdown || ""}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          policies: {
                            ...(content.policies || {
                              privacyPolicyMarkdown: "",
                              termsPolicyMarkdown: "",
                              safeguardingPolicyMarkdown: "",
                            }),
                            termsPolicyMarkdown: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Child Safeguarding Policy Markdown</label>
                    <textarea
                      rows={5}
                      value={content.policies?.safeguardingPolicyMarkdown || ""}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          policies: {
                            ...(content.policies || {
                              privacyPolicyMarkdown: "",
                              termsPolicyMarkdown: "",
                              safeguardingPolicyMarkdown: "",
                            }),
                            safeguardingPolicyMarkdown: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200 dark:border-emerald-800">
                    <div>
                      <label className="font-semibold block mb-1">Refund Policy (#refund on /terms)</label>
                      <textarea
                        rows={4}
                        value={content.policies?.refundPolicyMarkdown || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            policies: {
                              ...(content.policies || {
                                privacyPolicyMarkdown: "",
                                termsPolicyMarkdown: "",
                                safeguardingPolicyMarkdown: "",
                              }),
                              refundPolicyMarkdown: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Cancellation &amp; Rescheduling (#cancellation)</label>
                      <textarea
                        rows={4}
                        value={content.policies?.cancellationPolicyMarkdown || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            policies: {
                              ...(content.policies || {
                                privacyPolicyMarkdown: "",
                                termsPolicyMarkdown: "",
                                safeguardingPolicyMarkdown: "",
                              }),
                              cancellationPolicyMarkdown: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Makeup Class Policy (#makeup on /terms)</label>
                      <textarea
                        rows={4}
                        value={content.policies?.makeupPolicyMarkdown || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            policies: {
                              ...(content.policies || {
                                privacyPolicyMarkdown: "",
                                termsPolicyMarkdown: "",
                                safeguardingPolicyMarkdown: "",
                              }),
                              makeupPolicyMarkdown: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">Teacher Vetting Policy (/safeguarding)</label>
                      <textarea
                        rows={4}
                        value={content.policies?.vettingPolicyMarkdown || ""}
                        onChange={(e) =>
                          setContent({
                            ...content,
                            policies: {
                              ...(content.policies || {
                                privacyPolicyMarkdown: "",
                                termsPolicyMarkdown: "",
                                safeguardingPolicyMarkdown: "",
                              }),
                              vettingPolicyMarkdown: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Class Recording &amp; Monitoring Policy (/safeguarding)</label>
                    <textarea
                      rows={3}
                      value={content.policies?.classRecordingPolicyMarkdown || ""}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          policies: {
                            ...(content.policies || {
                              privacyPolicyMarkdown: "",
                              termsPolicyMarkdown: "",
                              safeguardingPolicyMarkdown: "",
                            }),
                            classRecordingPolicyMarkdown: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b] font-mono text-[11px]"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-2 font-bold text-brand-emerald dark:text-brand-gold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.policiesReviewed)}
                      onChange={(e) =>
                        setSettings({ ...settings, policiesReviewed: e.target.checked })
                      }
                    />
                    <span>I have reviewed and approved all Refund, Cancellation, Makeup, Privacy &amp; Safeguarding policies for my academy</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ABOUT, WHY CHOOSE US & HOW IT WORKS */}
          {tab === "about" && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
                <h3 className="font-serif font-bold text-lg">About the Academy</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold block mb-1">About Heading (EN)</label>
                    <input
                      type="text"
                      value={content.about.headingEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, headingEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">About Heading (UR)</label>
                    <input
                      type="text"
                      dir="rtl"
                      value={content.about.headingUr}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, headingUr: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Introduction (EN)</label>
                    <textarea
                      rows={3}
                      value={content.about.introEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, introEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Introduction (UR)</label>
                    <textarea
                      rows={3}
                      dir="rtl"
                      value={content.about.introUr}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, introUr: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Mission (EN)</label>
                    <textarea
                      rows={2}
                      value={content.about.missionEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, missionEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Vision (EN)</label>
                    <textarea
                      rows={2}
                      value={content.about.visionEn}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          about: { ...content.about, visionEn: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                    />
                  </div>
                </div>
              </div>

              {/* How It Works */}
              <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
                <h3 className="font-serif font-bold text-lg">How It Works (3 Steps)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(content.howItWorks || []).map((step, idx) => (
                    <div
                      key={step.step}
                      className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-2"
                    >
                      <span className="font-bold text-brand-emerald">Step {step.step}</span>
                      <input
                        type="text"
                        value={step.titleEn}
                        onChange={(e) => {
                          const next = [...content.howItWorks];
                          next[idx] = { ...next[idx], titleEn: e.target.value };
                          setContent({ ...content, howItWorks: next });
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                      />
                      <textarea
                        rows={2}
                        value={step.descEn}
                        onChange={(e) => {
                          const next = [...content.howItWorks];
                          next[idx] = { ...next[idx], descEn: e.target.value };
                          setContent({ ...content, howItWorks: next });
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONTACT, SOCIAL & FOOTER */}
          {tab === "contact" && (
            <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-5">
              <h3 className="font-serif font-bold text-lg">Contact, Social Media & Footer</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">WhatsApp Raw Number (no +)</label>
                  <input
                    type="text"
                    value={settings.whatsappNumber}
                    onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Display Phone Number</label>
                  <input
                    type="text"
                    value={settings.phoneDisplay}
                    onChange={(e) => setSettings({ ...settings, phoneDisplay: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Contact Email (Optional)</label>
                  <input
                    type="email"
                    value={settings.contactEmail}
                    onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Business Hours</label>
                  <input
                    type="text"
                    value={settings.businessHours}
                    onChange={(e) => setSettings({ ...settings, businessHours: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Facebook URL</label>
                  <input
                    type="url"
                    value={settings.social.facebook}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, facebook: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">YouTube URL</label>
                  <input
                    type="url"
                    value={settings.social.youtube}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, youtube: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">TikTok URL</label>
                  <input
                    type="url"
                    value={settings.social.tiktok}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, tiktok: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Instagram URL</label>
                  <input
                    type="url"
                    value={settings.social.instagram}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, instagram: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">X (Twitter) URL</label>
                  <input
                    type="url"
                    value={settings.social.x || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, x: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">LinkedIn URL</label>
                  <input
                    type="url"
                    value={settings.social.linkedin || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        social: { ...settings.social, linkedin: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
              </div>

              {/* Parent-Trust, Payment Badges, Guarantee & Small-Group Controls */}
              <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#081d16] border border-gray-200 dark:border-emerald-800 space-y-4">
                <h4 className="font-bold text-sm">Commercial &amp; Parent-Trust Display Settings</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Countries Served Line (leave empty to hide)</label>
                    <input
                      type="text"
                      placeholder="e.g. Serving families in UK, USA, CA & AU"
                      value={settings.countriesServedBanner || ""}
                      onChange={(e) => setSettings({ ...settings, countriesServedBanner: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Trial Response Promise</label>
                    <input
                      type="text"
                      placeholder="We reply within 24 hours on WhatsApp"
                      value={settings.trialResponsePromise || ""}
                      onChange={(e) => setSettings({ ...settings, trialResponsePromise: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Safeguarding Lead Email</label>
                    <input
                      type="email"
                      value={settings.safeguardingComplaintEmail || ""}
                      onChange={(e) => setSettings({ ...settings, safeguardingComplaintEmail: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Safeguarding Response Time</label>
                    <input
                      type="text"
                      placeholder="24 hours"
                      value={settings.safeguardingResponseHours || ""}
                      onChange={(e) => setSettings({ ...settings, safeguardingResponseHours: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200 dark:border-emerald-800">
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.paymentBadgesEnabled)}
                      onChange={(e) => setSettings({ ...settings, paymentBadgesEnabled: e.target.checked })}
                    />
                    <span>Show Accepted Payment Methods Section</span>
                  </label>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.noAutoRenewalEnabled)}
                      onChange={(e) => setSettings({ ...settings, noAutoRenewalEnabled: e.target.checked })}
                    />
                    <span>Show &ldquo;No auto-renewal without confirmation&rdquo;</span>
                  </label>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.moneyBackGuaranteeEnabled)}
                      onChange={(e) => setSettings({ ...settings, moneyBackGuaranteeEnabled: e.target.checked })}
                    />
                    <span>Enable Satisfaction / Guarantee Line</span>
                  </label>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.smallGroupEnabled)}
                      onChange={(e) => setSettings({ ...settings, smallGroupEnabled: e.target.checked })}
                    />
                    <span>Enable Small Group Class Option (2-4 students)</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Payment Methods (comma separated)</label>
                    <input
                      type="text"
                      placeholder="Bank Transfer / IBAN, Wise, PayPal, Stripe"
                      value={(settings.paymentMethodsList || []).join(", ")}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          paymentMethodsList: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Guarantee / Trial Promise Text (shown only if enabled)</label>
                    <input
                      type="text"
                      placeholder="e.g. Refund on unused lessons within 7 days"
                      value={settings.moneyBackGuaranteeText || ""}
                      onChange={(e) => setSettings({ ...settings, moneyBackGuaranteeText: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#0b231b]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Footer Description (English)</label>
                  <textarea
                    rows={3}
                    value={settings.footerDescriptionEn}
                    onChange={(e) =>
                      setSettings({ ...settings, footerDescriptionEn: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Footer Description (Urdu)</label>
                  <textarea
                    rows={3}
                    dir="rtl"
                    value={settings.footerDescriptionUr}
                    onChange={(e) =>
                      setSettings({ ...settings, footerDescriptionUr: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-urdu"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BRAND, SEO & SYSTEM SETTINGS (Super Admin Only) */}
          {tab === "general" && isSuperAdmin && (
            <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-5">
              <h3 className="font-serif font-bold text-lg">Brand, SEO & System Settings</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold block mb-1">Academy Name</label>
                  <input
                    type="text"
                    value={settings.academyName}
                    onChange={(e) => setSettings({ ...settings, academyName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Website Title</label>
                  <input
                    type="text"
                    value={settings.siteTitle}
                    onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold block mb-1">
                    Deployed Website URL (SITE_URL — used for Sitemap, Robots.txt, Certificates & SEO)
                  </label>
                  <input
                    type="url"
                    placeholder="https://youracademy.vercel.app"
                    value={settings.siteUrl || ""}
                    onChange={(e) => setSettings({ ...settings, siteUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16] font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Default Language</label>
                  <select
                    value={settings.defaultLanguage}
                    onChange={(e) =>
                      setSettings({ ...settings, defaultLanguage: e.target.value as Language })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="en">English (LTR)</option>
                    <option value="ur">Urdu (RTL)</option>
                    <option value="ar">Arabic (RTL)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Brand Color Theme Preset (1-Click)</label>
                  <select
                    value={settings.themePreset || "emerald-gold"}
                    onChange={(e) =>
                      setSettings({ ...settings, themePreset: e.target.value as ThemePreset })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="emerald-gold">Emerald &amp; Gold (Default)</option>
                    <option value="royal-navy">Royal Navy &amp; Gold</option>
                    <option value="warm-burgundy">Warm Burgundy &amp; Cream</option>
                    <option value="olive-sand">Olive &amp; Warm Sand</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">Default Currency</label>
                  <select
                    value={settings.defaultCurrency}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultCurrency: e.target.value as WebsiteSettingsData["defaultCurrency"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="CAD">CAD ($)</option>
                    <option value="AUD">AUD ($)</option>
                    <option value="PKR">PKR (Rs.)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50">
                <div>
                  <label className="font-semibold block mb-1">Academy Operating Timezone</label>
                  <select
                    value={settings.academyTimezone || "Asia/Karachi"}
                    onChange={(e) => setSettings({ ...settings, academyTimezone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  >
                    <option value="Asia/Karachi">Pakistan Standard Time (Asia/Karachi - PKT)</option>
                    <option value="Europe/London">United Kingdom (Europe/London)</option>
                    <option value="America/New_York">US/Canada Eastern (America/New_York)</option>
                    <option value="Asia/Riyadh">Saudi Arabia (Asia/Riyadh)</option>
                    <option value="Asia/Dubai">UAE (Asia/Dubai)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">2-Sibling Family Discount (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={settings.siblingDiscount2Pct ?? 10}
                    onChange={(e) => setSettings({ ...settings, siblingDiscount2Pct: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1">3+ Siblings Discount (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={settings.siblingDiscount3PlusPct ?? 15}
                    onChange={(e) => setSettings({ ...settings, siblingDiscount3PlusPct: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                </div>
                <label className="sm:col-span-3 flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-emerald-100 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.showSampleProfiles)}
                    onChange={(e) => setSettings({ ...settings, showSampleProfiles: e.target.checked })}
                    className="w-4 h-4 accent-brand-emerald rounded"
                  />
                  <span>
                    Show sample teacher &amp; testimonial profiles publicly (leave OFF for live production academies; only non-sample verified profiles appear publicly when OFF)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ImageUploader
                  value={settings.logoUrl}
                  onChange={(url) => setSettings({ ...settings, logoUrl: url })}
                  folder="branding"
                  label="Academy Logo"
                />
                <ImageUploader
                  value={settings.faviconUrl}
                  onChange={(url) => setSettings({ ...settings, faviconUrl: url })}
                  folder="branding"
                  label="Favicon"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">SEO Meta Description</label>
                <textarea
                  rows={2}
                  value={settings.metaDescription}
                  onChange={(e) => setSettings({ ...settings, metaDescription: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]"
                />
              </div>

              {/* Seasonal Banner & Trust Links */}
              <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs uppercase text-amber-900 dark:text-amber-300">
                    Seasonal Campaign Banner &amp; Verified Trust Links
                  </span>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.seasonalBanner?.enabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          seasonalBanner: {
                            enabled: e.target.checked,
                            badge: settings.seasonalBanner?.badge || "Ramadan / Summer",
                            text: settings.seasonalBanner?.text || "Enroll now & save 10% for siblings!",
                          },
                        })
                      }
                    />
                    Show Seasonal Banner
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Banner Text (e.g. Ramadan Special Intensive Seats Open)"
                    value={settings.seasonalBanner?.text || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        seasonalBanner: {
                          enabled: Boolean(settings.seasonalBanner?.enabled),
                          badge: settings.seasonalBanner?.badge || "",
                          text: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                  <input
                    type="url"
                    placeholder="Google Reviews Profile URL (Optional)"
                    value={settings.googleReviewsUrl || ""}
                    onChange={(e) => setSettings({ ...settings, googleReviewsUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Google Reviews Rating (e.g. 4.9 — leave blank to hide)"
                    value={settings.googleReviewsRating || ""}
                    onChange={(e) => setSettings({ ...settings, googleReviewsRating: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                  <input
                    type="number"
                    placeholder="Verified Review Count (e.g. 25)"
                    value={settings.googleReviewsCount ?? ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        googleReviewsCount: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                  />
                </div>
                <input
                  type="url"
                  placeholder="YouTube Video Testimonial Embed URL (Optional)"
                  value={content.videoTestimonialUrl || ""}
                  onChange={(e) => setContent({ ...content, videoTestimonialUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-white dark:bg-[#081d16]"
                />
              </div>

              <SocialPostGenerator
                academyName={settings.academyName}
                whatsappPhone={settings.phoneDisplay}
              />

              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-red-900 dark:text-red-200">Maintenance Mode</h4>
                    <p className="text-[11px] text-red-700 dark:text-red-300">
                      When enabled, public visitors see a scheduled maintenance notice while administrators continue using the Admin Panel normally.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.maintenanceMode}
                  onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                  className="w-5 h-5"
                />
              </div>
            </div>
          )}
        </form>
      )}
    </AdminShell>
  );
}
