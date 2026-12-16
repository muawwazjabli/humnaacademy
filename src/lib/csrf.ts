import { NextRequest } from "next/server";

/**
 * Defense-in-depth CSRF check for cookie-authenticated mutations.
 * Verifies that any present Origin or Referer header matches the request's Host.
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim().toLowerCase();
  if (!host) return true; // internal synthetic calls

  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer");
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      return refHost === host;
    } catch {
      return false;
    }
  }

  // Same-origin non-browser server/test calls with neither Origin nor Referer are allowed if cookie present
  return true;
}
