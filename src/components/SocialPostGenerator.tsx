"use client";

import React, { useState } from "react";
import { Download, Sparkles } from "lucide-react";

export function SocialPostGenerator({ academyName = "Humna Academy", whatsappPhone = "+92 301 7291844" }: { academyName?: string; whatsappPhone?: string }) {
  const [headline, setHeadline] = useState("New Hifz, Tajweed & Qaida Admissions Open!");
  const [subtext, setSubtext] = useState("1-on-1 Live Online Quran Classes • Male & Female Teachers • Book Your Free 30-Min Trial");
  const [badge, setBadge] = useState("FREE TRIAL CLASS");

  const downloadPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, "#123F32");
    grad.addColorStop(1, "#081D16");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = "#C5A15A";
    ctx.lineWidth = 10;
    ctx.strokeRect(48, 48, 984, 984);

    // Top Badge
    ctx.fillStyle = "#C5A15A";
    ctx.fillRect(340, 140, 400, 64);
    ctx.fillStyle = "#123F32";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(badge.toUpperCase(), 540, 182);

    // Academy Name
    ctx.fillStyle = "#F6F0E4";
    ctx.font = "bold 46px serif";
    ctx.fillText(academyName, 540, 310);

    // Headline wrapped
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 62px serif";
    const words = headline.split(" ");
    let line = "";
    let y = 460;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 860) {
        ctx.fillText(line, 540, y);
        line = w;
        y += 78;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 540, y);

    // Subtext wrapped
    ctx.fillStyle = "#D4E8DF";
    ctx.font = "32px sans-serif";
    const sWords = subtext.split(" ");
    let sLine = "";
    let sy = Math.max(y + 90, 680);
    for (const w of sWords) {
      const test = sLine ? `${sLine} ${w}` : w;
      if (ctx.measureText(test).width > 860) {
        ctx.fillText(sLine, 540, sy);
        sLine = w;
        sy += 46;
      } else {
        sLine = test;
      }
    }
    if (sLine) ctx.fillText(sLine, 540, sy);

    // Footer CTA
    ctx.fillStyle = "#C5A15A";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(`WhatsApp: ${whatsappPhone}`, 540, 930);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "academy-social-post.png";
    a.click();
  };

  return (
    <div className="bg-white dark:bg-[#0b231b] p-6 rounded-2xl border border-gray-200 dark:border-emerald-900/50 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-serif font-bold text-lg flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-gold" /> Social Post Image Generator (1080x1080 PNG)
          </h3>
          <p className="text-[11px] text-gray-500">
            Generate branded WhatsApp Status / Instagram / Facebook graphics for your academy in 1 click.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadPng}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-deep hover:bg-brand-emerald text-white text-xs font-bold"
        >
          <Download className="w-4 h-4 text-brand-gold" />
          <span>Download PNG Post</span>
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-3">
          <div>
            <label className="font-semibold block mb-1">Top Badge Text</label>
            <input type="text" value={badge} onChange={(e) => setBadge(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Main Headline</label>
            <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
          </div>
          <div>
            <label className="font-semibold block mb-1">Details / Offer</label>
            <textarea rows={2} value={subtext} onChange={(e) => setSubtext(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-emerald-800 bg-gray-50 dark:bg-[#081d16]" />
          </div>
        </div>
        <div className="p-6 rounded-2xl bg-gradient-to-br from-[#123F32] to-[#081D16] text-white border-2 border-brand-gold flex flex-col items-center justify-center text-center space-y-2">
          <span className="px-3 py-0.5 rounded bg-brand-gold text-brand-deep text-[10px] font-extrabold uppercase">{badge}</span>
          <p className="text-xs font-serif text-brand-cream">{academyName}</p>
          <p className="font-serif font-bold text-base leading-snug">{headline}</p>
          <p className="text-[11px] text-emerald-100/80">{subtext}</p>
          <p className="text-[11px] font-bold text-brand-gold pt-1">WhatsApp: {whatsappPhone}</p>
        </div>
      </div>
    </div>
  );
}
