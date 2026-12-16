"use client";

import React from "react";
import Link from "next/link";
import { usePublicData } from "./PublicDataContext";

interface LogoProps {
  lightMode?: boolean;
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
}

export const Logo: React.FC<LogoProps> = ({
  lightMode = false,
  className = "",
  showText = true,
  size = "md",
}) => {
  const { settings } = usePublicData();
  const dimension = size === "sm" ? 38 : size === "lg" ? 56 : 46;
  const logoSrc = settings?.logoUrl || "/logo.jpg";
  const academyName = (settings?.academyName || "Online Quran Academy").trim();
  const parts = academyName.split(/\s+/);
  const firstWord = parts[0] || "Quran";
  const restWords = parts.slice(1).join(" ") || "Academy";

  return (
    <Link href="/" className={`inline-flex items-center gap-2 sm:gap-3 group min-w-0 max-w-full ${className}`}>
      {/* Official Academy Logo Image */}
      <div
        className="relative overflow-hidden rounded-xl ring-2 ring-brand-gold/40 group-hover:ring-brand-gold shadow-md transition-all shrink-0 bg-white flex items-center justify-center w-10 h-10 sm:w-auto sm:h-auto"
        style={size === "md" ? { minWidth: 40, minHeight: 40, width: dimension, height: dimension } : { width: dimension, height: dimension }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt={`${academyName} Logo`}
          className="object-cover rounded-xl w-full h-full transform group-hover:scale-105 transition-transform duration-300"
        />
      </div>

      {showText && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-baseline flex-wrap gap-x-1.5 gap-y-0">
            <span
              className={`font-serif tracking-tight font-bold text-base sm:text-xl leading-none transition-colors ${
                lightMode
                  ? "text-white"
                  : "text-brand-deep group-hover:text-brand-emerald dark:text-white"
              }`}
            >
              {firstWord}
            </span>
            <span className="font-sans font-semibold text-base sm:text-xl leading-none text-brand-gold">
              {restWords}
            </span>
          </div>
          <span
            className={`text-[9px] sm:text-[10px] tracking-[0.04em] sm:tracking-widest uppercase font-medium mt-1 leading-tight break-words ${
              lightMode ? "text-brand-cream/80" : "text-gray-500 dark:text-gray-300"
            }`}
          >
            {settings?.tagline || "Online Quran Academy"}
          </span>
        </div>
      )}
    </Link>
  );
};
