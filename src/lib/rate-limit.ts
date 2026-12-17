import { NextRequest } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Lightweight in-memory sliding-window rate limiter per IP + route key.
 * Automatically prunes expired entries when map grows above 500 keys.
 */
export function checkRateLimit(
  req: NextRequest,
  key: string,
  maxRequests = 10,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const ip = getClientIp(req);
  const bucketKey = `${key}:${ip}`;
  const now = Date.now();

  if (buckets.size > 500) {
    for (const [k, v] of Array.from(buckets.entries())) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export const HONEYPOT_FIELD_NAME = "website";

/** Returns true if a spam honeypot field was populated by an automated bot. */
export function isHoneypotTripped(body: Record<string, unknown> | null | undefined): boolean {
  if (!body || typeof body !== "object") return false;
  const trap =
    body[HONEYPOT_FIELD_NAME] ??
    body.website_url ??
    body.company ??
    body.hp_field ??
    "";
  return typeof trap === "string" && trap.trim().length > 0;
}
