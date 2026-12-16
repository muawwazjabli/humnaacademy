import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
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
    title: "Privacy Policy",
    description: `How ${bundle.settings.academyName || "our academy"} protects student and children's personal information, cookies, retention, and privacy rights.`,
    alternates: baseUrl ? { canonical: `${baseUrl}/privacy-policy` } : { canonical: "/privacy-policy" },
  };
}

export default async function PrivacyPolicyPage() {
  const bundle = await fetchPublicSiteBundle();
  const policies = bundle.websiteContent.policies || DEFAULT_WEBSITE_CONTENT.policies!;
  const content =
    policies.privacyPolicyMarkdown || DEFAULT_WEBSITE_CONTENT.policies!.privacyPolicyMarkdown;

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
          <ShieldCheck className="w-3.5 h-3.5" />
          Student Data &amp; Privacy Rights
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white tracking-tight">
          Privacy Policy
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
