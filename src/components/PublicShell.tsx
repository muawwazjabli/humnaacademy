"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AnnouncementBar } from "./AnnouncementBar";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { WhatsAppFloatingButton } from "./WhatsAppFloatingButton";
import { MobileBottomBar } from "./MobileBottomBar";
import { usePublicData } from "./PublicDataContext";
import { ShieldAlert, MessageCircle, Sparkles } from "lucide-react";

export const PublicShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin");
  const { settings } = usePublicData();

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute(
        "data-theme-preset",
        settings?.themePreset || "emerald-gold"
      );
    }
  }, [settings?.themePreset]);

  if (isAdminRoute) {
    return <>{children}</>;
  }

  if (settings?.maintenanceMode) {
    const waMaintDigits = (settings.whatsappNumber || "").replace(/\D/g, "");
    return (
      <div className="min-h-screen bg-[#123F32] text-white flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-brand-gold/20 border border-brand-gold/40 flex items-center justify-center text-brand-gold">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold">
          {settings.academyName || "Online Quran Academy"} — Scheduled Maintenance
        </h1>
        <p className="text-brand-cream/80 max-w-md text-sm leading-relaxed">
          We are currently updating our website to serve you better. Classes and inquiries continue normally.
        </p>
        {waMaintDigits && (
          <a
            href={`https://wa.me/${waMaintDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#25D366] text-white font-bold shadow-lg hover:bg-[#20ba59] transition-all"
          >
            <MessageCircle className="w-5 h-5" />
            <span>Contact Us on WhatsApp ({settings.phoneDisplay || `+${waMaintDigits}`})</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <>
      {settings?.seasonalBanner?.enabled && settings.seasonalBanner.text && (
        <div
          className="bg-gradient-to-r from-amber-600 via-brand-gold to-amber-500 text-brand-deep text-center py-2 px-4 text-xs font-bold flex items-center justify-center gap-2"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.seasonalBanner.text}</span>
          {settings.seasonalBanner.badge && (
            <span className="px-2 py-0.5 rounded-full bg-brand-deep text-brand-gold text-[10px] uppercase">
              {settings.seasonalBanner.badge}
            </span>
          )}
        </div>
      )}
      <AnnouncementBar />
      <Navbar />
      <main className="flex-grow pb-24 md:pb-0">{children}</main>
      <Footer />
      <WhatsAppFloatingButton />
      <MobileBottomBar />
    </>
  );
};
