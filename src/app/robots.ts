import { MetadataRoute } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { resolveSiteUrl } from "@/lib/constants";

export const revalidate = 300;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
  const requestOrigin = prodUrl ? `https://${prodUrl}` : "";

  const bundle = await fetchPublicSiteBundle();
  const baseUrl = resolveSiteUrl(bundle.settings?.siteUrl, requestOrigin) || "https://example.com";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/portal", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
