"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert, PowerOff, Settings, ArrowLeft } from "lucide-react";

interface PortalControlsState {
  hipro?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
  hbs?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
  vendor?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
}

const HIPRO_ADMIN_PREFIXES = [
  "/admin/hipro",
  "/admin/projects",
  "/admin/services",
  "/admin/quotes",
  "/admin/contacts",
  "/admin/applications",
  "/admin/blogs",
  "/admin/hero",
  "/admin/about",
  "/admin/contact-page",
  "/admin/cost-estimator",
  "/admin/image-showcase",
  "/admin/projects-hero",
  "/admin/blogs-hero",
  "/admin/jobs",
  "/admin/cta-management",
  "/admin/navigation",
  "/admin/testimonials",
  "/admin/team",
  "/admin/newsletter",
  "/admin/leads",
  "/admin/stats",
  "/admin/settings",
];

export default function AdminAccessWrapper({ user, children }: { user: any, children: React.ReactNode }) {
  const pathname = usePathname();
  const [portalControls, setPortalControls] = useState<PortalControlsState | null>(null);

  const fetchPortalControls = useCallback(async (force = false) => {
    try {
      if (!force && typeof window !== "undefined") {
        const cachedRaw = sessionStorage.getItem("hp_portal_controls_v1");
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed?.ts && Date.now() - parsed.ts < 60000 && parsed.data) {
            setPortalControls(parsed.data);
            return;
          }
        }
      }
      const res = await fetch("/api/settings/hq/public", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data?.portalControls) {
        setPortalControls(json.data.portalControls);
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "hp_portal_controls_v1",
            JSON.stringify({ ts: Date.now(), data: json.data.portalControls })
          );
        }
      }
    } catch {
      // Fail open on transient network error
    }
  }, []);

  useEffect(() => {
    fetchPortalControls(false);
    const onUpdated = () => fetchPortalControls(true);
    window.addEventListener("portal-controls-updated", onUpdated);
    return () => window.removeEventListener("portal-controls-updated", onUpdated);
  }, [fetchPortalControls]);

  useEffect(() => {
    // Prevent browser from restoring scrolled-down position on refresh
    if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    // Lock outer browser window scroll so admin header and sidebar never scroll off-screen
    window.scrollTo(0, 0);
    const origBodyOverflow = document.body.style.overflow;
    const origHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    // Reset main viewport scroll to top
    const mainViewport = document.getElementById("admin-main-viewport");
    if (mainViewport) {
      mainViewport.scrollTop = 0;
    }

    // Guard: ensure admin content column and root viewport holding AdminHeader can NEVER be scrolled off
    const contentCol = document.getElementById("admin-content-column");
    const rootViewport = document.querySelector(".admin-root-viewport") as HTMLElement | null;

    const guardScroll = () => {
      if (contentCol) {
        if (contentCol.scrollTop !== 0) contentCol.scrollTop = 0;
        if (contentCol.scrollLeft !== 0) contentCol.scrollLeft = 0;
      }
      if (rootViewport) {
        if (rootViewport.scrollTop !== 0) rootViewport.scrollTop = 0;
        if (rootViewport.scrollLeft !== 0) rootViewport.scrollLeft = 0;
      }
    };

    if (contentCol) {
      contentCol.addEventListener("scroll", guardScroll, { passive: true });
    }
    if (rootViewport) {
      rootViewport.addEventListener("scroll", guardScroll, { passive: true });
    }

    return () => {
      document.body.style.overflow = origBodyOverflow;
      document.documentElement.style.overflow = origHtmlOverflow;
      if (contentCol) {
        contentCol.removeEventListener("scroll", guardScroll);
      }
      if (rootViewport) {
        rootViewport.removeEventListener("scroll", guardScroll);
      }
    };
  }, []);

  useEffect(() => {
    // 1. Reset window and body scroll
    window.scrollTo(0, 0);
    if (document.body.scrollTop !== 0) document.body.scrollTop = 0;
    if (document.documentElement.scrollTop !== 0) document.documentElement.scrollTop = 0;

    // 2. Lock root viewport & content column scrollTop to 0 so header is never scrolled away
    const rootViewport = document.querySelector(".admin-root-viewport") as HTMLElement | null;
    if (rootViewport) {
      if (rootViewport.scrollTop !== 0) rootViewport.scrollTop = 0;
      if (rootViewport.scrollLeft !== 0) rootViewport.scrollLeft = 0;
    }
    const contentCol = document.getElementById("admin-content-column");
    if (contentCol) {
      if (contentCol.scrollTop !== 0) contentCol.scrollTop = 0;
      if (contentCol.scrollLeft !== 0) contentCol.scrollLeft = 0;
    }

    // 3. Reset main viewport scroll to top cleanly on route/portal switch
    const mainViewport = document.getElementById("admin-main-viewport") || document.querySelector("main");
    if (mainViewport) {
      mainViewport.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname]);
  
  const pausedPortal = (() => {
    if (!portalControls) return null;
    if (pathname?.startsWith("/admin/empanelment") && portalControls.vendor?.adminEnabled === false) {
      return { name: "Vendor Empanelment & Procurement", key: "vendor" };
    }
    if (pathname?.startsWith("/admin/hbs") && portalControls.hbs?.adminEnabled === false) {
      return { name: "Hind Building Solutions (HBS)", key: "hbs" };
    }
    const isHiproRoute = HIPRO_ADMIN_PREFIXES.some(
      (prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`)
    );
    if (isHiproRoute && portalControls.hipro?.adminEnabled === false) {
      return { name: "HiPRO Corporate Web", key: "hipro" };
    }
    return null;
  })();

  if (pausedPortal) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <div className="max-w-md w-full rounded-3xl bg-white border border-amber-200 shadow-lg p-8 space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <PowerOff className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 font-mono">
              Admin Console Paused
            </span>
            <h2 className="text-xl font-black text-slate-900">{pausedPortal.name} Admin is OFF</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              This portal&apos;s admin console has been turned off from Master HQ Controls.
              {user?.role === "admin"
                ? " You can re-enable it anytime from Master Cockpit or Master HQ Settings."
                : " Please contact your Master Administrator to re-enable access."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Master Cockpit</span>
            </Link>
            {user?.role === "admin" && (
              <Link
                href="/admin/hq-settings"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Master HQ Controls</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (user?.role === "admin") {
    return <>{children}</>;
  }

  let userPermissions: string[] = [];
  if (Array.isArray(user?.permissions)) {
    userPermissions = user.permissions;
  } else if (typeof user?.permissions === "string") {
    try {
      userPermissions = JSON.parse(user.permissions);
    } catch (e) {
      userPermissions = [];
    }
  }

  const segments = pathname.split("/");
  const sectionKey = segments[2] || "dashboard";
  const subKey = segments[2] === "hbs" && segments[3] ? `hbs-${segments[3]}` : null;
  const empanelmentSubKey = segments[2] === "empanelment" && segments[3] ? `empanelment-${segments[3]}` : null;

  const workSubKey = segments[2] === "work" ? (segments[3] || "overview") : null;

  const hasWorkSubAccess =
    ((workSubKey === "crm" || workSubKey === "quotations") &&
      ["crm", "leads", "quotes", "contacts", "marketing-ops"].some((p) =>
        userPermissions.includes(p)
      )) ||
    ((workSubKey === "erp" || workSubKey === "inventory") &&
      ["erp", "freshinbasket", "snaptech"].some((p) => userPermissions.includes(p))) ||
    (["finance", "vendors"].includes(workSubKey || "") && userPermissions.includes("erp")) ||
    (workSubKey === "cashbook" &&
      (userPermissions.includes("cashbook") || userPermissions.includes("erp"))) ||
    (workSubKey === "payroll" && userPermissions.includes("erm")) ||
    (workSubKey === "documents" &&
      (userPermissions.includes("erm") || userPermissions.includes("erm-docs"))) ||
    (workSubKey === "office-entry" && userPermissions.includes("office-entry")) ||
    ([
      "overview",
      "projects",
      "tasks",
      "requests",
      "sop",
      "field",
      "attendance",
      "notices",
      "organization",
      "reports",
      "automations",
    ].includes(workSubKey || "") &&
      (userPermissions.includes("work-manage") || userPermissions.includes("work")));

  const hasAccess =
    sectionKey === "dashboard" ||
    (sectionKey === "work" && hasWorkSubAccess) ||
    (sectionKey === "snaptech" && userPermissions.includes("snaptech")) ||
    (sectionKey === "qr-hub" && (userPermissions.includes("qr-hub") || userPermissions.includes("hq-settings"))) ||
    (sectionKey === "settings" && (userPermissions.includes("settings") || userPermissions.includes("hq-settings"))) ||
    (sectionKey === "hipro" && (
      userPermissions.includes("hipro") ||
      userPermissions.some((p) =>
        ["hero", "about", "projects", "services", "quotes", "cost-estimator", "contacts", "blogs", "testimonials", "team", "applications", "newsletter", "stats", "image-showcase", "navigation", "settings"].includes(p)
      )
    )) ||
    (sectionKey === "hbs" && (
      userPermissions.includes("hbs") ||
      (subKey ? userPermissions.includes(subKey) || (subKey === "hbs-footer" && userPermissions.includes("hbs-settings")) : userPermissions.includes("hbs-overview") || userPermissions.some((p) => p.startsWith("hbs-")))
    )) ||
    (sectionKey === "empanelment" && (
      userPermissions.includes("empanelment") ||
      (empanelmentSubKey ? userPermissions.includes(empanelmentSubKey) : userPermissions.includes("empanelment-overview") || userPermissions.some((p) => p.startsWith("empanelment-")))
    )) ||
    userPermissions.includes(sectionKey) ||
    (sectionKey === "projects-hero" && (
      userPermissions.includes("projects-hero") ||
      userPermissions.includes("projects") ||
      userPermissions.includes("hero")
    )) ||
    (sectionKey === "blogs-hero" && (
      userPermissions.includes("blogs-hero") ||
      userPermissions.includes("blogs") ||
      userPermissions.includes("hero")
    )) ||
    (sectionKey === "jobs" && (
      userPermissions.includes("jobs") ||
      userPermissions.includes("applications")
    )) ||
    (sectionKey === "cost-estimator" && (
      userPermissions.includes("cost-estimator")
    )) ||
    (sectionKey === "leads" && userPermissions.includes("leads")) ||
    (sectionKey === "automail" && userPermissions.includes("automail"));

  if (!hasAccess) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <ShieldAlert className="w-16 h-16 text-slate-300 mb-4" />
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Access Denied</h2>
        <p className="text-slate-500 max-w-md">
          You do not have permission to view or manage the {sectionKey} section. 
          Please contact your administrator if you believe this is an error.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
