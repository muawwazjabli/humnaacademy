import { NextResponse } from "next/server";
import { fetchPublicSiteBundle } from "@/lib/public-data";

export const revalidate = 60;

export async function GET() {
  const bundle = await fetchPublicSiteBundle();
  return NextResponse.json(bundle, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      "CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      "Vercel-CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
