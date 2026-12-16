import { cookies } from "next/headers";
import { BACKEND_URL } from "./backendUrl";

const globalForStaffSession = globalThis as unknown as {
  __hpStaffSessionCache?: Map<string, { user: any; timestamp: number }>;
};
const staffSessionCache = globalForStaffSession.__hpStaffSessionCache || new Map();
if (!globalForStaffSession.__hpStaffSessionCache) {
  globalForStaffSession.__hpStaffSessionCache = staffSessionCache;
}
const STAFF_SESSION_TTL_MS = 2 * 1000; // Short 2s TTL so RBAC updates sync immediately

export async function getStaffSessionUser() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("staff_session")?.value;
  if (!sessionId) return null;

  const cached = staffSessionCache.get(sessionId);
  if (cached && Date.now() - cached.timestamp < STAFF_SESSION_TTL_MS) {
    return cached.user;
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/staff-me`, {
      headers: {
        Cookie: `staff_session=${sessionId}`,
      },
      cache: "no-store",
    });
    if (!res.ok) {
      staffSessionCache.delete(sessionId);
      return null;
    }
    const json = await res.json();
    if (json?.success && json?.data) {
      staffSessionCache.set(sessionId, { user: json.data, timestamp: Date.now() });
      return json.data;
    }
    staffSessionCache.delete(sessionId);
    return null;
  } catch {
    if (cached && Date.now() - cached.timestamp < STAFF_SESSION_TTL_MS) {
      return cached.user;
    }
    return null;
  }
}
