import { MetadataRoute } from "next";
import { headers } from "next/headers";
import { fetchPublicSiteBundle } from "@/lib/public-data";
import { resolveSiteUrl } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const hdrs = headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const proto = hdrs.get("x-forwarded-proto") || "https";
  const requestOrigin = host ? `${proto}://${host}` : "";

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
