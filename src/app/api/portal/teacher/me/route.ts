import { NextResponse } from "next/server";
import { getAuthenticatedTeacher, stripSecrets } from "@/lib/portal-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await getAuthenticatedTeacher();
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      teacher: stripSecrets(auth.teacher),
      students: auth.students.map((s) => stripSecrets(s)),
      isAdminPreview: auth.isAdminPreview,
      isDemoSession: auth.isDemoSession,
    });
  } catch {
    return NextResponse.json({ error: "Failed to load teacher profile." }, { status: 500 });
  }
}
