"use client";

import { useEffect } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

let appCheckInitialized = false;

/**
 * Initializes Firebase App Check on the client using ReCaptchaEnterpriseProvider
 * before any client-side Firestore or Auth SDK calls.
 * In development, activates debug token support without breaking local workflows.
 */
export function FirebaseAppCheck() {
  useEffect(() => {
    if (appCheckInitialized || typeof window === "undefined") return;

    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
    const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

    if (!apiKey || !projectId || !siteKey) {
      return;
    }

    try {
      if (process.env.NODE_ENV === "development") {
        const debugToken = process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN;
        (window as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
          debugToken && debugToken.trim().length > 0 ? debugToken.trim() : true;
      }

      const firebaseConfig = {
        apiKey,
        projectId,
        authDomain:
          process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
        storageBucket:
          process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${projectId}.appspot.com`,
        messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || undefined,
        appId: appId || undefined,
      };

      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
      appCheckInitialized = true;
    } catch (err) {
      if (process.env.NODE_ENV === "development") {
        console.warn("Firebase App Check initialization skipped:", err);
      }
    }
  }, []);

  return null;
}
