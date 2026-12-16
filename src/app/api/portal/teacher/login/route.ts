import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { listCollection } from "@/lib/firebase-rest";
import { signInWithFirebasePassword } from "@/lib/auth-server";
import { encryptPortalSession, TEACHER_COOKIE_NAME } from "@/lib/portal-auth";
import { TeacherPrivateRecord, TeacherProfile } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Please enter both username/email and password." },
        { status: 400 }
      );
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const cleanPassword = String(password);

    const token = await getAdminAccessToken();
    const [tRes, privRes] = await Promise.all([
      listCollection<TeacherProfile>("teachers", token || undefined, 150),
      listCollection<TeacherPrivateRecord>("teacherPrivate", token || undefined, 150),
    ]);

    const privMap = new Map<string, TeacherPrivateRecord>();
    for (const p of privRes.docs) {
      privMap.set(p.id, p.data);
    }

    const merged = tRes.docs.map((d) => ({
      ...d.data,
      ...(privMap.get(d.id) || {}),
      id: d.id,
    })) as TeacherProfile[];

    const match = merged.find((t) => {
      if (t.isDemo) return false; // Demo teacher uses /api/portal/demo-login
      const u = (t.portalUsername || "").trim().toLowerCase();
      const e = (t.email || "").trim().toLowerCase();
      const ae = (t.authEmail || "").trim().toLowerCase();
      const n = (t.name || "").trim().toLowerCase();

      return (
        (u && u === cleanUsername) ||
        (e && e === cleanUsername) ||
        (ae && ae === cleanUsername) ||
        (n && n === cleanUsername)
      );
    });

    if (!match) {
      return NextResponse.json({ error: "Invalid teacher credentials." }, { status: 401 });
    }

    if (match.mustChangePassword && match.tempPasswordExpiresAt) {
      const expMs = Date.parse(match.tempPasswordExpiresAt);
      if (!isNaN(expMs) && Date.now() > expMs) {
        return NextResponse.json(
          {
            error:
              "Your temporary password expired after 24 hours. Please contact academy administration on WhatsApp for a new temporary password.",
          },
          { status: 401 }
        );
      }
    }

    const loginEmail = (match.authEmail || match.email || "").trim().toLowerCase();
    if (!loginEmail) {
      return NextResponse.json(
        {
          error:
            "Teacher portal login is not provisioned yet. Contact academy administration for a one-time temporary password.",
        },
        { status: 401 }
      );
    }

    const authRes = await signInWithFirebasePassword(loginEmail, cleanPassword);
    if (!authRes.success) {
      return NextResponse.json({ error: "Invalid teacher credentials." }, { status: 401 });
    }

    const sessionToken = encryptPortalSession({
      type: "teacher",
      id: match.id,
      name: match.name,
      username: match.portalUsername || loginEmail,
      issuedAt: Date.now(),
      isAdminPreview: false,
      isDemoSession: false,
    });

    const response = NextResponse.json({
      success: true,
      mustChangePassword: Boolean(match.mustChangePassword),
      teacher: {
        id: match.id,
        name: match.name,
        title: match.title,
        photoUrl: match.photoUrl,
      },
    });

    response.cookies.set(TEACHER_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err: any) {
    console.error("Teacher portal login error:", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
