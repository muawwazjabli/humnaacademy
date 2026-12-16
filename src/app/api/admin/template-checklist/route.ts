import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth-server";
import { getDocument, setDocument } from "@/lib/firebase-rest";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await getDocument<{ completed?: Record<string, boolean>; updatedAt?: string }>(
    "settings",
    "templateChecklist",
    auth.authToken
  );

  return NextResponse.json({
    success: true,
    completed: res.doc?.data?.completed || {},
    updatedAt: res.doc?.data?.updatedAt || null,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedAdmin();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { completed } = await req.json();
    const payload = {
      id: "templateChecklist",
      completed: completed || {},
      updatedBy: auth.admin.email,
      updatedAt: new Date().toISOString(),
    };

    const result = await setDocument("settings", payload, "templateChecklist", auth.authToken);
    if (!result.success) {
      return NextResponse.json({ error: result.error || "Failed to save checklist." }, { status: 500 });
    }

    return NextResponse.json({ success: true, completed: payload.completed });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
