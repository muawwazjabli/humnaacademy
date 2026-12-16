"use client";

import React from "react";
import Link from "next/link";
import { MessageCircle, Calendar } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";
import { useLanguage } from "./LanguageContext";
import { usePublicData } from "./PublicDataContext";

export const MobileBottomBar: React.FC = () => {
  const { t } = useLanguage();
  const { settings } = usePublicData();
  const waHref = buildWhatsAppLink("trial", undefined, settings);

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#071912]/95 backdrop-blur-md border-t border-gray-200/80 dark:border-emerald-900/60 p-2.5 px-3 flex items-center gap-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent("whatsapp_click", { source: "mobile_sticky_bar" })}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold text-xs shadow-sm active:scale-95 transition-transform"
          aria-label="Chat on WhatsApp"
        >
          <MessageCircle className="w-4 h-4 text-[#25D366] fill-[#25D366]" />
          <span>{t("WhatsApp", "واٹس ایپ")}</span>
        </a>
      )}

      <Link
        href="/book-trial"
        className="flex-[1.4] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-brand-deep via-brand-emerald to-brand-deep text-white font-bold text-xs shadow-md shadow-brand-emerald/25 active:scale-95 transition-transform"
        aria-label="Book Free Trial Class"
      >
        <Calendar className="w-4 h-4 text-brand-gold animate-pulse" />
        <span>{t("Book Free Trial", "مفت ٹرائل لیں")}</span>
      </Link>
    </div>
  );
};
