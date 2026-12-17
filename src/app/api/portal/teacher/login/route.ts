import { NextRequest, NextResponse } from "next/server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { listCollectionPage, getDocument, queryCollectionByField } from "@/lib/firebase-rest";
import { signInWithFirebasePassword } from "@/lib/auth-server";
import { encryptPortalSession, TEACHER_COOKIE_NAME } from "@/lib/portal-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { TeacherPrivateRecord, TeacherProfile } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, "teacher_login", 15, 10 * 60_000);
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

    const token = (await getAdminAccessToken()) || undefined;

    // Indexed lookup against teacherPrivate first (handles any roster size cleanly)
    const [byUser, byAuthEmail, byEmail] = await Promise.all([
      queryCollectionByField<TeacherPrivateRecord>("teacherPrivate", "portalUsername", cleanUsername, token, 10),
      queryCollectionByField<TeacherPrivateRecord>("teacherPrivate", "authEmail", cleanUsername, token, 10),
      queryCollectionByField<TeacherPrivateRecord>("teacherPrivate", "email", cleanUsername, token, 10),
    ]);

    const firstLookupError = byUser.error || byAuthEmail.error || byEmail.error;
    if (firstLookupError) {
      console.error("[TEACHER LOGIN DB ERROR]", firstLookupError);
      return NextResponse.json(
        { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
        { status: 503 }
      );
    }

    let match: TeacherProfile | null = null;
    const firstPriv = [...byUser.docs, ...byAuthEmail.docs, ...byEmail.docs].find((p) => !p.data.isDemo);

    if (firstPriv) {
      const pub = await getDocument<TeacherProfile>("teachers", firstPriv.id, token);
      if (pub.error && pub.status !== 404) {
        console.error("[TEACHER LOGIN PUB DB ERROR]", pub.status, pub.error);
        return NextResponse.json(
          { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
          { status: 503 }
        );
      }
      if (pub.doc && !pub.doc.data.isDemo) {
        match = { ...pub.doc.data, ...firstPriv.data, id: pub.doc.id };
      }
    } else {
      // Fallback exact name lookup on teachers collection with paginated scan
      let pageToken: string | undefined = undefined;
      for (let page = 0; page < 5; page++) {
        const pg: { docs: Array<{ id: string; data: TeacherProfile }>; nextPageToken?: string; error?: string } =
          await listCollectionPage<TeacherProfile>("teachers", token, 200, pageToken);
        if (pg.error) {
          console.error("[TEACHER LOGIN SCAN DB ERROR]", pg.error);
          return NextResponse.json(
            { error: "Database temporarily unavailable (quota or network) — please try again shortly." },
            { status: 503 }
          );
        }
        const foundPub = pg.docs.find(
          (d) => !d.data.isDemo && (d.data.name || "").trim().toLowerCase() === cleanUsername
        );
        if (foundPub) {
          const privDoc = await getDocument<TeacherPrivateRecord>("teacherPrivate", foundPub.id, token);
          match = { ...foundPub.data, ...(privDoc.doc?.data || {}), id: foundPub.id };
          break;
        }
        if (!pg.nextPageToken) break;
        pageToken = pg.nextPageToken;
      }
    }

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
      return NextResponse.json(
        {
          error: authRes.isConfigError
            ? authRes.error || "Server authentication key is misconfigured."
            : "Invalid teacher credentials.",
        },
        { status: authRes.isConfigError ? 500 : 401 }
      );
    }

    const sessionToken = encryptPortalSession({
      type: "teacher",
      id: match.id,
      name: match.name,
      username: match.portalUsername || loginEmail,
      issuedAt: Date.now(),
      sessionVersion: Number(match.sessionVersion || 1),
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
