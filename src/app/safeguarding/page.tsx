import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { ShieldCheck, Calendar, AlertTriangle } from "lucide-react";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { DEFAULT_WEBSITE_CONTENT } from "@/lib/default-content";
import { resolveSiteUrl, buildWhatsAppLink } from "@/lib/constants";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const bundle = await fetchPublicSiteBundle();
  const baseUrl = resolveSiteUrl(bundle.settings.siteUrl);
  return {
    title: "Child Safeguarding & Online Safety Policy",
    description: `How ${bundle.settings.academyName || "our academy"} protects children and minor learners during 1-on-1 online Quran classes.`,
    alternates: baseUrl ? { canonical: `${baseUrl}/safeguarding` } : { canonical: "/safeguarding" },
  };
}

export default async function SafeguardingPage() {
  const bundle = await fetchPublicSiteBundle();
  const policies = bundle.websiteContent.policies || DEFAULT_WEBSITE_CONTENT.policies!;
  const content =
    policies.safeguardingPolicyMarkdown ||
    DEFAULT_WEBSITE_CONTENT.policies!.safeguardingPolicyMarkdown;
  const vettingMd =
    policies.vettingPolicyMarkdown ||
    DEFAULT_WEBSITE_CONTENT.policies!.vettingPolicyMarkdown ||
    "";
  const recordingMd =
    policies.classRecordingPolicyMarkdown ||
    DEFAULT_WEBSITE_CONTENT.policies!.classRecordingPolicyMarkdown ||
    "";
  const complaintEmail = bundle.settings.safeguardingComplaintEmail || bundle.settings.contactEmail || "";
  const responseHours = bundle.settings.safeguardingResponseHours || "24 hours";
  const waSafeguarding = buildWhatsAppLink("general", undefined, bundle.settings);

  return (
    <div className="py-12 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3 border-b border-gray-200 dark:border-emerald-900 pb-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-brand-emerald dark:text-brand-gold text-xs font-bold border border-emerald-200 dark:border-emerald-800">
          <ShieldCheck className="w-3.5 h-3.5" />
          Child Safety &amp; Protection Standards
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
          Child Safeguarding &amp; Online Safety Policy
        </h1>
        <p className="text-xs text-gray-500">
          Last Updated: {policies.lastUpdated || "December 2026"} • {bundle.settings.academyName}
        </p>
      </div>

      {!bundle.settings.policiesReviewed && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <strong>Template Policy Starter Text:</strong> Review and customize teacher vetting, class recording rules, and complaint contact details in Admin → Content &amp; Settings before enrolling students.
        </div>
      )}

      <div className="bg-white dark:bg-[#0b231b] rounded-3xl border border-gray-200 dark:border-emerald-800 p-6 sm:p-10 shadow-sm space-y-8">
        <MarkdownRenderer content={content} />

        {vettingMd && (
          <section id="vetting" className="pt-6 border-t border-gray-200 dark:border-emerald-800">
            <MarkdownRenderer content={vettingMd} />
          </section>
        )}

        {recordingMd && (
          <section id="recording" className="pt-6 border-t border-gray-200 dark:border-emerald-800">
            <MarkdownRenderer content={recordingMd} />
          </section>
        )}
      </div>

      <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-amber-950 dark:text-amber-200">
              Need to report a safeguarding concern or request a parent-monitored setup?
            </p>
            <p className="text-amber-800/80 dark:text-amber-200/80">
              Contact our Safeguarding Lead directly via the Contact page{complaintEmail ? `, email (${complaintEmail}),` : ""} or official academy WhatsApp. Target response time: <strong>{responseHours}</strong>.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {waSafeguarding && (
            <a
              href={waSafeguarding}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-bold"
            >
              WhatsApp Safeguarding
            </a>
          )}
          <Link
            href="/contact"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-deep text-white font-bold"
          >
            <Calendar className="w-3.5 h-3.5 text-brand-gold" />
            Contact Safeguarding Lead
          </Link>
        </div>
      </div>
    </div>
  );
}
