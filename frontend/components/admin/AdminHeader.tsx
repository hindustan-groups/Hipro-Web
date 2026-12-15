"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  PanelLeft,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Building2,
  Flame,
  CheckCircle2,
  Clock,
  X,
  Mail,
  Briefcase,
  Inbox,
  ChevronRight,
  ChevronDown,
  Settings,
  LayoutDashboard,
  Users,
} from "lucide-react";
import AdminSpotlightModal from "@/components/admin/AdminSpotlightModal";
import PortalSwitcherDropdown from "@/components/admin/PortalSwitcherDropdown";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";
import WorkNotificationBell from "@/components/work/WorkNotificationBell";

const titles: Record<string, string> = {
  "/admin":             "Company Headquarters",
  "/admin/hipro":       "HiPRO Corporate Web Studio",
  "/admin/security":    "Security & 2FA Vault",
  "/admin/backup":      "Database Backup Vault",
  "/admin/data-tools":  "Universal Data Import & Export",
  "/admin/api-keys":    "API Keys & Secrets Vault",
  "/admin/hq-settings": "Master HQ Settings",
  "/admin/stats":       "HiPRO · Homepage Counters CMS",
  "/admin/leads":       "Leads Hub",
  "/admin/automail":    "AutoMail Studio",
  "/admin/quotes":      "Quote Requests",
  "/admin/contacts":    "Contact Inquiries",
  "/admin/applications":"Job Applications",
  "/admin/newsletter":  "Newsletter Subscribers",
  "/admin/projects":    "Projects Portfolio",
  "/admin/projects-hero":"Projects Hero CMS",
  "/admin/services":    "Services Management",
  "/admin/blogs":       "Blog Articles",
  "/admin/blogs-hero":  "Blogs Hero CMS",
  "/admin/testimonials":"Client Reviews",
  "/admin/team":        "Team Members",
  "/admin/hero":        "Hero Section CMS",
  "/admin/about":       "About Page CMS",
  "/admin/contact-page":"Contact Page CMS",
  "/admin/cost-estimator": "Cost Estimator CMS",
  "/admin/image-showcase": "Image Showcase CMS",
  "/admin/jobs":        "Job Openings",
  "/admin/cta-management": "CTA Management",
  "/admin/navigation":  "Navigation Menus",
  "/admin/users":       "Users & Roles",
  "/admin/settings":    "Site Settings",
  "/admin/snaptech":    "SnapTech Digital Portal",
  "/admin/hbs":             "Hind Build Dashboard",
  "/admin/hbs/home":        "Hind Build · Homepage CMS",
  "/admin/hbs/about":       "Hind Build · About Page CMS",
  "/admin/hbs/why-choose-us":"Hind Build · Why Choose Us",
  "/admin/hbs/services":    "Hind Build · Services Catalog",
  "/admin/hbs/projects":    "Hind Build · Projects & Case Studies",
  "/admin/hbs/testimonials":"Hind Build · Testimonials",
  "/admin/hbs/leads":       "Hind Build · Leads & Quotes",
  "/admin/hbs/branding":    "Hind Build · Branding & Logos",
  "/admin/hbs/media":       "Hind Build · Media Library",
  "/admin/hbs/seo":         "Hind Build · SEO & Metadata",
  "/admin/hbs/settings":    "Hind Build · Settings",
  "/admin/empanelment":             "Vendor Empanelment",
  "/admin/empanelment/applications":"KYC Applications Pipeline",
  "/admin/empanelment/directory":   "Verified Partners Directory",
  "/admin/empanelment/categories":  "Trade Category Studio",
  "/admin/empanelment/tenders":     "Tenders & Bidding Radar",
  "/admin/empanelment/gate-passes": "Daily Site Gate Passes",
  "/admin/empanelment/work-orders": "Work Orders & Billing",
  "/admin/empanelment/content":     "Portal CMS & Content",
  "/admin/empanelment/tickets":     "Vendor Helpdesk & Tickets",
  "/admin/empanelment/settings":    "Empanelment Settings",
};

function formatRelativeTime(dateString: string): string {
  try {
    const diffMs = Date.now() - new Date(dateString).getTime();
    if (diffMs < 0) return "Just now";
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateString).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export default function AdminHeader({ user }: { user: any }) {
  const pathname = usePathname();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [serverUnreadCount, setServerUnreadCount] = useState(0);
  const [lastReadTimestamp, setLastReadTimestamp] = useState<number>(0);
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Restore client read-timestamp on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("hipro_admin_notif_read_until");
      if (stored) {
        setLastReadTimestamp(parseInt(stored, 10));
      }
    } catch {}
  }, []);

  // Fetch real-time notifications from PostgreSQL backend
  const fetchNotifications = React.useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/notifications", {
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.data) {
        setNotifications(json.data.notifications || []);
        setServerUnreadCount(json.data.unreadCount || 0);
      }
    } catch {
      // Quiet failover
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000); // 30s real-time poll
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleMarkAllRead = () => {
    const now = Date.now();
    setLastReadTimestamp(now);
    try {
      localStorage.setItem("hipro_admin_notif_read_until", now.toString());
    } catch {}
  };

  // Compute effective unread count based on server unread + client-acknowledged timestamp
  const effectiveUnreadCount = notifications.filter(
    (n) => n.isUnread && (lastReadTimestamp === 0 || new Date(n.createdAt).getTime() > lastReadTimestamp)
  ).length;

  // Global Ctrl + K / Cmd + K spotlight shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close notifications & profile popovers on click outside, Escape, or route change
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsNotifOpen(false);
        setIsProfileOpen(false);
      }
    };
    if (isNotifOpen || isProfileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleEsc);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isNotifOpen, isProfileOpen]);

  useEffect(() => {
    setIsNotifOpen(false);
    setIsProfileOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/admin-login";
  };

  const getTitle = () => {
    if (!pathname) return "Admin Panel";
    if (titles[pathname]) return titles[pathname];
    const match = Object.entries(titles).find(
      ([key]) => key !== "/admin" && pathname?.startsWith(key)
    );
    return match ? match[1] : "Admin Panel";
  };
  const title = getTitle();

  const isEmpanelment = pathname?.startsWith("/admin/empanelment");
  const isHbs = pathname?.startsWith("/admin/hbs");
  const isHipro =
    !isEmpanelment &&
    !isHbs &&
    (pathname?.startsWith("/admin/hipro") ||
      pathname === "/admin/projects" ||
      pathname?.startsWith("/admin/projects/") ||
      pathname === "/admin/services" ||
      pathname?.startsWith("/admin/services/") ||
      pathname === "/admin/quotes" ||
      pathname?.startsWith("/admin/quotes/") ||
      pathname === "/admin/contacts" ||
      pathname?.startsWith("/admin/contacts/") ||
      pathname === "/admin/applications" ||
      pathname?.startsWith("/admin/applications/") ||
      pathname === "/admin/blogs" ||
      pathname?.startsWith("/admin/blogs/") ||
      pathname === "/admin/hero" ||
      pathname === "/admin/about" ||
      pathname === "/admin/contact-page" ||
      pathname === "/admin/cost-estimator" ||
      pathname === "/admin/image-showcase" ||
      pathname === "/admin/projects-hero" ||
      pathname === "/admin/blogs-hero" ||
      pathname === "/admin/jobs" ||
      pathname === "/admin/cta-management" ||
      pathname === "/admin/navigation" ||
      pathname === "/admin/testimonials" ||
      pathname === "/admin/team" ||
      pathname === "/admin/newsletter" ||
      pathname === "/admin/leads" ||
      pathname === "/admin/stats" ||
      pathname === "/admin/settings");

  return (
    <header className="h-16 shrink-0 flex items-center justify-between px-3 sm:px-4 md:px-6 z-30 sticky top-0 relative">
      {/* Frosted background on child layer so header itself creates no CSS containing block for fixed descendants */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-white/85 backdrop-blur-2xl border-b border-slate-200/60 shadow-[0_2px_16px_rgba(15,23,42,0.02)]"
      />
      {/* ── Left: Sidebar Collapse Toggle & Page Title ── */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 pr-1.5 sm:pr-2">
        <button
          onClick={() => window.dispatchEvent(new Event("toggle-admin-sidebar"))}
          aria-label="Toggle Sidebar Navigation"
          title="Toggle Sidebar (Ctrl + B)"
          className="p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl transition-all focus:outline-none shrink-0 cursor-pointer shadow-2xs"
        >
          <PanelLeft className="w-4.5 h-4.5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pathname?.startsWith("/admin/hbs") ? "/hibuild-brand-logo.png" : "/logo.jpg"}
            alt="Brand Logo"
            className="h-7 w-auto object-contain md:hidden mix-blend-multiply shrink-0"
          />
          <h1 className="text-slate-900 font-bold text-sm md:text-lg tracking-tight truncate">
            {pathname?.startsWith("/admin/hbs") ? (
              <>
                <span className="md:hidden">Hind Build Admin</span>
                <span className="hidden md:inline">{title}</span>
              </>
            ) : pathname?.startsWith("/admin/empanelment") ? (
              <>
                <span className="md:hidden">Vendor Portal</span>
                <span className="hidden md:inline">{title}</span>
              </>
            ) : (
              title
            )}
          </h1>
        </div>

        {/* Portal Switcher Dropdown (Fast Ecosystem Access) */}
        <div className="hidden sm:block ml-2">
          <PortalSwitcherDropdown variant="header" />
        </div>
      </div>

      {/* ── Right: Live Status, Interactive Notification Center & Profile ── */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">
        {/* Live Operational Status Capsule */}
        {isHipro ? (
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-semibold border border-blue-200/80 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
            <span>HiPRO Civil Live</span>
          </div>
        ) : isHbs ? (
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 text-[11px] font-semibold border border-orange-200/80 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-600 animate-pulse" />
            <span>HBS Studio Live</span>
          </div>
        ) : isEmpanelment ? (
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold border border-amber-200/80 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            <span>Procurement Hub</span>
          </div>
        ) : (
          <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-[11px] font-semibold border border-emerald-500/20 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Holding HQ Online</span>
          </div>
        )}

        {/* Install HQ App (Desktop Header; Mobile has Install HQ App in Sidebar) */}
        <div className="hidden sm:block">
          <PwaInstallButton label="Install HQ App" compact />
        </div>

        {/* WorkSphere Notifications (Tasks, Requests, Docs, CRM) */}
        <WorkNotificationBell portal="admin" />

        {/* ── Interactive Notification Center Popover ── */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              setIsProfileOpen(false);
              setIsNotifOpen((prev) => !prev);
            }}
            aria-label="View notifications"
            className="relative w-9 h-9 rounded-xl bg-white/80 hover:bg-white border border-slate-200/70 flex items-center justify-center hover:text-slate-900 transition-all text-slate-500 shadow-2xs cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {effectiveUnreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-600 rounded-full ring-2 ring-white animate-pulse" />
            )}
          </button>

          {/* Apple Frosted Notification Center Dropdown */}
          {isNotifOpen && (
            <div className="fixed inset-x-3 top-16 sm:inset-auto sm:absolute sm:right-0 sm:top-11 sm:w-96 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-2xl shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono">
                    HQ Notifications
                  </p>
                  {effectiveUnreadCount > 0 ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {effectiveUnreadCount} new
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      All caught up
                    </span>
                  )}
                </div>
                {effectiveUnreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto mt-2">
                {notifications.length === 0 ? (
                  <div className="py-8 px-4 text-center space-y-2">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    </div>
                    <p className="text-xs font-bold text-slate-800">All Caught Up</p>
                    <p className="text-[11px] text-slate-500 max-w-[220px] mx-auto">
                      No pending inquiries, quotes, or contractor applications across group portals.
                    </p>
                  </div>
                ) : (
                  notifications.map((notif: any) => {
                    const isItemUnread =
                      notif.isUnread &&
                      (lastReadTimestamp === 0 || new Date(notif.createdAt).getTime() > lastReadTimestamp);

                    const getIcon = () => {
                      switch (notif.type) {
                        case "quote":
                          return (
                            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4" />
                            </div>
                          );
                        case "hbs_lead":
                          return (
                            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                              <Flame className="w-4 h-4" />
                            </div>
                          );
                        case "vendor_app":
                          return (
                            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                          );
                        case "job_app":
                          return (
                            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                              <Briefcase className="w-4 h-4" />
                            </div>
                          );
                        default:
                          return (
                            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                              <Mail className="w-4 h-4" />
                            </div>
                          );
                      }
                    };

                    return (
                      <Link
                        key={notif.id}
                        href={notif.href || "/admin"}
                        onClick={() => setIsNotifOpen(false)}
                        className={`p-2.5 rounded-xl hover:bg-slate-50 flex items-start gap-3 transition-colors block ${
                          isItemUnread ? "bg-blue-50/30" : ""
                        }`}
                      >
                        {getIcon()}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p
                              className={`text-xs truncate ${
                                isItemUnread ? "font-bold text-slate-900" : "font-medium text-slate-700"
                              }`}
                            >
                              {notif.title}
                            </p>
                            {isItemUnread && (
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                            {notif.subtitle}
                          </p>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {formatRelativeTime(notif.createdAt)} · {notif.portal}
                          </span>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>

              <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <Link
                  href="/admin"
                  onClick={() => setIsNotifOpen(false)}
                  className="text-blue-600 hover:text-blue-800 font-semibold font-mono flex items-center gap-0.5"
                >
                  <span>Activity Log</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
                <button
                  onClick={() => setIsNotifOpen(false)}
                  className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Logout Apple Glass Pill (Desktop; Mobile has Sign Out in Sidebar) */}
        <button
          onClick={handleLogout}
          title="Logout"
          className="hidden sm:flex relative w-9 h-9 rounded-xl bg-white/80 hover:bg-red-50 border border-slate-200/70 hover:border-red-200 items-center justify-center hover:text-red-600 transition-all text-slate-500 shadow-2xs cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>

        {/* Profile Pill & Clickable Account Popover */}
        <div className="relative pl-2 border-l border-slate-200/60" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setIsNotifOpen(false);
              setIsProfileOpen((prev) => !prev);
            }}
            aria-haspopup="true"
            aria-expanded={isProfileOpen}
            aria-label="Open account menu"
            title="Account & HQ Controls"
            className={`flex items-center gap-2 p-1 pr-1.5 rounded-xl transition-all cursor-pointer focus:outline-none ${
              isProfileOpen ? "bg-slate-100 ring-2 ring-slate-200" : "hover:bg-slate-100/80"
            }`}
          >
            {isHipro ? (
              <>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0F2C59] to-blue-700 text-white flex items-center justify-center font-bold text-xs uppercase tracking-wider shadow-xs ring-1 ring-blue-900/20 shrink-0">
                  H
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-slate-900 leading-tight">HiPRO Admin</p>
                  <p className="text-[10px] font-semibold text-blue-700 uppercase tracking-widest font-mono">CIVIL PORTAL</p>
                </div>
              </>
            ) : isHbs ? (
              <>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-600 text-white flex items-center justify-center font-bold text-xs uppercase tracking-wider shadow-xs ring-1 ring-orange-900/20 shrink-0">
                  B
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-slate-900 leading-tight">Hind Build</p>
                  <p className="text-[10px] font-semibold text-orange-700 uppercase tracking-widest font-mono">WATERPROOFING</p>
                </div>
              </>
            ) : isEmpanelment ? (
              <>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-600 to-amber-800 text-white flex items-center justify-center font-bold text-xs uppercase tracking-wider shadow-xs ring-1 ring-amber-900/20 shrink-0">
                  V
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-slate-900 leading-tight">Vendor Desk</p>
                  <p className="text-[10px] font-semibold text-amber-700 uppercase tracking-widest font-mono">PROCUREMENT</p>
                </div>
              </>
            ) : (
              <>
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-slate-900 to-indigo-950 text-white flex items-center justify-center font-bold text-xs uppercase tracking-wider shadow-xs ring-1 ring-black/5 shrink-0">
                  M
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-bold text-slate-900 leading-tight">Master Admin</p>
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest font-mono">HOLDING HQ</p>
                </div>
              </>
            )}
            <ChevronDown
              className={`hidden sm:block w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                isProfileOpen ? "rotate-180 text-slate-700" : ""
              }`}
            />
          </button>

          {isProfileOpen && (
            <div className="fixed inset-x-3 top-16 sm:inset-auto sm:absolute sm:right-0 sm:top-12 sm:w-72 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Identity Summary */}
              <div className="px-3 py-2.5 mb-1.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-slate-900 to-indigo-950 text-white flex items-center justify-center font-black text-xs uppercase shrink-0 shadow-xs">
                  {user?.photoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={user.photoUrl} alt={user?.name || "Admin"} className="w-full h-full object-cover rounded-xl" />
                  ) : (
                    user?.name?.charAt(0) || "M"
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-slate-900 truncate">
                    {user?.name || "Master Admin"}
                  </p>
                  {user?.email && (
                    <p className="text-[10px] font-mono text-slate-500 truncate">{user.email}</p>
                  )}
                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold uppercase font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    {user?.role === "admin" ? "Master Admin · HQ" : "WorkSphere Staff"}
                  </span>
                </div>
              </div>

              {/* Quick Navigation Actions */}
              <div className="space-y-0.5 text-xs">
                <Link
                  href="/admin"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 font-semibold transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LayoutDashboard className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate">Master Admin Cockpit</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>

                <Link
                  href="/admin/security"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 font-semibold transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">Security &amp; 2FA Vault</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>

                <Link
                  href="/admin/hq-settings"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 font-semibold transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Settings className="w-4 h-4 text-slate-600 shrink-0" />
                    <span className="truncate">HQ Settings</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>

                {user?.role === "admin" && (
                  <Link
                    href="/admin/users"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 font-semibold transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Users className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="truncate">Staff &amp; Roles (RBAC)</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                )}
              </div>

              {/* Install App & Sign Out */}
              <div className="mt-1.5 pt-1.5 border-t border-slate-100 space-y-1.5">
                <PwaInstallButton label="Install HQ App" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AdminSpotlightModal
        isOpen={isSpotlightOpen}
        onClose={() => setIsSpotlightOpen(false)}
      />
    </header>
  );
}
