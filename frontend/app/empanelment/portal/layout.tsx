"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileCheck2,
  QrCode,
  FolderOpen,
  Building2,
  Clock,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Award,
  ChevronRight,
  ExternalLink,
  User,
  AlertCircle,
  LifeBuoy,
  Languages,
  Download,
} from "lucide-react";
import {
  PortalLang,
  VendorPortalContext,
  VendorPortalUser,
  clearPortalCache,
  getPortalCache,
  setPortalCache,
  vendorFetch,
} from "./context";
import { useVendorHrefResolver } from "@/lib/vendorRoutes";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function VendorPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { toHref } = useVendorHrefResolver();
  const normalizedPathname = pathname?.startsWith("/empanelment")
    ? pathname
    : `/empanelment${pathname === "/" ? "" : pathname}`;
  const router = useRouter();

  const [vendor, setVendor] = useState<VendorPortalUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gatePassEnabled, setGatePassEnabled] = useState(false);
  const [lang, setLangState] = useState<PortalLang>("en");
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("hipro_vendor_lang");
    if (saved === "hi" || saved === "en") {
      setLangState(saved);
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || "";
    setIsIos(/iPhone|iPad|iPod/i.test(ua) && !(window as any).MSStream);

    const existing = (window as any).__hiproDeferredInstallPrompt as BeforeInstallPromptEvent | undefined;
    if (existing) setDeferredPrompt(existing);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__hiproDeferredInstallPrompt = e;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onReady = () => {
      const p = (window as any).__hiproDeferredInstallPrompt as BeforeInstallPromptEvent | undefined;
      if (p) setDeferredPrompt(p);
    };
    const onInstalled = () => {
      (window as any).__hiproDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstallTip(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("hipro-pwa-prompt-ready", onReady);
    window.addEventListener("hipro-pwa-installed", onInstalled);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("hipro-pwa-prompt-ready", onReady);
      window.removeEventListener("hipro-pwa-installed", onInstalled);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    const promptEvent =
      deferredPrompt ||
      ((window as any).__hiproDeferredInstallPrompt as BeforeInstallPromptEvent | undefined);
    if (!promptEvent) {
      setShowInstallTip((prev) => !prev);
      return;
    }
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        (window as any).__hiproDeferredInstallPrompt = null;
        setDeferredPrompt(null);
        setIsStandalone(true);
        setMobileMenuOpen(false);
      }
    } catch (_e) {
      setShowInstallTip(true);
    }
  };

  const setLang = (next: PortalLang) => {
    setLangState(next);
    try {
      localStorage.setItem("hipro_vendor_lang", next);
    } catch (_e) {}
  };

  const t = (en: string, hi: string) => (lang === "hi" ? hi : en);

  const fetchVendorProfile = async () => {
    try {
      const res = await vendorFetch("/api/vendor/auth/me", {
        cache: "no-store",
      });

      if (!res.ok) {
        if (res.status === 401) {
          clearPortalCache();
          router.replace(toHref(`/empanelment/login?redirect=${encodeURIComponent(pathname || "/empanelment/portal")}`));
          return;
        }
        throw new Error("Failed to load profile");
      }

      const json = await res.json();
      if (json.success && json.data) {
        setVendor(json.data);
        setPortalCache("auth_me", json.data);
      }
    } catch (_err) {
      // In case of network glitch or unauthorized
      if (!getPortalCache("auth_me")) {
        router.replace(toHref(`/empanelment/login?redirect=${encodeURIComponent(pathname || "/empanelment/portal")}`));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cachedVendor = getPortalCache<VendorPortalUser>("auth_me");
    if (cachedVendor) {
      setVendor(cachedVendor);
      setLoading(false);
    }
    const cachedGatePass = getPortalCache<boolean>("gate_pass_enabled");
    if (typeof cachedGatePass === "boolean") {
      setGatePassEnabled(cachedGatePass);
    }
    fetchVendorProfile();
    fetch("/api/empanelment/content", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const enabled = Boolean(j?.content?.gatePassEnabled);
        setGatePassEnabled(enabled);
        setPortalCache("gate_pass_enabled", enabled);
      })
      .catch(() => {});
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    clearPortalCache();
    try {
      await vendorFetch("/api/vendor/auth/logout", {
        method: "POST",
      });
      localStorage.removeItem("vendor_token");
      localStorage.removeItem("vendor_account");
      localStorage.removeItem("hipro_vendor_token");
    } catch (_e) {}
    router.replace(toHref("/empanelment/login"));
  };

  const navItems = [
    {
      href: "/empanelment/portal",
      label: t("Dashboard", "डैशबोर्ड"),
      icon: LayoutDashboard,
      exact: true,
    },
    {
      href: "/empanelment/portal/tenders",
      label: t("Live Tenders & Bids", "लाइव टेंडर और बोलियां"),
      icon: FileCheck2,
    },
    ...(gatePassEnabled
      ? [
          {
            href: "/empanelment/portal/gate-pass",
            label: t("Daily Site Gate Pass", "दैनिक साइट गेट पास"),
            icon: QrCode,
          },
        ]
      : []),
    {
      href: "/empanelment/portal/documents",
      label: t("Document Vault", "दस्तावेज़ वॉल्ट"),
      icon: FolderOpen,
    },
    {
      href: "/empanelment/portal/profile",
      label: t("Company Profile", "प्रोफ़ाइल / कंपनी विवरण"),
      icon: Building2,
    },
    {
      href: "/empanelment/portal/activity",
      label: t("Audit Timeline", "गतिविधि इतिहास"),
      icon: Clock,
    },
    {
      href: "/empanelment/portal/support",
      label: t("Help & Support", "सहायता और सपोर्ट"),
      icon: LifeBuoy,
    },
  ];

  const mobileBottomItems = gatePassEnabled
    ? [
        { href: "/empanelment/portal", label: t("Home", "होम"), icon: LayoutDashboard, exact: true },
        { href: "/empanelment/portal/tenders", label: t("Tenders", "टेंडर"), icon: FileCheck2 },
        { href: "/empanelment/portal/gate-pass", label: t("Pass", "पास"), icon: QrCode },
        { href: "/empanelment/portal/documents", label: t("Docs", "दस्तावेज़"), icon: FolderOpen },
        { href: "/empanelment/portal/profile", label: t("Profile", "प्रोफ़ाइल"), icon: Building2 },
      ]
    : [
        { href: "/empanelment/portal", label: t("Home", "होम"), icon: LayoutDashboard, exact: true },
        { href: "/empanelment/portal/tenders", label: t("Tenders", "टेंडर"), icon: FileCheck2 },
        { href: "/empanelment/portal/documents", label: t("Docs", "दस्तावेज़"), icon: FolderOpen },
        { href: "/empanelment/portal/support", label: t("Help", "सहायता"), icon: LifeBuoy },
        { href: "/empanelment/portal/profile", label: t("Profile", "प्रोफ़ाइल"), icon: Building2 },
      ];

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-red-200 border-t-[#dc2626] rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            {t("Loading Vendor Portal...", "वेंडर पोर्टल लोड हो रहा है...")}
          </p>
        </div>
      </div>
    );
  }

  const app = vendor?.application;
  const isDocsRequested = app?.status === "DOCS_REQUESTED";
  const displayInitials = (app?.companyName || app?.contactName || vendor?.email || "VN")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <VendorPortalContext.Provider
      value={{
        vendor,
        loading,
        lang,
        setLang,
        t,
        refreshVendor: fetchVendorProfile,
        logout: handleLogout,
      }}
    >
      <div className="min-h-dvh bg-slate-50 flex flex-col md:flex-row antialiased selection:bg-red-100 selection:text-red-900">
        {/* ============================================================== */}
        {/* APPLE-STYLE MOBILE HEADER (360px - 768px) */}
        {/* ============================================================== */}
        <header className="md:hidden sticky top-0 z-40 h-14 bg-white/85 backdrop-blur-xl border-b border-slate-200/80 px-3.5 flex items-center justify-between gap-2 shadow-[0_1px_12px_rgba(15,23,42,0.03)]">
          <Link href={toHref("/empanelment/portal")} className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#dc2626] flex items-center justify-center text-white shadow-xs shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-black text-sm text-slate-950 tracking-tight leading-none truncate">
                HiPRO <span className="text-[#dc2626]">VENDOR</span>
              </span>
              <span className="text-[10px] text-slate-500 truncate max-w-[140px] sm:max-w-[200px] mt-0.5 font-medium">
                {app?.companyName || vendor?.email}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="h-8 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-700 hover:bg-slate-100 flex items-center gap-1 transition-colors cursor-pointer"
              title="Switch Language / भाषा बदलें"
            >
              <Languages className="w-3 h-3 text-[#dc2626]" />
              <span>{lang === "en" ? "हिं" : "EN"}</span>
            </button>

            <Link
              href={toHref("/empanelment/portal/profile")}
              aria-label="Open Vendor Profile"
              title={app?.contactName || app?.companyName || "Profile"}
              className="relative w-9 h-9 rounded-full bg-red-50 border border-slate-200 flex items-center justify-center overflow-hidden shadow-2xs shrink-0 active:scale-95 transition-transform"
            >
              {app?.passportPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={app.passportPhotoUrl}
                  alt="Vendor Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] font-black text-[#dc2626]">{displayInitials}</span>
              )}
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                  app?.status === "APPROVED"
                    ? "bg-emerald-500"
                    : isDocsRequested
                    ? "bg-purple-500"
                    : "bg-amber-500"
                }`}
              />
            </Link>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 border border-slate-200/80 bg-white transition-colors"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-4.5 h-4.5" /> : <Menu className="w-4.5 h-4.5" />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Drawer Overlay */}
        {mobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="fixed inset-y-0 right-0 w-72 max-w-[82vw] bg-white shadow-2xl p-5 flex flex-col justify-between overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-6 h-6 text-[#dc2626]" />
                    <span className="font-black text-base tracking-tight text-slate-950">
                      HiPRO <span className="text-[#dc2626]">VENDOR</span>
                    </span>
                  </div>
                  <button
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Company Mini Card */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <p className="font-bold text-xs text-slate-900 truncate">
                    {app?.companyName || "Vendor Account"}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">
                    {app?.trackingId || vendor?.email}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200 text-slate-700">
                      {app?.tier?.replace("_", " ") || "CLASS C"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-[#dc2626] truncate max-w-[120px]">
                      {app?.category || "General"}
                    </span>
                  </div>
                </div>

                {/* Mobile Links */}
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const active = item.exact
                      ? normalizedPathname === item.href
                      : normalizedPathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={toHref(item.href)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                          active
                            ? "bg-[#dc2626] text-white shadow-xs"
                            : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </div>
                        {item.href === "/empanelment/portal/documents" && isDocsRequested && (
                          <span className="w-2 h-2 rounded-full bg-amber-300 animate-ping" />
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                {!isStandalone && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={handleInstallApp}
                      className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-colors shadow-xs"
                    >
                      <Download className="w-4 h-4 text-amber-400" />
                      <span>{t("Install Vendor App", "वेंडर ऐप इंस्टॉल करें")}</span>
                    </button>
                    {showInstallTip && !deferredPrompt && (
                      <p className="text-[10px] text-slate-600 bg-slate-100 rounded-lg px-2.5 py-2 leading-relaxed">
                        {isIos
                          ? t('Tap Share ↑ below and choose "Add to Home Screen".', 'नीचे Share ↑ दबाएं और "Add to Home Screen" चुनें।')
                          : t('Open browser menu (⋮) and tap "Install app" / "Add to Home screen".', 'ब्राउज़र मेनू (⋮) खोलें और "Install app" चुनें।')}
                      </p>
                    )}
                  </div>
                )}
                <Link
                  href={toHref("/empanelment")}
                  className="flex items-center justify-between px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <span>{t("Empanelment Homepage", "पब्लिक वेबसाइट")}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-xs font-bold transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t("Sign Out", "लॉग आउट")}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* DESKTOP SIDEBAR (768px+) */}
        {/* ============================================================== */}
        <aside className="hidden md:flex flex-col justify-between w-64 lg:w-72 bg-white border-r border-slate-200/90 h-dvh sticky top-0 shrink-0 p-5 z-20">
          <div className="space-y-6">
            {/* Brand Logo */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 gap-2">
              <Link href={toHref("/empanelment/portal")} className="flex items-center gap-2.5 group min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#dc2626] flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-black text-sm lg:text-base text-slate-950 tracking-tight leading-tight">
                    HiPRO <span className="text-[#dc2626]">VENDOR</span>
                  </span>
                  <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold truncate">
                    {t("Vendor Partner System", "वेंडर पार्टनर सिस्टम")}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "hi" : "en")}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-700 hover:bg-slate-100 flex items-center gap-1 shrink-0 transition-colors"
                title="Switch Language / भाषा बदलें"
              >
                <Languages className="w-3 h-3 text-[#dc2626]" />
                <span>{lang === "en" ? "हिं" : "EN"}</span>
              </button>
            </div>

            {/* Light Apple Vendor Company Card */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-red-50/70 via-white to-slate-50 border border-slate-200/90 text-slate-900 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] text-[#dc2626] font-black uppercase tracking-wider truncate max-w-[130px]">
                  {app?.trackingId || "VENDOR"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                    app?.status === "APPROVED"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : app?.status === "DOCS_REQUESTED"
                      ? "bg-purple-50 text-purple-700 border-purple-200 animate-pulse"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {app?.status || "ACTIVE"}
                </span>
              </div>
              <p className="font-bold text-xs text-slate-950 line-clamp-1">
                {app?.companyName || "Vendor Enterprise"}
              </p>
              <div className="pt-1.5 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-200/70">
                <span className="font-medium truncate max-w-[105px]">{app?.category || "Contractor"}</span>
                <span className="font-bold text-amber-700">{app?.tier?.replace("_", " ") || "CLASS C"}</span>
              </div>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = item.exact
                  ? normalizedPathname === item.href
                  : normalizedPathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={toHref(item.href)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                      active
                        ? "bg-[#dc2626] text-white shadow-xs shadow-red-600/20 translate-x-1"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </div>
                    {item.href === "/empanelment/portal/documents" && isDocsRequested && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-slate-950">
                        Action
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Desktop Footer Actions */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            {!isStandalone && (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition-colors shadow-xs"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>{t("Install Vendor App", "वेंडर ऐप इंस्टॉल करें")}</span>
                </button>
                {showInstallTip && !deferredPrompt && (
                  <p className="text-[10px] text-slate-600 bg-slate-100 rounded-lg px-2.5 py-2 leading-relaxed">
                    {t('Use browser menu (⋮) → "Install HiPRO Vendor" to install.', 'ब्राउज़र मेनू (⋮) → "Install HiPRO Vendor" से इंस्टॉल करें।')}
                  </p>
                )}
              </div>
            )}
            <Link
              href={toHref("/empanelment")}
              target="_blank"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <span>{t("Empanelment Public Site", "पब्लिक वेबसाइट")}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-600 text-xs font-bold transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{t("Sign Out", "लॉग आउट")}</span>
            </button>
          </div>
        </aside>

        {/* ============================================================== */}
        {/* MAIN CONTENT AREA */}
        {/* ============================================================== */}
        <main className="flex-1 min-w-0 flex flex-col overflow-y-auto">
          {/* Action Banner if Documents are Requested */}
          {isDocsRequested && (
            <div className="bg-purple-600 text-white px-4 py-2.5 sm:px-6 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs shadow-sm">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 animate-bounce" />
                <span className="font-bold">
                  {t(
                    "Action Required: Document Revision Requested by HiPRO Review Team.",
                    "ध्यान दें: HiPRO टीम ने आपके दस्तावेज़ दोबारा अपलोड करने को कहा है।"
                  )}
                </span>
              </div>
              <Link
                href={toHref("/empanelment/portal/documents")}
                className="px-3 py-1 bg-white text-purple-900 rounded-lg font-bold text-[11px] hover:bg-purple-50 transition-colors shrink-0 shadow-2xs"
              >
                {t("Upload Docs →", "दस्तावेज़ अपलोड करें →")}
              </Link>
            </div>
          )}

          <div className="p-3.5 sm:p-6 lg:p-8 pb-28 md:pb-8 max-w-7xl w-full mx-auto space-y-5 sm:space-y-6">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-slate-200/80 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
          {mobileBottomItems.map((item) => {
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
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "stroke-[2.4]" : "stroke-[2]"}`} />
                <span className="truncate max-w-[60px]">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </VendorPortalContext.Provider>
  );
}
