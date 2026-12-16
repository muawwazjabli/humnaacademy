import { NextResponse } from "next/server";
import { getAuthenticatedAdmin, logAdminActivity } from "@/lib/auth-server";
import { seedOrResetDemoDataset } from "@/lib/demo-seed";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const seeded = await seedOrResetDemoDataset(auth.authToken, true);
    await logAdminActivity(
      auth.authToken,
      auth.admin,
      "reset",
      "demo-data",
      `Reset isolated Demo Showcase dataset to clean seed state: ${JSON.stringify(seeded)}.`
    );
    return NextResponse.json({ success: true, seeded });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to reset demo data." }, { status: 500 });
  }
}
