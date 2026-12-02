import { cookies } from "next/headers";
import { BACKEND_URL } from "./backendUrl";

export async function getStaffSessionUser() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get("staff_session")?.value;
  if (!sessionId) return null;

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/staff-me`, {
      headers: {
        Cookie: `staff_session=${sessionId}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.success && json?.data ? json.data : null;
  } catch {
    return null;
  }
}
