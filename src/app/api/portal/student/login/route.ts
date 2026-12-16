import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { listCollection } from "@/lib/firebase-rest";
import { signInWithFirebasePassword } from "@/lib/auth-server";
import { encryptPortalSession, STUDENT_COOKIE_NAME } from "@/lib/portal-auth";
import { StudentRecord } from "@/types";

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
    const res = await listCollection<StudentRecord>("students", token || undefined, 250);

    const match = res.docs
      .map((d) => ({ ...d.data, id: d.id }))
      .find((s) => {
        if (s.isDemo) return false; // Public demo login uses /api/portal/demo-login
        const u = (s.portalUsername || "").trim().toLowerCase();
        const e = (s.email || "").trim().toLowerCase();
        const ae = (s.authEmail || "").trim().toLowerCase();
        const p = (s.whatsappNumber || "").replace(/\D/g, "");
        const queryClean = cleanUsername.replace(/\D/g, "");

        return (
          (u && u === cleanUsername) ||
          (e && e === cleanUsername) ||
          (ae && ae === cleanUsername) ||
          (queryClean.length >= 7 && p.includes(queryClean))
        );
      });

    if (!match) {
      return NextResponse.json(
        { error: "Invalid student login credentials." },
        { status: 401 }
      );
    }

    if (match.status === "Inactive") {
      return NextResponse.json(
        { error: "This student account is currently inactive. Please contact academy administration." },
        { status: 403 }
      );
    }

    // Enforce 24h one-time temporary password expiry
    if (match.mustChangePassword && match.tempPasswordExpiresAt) {
      const expMs = Date.parse(match.tempPasswordExpiresAt);
      if (!isNaN(expMs) && Date.now() > expMs) {
        return NextResponse.json(
          {
            error:
              "Your temporary password expired after 24 hours. Please contact the academy on WhatsApp to issue a new temporary password.",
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
            "Portal account not yet activated. Contact academy administration on WhatsApp for your temporary password.",
        },
        { status: 401 }
      );
    }

    const authRes = await signInWithFirebasePassword(loginEmail, cleanPassword);
    if (!authRes.success) {
      return NextResponse.json(
        { error: "Invalid student login credentials." },
        { status: 401 }
      );
    }

    const sessionToken = encryptPortalSession({
      type: "student",
      id: match.id,
      name: match.fullName,
      username: match.portalUsername || loginEmail,
      issuedAt: Date.now(),
      isAdminPreview: false,
      isDemoSession: false,
    });

    const response = NextResponse.json({
      success: true,
      mustChangePassword: Boolean(match.mustChangePassword),
      student: {
        id: match.id,
        fullName: match.fullName,
        selectedCourse: match.selectedCourse,
        status: match.status,
      },
    });

    response.cookies.set(STUDENT_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err: any) {
    console.error("Student portal login error:", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
