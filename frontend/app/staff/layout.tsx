import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaffSessionUser } from "@/lib/staffAuth";
import StaffShell from "@/components/staff/StaffShell";

export const metadata: Metadata = {
  title: "Staff Workspace — Hindustan Projects",
  manifest: "/staff-manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HiPRO Staff",
  },
  robots: "noindex, nofollow",
};

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getStaffSessionUser();
  if (!user || user.role === "admin") {
    redirect("/staff-login");
  }

  return <StaffShell user={user}>{children}</StaffShell>;
}
