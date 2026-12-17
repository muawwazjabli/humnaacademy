import crypto from "crypto";
import { getFirebaseConfig } from "./firebase";

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id?: string;
}

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

export function getServiceAccountCredentials(): ServiceAccount | null {
  try {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email,
          private_key: parsed.private_key.replace(/\\n/g, "\n"),
          project_id: parsed.project_id,
        };
      }
    }

    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY;
    if (clientEmail && privateKey) {
      return {
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, "\n"),
        project_id: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID,
      };
    }
  } catch (err) {
    console.warn("Invalid Firebase Service Account JSON:", err);
  }
  return null;
}

/**
 * Generates a short-lived Google OAuth2 Access Token using Service Account RS256 JWT.
 * Requires zero external SDK dependencies.
 */
export async function getAdminAccessToken(): Promise<string | null> {
  const sa = getServiceAccountCredentials();
  if (!sa) return null;

  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.accessToken;
  }

  try {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        sub: sa.client_email,
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
        scope:
          "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/devstorage.full_control",
      })
    ).toString("base64url");

    const unsigned = `${header}.${payload}`;
    const signer = crypto.createSign("RSA-SHA256");
    signer.update(unsigned);
    const signature = signer.sign(sa.private_key, "base64url");
    const jwt = `${unsigned}.${signature}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });

    if (!res.ok) {
      console.error("Failed to obtain Google OAuth2 token:", await res.text());
      return null;
    }

    const json = await res.json();
    cachedToken = {
      accessToken: json.access_token,
      expiresAt: now + (json.expires_in || 3600),
    };
    return cachedToken.accessToken;
  } catch (err) {
    console.error("Service Account token generation error:", err);
    return null;
  }
}

/**
 * Creates a Firebase Auth user and sets custom claims via Identity Toolkit Admin API (if Service Account is configured).
 */
export async function adminCreateAuthUser(
  email: string,
  password: string,
  displayName: string,
  role: string
): Promise<{ success: boolean; uid?: string; error?: string }> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) {
    return {
      success: false,
      error: "Firebase Service Account credentials are not configured on the server for creating new Auth users automatically.",
    };
  }

  try {
    const createRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email,
          password,
          displayName,
          emailVerified: true,
        }),
      }
    );

    const createJson = await createRes.json();
    if (!createRes.ok) {
      return {
        success: false,
        error: createJson?.error?.message || "Failed to create Firebase user",
      };
    }

    const uid = createJson.localId;

    // Set Custom Claims
    await adminSetCustomClaims(uid, { role, admin: true });

    return { success: true, uid };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error creating auth user" };
  }
}

export async function adminDeleteAuthUser(
  uid: string
): Promise<{ success: boolean; error?: string }> {
  const cleanUid = (uid || "").trim();
  if (!cleanUid) {
    return { success: false, error: "UID is required." };
  }
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) {
    return {
      success: false,
      error: "Service account credentials not configured for Auth deletion.",
    };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:delete`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ localId: cleanUid }),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message || "Failed to delete Firebase Auth user";
      // Treat USER_NOT_FOUND as already cleaned up cleanly
      if (msg.includes("USER_NOT_FOUND")) {
        return { success: true };
      }
      return { success: false, error: msg };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Error deleting Auth user" };
  }
}

export async function adminSetCustomClaims(
  uid: string,
  claims: Record<string, unknown>
): Promise<boolean> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) return false;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:update`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          localId: uid,
          customAttributes: JSON.stringify(claims),
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function adminDisableAuthUser(uid: string, disable: boolean): Promise<boolean> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) return false;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:update`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          localId: uid,
          disableUser: disable,
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Generates a cryptographically strong, unpredictable temporary password.
 * Never exposed in UI or returned to client.
 */
export function generateStrongTempPassword(length = 20): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%^&*-_+=";
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  // Fisher-Yates shuffle using crypto.randomInt
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export async function adminLookupAuthUserByEmail(
  email: string
): Promise<{ uid: string; email: string } | null> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId || !email) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:lookup`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: [email.trim().toLowerCase()] }),
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const user = json?.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: user.email || email };
  } catch {
    return null;
  }
}

export async function adminUpdateAuthPassword(
  uid: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) {
    return { success: false, error: "Firebase service account is not configured." };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:update`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          localId: uid,
          password: newPassword,
        }),
      }
    );
    if (!res.ok) {
      const data = await res.json();
      return { success: false, error: data?.error?.message || "Failed to update password." };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error updating password." };
  }
}

export async function adminCreateOrGetPortalAuthUser(params: {
  email: string;
  displayName: string;
  role: "student" | "teacher";
  recordId: string;
  explicitInitialPassword?: string;
}): Promise<{ success: boolean; uid?: string; email?: string; createdNew?: boolean; error?: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const existing = await adminLookupAuthUserByEmail(cleanEmail);
  if (existing) {
    await adminSetCustomClaims(existing.uid, {
      role: params.role,
      recordId: params.recordId,
      isDemo: params.recordId === "student-demo" || params.recordId === "teacher-demo",
    });
    return { success: true, uid: existing.uid, email: existing.email, createdNew: false };
  }

  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) {
    return { success: false, error: "Firebase Service Account is not configured." };
  }

  try {
    const tempPassword = params.explicitInitialPassword || generateStrongTempPassword(20);
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: cleanEmail,
          password: tempPassword,
          displayName: params.displayName,
          emailVerified: true,
        }),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      return {
        success: false,
        error: json?.error?.message || "Failed to provision Firebase Auth account.",
      };
    }

    const uid = json.localId;
    await adminSetCustomClaims(uid, {
      role: params.role,
      recordId: params.recordId,
      isDemo: params.recordId === "student-demo" || params.recordId === "teacher-demo",
    });
    return { success: true, uid, email: cleanEmail, createdNew: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Provisioning error." };
  }
}

/**
 * Triggers a Firebase Auth password reset email (for real addresses) and/or
 * generates a one-time password reset OOB link via Identity Toolkit Admin API.
 * Never creates or returns a plaintext password.
 */
export async function adminTriggerPasswordReset(params: {
  email: string;
  continueUrl?: string;
}): Promise<{ success: boolean; emailSent: boolean; resetLink?: string; error?: string }> {
  const token = await getAdminAccessToken();
  const cfg = getFirebaseConfig();
  if (!token || !cfg?.projectId) {
    return { success: false, emailSent: false, error: "Service account not configured." };
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const isSyntheticLocal = cleanEmail.endsWith(".local");
  let emailSent = false;
  let resetLink: string | undefined;

  try {
    // 1. Always generate secure one-time OOB reset link via Service Account
    const oobRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${cfg.projectId}/accounts:sendOobCode`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          requestType: "PASSWORD_RESET",
          email: cleanEmail,
          returnOobLink: true,
          ...(params.continueUrl ? { continueUrl: params.continueUrl } : {}),
        }),
      }
    );
    if (oobRes.ok) {
      const oobData = await oobRes.json();
      resetLink = oobData.oobLink;
    }

    // 2. If it's a real email address and API key exists, also dispatch Firebase email
    if (!isSyntheticLocal && cfg.apiKey) {
      const mailRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${cfg.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestType: "PASSWORD_RESET",
            email: cleanEmail,
            ...(params.continueUrl ? { continueUrl: params.continueUrl } : {}),
          }),
        }
      );
      emailSent = mailRes.ok;
    }

    if (!resetLink && !emailSent) {
      return { success: false, emailSent: false, error: "Unable to create password reset link." };
    }

    return { success: true, emailSent, resetLink };
  } catch (err: any) {
    return { success: false, emailSent: false, error: err?.message || "Reset link error." };
  }
}
