"use client";

import React from "react";
import Link from "next/link";
import { Images, Calendar } from "lucide-react";
import { usePublicData } from "@/components/PublicDataContext";
import { useLanguage } from "@/components/LanguageContext";

export default function PublicGalleryPage() {
  const { gallery } = usePublicData();
  const { t } = useLanguage();

  const publishedItems = gallery.filter((g) => g.status !== "draft");

  return (
    <div className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold text-xs font-bold border border-emerald-200 dark:border-emerald-800">
          <Images className="w-4 h-4" />
          {t("Academy Gallery", "اکیڈمی گیلری")}
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white">
          {t("Classroom Snapshots & Certificates", "آن لائن کلاسز اور سرٹیفکیٹس کی جھلکیاں")}
        </h1>
        <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
          Images uploaded and published via the Admin Gallery panel appear here automatically.
        </p>
      </div>

      {publishedItems.length === 0 ? (
        <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 p-12 text-center space-y-4">
          <Images className="w-12 h-12 text-gray-300 mx-auto" />
          <h2 className="font-serif text-xl font-bold text-gray-900 dark:text-white">
            Gallery Ready for Your Academy Photos
          </h2>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Upload sample lesson boards, student completion certificates, or academy banners inside Admin → Gallery to populate this showcase.
          </p>
          <Link
            href="/book-trial"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-deep text-white text-xs font-bold"
          >
            <Calendar className="w-3.5 h-3.5 text-brand-gold" />
            Book Free Trial
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#0b231b] rounded-2xl border border-gray-200 dark:border-emerald-800 overflow-hidden shadow-sm hover:shadow-lg transition-shadow"
            >
              <div className="aspect-video bg-gray-100 dark:bg-emerald-950 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.title || item.category || "Gallery image"}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-1">
                {item.category && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-emerald dark:text-brand-gold">
                    {item.category}
                  </span>
                )}
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                  {item.title || "Academy Activity"}
                </p>
                {item.description && (
                  <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2">
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
