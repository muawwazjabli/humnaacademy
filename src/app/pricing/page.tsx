"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  MessageCircle,
  HelpCircle,
  Percent,
  RefreshCw,
  Clock,
  Sparkles
} from "lucide-react";
import {
  PRICING_CURRENCIES,
  PRICING_POLICIES,
  SupportedCurrency
} from "@/data/pricing";
import { PricingCard } from "@/components/PricingCard";
import { TrustBadges } from "@/components/TrustBadges";
import { buildWhatsAppLink } from "@/lib/constants";
import { getSiblingDiscountPct, parseNumericFee } from "@/lib/schedule-utils";
import { trackEvent } from "@/lib/analytics";
import { useLanguage } from "@/components/LanguageContext";
import { usePublicData } from "@/components/PublicDataContext";

export default function PricingPage() {
  const { t } = useLanguage();
  const { pricingPlans, settings } = usePublicData();
  const [currency, setCurrency] = useState<SupportedCurrency>(
    (settings?.defaultCurrency as SupportedCurrency) || "USD"
  );
  const [classType, setClassType] = useState<"one_on_one" | "small_group">("one_on_one");
  const [siblingCount, setSiblingCount] = useState(2);
  const [calcPlanIdx, setCalcPlanIdx] = useState(1);

  // Auto-detect visitor currency from browser timezone (manual switch always overrides)
  useEffect(() => {
    let detected: SupportedCurrency | undefined;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tz.includes("London")) detected = "GBP";
      else if (tz.includes("Toronto") || tz.includes("Vancouver")) detected = "CAD";
      else if (tz.includes("Australia")) detected = "AUD";
      else if (tz.includes("Karachi") || tz.includes("Lahore")) detected = "PKR";
      if (detected) setCurrency(detected);
    } catch {
      // ignore
    }
    trackEvent("pricing_view", { currency: detected || settings?.defaultCurrency || "USD" });
  }, [settings?.defaultCurrency]);

  const effectivePlanFee = (plan: (typeof pricingPlans)[number], curr: SupportedCurrency) => {
    const base = parseNumericFee(plan.monthlyFees[curr] ?? plan.monthlyFees.USD);
    if (classType === "small_group") {
      const customGroup = plan.smallGroupMonthlyFees?.[curr];
      return customGroup ? parseNumericFee(customGroup) : Math.round(base * 0.75 * 100) / 100;
    }
    return base;
  };

  const waPricingHref = buildWhatsAppLink("pricing", undefined, settings);

  return (
    <div className="space-y-16 py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-emerald bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
          {t("Simple & Transparent Rates", "شفاف اور آسان فیس")}
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 tracking-tight">
          {t("Affordable Online Quran Learning Plans", "معیاری آن لائن قرآن کلاسز کے فیس پیکجز")}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          {t(
            "Every plan includes a free 30-minute evaluation class. Fees are billed monthly with transparent per-class pricing.",
            "ہر پیکج میں مفت 30 منٹ ٹرائل کلاس شامل ہے۔ فیس ماہانہ بنیادوں پر وصول کی جاتی ہے۔"
          )}
        </p>

        {/* Class Format Switcher (1-on-1 vs Small Group) */}
        {settings?.smallGroupEnabled && (
          <div className="pt-2 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setClassType("one_on_one")}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                classType === "one_on_one"
                  ? "bg-brand-emerald text-white shadow"
                  : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              1-on-1 Private Classes
            </button>
            <button
              type="button"
              onClick={() => setClassType("small_group")}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                classType === "small_group"
                  ? "bg-brand-emerald text-white shadow"
                  : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              Small Group (2-4 Students)
            </button>
          </div>
        )}

        {/* Currency Switcher */}
        <div className="pt-4 flex flex-wrap items-center justify-center gap-2">
          {PRICING_CURRENCIES.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setCurrency(c.code as SupportedCurrency)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                currency === c.code
                  ? "bg-brand-deep text-white shadow-md"
                  : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {pricingPlans.map((plan) => (
          <PricingCard key={plan.id} plan={plan} currency={currency} classType={classType} />
        ))}
      </div>

      {/* Sibling Discount Calculator */}
      {pricingPlans.length > 0 && (() => {
        const activePlan = pricingPlans[Math.min(calcPlanIdx, pricingPlans.length - 1)] || pricingPlans[0];
        const currMeta = PRICING_CURRENCIES.find((c) => c.code === currency) || PRICING_CURRENCIES[0];
        const baseFee = effectivePlanFee(activePlan, currency);
        const monthlyClasses = Math.max(1, (Number(activePlan.classesPerWeek) || 3) * 4);
        const perClassFee = baseFee / monthlyClasses;
        const discount2Pct = settings?.siblingDiscount2Pct ?? 10;
        const discount3Pct = settings?.siblingDiscount3PlusPct ?? 15;
        const discountPct = getSiblingDiscountPct(siblingCount, settings);
        const rawTotal = baseFee * siblingCount;
        const discountedTotal = Math.round(rawTotal * (1 - discountPct / 100) * 100) / 100;
        const savedAmount = Math.round((rawTotal - discountedTotal) * 100) / 100;
        const fmt = (n: number) =>
          currency === "PKR"
            ? Math.round(n).toLocaleString("en-US")
            : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return (
          <section className="bg-gradient-to-r from-emerald-50 to-amber-50/50 rounded-3xl p-6 sm:p-8 border border-brand-border/80 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-emerald">
                <Percent className="w-3.5 h-3.5" /> Interactive Family &amp; Sibling Fee Calculator
              </span>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-gray-900">
                Calculate Multi-Child Family Tuition ({currency})
              </h2>
              <p className="text-xs text-gray-600">
                {discount2Pct}% discount automatically applied for 2 siblings; {discount3Pct}% discount for 3+ children enrolled in the same family. Zero registration or hidden fees.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                <div>
                  <label htmlFor="calc-siblings" className="font-bold block mb-1 text-gray-700">
                    Number of Students
                  </label>
                  <select
                    id="calc-siblings"
                    value={siblingCount}
                    onChange={(e) => setSiblingCount(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                  >
                    <option value={1}>1 Student (Standard Rate)</option>
                    <option value={2}>2 Siblings ({discount2Pct}% Family Discount)</option>
                    <option value={3}>3 Siblings ({discount3Pct}% Family Discount)</option>
                    <option value={4}>4 Siblings ({discount3Pct}% Family Discount)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="calc-plan" className="font-bold block mb-1 text-gray-700">
                    Plan Tier
                  </label>
                  <select
                    id="calc-plan"
                    value={calcPlanIdx}
                    onChange={(e) => setCalcPlanIdx(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-200 bg-white font-semibold"
                  >
                    {pricingPlans.map((pl, idx) => (
                      <option key={pl.id} value={idx}>
                        {pl.name} ({currMeta.symbol}{fmt(effectivePlanFee(pl, currency))}/mo)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-[11px] font-semibold text-brand-emerald pt-1">
                Per-class math: {monthlyClasses} classes/month = {currMeta.symbol}{fmt(baseFee)} → {currMeta.symbol}{fmt(perClassFee)} per class
              </p>
            </div>
            <div className="lg:col-span-5 p-6 rounded-2xl bg-brand-deep text-white text-center space-y-1.5 shadow-md">
              <p className="text-[11px] uppercase tracking-wider text-brand-gold font-bold">Estimated Family Monthly Total</p>
              <p className="text-4xl font-extrabold">{currMeta.symbol}{fmt(discountedTotal)}</p>
              {discountPct > 0 ? (
                <p className="text-xs text-emerald-200">
                  Includes {discountPct}% Sibling Discount (You save {currMeta.symbol}{fmt(savedAmount)}/month)
                </p>
              ) : (
                <p className="text-xs text-emerald-200">
                  Standard monthly tuition • {settings?.noAutoRenewalEnabled ? (settings.noAutoRenewalNote || "No auto-renewal without confirmation") : "Transparent monthly invoicing"}
                </p>
              )}
            </div>
          </section>
        );
      })()}

      {/* Trust & Guarantee Badges */}
      <TrustBadges />

      {/* Policies: Family Discount, Payment Methods, Refund, Rescheduling */}
      <section className="bg-white rounded-3xl p-8 sm:p-12 border border-brand-border/80 shadow-sm space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-gray-900">
            {t("Fees & Academy Policies", "فیس اور اکیڈمی کے قواعد")}
          </h2>
          <p className="text-xs sm:text-sm text-gray-600">
            {t(
              "Clear, honest guidelines to support a reliable learning partnership for your family.",
              "والدین اور طلباء کے لیے مکمل اور واضح رہنمائی۔"
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Family Discount */}
          <div className="p-6 rounded-2xl bg-brand-creamLight border border-brand-border/70 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-brand-emerald flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-gray-900">
              {t("Family & Sibling Discount", "فیملی اور بہن بھائیوں کے لیے رعایت")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {PRICING_POLICIES.familyDiscount}
            </p>
          </div>

          {/* Payment Methods */}
          <div className="p-6 rounded-2xl bg-brand-creamLight border border-brand-border/70 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-cream text-brand-goldDark flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-gray-900">
              {t("Accepted Payment Channels", "ادائیگی کے طریقے")}
            </h3>
            <ul className="space-y-1 text-xs text-gray-600">
              {(settings?.paymentBadgesEnabled && (settings.paymentMethodsList?.length || 0) > 0
                ? settings.paymentMethodsList!
                : PRICING_POLICIES.paymentMethods
              ).map((method, idx) => (
                <li key={idx} className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-brand-emerald shrink-0" />
                  <span>{method}</span>
                </li>
              ))}
            </ul>
            {settings?.noAutoRenewalEnabled && (
              <p className="text-[11px] font-semibold text-brand-emerald pt-1">
                {settings.noAutoRenewalNote || "No auto-renewal without your confirmation."}
              </p>
            )}
          </div>

          {/* Refund Policy */}
          <div className="p-6 rounded-2xl bg-brand-creamLight border border-brand-border/70 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-brand-emerald flex items-center justify-center">
              <RefreshCw className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-gray-900">
              {t("Refund & Cancellation Policy", "ریفنڈ اور منسوخی کی پالیسی")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {PRICING_POLICIES.refundPolicy}
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-bold text-brand-emerald pt-1">
              <Link href="/terms#refund" className="hover:underline">Full Refund Policy →</Link>
              <Link href="/terms#cancellation" className="hover:underline">Cancellation Rules →</Link>
            </div>
          </div>

          {/* Rescheduling & Missed Classes */}
          <div className="p-6 rounded-2xl bg-brand-creamLight border border-brand-border/70 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-cream text-brand-goldDark flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-gray-900">
              {t("Missed Classes & Makeup Policy", "کلاس ری شیڈول کرنے کی پالیسی")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {PRICING_POLICIES.reschedulingPolicy}
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-bold text-brand-emerald pt-1">
              <Link href="/terms#makeup" className="hover:underline">Makeup Class Policy →</Link>
              <Link href="/safeguarding" className="hover:underline">Child Safeguarding →</Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Box */}
      <div className="bg-brand-deep rounded-3xl p-10 text-white text-center space-y-4 max-w-3xl mx-auto shadow-xl">
        <h3 className="font-serif font-bold text-2xl">
          {t("Start with a 100% Free Trial", "پہلے 100 فیصد مفت ٹرائل لیں")}
        </h3>
        <p className="text-xs sm:text-sm text-brand-cream/80 max-w-xl mx-auto">
          {t(
            "There is no obligation to continue. Attend your 30-minute evaluation class, assess our teacher, and decide with peace of mind.",
            "کسی پیشگی ادائیگی کی ضرورت نہیں۔ پہلے 30 منٹ کی کلاس لیں اور خود اندازہ لگائیں۔"
          )}
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/book-trial"
            className="min-h-[44px] inline-flex items-center px-6 py-3 rounded-xl bg-brand-gold hover:bg-brand-goldLight text-brand-deep font-bold text-xs sm:text-sm shadow-md"
          >
            {t("Book Free Trial", "مفت ٹرائل بک کریں")}
          </Link>
          {waPricingHref && (
            <a
              href={waPricingHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("whatsapp_click", { location: "pricing_cta" })}
              className="min-h-[44px] inline-flex items-center px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm border border-white/20"
            >
              {t("WhatsApp Pricing Inquiry", "واٹس ایپ فیس معلوم کریں")}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
