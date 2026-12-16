import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Metadata } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { DEFAULT_WEBSITE_CONTENT } from "@/lib/default-content";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Terms and conditions, refund guarantee, absence/makeup class rules, and online code of conduct.",
};

export default async function TermsPage() {
  const bundle = await fetchPublicSiteBundle();
  const policies = bundle.websiteContent.policies || DEFAULT_WEBSITE_CONTENT.policies!;
  const content =
    policies.termsPolicyMarkdown || DEFAULT_WEBSITE_CONTENT.policies!.termsPolicyMarkdown;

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
          Terms &amp; Conditions
        </h1>
        <p className="text-xs text-gray-500">
          Last Updated: {policies.lastUpdated || "December 2026"} • {bundle.settings.academyName}
        </p>
      </div>

      <div className="bg-white dark:bg-[#0b231b] p-6 sm:p-10 rounded-3xl border border-gray-200 dark:border-emerald-800 shadow-sm">
        <MarkdownRenderer content={content} />
      </div>
    </div>
  );
}
