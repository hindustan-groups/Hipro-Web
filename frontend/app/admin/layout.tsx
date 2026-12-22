import type { Metadata } from "next";
import AdminSidebar, { AdminNavigationProgress } from "@/components/admin/AdminSidebar";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminAccessWrapper from "@/components/admin/AdminAccessWrapper";
import AdminMobileBottomBar from "@/components/admin/AdminMobileBottomBar";
import { getSessionUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Admin Panel — Hindustan Projects",
  description: "Admin dashboard",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HiPRO HQ",
  },
  robots: "noindex, nofollow",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();

  if (!user) {
    redirect("/admin-login");
  }

  return (
    <div className="fixed inset-0 w-full h-full flex overflow-hidden bg-slate-50/90 text-slate-900 font-sans antialiased selection:bg-red-500/20 selection:text-red-900 admin-root-viewport overscroll-none">
      <AdminNavigationProgress />
      {/* Subtle Apple-style Ambient Glow Blooms - Desktop only for smooth 60fps scrolling */}
      <div className="hidden lg:block absolute inset-0 overflow-hidden pointer-events-none z-0 select-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-300/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-[450px] h-[450px] bg-red-200/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 left-1/4 w-[500px] h-[500px] bg-indigo-200/15 rounded-full blur-3xl" />
      </div>

      <AdminSidebar user={user} />
      <div
        id="admin-content-column"
        className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative overscroll-none"
      >
        <AdminHeader user={user} />
        <main
          id="admin-main-viewport"
          className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:p-8 md:pb-8 w-full max-w-full overscroll-contain"
        >
          <AdminAccessWrapper user={user}>
            {children}
          </AdminAccessWrapper>
        </main>
        <AdminMobileBottomBar user={user} />
      </div>
    </div>
  );
}
