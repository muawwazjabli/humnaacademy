import { MetadataRoute } from "next";
import { fetchPublicSiteBundle } from "@/lib/public-data";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const bundle = await fetchPublicSiteBundle();
  const academyName = (bundle.settings?.academyName || "Online Quran Academy").trim();
  const shortName = academyName.split(/\s+/).slice(0, 2).join(" ") || academyName;

  return {
    name: `${academyName} — Portals & Learning Hub`,
    short_name: shortName,
    description:
      bundle.settings?.metaDescription ||
      "Online Quran & Islamic Education Portal — Live Schedule, Sabaq Diary & Fee Invoices",
    start_url: "/portal",
    display: "standalone",
    background_color: "#FCFAF6",
    theme_color: "#123F32",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
      {
        src: bundle.settings?.logoUrl || "/logo.jpg",
        sizes: "400x400",
        type: "image/jpeg",
      },
    ],
  };
}
