import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "crypto";
import { Request, Response } from "express";
import { prisma } from "./db";

const INVITE_TOKEN_SECRET =
  process.env.SESSION_SECRET ||
  process.env.ADMIN_SECRET_KEY ||
  "hp-staff-invite-hmac-secret-2026";

export function signStaffInviteToken(userId: string, ttlDays = 7): string {
  const exp = Date.now() + ttlDays * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString("base64url");
  const sig = createHmac("sha256", INVITE_TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyStaffInviteToken(token: string): { uid: string } | null {
  try {
    const parts = (token || "").trim().split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = createHmac("sha256", INVITE_TOKEN_SECRET).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded?.uid || typeof decoded.exp !== "number" || Date.now() > decoded.exp) {
      return null;
    }
    return { uid: String(decoded.uid) };
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64);
  return `${salt}:${derivedKey.toString("hex")}`;
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    const [salt, key] = hash.split(":");
    const keyBuffer = Buffer.from(key, "hex");
    const derivedKey = scryptSync(password, salt, 64);
    return timingSafeEqual(keyBuffer, derivedKey);
  } catch (e) {
    return false;
  }
}

export const SLIDING_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days sliding window
export const ABSOLUTE_MAX_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days absolute maximum lifetime
export const RENEWAL_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 1 day renewal throttle threshold

/**
 * Safely derives session creation timestamp from Prisma CUID v1 format.
 * In Prisma CUID v1 ('c' + 8 base-36 timestamp chars), the exact creation millisecond is encoded.
 * Returns null if the session ID is not a valid CUID v1 with a verifiable epoch timestamp.
 */
export function getSessionCreatedAt(session: { id: string; expiresAt: Date }): Date | null {
  if (session.id && typeof session.id === "string" && session.id.startsWith("c") && session.id.length >= 9) {
    const timestampBase36 = session.id.slice(1, 9);
    const parsedTimestamp = parseInt(timestampBase36, 36);
    // Reasonable epoch bounds check: between 2020-01-01 and 2050-01-01
    if (!isNaN(parsedTimestamp) && parsedTimestamp > 1577836800000 && parsedTimestamp < 2524608000000) {
      return new Date(parsedTimestamp);
    }
  }
  return null;
}

export async function createSessionWithCookie(userId: string, res: Response, cookieName: "admin_session" | "staff_session") {
  const expiresAt = new Date(Date.now() + SLIDING_SESSION_TTL_MS);

  const session = await prisma.adminSession.create({
    data: { userId, expiresAt },
  });

  res.cookie(cookieName, session.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
    sameSite: "lax",
    path: "/",
  });

  return session;
}

export async function createSession(userId: string, res: Response) {
  return createSessionWithCookie(userId, res, "admin_session");
}

export async function createStaffSession(userId: string, res: Response) {
  return createSessionWithCookie(userId, res, "staff_session");
}

export async function getSessionUserFromCookie(
  req: Request,
  cookieName: "admin_session" | "staff_session",
  res?: Response
) {
  const sessionId = req.cookies?.[cookieName];
  if (!sessionId) return null;

  const session = await prisma.adminSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) return null;

  const now = Date.now();

  // 1. Expired session check: Do not allow expired sessions to become valid again
  if (session.expiresAt.getTime() <= now) {
    prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
    if (res && !res.headersSent) {
      res.clearCookie(cookieName, { path: "/" });
    }
    return null;
  }

  // 2. Absolute maximum lifetime check: Prevent indefinite sliding extension (SEC-01)
  const createdAt = getSessionCreatedAt(session);
  if (!createdAt) {
    await prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
    if (res && !res.headersSent) {
      res.clearCookie(cookieName, { path: "/" });
    }
    return null;
  }

  const absoluteExpiryTime = createdAt.getTime() + ABSOLUTE_MAX_SESSION_TTL_MS;
  if (now >= absoluteExpiryTime) {
    await prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
    if (res && !res.headersSent) {
      res.clearCookie(cookieName, { path: "/" });
    }
    return null;
  }

  // 3. User lookup
  const user = await prisma.adminUser.findUnique({
    where: { id: session.userId },
  });

  if (!user || user.status === "INACTIVE" || user.status === "LEFT") {
    await prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
    if (res && !res.headersSent) {
      res.clearCookie(cookieName, { path: "/" });
    }
    return null;
  }

  // 4. Sliding Renewal with Throttle Check & Atomic Conditional Update (SEC-02)
  const remainingMs = session.expiresAt.getTime() - now;
  const isEligibleForRenewal = remainingMs < (SLIDING_SESSION_TTL_MS - RENEWAL_THRESHOLD_MS);

  if (isEligibleForRenewal) {
    const proposedExpiryTime = now + SLIDING_SESSION_TTL_MS;
    const newExpiresAt = new Date(Math.min(proposedExpiryTime, absoluteExpiryTime));

    if (newExpiresAt.getTime() > session.expiresAt.getTime()) {
      try {
        const updateResult = await prisma.adminSession.updateMany({
          where: {
            id: sessionId,
            expiresAt: session.expiresAt,
          },
          data: {
            expiresAt: newExpiresAt,
          },
        });

        if (updateResult.count > 0) {
          if (res && !res.headersSent) {
            res.cookie(cookieName, sessionId, {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              expires: newExpiresAt,
              sameSite: "lax",
              path: "/",
            });
          }
        } else {
          const latestSession = await prisma.adminSession.findUnique({
            where: { id: sessionId },
          });

          if (!latestSession) {
            if (res && !res.headersSent) {
              res.clearCookie(cookieName, { path: "/" });
            }
            return null;
          }

          if (latestSession.expiresAt.getTime() <= now) {
            await prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
            if (res && !res.headersSent) {
              res.clearCookie(cookieName, { path: "/" });
            }
            return null;
          }

          const latestCreatedAt = getSessionCreatedAt(latestSession);
          if (!latestCreatedAt || now >= latestCreatedAt.getTime() + ABSOLUTE_MAX_SESSION_TTL_MS) {
            await prisma.adminSession.deleteMany({ where: { id: sessionId } }).catch(() => {});
            if (res && !res.headersSent) {
              res.clearCookie(cookieName, { path: "/" });
            }
            return null;
          }
        }
      } catch (err) {
        console.error("[Session Renewal] Sliding renewal skipped or encountered conflict");
      }
    }
  }

  return user;
}

export async function getSessionUser(req: Request, res?: Response) {
  return getSessionUserFromCookie(req, "admin_session", res);
}

export async function getStaffSessionUser(req: Request, res?: Response) {
  const user = await getSessionUserFromCookie(req, "staff_session", res);
  if (!user || user.role !== "employee") return null;
  return user;
}

export async function logout(req: Request, res: Response) {
  const sessionId = req.cookies?.admin_session;
  if (sessionId) {
    await prisma.adminSession.deleteMany({
      where: { id: sessionId },
    }).catch(() => {});
  }
  res.clearCookie("admin_session", { path: "/" });
}

export async function logoutStaff(req: Request, res: Response) {
  const sessionId = req.cookies?.staff_session;
  if (sessionId) {
    await prisma.adminSession.deleteMany({
      where: { id: sessionId },
    }).catch(() => {});
  }
  res.clearCookie("staff_session", { path: "/" });
}
