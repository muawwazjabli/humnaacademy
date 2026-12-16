import { MetadataRoute } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { DEFAULT_SITE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const bundle = await fetchPublicSiteBundle();
  const rawUrl = (bundle.settings?.siteUrl || "").trim();
  const baseUrl = (!rawUrl || rawUrl.includes("humnaacademy.com") ? DEFAULT_SITE_URL : rawUrl).replace(/\/+$/, "");

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/portal", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
