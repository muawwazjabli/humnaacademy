import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createDocumentWithServerTimestamp, getDocument } from "@/lib/firebase-rest";
import { createAdminNotification } from "@/lib/auth-server";
import { getAdminAccessToken } from "@/lib/firebase-admin-sdk";
import { isFirebaseConfigured } from "@/lib/firebase";
import { checkRateLimit, isHoneypotTripped } from "@/lib/rate-limit";
import { WebsiteSettingsData } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const rate = checkRateLimit(req, "contact_msg", 10, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Please wait ${rate.retryAfterSec}s before trying again.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    if (isHoneypotTripped(body)) {
      return NextResponse.json({
        success: true,
        dropped: true,
        message: "Thank you for contacting us.",
      });
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "General Inquiry";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json({ error: "Please enter a valid name (2–120 characters)." }, { status: 400 });
    }
    if (phone.length < 5 || phone.length > 30) {
      return NextResponse.json({ error: "Please enter a valid phone or WhatsApp number." }, { status: 400 });
    }
    if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (message.length < 5 || message.length > 2000) {
      return NextResponse.json({ error: "Please write a message between 5 and 2000 characters." }, { status: 400 });
    }

    if (!isFirebaseConfigured()) {
      return NextResponse.json(
        {
          success: false,
          whatsappFallback: true,
          error: "Contact database is not configured yet. Please reach us directly on WhatsApp.",
        },
        { status: 500 }
      );
    }

    const docId = `msg-${crypto.randomBytes(6).toString("hex")}`;
    const saToken = (await getAdminAccessToken().catch(() => null)) || undefined;

    const res = await createDocumentWithServerTimestamp(
      "contactMessages",
      {
        name,
        email: email.slice(0, 120),
        phone,
        subject: (subject || "General Inquiry").slice(0, 150),
        message,
        status: "New",
        internalNotes: "",
      },
      docId,
      saToken
    );

    if (!res.success) {
      return NextResponse.json(
        {
          success: false,
          whatsappFallback: true,
          error: "Could not deliver your message automatically right now. Please contact us on WhatsApp.",
        },
        { status: 500 }
      );
    }

    const settingsRes = await getDocument<WebsiteSettingsData>("settings", "general", saToken).catch(() => null);
    const academyName = settingsRes?.doc?.data?.academyName || "the academy";

    await createAdminNotification(
      "message",
      "New Contact Message",
      `${name} sent an inquiry regarding ${subject || "General Inquiry"}.`,
      "/admin/messages",
      docId,
      saToken
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      id: docId,
      savedToFirebase: true,
      message: `Your message has been delivered to ${academyName} administration.`,
    });
  } catch (err: any) {
    console.error("Contact API error:", err);
    return NextResponse.json({ error: "Unexpected error submitting message." }, { status: 500 });
  }
}
