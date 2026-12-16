"use client";

import React, { useState } from "react";
import { MessageCircle, X, Sparkles, BookOpen, CreditCard, HelpCircle } from "lucide-react";
import { buildWhatsAppLink } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";
import { useLanguage } from "./LanguageContext";
import { usePublicData } from "./PublicDataContext";

export const WhatsAppFloatingButton: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useLanguage();
  const { settings } = usePublicData();

  const waTrial = buildWhatsAppLink("trial", undefined, settings);
  if (!waTrial) {
    return null; // Hide WhatsApp widget completely when academy hasn't configured a number (A3)
  }

  const academyName = settings?.academyName || "Academy Support";
  const phoneDisplay = settings?.phoneDisplay || (settings?.whatsappNumber ? `+${settings.whatsappNumber.replace(/\D/g, "")}` : "Official Support");

  const options = [
    {
      titleEn: "Free Trial Request",
      titleUr: "مفت ٹرائل درخواست",
      descEn: "Schedule your free 30-min evaluation class",
      descUr: "اپنی 30 منٹ کی مفت جائزہ کلاس طے کریں",
      icon: Sparkles,
      url: waTrial,
    },
    {
      titleEn: "Course Inquiries",
      titleUr: "کورسز کی معلومات",
      descEn: "Ask about Qaida, Nazra, Tajweed, or Hifz",
      descUr: "قاعدہ، ناظرہ، تجوید یا حفظ کے بارے میں معلوم کریں",
      icon: BookOpen,
      url: buildWhatsAppLink("course", undefined, settings),
    },
    {
      titleEn: "Fee & Pricing Details",
      titleUr: "فیس اور پیکجز",
      descEn: "Get monthly fee plans in your currency",
      descUr: "ماہانہ فیس اور پیکجز کی تفصیلات",
      icon: CreditCard,
      url: buildWhatsAppLink("pricing", undefined, settings),
    },
    {
      titleEn: "General Assistance",
      titleUr: "عمومی رہنمائی",
      descEn: "Chat directly with our academic advisor",
      descUr: "ہمارے اکیڈمک ایڈوائزر سے براہ راست بات کریں",
      icon: HelpCircle,
      url: buildWhatsAppLink("general", undefined, settings),
    },
  ];

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex flex-col items-end">
      {isOpen && (
        <div className="mb-3 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden animate-fadeIn transition-all">
          <div className="bg-gradient-to-r from-brand-deep to-brand-emerald p-4 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                <MessageCircle className="w-5 h-5 text-brand-gold" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">{academyName} WhatsApp</h4>
                <p className="text-[11px] text-brand-cream/80" dir="ltr">
                  {phoneDisplay} • Online Support
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10"
              aria-label="Close WhatsApp Menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 bg-brand-creamLight/50 divide-y divide-gray-100">
            {options.map((opt, idx) => {
              const Icon = opt.icon;
              return (
                <a
                  key={idx}
                  href={opt.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-white hover:shadow-sm transition-all group"
                  onClick={() => {
                    trackEvent("whatsapp_click", { source: "floating_menu", topic: opt.titleEn });
                    setIsOpen(false);
                  }}
                >
                  <div className="p-2 rounded-lg bg-emerald-50 text-brand-emerald group-hover:bg-brand-emerald group-hover:text-white transition-colors mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-gray-900 group-hover:text-brand-emerald">
                      {t(opt.titleEn, opt.titleUr)}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1">
                      {t(opt.descEn, opt.descUr)}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>

          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-[10px] text-center text-gray-400">
            Fast Coordinator Response
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Chat on WhatsApp"
        className="group relative flex items-center gap-2 bg-[#25D366] hover:bg-[#20ba59] text-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-full shadow-lg shadow-[#25D366]/30 hover:shadow-xl hover:shadow-[#25D366]/40 transition-all duration-300 hover:scale-105 active:scale-95"
      >
        <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 fill-white" />
        <span className="font-semibold text-xs sm:text-sm hidden md:inline">
          {t("Chat on WhatsApp", "واٹس ایپ پر بات کریں")}
        </span>
      </button>
    </div>
  );
};
