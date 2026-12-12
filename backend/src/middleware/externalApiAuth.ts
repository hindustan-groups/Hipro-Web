import { Request, Response, NextFunction } from "express";
import { createHmac, timingSafeEqual } from "crypto";
import { createRateLimiter } from "./rateLimiter";

const MAX_TIMESTAMP_DRIFT_MS = 5 * 60 * 1000; // 5 minutes replay-attack window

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
 * Parses x-api-timestamp (supports Unix milliseconds or Unix seconds).
 */
function parseTimestampMs(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  // Treat 10-digit values as Unix seconds, 13-digit as Unix milliseconds
  return raw.length <= 10 ? num * 1000 : num;
}

/**
 * Computes the expected HMAC-SHA256 signature for Factor 2 verification.
 * Canonical string: "<timestamp>:<METHOD>:<originalUrl>"
 */
export function computeExternalApiSignature(
  secret: string,
  timestamp: string,
  method: string,
  originalUrl: string
): string {
  const payload = `${timestamp}:${method.toUpperCase()}:${originalUrl}`;
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Two-Factor Authentication (2FA) middleware for External Vendor API:
 * - Factor 1: `x-api-key` header matching `EXTERNAL_VENDOR_API_KEY`
 * - Factor 2: `x-api-timestamp` (within ±5 min) + `x-api-signature` (HMAC-SHA256 using `EXTERNAL_VENDOR_API_SECRET`)
 *
 * Fails closed if server secrets are not configured.
 */
export function requireExternalVendor2FA(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const expectedKey = process.env.EXTERNAL_VENDOR_API_KEY?.trim() || "";
  const expectedSecret = process.env.EXTERNAL_VENDOR_API_SECRET?.trim() || "";

  if (!expectedKey || !expectedSecret) {
    return res.status(503).json({
      success: false,
      error: "External Vendor API is not configured on the server.",
    });
  }

  // Factor 1: API Key
  const providedKey = String(req.header("x-api-key") || "").trim();
  if (!providedKey || !safeCompare(providedKey, expectedKey)) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid or missing API key (Factor 1).",
    });
  }

  // Factor 2: Fresh Timestamp + HMAC-SHA256 Signature
  const rawTimestamp = String(req.header("x-api-timestamp") || "").trim();
  const providedSignature = String(req.header("x-api-signature") || "")
    .trim()
    .toLowerCase();

  if (!rawTimestamp || !providedSignature) {
    return res.status(401).json({
      success: false,
      error:
        "Unauthorized: Missing 2FA timestamp or HMAC signature (Factor 2).",
    });
  }

  const tsMs = parseTimestampMs(rawTimestamp);
  if (tsMs === null) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid timestamp format.",
    });
  }

  const drift = Math.abs(Date.now() - tsMs);
  if (drift > MAX_TIMESTAMP_DRIFT_MS) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Request timestamp expired.",
    });
  }

  const expectedSignature = computeExternalApiSignature(
    expectedSecret,
    rawTimestamp,
    req.method,
    req.originalUrl
  );

  if (!safeCompare(providedSignature, expectedSignature)) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid 2FA signature (Factor 2).",
    });
  }

  return next();
}
