import { MetadataRoute } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { DEFAULT_SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const bundle = await fetchPublicSiteBundle();
  const rawUrl = (bundle.settings?.siteUrl || "").trim();
  const baseUrl = (!rawUrl || rawUrl.includes("humnaacademy.com") ? DEFAULT_SITE_URL : rawUrl).replace(/\/+$/, "");
  const fallbackDate = new Date().toISOString();

  const staticPages = [
    "",
    "/about",
    "/courses",
    "/teachers",
    "/pricing",
    "/book-trial",
    "/blog",
    "/faq",
    "/gallery",
    "/safeguarding",
    "/teach-with-us",
    "/contact",
    "/privacy-policy",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: bundle.settings?.updatedAt || fallbackDate,
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));

  const coursePages = bundle.courses.map((course) => ({
    url: `${baseUrl}/courses/${course.slug}`,
    lastModified: course.updatedAt || course.createdAt || fallbackDate,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const blogPages = bundle.blogs.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.updatedAt || post.createdAt || fallbackDate,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...coursePages, ...blogPages];
}
