#!/usr/bin/env node
/**
 * Humna Academy — Secure Initial Super Admin Setup Script
 * Usage:
 *   node scripts/setup-admin.mjs <email> "<Full Name>"
 *   (Reads ADMIN_SETUP_PASSWORD from env or prompts securely via interactive stdin — NEVER CLI arg.)
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import readline from "readline";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const origWrite = rl._writeToOutput;
    rl._writeToOutput = function (str) {
      if (str.startsWith(question)) origWrite.call(rl, str);
      else origWrite.call(rl, "*");
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function getAccessToken(clientEmail, privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      sub: clientEmail,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
      scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit",
    })
  ).toString("base64url");

  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer.sign(privateKey.replace(/\\n/g, "\n"), "base64url");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(json));
  return json.access_token;
}

async function main() {
  loadEnvLocal();

  // Reject passing a password on the command line (argv[4] is forbidden if 3rd positional arg looks like a password)
  if (process.argv.length > 4) {
    console.error("SECURITY ERROR: Do not pass passwords as CLI arguments. Set ADMIN_SETUP_PASSWORD or enter interactively when prompted.");
    process.exit(1);
  }

  const email = process.env.ADMIN_SETUP_EMAIL || process.argv[2];
  const name = process.env.ADMIN_SETUP_NAME || process.argv[3] || "Super Admin";
  let password = process.env.ADMIN_SETUP_PASSWORD;

  if (!email || !email.includes("@")) {
    console.error('Usage: node scripts/setup-admin.mjs <email> "<Full Name>"');
    process.exit(1);
  }

  if (!password) {
    password = await promptHidden("Enter Super Admin password (min 12 chars): ");
  }
  if (!password || password.length < 12) {
    console.error("Password must be at least 12 characters long.");
    process.exit(1);
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    console.error("Missing NEXT_PUBLIC_FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local.");
    process.exit(1);
  }

  console.log("Obtaining Firebase Service Account OAuth2 token...");
  const token = await getAccessToken(clientEmail, privateKey);

  console.log(`Provisioning Firebase Auth user: ${email}...`);
  let uid;
  const createRes = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email, password, displayName: name, emailVerified: true }),
  });
  const createJson = await createRes.json();

  if (createRes.ok) {
    uid = createJson.localId;
    console.log("Created Firebase Auth user with UID:", uid);
  } else if (createJson?.error?.message === "EMAIL_EXISTS") {
    const lookupRes = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: [email] }),
    });
    const lookupJson = await lookupRes.json();
    uid = lookupJson?.users?.[0]?.localId;
    if (!uid) throw new Error("Could not find existing user UID");
    await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ localId: uid, password, displayName: name }),
    });
    console.log("Updated existing Firebase Auth user UID:", uid);
  } else {
    throw new Error(createJson?.error?.message || "Failed to create Auth user");
  }

  await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify({ role: "super_admin", admin: true }) }),
  });

  const now = new Date().toISOString();
  const fsRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/admins/${uid}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: uid },
          email: { stringValue: email },
          name: { stringValue: name },
          role: { stringValue: "super_admin" },
          active: { booleanValue: true },
          permissions: { arrayValue: { values: [] } },
          createdAt: { timestampValue: now },
          updatedAt: { timestampValue: now },
        },
      }),
    }
  );
  if (!fsRes.ok) throw new Error(await fsRes.text());
  console.log("SUCCESS! Super Admin configured:", email);
}

main().catch((err) => {
  console.error("Setup error:", err);
  process.exit(1);
});
