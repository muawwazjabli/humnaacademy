import crypto from "crypto";
import { TrialBookingPayload } from "@/types";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { createDocumentWithServerTimestamp } from "@/lib/firebase-rest";

export interface FirebaseConfig {
  apiKey: string;
  projectId: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

/**
 * Reads Firebase configuration from environment variables.
 */
export function getFirebaseConfig(): FirebaseConfig | null {
  const apiKey =
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    process.env.FIREBASE_API_KEY ||
    "";
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    "";

  if (!projectId) {
    return null;
  }

  return {
    apiKey,
    projectId,
    authDomain:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
      process.env.FIREBASE_AUTH_DOMAIN ||
      `${projectId}.firebaseapp.com`,
    storageBucket:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      process.env.FIREBASE_STORAGE_BUCKET ||
      `${projectId}.appspot.com`,
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
      process.env.FIREBASE_MESSAGING_SENDER_ID ||
      "",
    appId:
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
      process.env.FIREBASE_APP_ID ||
      "",
  };
}

export function isFirebaseConfigured(): boolean {
  const config = getFirebaseConfig();
  return Boolean(config && config.projectId);
}

/**
 * Saves a trial booking request to Google Cloud Firestore via :commit using
 * server REQUEST_TIME timestamps so public creates satisfy `createdAt == request.time`
 * rules both with and without Service Account credentials.
 */
export async function saveTrialBookingToFirebase(
  data: Partial<TrialBookingPayload>,
  referenceId: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  const config = getFirebaseConfig();
  if (!config) {
    return {
      success: false,
      error: "Firebase project ID is not configured in environment variables.",
    };
  }

  try {
    const docId = `trial-${crypto.randomBytes(6).toString("hex")}`;
    const saToken = (await getAdminAccessToken().catch(() => null)) || undefined;

    const payload: Record<string, unknown> = {
      referenceId,
      fullName: String(data.fullName || "").trim().slice(0, 120),
      ageGroup: data.ageGroup === "adult" ? "adult" : "child",
      studentAge: String(data.studentAge || "").slice(0, 20),
      parentName: String(data.parentName || "").trim().slice(0, 120),
      email: String(data.email || "").trim().slice(0, 120),
      whatsappNumber: String(data.whatsappNumber || "").trim().slice(0, 25),
      country: String(data.country || "Not specified").trim().slice(0, 80),
      preferredCourse: String(data.preferredCourse || "").trim().slice(0, 150),
      readingLevel: String(data.readingLevel || "Complete Beginner").slice(0, 60),
      preferredTeacher: String(data.preferredTeacher || "no_preference").slice(0, 60),
      preferredLanguage: String(data.preferredLanguage || "English").slice(0, 60),
      preferredDays: Array.isArray(data.preferredDays)
        ? data.preferredDays.slice(0, 7).map((d) => String(d).slice(0, 20))
        : [],
      preferredTime: String(data.preferredTime || "Flexible").slice(0, 60),
      trialDate: String(data.trialDate || "").slice(0, 20),
      trialTime: String(data.trialTime || data.preferredTime || "").slice(0, 60),
      trialTimezone: String(data.timeZone || "UTC").slice(0, 60),
      timeZone: String(data.timeZone || "UTC").slice(0, 60),
      classType: data.classType === "small_group" ? "small_group" : "one_on_one",
      additionalMessage: String(data.additionalMessage || "").trim().slice(0, 1500),
      referralCode: String(data.referralCode || "").trim().slice(0, 40),
      status: "New",
      source: String(data.source || "Book Trial Page").slice(0, 60),
    };

    const commitRes = await createDocumentWithServerTimestamp(
      "trial_requests",
      payload,
      docId,
      saToken
    );

    if (commitRes.success) {
      return { success: true, id: commitRes.id || docId };
    }
    return { success: false, error: commitRes.error || "Firestore rejected trial request." };
  } catch (error: any) {
    console.error("Firebase connection exception:", error);
    return {
      success: false,
      error: error?.message || "Failed to reach Firebase Firestore.",
    };
  }
}
