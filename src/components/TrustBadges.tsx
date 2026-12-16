"use client";

import React from "react";
import { ShieldCheck, Star, Award, RotateCcw, AlertCircle } from "lucide-react";
import { useLanguage } from "./LanguageContext";
import { usePublicData } from "./PublicDataContext";

const ICON_MAP: Record<string, React.ElementType> = {
  ShieldCheck,
  Star,
  Award,
  RotateCcw,
};

export const TrustBadges: React.FC = () => {
  const { t } = useLanguage();
  const { websiteContent } = usePublicData();

  const tb = websiteContent.trustBadges;
  if (!tb || !tb.enabled) {
    return null;
  }

  const activeItems = (tb.items || []).filter((item) => item.enabled !== false);
  if (activeItems.length === 0) return null;

  const hasSampleItems = activeItems.some((item) => item.isSample);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="bg-gradient-to-r from-emerald-900/90 via-brand-deep to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-brand-gold/30 space-y-4">
        {hasSampleItems && tb.showSampleLabel !== false && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200 text-[11px] font-semibold">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t(
                "Sample figures — replace with your real numbers in Admin > Content & Settings",
                "نمونہ اعداد و شمار — ایڈمن سیٹنگز میں اپنے حقیقی اعداد درج کریں"
              )}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {activeItems.map((b) => {
            const Icon = ICON_MAP[b.icon] || ShieldCheck;
            return (
              <div key={b.id} className="flex items-start gap-3.5 group">
                <div className="w-11 h-11 rounded-2xl bg-white/10 dark:bg-emerald-950/80 border border-brand-gold/40 text-brand-gold flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5 text-brand-gold" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-brand-goldLight tracking-tight">
                    {t(b.titleEn, b.titleUr)}
                  </h4>
                  <p className="text-xs text-brand-cream/80 mt-1 leading-relaxed">
                    {t(b.descEn, b.descUr)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
