import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Metadata } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { DEFAULT_WEBSITE_CONTENT } from "@/lib/default-content";
import { resolveSiteUrl } from "@/lib/constants";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const bundle = await fetchPublicSiteBundle();
  const baseUrl = resolveSiteUrl(bundle.settings.siteUrl);
  return {
    title: "Terms, Refund & Attendance Policies",
    description: `Terms and conditions, refund policy, cancellation notice, and makeup class rules for ${bundle.settings.academyName || "our academy"}.`,
    alternates: baseUrl ? { canonical: `${baseUrl}/terms` } : { canonical: "/terms" },
  };
}

export default async function TermsPage() {
  const bundle = await fetchPublicSiteBundle();
  const policies = bundle.websiteContent.policies || DEFAULT_WEBSITE_CONTENT.policies!;
  const content =
    policies.termsPolicyMarkdown || DEFAULT_WEBSITE_CONTENT.policies!.termsPolicyMarkdown;
  const refundMd =
    policies.refundPolicyMarkdown || DEFAULT_WEBSITE_CONTENT.policies!.refundPolicyMarkdown || "";
  const cancelMd =
    policies.cancellationPolicyMarkdown ||
    DEFAULT_WEBSITE_CONTENT.policies!.cancellationPolicyMarkdown ||
    "";
  const makeupMd =
    policies.makeupPolicyMarkdown || DEFAULT_WEBSITE_CONTENT.policies!.makeupPolicyMarkdown || "";

  return (
    <div className="py-12 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-emerald hover:text-brand-deep transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>

      <div className="space-y-3 border-b border-gray-200 dark:border-emerald-900 pb-6">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-emerald bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
          <FileText className="w-3.5 h-3.5" />
          Academic &amp; Billing Guidelines
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white tracking-tight">
          Terms, Refunds &amp; Class Policies
        </h1>
        <p className="text-xs text-gray-500">
          Last Updated: {policies.lastUpdated || "December 2026"} • {bundle.settings.academyName}
        </p>
        <div className="flex flex-wrap gap-2 pt-2 text-xs font-semibold text-brand-emerald">
          <a href="#refund" className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-100 hover:bg-emerald-100">Refund Policy</a>
          <a href="#cancellation" className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-100 hover:bg-emerald-100">Cancellation &amp; Rescheduling</a>
          <a href="#makeup" className="px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-100 hover:bg-emerald-100">Makeup Class Policy</a>
        </div>
      </div>

      {!bundle.settings.policiesReviewed && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Starter Draft Policies:</strong> These policy sections contain neutral template wording. Update and confirm your academy&apos;s refund, cancellation, and makeup rules in Admin → Content &amp; Settings.
        </div>
      )}

      <div className="bg-white dark:bg-[#0b231b] p-6 sm:p-10 rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-sm space-y-8">
        <MarkdownRenderer content={content} />

        {refundMd && (
          <section id="refund" className="pt-6 border-t border-gray-200 dark:border-emerald-800 scroll-mt-24">
            <MarkdownRenderer content={refundMd} />
          </section>
        )}

        {cancelMd && (
          <section id="cancellation" className="pt-6 border-t border-gray-200 dark:border-emerald-800 scroll-mt-24">
            <MarkdownRenderer content={cancelMd} />
          </section>
        )}

        {makeupMd && (
          <section id="makeup" className="pt-6 border-t border-gray-200 dark:border-emerald-800 scroll-mt-24">
            <MarkdownRenderer content={makeupMd} />
          </section>
        )}
      </div>
    </div>
  );
}
