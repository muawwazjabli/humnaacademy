import { cache } from "react";
import { unstable_cache } from "next/cache";
import { listCollection, getDocument, setDocument } from "./firebase-rest";
import { getAdminAccessToken } from "./firebase-admin-sdk";
import { isFirebaseConfigured } from "./firebase";
import { isPublishedPublic } from "./constants";
import { COURSES } from "@/data/courses";
import { TEACHER_PROFILES } from "@/data/teachers";
import { PRICING_PLANS } from "@/data/pricing";
import { BLOG_POSTS } from "@/data/blog";
import { FAQS } from "@/data/faqs";
import { DEFAULT_WEBSITE_CONTENT, DEFAULT_WEBSITE_SETTINGS } from "./default-content";
import { sanitizePublicTeacher } from "./portal-auth";
import {
  BlogPost,
  Course,
  FAQItem,
  GalleryItem,
  PricingPlan,
  StudentRecord,
  TeacherProfile,
  TestimonialRecord,
  WebsiteContentData,
  WebsiteSettingsData,
} from "@/types";

export interface PublicSiteBundle {
  courses: Course[];
  teachers: TeacherProfile[];
  pricingPlans: PricingPlan[];
  blogs: BlogPost[];
  faqs: FAQItem[];
  testimonials: TestimonialRecord[];
  gallery: GalleryItem[];
  websiteContent: WebsiteContentData;
  settings: WebsiteSettingsData;
  liveCounts: {
    coursesCount: number;
    studentsCount: number;
    teachersCount: number;
  };
  isLiveFirebase: boolean;
  fallbackReason?: string;
}

function sortByOrder<T extends { displayOrder?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999));
}

function cleanSocialField(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

function stripPublicAuditFields<T extends Record<string, any>>(doc: T): T {
  const clone = { ...doc };
  delete clone.updatedBy;
  delete clone.createdBy;
  delete clone.draftNotice;
  return clone;
}

/** Maintains a lightweight public counter doc so public pages don't read 300 student PII docs. */
export async function syncPublicCounters(authToken?: string): Promise<void> {
  try {
    const token = authToken || (await getAdminAccessToken()) || undefined;
    if (!token) return;
    const [studentsRes, coursesRes, teachersRes] = await Promise.all([
      listCollection<StudentRecord>("students", token, 500),
      listCollection<Course>("courses", token, 200),
      listCollection<TeacherProfile>("teachers", token, 200),
    ]);
    const activeStudents = studentsRes.docs.filter((d) => !d.data.isDemo && d.data.status !== "Inactive").length;
    const publishedCourses = coursesRes.docs.filter((d) => isPublishedPublic(d.data)).length;
    const publishedTeachers = teachersRes.docs.filter((d) => isPublishedPublic(d.data)).length;
    await setDocument(
      "settings",
      {
        id: "counters",
        studentsCount: activeStudents,
        coursesCount: publishedCourses,
        teachersCount: publishedTeachers,
        updatedAt: new Date().toISOString(),
      },
      "counters",
      token
    );
  } catch {
    // non-fatal counter refresh
  }
}

let lastGoodLiveBundle: PublicSiteBundle | null = null;

async function fetchPublicSiteBundleUncached(): Promise<PublicSiteBundle> {
  const defaultPublishedBlogs = BLOG_POSTS.filter((b) => isPublishedPublic(b));
  const defaultPublishedCourses = COURSES.filter((c) => isPublishedPublic(c));
  const defaultPublishedTeachers = TEACHER_PROFILES.filter((t) => isPublishedPublic(t));
  const defaultPublishedPricing = PRICING_PLANS.filter((p) => isPublishedPublic(p));
  const defaultPublishedFaqs = FAQS.filter((f) => isPublishedPublic(f));

  if (!isFirebaseConfigured()) {
    return {
      courses: defaultPublishedCourses,
      teachers: defaultPublishedTeachers.filter(
        (t) => Boolean(DEFAULT_WEBSITE_SETTINGS.showSampleProfiles) || (!t.isSample && !t.isPlaceholder)
      ),
      pricingPlans: defaultPublishedPricing,
      blogs: defaultPublishedBlogs,
      faqs: defaultPublishedFaqs,
      testimonials: [],
      gallery: [],
      websiteContent: DEFAULT_WEBSITE_CONTENT,
      settings: DEFAULT_WEBSITE_SETTINGS,
      liveCounts: {
        coursesCount: defaultPublishedCourses.length,
        studentsCount: 0,
        teachersCount: defaultPublishedTeachers.length,
      },
      isLiveFirebase: false,
      fallbackReason: "Firebase environment variables not configured.",
    };
  }

  try {
    const token = (await getAdminAccessToken()) || undefined;

    const [
      coursesRes,
      teachersRes,
      pricingRes,
      blogsRes,
      faqsRes,
      testimonialsRes,
      galleryRes,
      countersRes,
      contentRes,
      settingsRes,
    ] = await Promise.all([
      listCollection<Course>("courses", token, 200, 120),
      listCollection<TeacherProfile>("teachers", token, 200, 120),
      listCollection<PricingPlan>("pricingPlans", token, 100, 120),
      listCollection<BlogPost>("blogs", token, 200, 120),
      listCollection<FAQItem>("faqs", token, 200, 120),
      listCollection<TestimonialRecord>("testimonials", token, 100, 120),
      listCollection<GalleryItem>("gallery", token, 200, 120),
      getDocument<{ studentsCount?: number; coursesCount?: number; teachersCount?: number }>(
        "settings",
        "counters",
        token,
        120
      ),
      getDocument<WebsiteContentData>("websiteContent", "main", token, 120),
      getDocument<WebsiteSettingsData>("settings", "general", token, 120),
    ]);

    const rawSettings = settingsRes.doc?.data;
    const listErrors = [
      coursesRes.error,
      teachersRes.error,
      pricingRes.error,
      blogsRes.error,
      faqsRes.error,
      testimonialsRes.error,
      galleryRes.error,
      contentRes.error,
      settingsRes.error,
    ].filter((e): e is string => Boolean(e));
    const coreCollectionsFailed = Boolean(
      coursesRes.error && pricingRes.error && blogsRes.error
    );

    if (coreCollectionsFailed) {
      const reason = listErrors[0] || "Firestore reads unavailable.";
      console.error("[public-data] Core Firestore reads failed:", reason);
      if (lastGoodLiveBundle) {
        return {
          ...lastGoodLiveBundle,
          fallbackReason: `Serving cached catalog (${reason})`,
        };
      }
      return {
        courses: defaultPublishedCourses,
        teachers: defaultPublishedTeachers.filter(
          (t) => Boolean(DEFAULT_WEBSITE_SETTINGS.showSampleProfiles) || (!t.isSample && !t.isPlaceholder)
        ),
        pricingPlans: defaultPublishedPricing,
        blogs: defaultPublishedBlogs,
        faqs: defaultPublishedFaqs,
        testimonials: [],
        gallery: [],
        websiteContent: DEFAULT_WEBSITE_CONTENT,
        settings: DEFAULT_WEBSITE_SETTINGS,
        liveCounts: {
          coursesCount: defaultPublishedCourses.length,
          studentsCount: 0,
          teachersCount: defaultPublishedTeachers.length,
        },
        isLiveFirebase: false,
        fallbackReason: reason,
      };
    }

    const rawSocial = (rawSettings?.social || {}) as Partial<WebsiteSettingsData["social"]>;
    const mergedSocial = {
      facebook: cleanSocialField(rawSocial.facebook ?? DEFAULT_WEBSITE_SETTINGS.social.facebook),
      instagram: cleanSocialField(rawSocial.instagram ?? DEFAULT_WEBSITE_SETTINGS.social.instagram),
      youtube: cleanSocialField(rawSocial.youtube ?? DEFAULT_WEBSITE_SETTINGS.social.youtube),
      tiktok: cleanSocialField(rawSocial.tiktok ?? DEFAULT_WEBSITE_SETTINGS.social.tiktok),
      x: cleanSocialField(rawSocial.x ?? DEFAULT_WEBSITE_SETTINGS.social.x),
      linkedin: cleanSocialField(rawSocial.linkedin ?? DEFAULT_WEBSITE_SETTINGS.social.linkedin),
    };

    const settings: WebsiteSettingsData = rawSettings
      ? stripPublicAuditFields({
          ...DEFAULT_WEBSITE_SETTINGS,
          ...rawSettings,
          siteUrl:
            !rawSettings.siteUrl || rawSettings.siteUrl.includes("humnaacademy.com")
              ? DEFAULT_WEBSITE_SETTINGS.siteUrl
              : rawSettings.siteUrl.trim().replace(/\/+$/, ""),
          social: mergedSocial,
        })
      : DEFAULT_WEBSITE_SETTINGS;

    const showSampleProfiles = Boolean(settings.showSampleProfiles);

    const rawCourses = coursesRes.docs.map((d) => stripPublicAuditFields(d.data));
    const courses =
      rawCourses.length > 0
        ? sortByOrder(rawCourses.filter((c) => isPublishedPublic(c)))
        : defaultPublishedCourses;

    // Draft teachers must NEVER appear on public pages; hide sample profiles unless explicitly enabled
    const rawTeachers = teachersRes.docs.map((d) => stripPublicAuditFields(sanitizePublicTeacher({ ...d.data, id: d.id })));
    const publishedTeachers = sortByOrder(
      rawTeachers.filter(
        (t) => isPublishedPublic(t) && (showSampleProfiles || (!t.isSample && !t.isPlaceholder))
      )
    );
    const teachers =
      rawTeachers.length > 0
        ? publishedTeachers
        : defaultPublishedTeachers.filter((t) => showSampleProfiles || (!t.isSample && !t.isPlaceholder));

    const rawPricing = pricingRes.docs.map((d) => stripPublicAuditFields(d.data));
    const pricingPlans =
      rawPricing.length > 0
        ? sortByOrder(rawPricing.filter((p) => isPublishedPublic(p)))
        : defaultPublishedPricing;

    const rawBlogs = blogsRes.docs.map((d) => stripPublicAuditFields(d.data));
    const publishedLiveBlogs = rawBlogs.filter((b) => isPublishedPublic(b));
    const guideSample = defaultPublishedBlogs.find((b) => b.slug === "quran-learning-stages-guide");
    const hasGuideInFirestore = rawBlogs.some((b) => b.slug === "quran-learning-stages-guide");
    const combinedBlogs =
      rawBlogs.length > 0
        ? [
            ...publishedLiveBlogs,
            ...(guideSample && !hasGuideInFirestore ? [guideSample] : []),
          ]
        : defaultPublishedBlogs;
    const blogs = combinedBlogs.map((b) => ({
      ...b,
      slug: String(b.slug || "").trim(),
    }));

    const rawFaqs = faqsRes.docs.map((d) => stripPublicAuditFields(d.data));
    const faqs =
      rawFaqs.length > 0
        ? sortByOrder(rawFaqs.filter((f) => isPublishedPublic(f)))
        : defaultPublishedFaqs;

    const testimonials = testimonialsRes.docs
      .map((d) => stripPublicAuditFields(d.data))
      .filter((t) => isPublishedPublic(t) && t.approvalStatus === "approved" && (showSampleProfiles || !t.isSample));

    const gallery = sortByOrder(
      galleryRes.docs.map((d) => stripPublicAuditFields(d.data)).filter((g) => isPublishedPublic(g))
    );

    let studentsCount = Number(countersRes.doc?.data?.studentsCount ?? -1);
    if (studentsCount < 0 && token) {
      // One-time bootstrap if counters doc doesn't exist yet
      const studentsRes = await listCollection<StudentRecord>("students", token, 200);
      studentsCount = studentsRes.docs.filter((d) => !d.data.isDemo && d.data.status !== "Inactive").length;
      await setDocument(
        "settings",
        {
          id: "counters",
          studentsCount,
          coursesCount: courses.length,
          teachersCount: publishedTeachers.length,
          updatedAt: new Date().toISOString(),
        },
        "counters",
        token
      ).catch(() => {});
    }

    const websiteContent: WebsiteContentData = contentRes.doc
      ? stripPublicAuditFields({
          ...DEFAULT_WEBSITE_CONTENT,
          ...contentRes.doc.data,
          hero: { ...DEFAULT_WEBSITE_CONTENT.hero, ...(contentRes.doc.data.hero || {}) },
          announcement: {
            ...DEFAULT_WEBSITE_CONTENT.announcement,
            ...(contentRes.doc.data.announcement || {}),
          },
          about: { ...DEFAULT_WEBSITE_CONTENT.about, ...(contentRes.doc.data.about || {}) },
          statistics:
            Array.isArray(contentRes.doc.data.statistics) && contentRes.doc.data.statistics.length > 0
              ? contentRes.doc.data.statistics
              : DEFAULT_WEBSITE_CONTENT.statistics,
          trustBadges: contentRes.doc.data.trustBadges || DEFAULT_WEBSITE_CONTENT.trustBadges,
          policies: {
            ...DEFAULT_WEBSITE_CONTENT.policies!,
            ...(contentRes.doc.data.policies || {}),
          },
        })
      : DEFAULT_WEBSITE_CONTENT;

    const bundle: PublicSiteBundle = {
      courses,
      teachers,
      pricingPlans,
      blogs,
      faqs,
      testimonials,
      gallery,
      websiteContent,
      settings,
      liveCounts: {
        coursesCount: courses.length,
        studentsCount: Math.max(0, studentsCount),
        teachersCount: publishedTeachers.length,
      },
      isLiveFirebase: listErrors.length === 0,
      ...(listErrors.length > 0 ? { fallbackReason: listErrors[0] } : {}),
    };
    if (listErrors.length === 0) {
      lastGoodLiveBundle = bundle;
    }
    return bundle;
  } catch (err: any) {
    const reason = err?.message || "Unable to fetch live catalog from Firestore.";
    console.error("[public-data] Unexpected fetch failure:", reason);
    if (lastGoodLiveBundle) {
      return {
        ...lastGoodLiveBundle,
        fallbackReason: `Serving cached catalog (${reason})`,
      };
    }
    return {
      courses: defaultPublishedCourses,
      teachers: defaultPublishedTeachers.filter(
        (t) => Boolean(DEFAULT_WEBSITE_SETTINGS.showSampleProfiles) || (!t.isSample && !t.isPlaceholder)
      ),
      pricingPlans: defaultPublishedPricing,
      blogs: defaultPublishedBlogs,
      faqs: defaultPublishedFaqs,
      testimonials: [],
      gallery: [],
      websiteContent: DEFAULT_WEBSITE_CONTENT,
      settings: DEFAULT_WEBSITE_SETTINGS,
      liveCounts: {
        coursesCount: defaultPublishedCourses.length,
        studentsCount: 0,
        teachersCount: defaultPublishedTeachers.length,
      },
      isLiveFirebase: false,
      fallbackReason: reason,
    };
  }
}

const getCachedPublicSiteBundle = unstable_cache(
  async (): Promise<PublicSiteBundle> => fetchPublicSiteBundleUncached(),
  ["public-site-bundle-v2"],
  { revalidate: 120, tags: ["public-site-bundle"] }
);

/**
 * Per-request memoized + cross-request cached public site bundle.
 * Reduces Spark Firestore reads from ~130/view to at most 1 fetch per 120s window.
 */
export const fetchPublicSiteBundle = cache(async (): Promise<PublicSiteBundle> => {
  return getCachedPublicSiteBundle();
});
