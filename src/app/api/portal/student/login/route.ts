import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { listCollectionPage, queryCollectionByField } from "@/lib/firebase-rest";
import { signInWithFirebasePassword } from "@/lib/auth-server";
import { encryptPortalSession, STUDENT_COOKIE_NAME } from "@/lib/portal-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { StudentRecord } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, "student_login", 15, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many sign-in attempts. Please retry in ${rate.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Please enter both username/email and password." },
        { status: 400 }
      );
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const cleanPassword = String(password);
    const queryDigits = cleanUsername.replace(/\D/g, "");

    const token = (await getAdminAccessToken()) || undefined;

    // Indexed exact queries (supports Student #251+ without scanning the whole collection)
    const [byUser, byAuthEmail, byEmail] = await Promise.all([
      queryCollectionByField<StudentRecord>("students", "portalUsername", cleanUsername, token, 10),
      queryCollectionByField<StudentRecord>("students", "authEmail", cleanUsername, token, 10),
      queryCollectionByField<StudentRecord>("students", "email", cleanUsername, token, 10),
    ]);

    const firstLookupError = byUser.error || byAuthEmail.error || byEmail.error;
    if (firstLookupError) {
      console.error("[STUDENT LOGIN DB ERROR]", firstLookupError);
      return NextResponse.json(
        { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
        { status: 503 }
      );
    }

    const candidateList = [...byUser.docs, ...byAuthEmail.docs, ...byEmail.docs]
      .map((d) => ({ ...d.data, id: d.id }))
      .filter((s) => !s.isDemo);

    let match: StudentRecord | undefined = candidateList[0];

    // If matched by email/username failed AND input looks like a full phone number, check exact normalized digits across pages
    if (!match && queryDigits.length >= 7 && !cleanUsername.includes("@")) {
      const exactPhoneMatches: StudentRecord[] = [];
      let pageToken: string | undefined = undefined;
      for (let page = 0; page < 10; page++) {
        const pg: { docs: Array<{ id: string; data: StudentRecord }>; nextPageToken?: string; error?: string } =
          await listCollectionPage<StudentRecord>("students", token, 200, pageToken);
        if (pg.error) {
          console.error("[STUDENT LOGIN PHONE LOOKUP DB ERROR]", pg.error);
          return NextResponse.json(
            { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
            { status: 503 }
          );
        }
        for (const d of pg.docs) {
          const s = { ...d.data, id: d.id };
          if (s.isDemo) continue;
          const p = String(s.whatsappNumber || "").replace(/\D/g, "");
          if (p && p === queryDigits) {
            exactPhoneMatches.push(s);
          }
        }
        if (!pg.nextPageToken) break;
        pageToken = pg.nextPageToken;
      }

      if (exactPhoneMatches.length > 1) {
        return NextResponse.json(
          {
            error:
              "Multiple student profiles share this phone number. Please sign in using your unique Portal Username or Parent Email.",
          },
          { status: 400 }
        );
      }
      match = exactPhoneMatches[0];
    }

    if (!match) {
      return NextResponse.json({ error: "Invalid student login credentials." }, { status: 401 });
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
        {
          error: authRes.isConfigError
            ? authRes.error || "Server authentication key is misconfigured."
            : "Invalid student login credentials.",
        },
        { status: authRes.isConfigError ? 500 : 401 }
      );
    }

    const sessionToken = encryptPortalSession({
      type: "student",
      id: match.id,
      name: match.fullName,
      username: match.portalUsername || loginEmail,
      issuedAt: Date.now(),
      sessionVersion: Number(match.sessionVersion || 1),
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
