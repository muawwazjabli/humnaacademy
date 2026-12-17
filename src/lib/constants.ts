export const TEMPLATE_VERSION = "v1.3.4-template";
export const DEFAULT_ACADEMY_TIMEZONE = "Asia/Karachi";

const RAW_SITE_ENV = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
export const DEFAULT_SITE_URL = (
  !RAW_SITE_ENV || RAW_SITE_ENV.includes("humnaacademy.com")
    ? ""
    : RAW_SITE_ENV
).replace(/\/+$/, "");

export function resolveSiteUrl(settingsSiteUrl?: string | null, requestOrigin?: string | null): string {
  const fromSettings = (settingsSiteUrl || "").trim();
  if (fromSettings && !fromSettings.includes("humnaacademy.com")) {
    return fromSettings.replace(/\/+$/, "");
  }
  if (DEFAULT_SITE_URL) return DEFAULT_SITE_URL;
  return (requestOrigin || "").trim().replace(/\/+$/, "");
}

export function isPublishedPublic(item: { published?: boolean; status?: string } | null | undefined): boolean {
  if (!item) return false;
  return item.published === true || item.status === "published";
}

const RAW_WHATSAPP_ENV = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
const RAW_PHONE_ENV = (process.env.NEXT_PUBLIC_PHONE_DISPLAY || "").trim();
const RAW_ACADEMY_NAME_ENV = (process.env.NEXT_PUBLIC_ACADEMY_NAME || "").trim();

export const ACADEMY_CONFIG = {
  name: RAW_ACADEMY_NAME_ENV || "Online Quran Academy",
  tagline: "Online Quran Academy and Islamic Education",
  siteUrl: DEFAULT_SITE_URL,
  phone: RAW_PHONE_ENV,
  whatsappRaw: RAW_WHATSAPP_ENV,
  socialHandle: "",
  social: {
    facebook: "",
    youtube: "",
    tiktok: "",
    instagram: "",
    x: "",
    linkedin: "",
  },
  demoModeNotice:
    "Template Model Mode: Booking inquiries can be saved to Cloud Firestore or forwarded directly via WhatsApp.",
};

export const COMMON_TIMEZONES = [
  { value: "Asia/Karachi", label: "Pakistan Standard Time (PKT - UTC+5)" },
  { value: "Europe/London", label: "United Kingdom (GMT/BST - UTC+0/+1)" },
  { value: "America/New_York", label: "US & Canada Eastern (EST/EDT - UTC-5/-4)" },
  { value: "America/Chicago", label: "US & Canada Central (CST/CDT - UTC-6/-5)" },
  { value: "America/Denver", label: "US & Canada Mountain (MST/MDT - UTC-7/-6)" },
  { value: "America/Los_Angeles", label: "US & Canada Pacific (PST/PDT - UTC-8/-7)" },
  { value: "Australia/Sydney", label: "Australia Eastern (AEST/AEDT - UTC+10/+11)" },
  { value: "Asia/Dubai", label: "United Arab Emirates (GST - UTC+4)" },
  { value: "Europe/Berlin", label: "Central European Time (CET - UTC+1/+2)" },
];

export const TEACHING_LANGUAGES = [
  "English",
  "Urdu",
  "Punjabi",
  "Arabic (Instructional)",
];

export const WEEKDAYS = [
  { key: "Mon", label: "Monday" },
  { key: "Tue", label: "Tuesday" },
  { key: "Wed", label: "Wednesday" },
  { key: "Thu", label: "Thursday" },
  { key: "Fri", label: "Friday" },
  { key: "Sat", label: "Saturday" },
  { key: "Sun", label: "Sunday" },
] as const;

export const DURATION_OPTIONS = [
  { value: 30, label: "30 mins" },
  { value: 45, label: "45 mins" },
  { value: 60, label: "60 mins" },
] as const;

export const COUNTRIES_LIST = [
  "United Kingdom",
  "United States",
  "Canada",
  "Australia",
  "United Arab Emirates",
  "Saudi Arabia",
  "Pakistan",
  "Qatar",
  "Kuwait",
  "Germany",
  "France",
  "Netherlands",
  "Norway",
  "Sweden",
  "New Zealand",
  "Malaysia",
  "Singapore",
  "South Africa",
  "Ireland",
  "Other",
];

export const PAYMENT_METHODS = [
  "Bank Transfer",
  "Card / Stripe",
  "Wise",
  "PayPal",
  "JazzCash / EasyPaisa",
  "Cash",
] as const;

export const TRIAL_SOURCES = [
  "Homepage",
  "Book Trial Page",
  "Course Page",
  "Pricing Page",
  "WhatsApp Direct",
  "Social Media / Ad",
  "Referral",
] as const;

export const EXAM_TYPES = [
  "Qaida test",
  "Nazra test",
  "Tajweed test",
  "Hifz test (Sabaq, Sabqi, Manzil)",
  "Monthly review",
] as const;

export function buildWhatsAppLink(
  type: "general" | "course" | "trial" | "pricing",
  details?: { courseName?: string; planName?: string; customMessage?: string },
  settings?: { whatsappNumber?: string; academyName?: string } | null
): string {
  const digits = (settings?.whatsappNumber ?? ACADEMY_CONFIG.whatsappRaw ?? "").replace(/\D/g, "");
  if (!digits) return "";

  const name = (settings?.academyName || ACADEMY_CONFIG.name || "the academy").trim();
  let text = "";
  switch (type) {
    case "course":
      text = `Assalamu Alaikum ${name}, I would like to inquire about the ${details?.courseName || "Quran"} course. Could you please share more information regarding schedule and enrollment?`;
      break;
    case "trial":
      text =
        details?.customMessage ||
        `Assalamu Alaikum ${name}, I would like to book a free trial class for online Quran lessons. Please let me know the available time slots.`;
      break;
    case "pricing":
      text = `Assalamu Alaikum ${name}, I would like to inquire about the fee structure and monthly plans for ${details?.planName || "online Quran classes"}.`;
      break;
    case "general":
    default:
      text = `Assalamu Alaikum ${name}, I am interested in your online Quran and Islamic studies classes and would like to get more information.`;
      break;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
