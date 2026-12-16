"use client";

import { track } from "@vercel/analytics";

export type AcademyAnalyticsEvent =
  | "trial_started"
  | "trial_submitted"
  | "whatsapp_click"
  | "pricing_view"
  | "course_view";

/**
 * Fires privacy-safe analytics events to Vercel Analytics and GA4 (when configured).
 * Never send PII (names, phone numbers, emails) inside params.
 */
export function trackEvent(
  eventName: AcademyAnalyticsEvent,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    track(eventName, params);
  } catch {
    // ignore if analytics blocked
  }

  try {
    const win = window as unknown as {
      gtag?: (cmd: string, event: string, data?: Record<string, unknown>) => void;
    };
    if (typeof win.gtag === "function") {
      win.gtag("event", eventName, params || {});
    }
  } catch {
    // ignore gtag failures
  }
}
