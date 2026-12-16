"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, FileCheck2, UserPlus, Search, ShieldCheck } from "lucide-react";
import EmpanelmentNavbar from "@/components/empanelment/EmpanelmentNavbar";
import EmpanelmentFooter from "@/components/empanelment/EmpanelmentFooter";
import EmpanelmentSupportWidget from "@/components/empanelment/EmpanelmentSupportWidget";
import { isVendorSubdomainHost, useVendorHrefResolver } from "@/lib/vendorRoutes";

export default function EmpanelmentShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { toHref } = useVendorHrefResolver();

  const normalizedPathname = pathname?.startsWith("/empanelment")
    ? pathname
    : `/empanelment${pathname === "/" ? "" : pathname || ""}`;

  const isPortalRoute =
    pathname?.startsWith("/empanelment/portal") ||
    pathname === "/portal" ||
    pathname?.startsWith("/portal/");
  const isApplyRoute =
    pathname?.startsWith("/empanelment/apply") ||
    pathname === "/apply" ||
    pathname?.startsWith("/apply/");
  const isAuthScreen =
    isApplyRoute ||
    normalizedPathname.startsWith("/empanelment/login") ||
    normalizedPathname.startsWith("/empanelment/activate") ||
    normalizedPathname.startsWith("/empanelment/forgot-password") ||
    normalizedPathname.startsWith("/empanelment/reset-password");
  const isScannerScreen =
    normalizedPathname.startsWith("/empanelment/verify-partner") ||
    normalizedPathname.startsWith("/empanelment/verify-pass");

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      const scope = isVendorSubdomainHost() ? "/" : "/empanelment";
      navigator.serviceWorker.register("/vendor-sw.js", { scope }).catch(() => {
        navigator.serviceWorker.register("/vendor-sw.js").catch(() => {});
      });
    }

    if ((window as any).__hiproDeferredInstallPrompt) {
      window.dispatchEvent(new Event("hipro-pwa-prompt-ready"));
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__hiproDeferredInstallPrompt = e;
      window.dispatchEvent(new Event("hipro-pwa-prompt-ready"));
    };

    const onAppInstalled = () => {
      (window as any).__hiproDeferredInstallPrompt = null;
      window.dispatchEvent(new Event("hipro-pwa-installed"));
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // Portal dashboard has its own full sidebar, header & bottom app bar shell.
  if (isPortalRoute) {
    return <main className="min-h-dvh bg-slate-50">{children}</main>;
  }

  const publicBottomTabs = [
    { href: "/empanelment", label: "Home", icon: Home, exact: true },
    { href: "/empanelment/tenders", label: "Tenders", icon: FileCheck2 },
    { href: "/empanelment/apply", label: "Register", icon: UserPlus, primary: true },
    { href: "/empanelment/track", label: "Track", icon: Search },
    { href: "/empanelment/login", label: "Login", icon: ShieldCheck },
  ];

  const showBottomBar = !isScannerScreen;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 font-sans text-slate-900 selection:bg-red-500 selection:text-white relative">
      <EmpanelmentNavbar />
      <main className={`flex-1 ${showBottomBar ? "pb-20 md:pb-0" : ""}`}>{children}</main>
      <div className={isAuthScreen ? "hidden md:block" : undefined}>
        <EmpanelmentFooter />
      </div>
      <div className={isAuthScreen || isScannerScreen ? "hidden md:block" : undefined}>
        <EmpanelmentSupportWidget />
      </div>

      {/* Apple-Style Mobile Bottom App Bar for Public Vendor Hub */}
      {showBottomBar && (
        <nav
          aria-label="Vendor Mobile Navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] print:hidden"
        >
          {publicBottomTabs.map((item) => {
            const active = item.exact
              ? normalizedPathname === item.href
              : normalizedPathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={toHref(item.href)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[44px] rounded-xl text-[10px] font-bold transition-all active:scale-95 ${
                  active
                    ? "text-[#dc2626] bg-red-50/90"
                    : item.primary
                    ? "text-[#dc2626]/90 hover:bg-red-50/50"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "stroke-[2.4]" : "stroke-[2]"}`} />
                <span className="truncate max-w-[58px]">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
