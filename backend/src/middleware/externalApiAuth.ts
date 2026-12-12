import { Request, Response, NextFunction } from "express";
import { timingSafeEqual } from "crypto";
import { createRateLimiter } from "./rateLimiter";

/**
 * Rate limiter for external vendor API (60 requests / minute / IP).
 */
export const externalVendorApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many external API requests. Please slow down.",
});

/**
 * Constant-time string comparison helper to prevent timing attacks.
 */
function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Extracts the API key / secret from supported headers:
 * - `x-api-key`
 * - `x-api-secret`
 * - `Authorization: Bearer <secret>`
 */
function extractProvidedSecret(req: Request): string {
  const xApiKey = req.header("x-api-key");
  if (xApiKey && xApiKey.trim()) return xApiKey.trim();

  const xApiSecret = req.header("x-api-secret");
  if (xApiSecret && xApiSecret.trim()) return xApiSecret.trim();

  const auth = req.header("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }

  return "";
}

/**
 * Single-Secret Authentication middleware for External Vendor API.
 * Validates the provided secret against `EXTERNAL_VENDOR_API_KEY` or `EXTERNAL_VENDOR_API_SECRET`.
 * Fails closed (503) if neither server secret is configured.
 */
export function requireExternalVendorSecret(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const configuredSecrets = [
    process.env.EXTERNAL_VENDOR_API_KEY?.trim() || "",
    process.env.EXTERNAL_VENDOR_API_SECRET?.trim() || "",
  ].filter(Boolean);

  if (configuredSecrets.length === 0) {
    return res.status(503).json({
      success: false,
      error: "External Vendor API secret is not configured on the server.",
    });
  }

  const provided = extractProvidedSecret(req);
  if (!provided) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Missing API secret (use x-api-key or Authorization: Bearer <key>).",
    });
  }

  const matched = configuredSecrets.some((secret) => safeCompare(provided, secret));
  if (!matched) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid API secret.",
    });
  }

  return next();
}
