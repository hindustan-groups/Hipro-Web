"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ListTodo,
  FolderKanban,
  MapPin,
  LogOut,
  Menu,
  X,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  TrendingUp,
  FileText,
  Package,
  Wallet,
  IndianRupee,
  FileCheck2,
  UserCircle2,
  HelpCircle,
  ShieldAlert,
  Users,
} from "lucide-react";
import WorkNotificationBell from "@/components/work/WorkNotificationBell";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";
import {
  getGrantedModulesForStaff,
  parseUserPermissions,
} from "@/lib/grantedModules";

const STAFF_NAV: Array<{
  href: string;
  label: string;
  shortLabel?: string;
  icon: any;
  permKey?: string;
  group: "Daily Work" | "Operations & CRM" | "HR & Money";
}> = [
  { href: "/staff", label: "My Dashboard", shortLabel: "Home", icon: LayoutDashboard, group: "Daily Work" },
  { href: "/staff/tasks", label: "My Tasks", shortLabel: "Tasks", icon: ListTodo, permKey: "staff-tasks", group: "Daily Work" },
  { href: "/staff/sop", label: "Daily SOP", shortLabel: "SOP", icon: ClipboardCheck, permKey: "staff-sop", group: "Daily Work" },
  { href: "/staff/attendance", label: "Attendance & Calendar", shortLabel: "Attend", icon: CalendarDays, permKey: "staff-attendance", group: "Daily Work" },
  { href: "/staff/field", label: "Field GPS & Visits", shortLabel: "Field", icon: MapPin, permKey: "staff-field", group: "Daily Work" },
  { href: "/staff/team", label: "Team & Work Chat", shortLabel: "Team", icon: Users, group: "Daily Work" },
  { href: "/staff/projects", label: "My Projects", shortLabel: "Projects", icon: FolderKanban, permKey: "staff-projects", group: "Operations & CRM" },
  { href: "/staff/office-entry", label: "In-Office Entry", shortLabel: "Entry", icon: DoorOpen, permKey: "office-entry", group: "Operations & CRM" },
  { href: "/staff/crm", label: "CRM Leads", shortLabel: "CRM", icon: TrendingUp, permKey: "crm", group: "Operations & CRM" },
  { href: "/staff/quotations", label: "Quotations & Clients", shortLabel: "Quotes", icon: FileText, permKey: "crm", group: "Operations & CRM" },
  { href: "/staff/erp", label: "Inventory & Assets", shortLabel: "Assets", icon: Package, permKey: "erp", group: "Operations & CRM" },
  { href: "/staff/requests", label: "Requests & Help", shortLabel: "Help", icon: HelpCircle, permKey: "staff-requests", group: "HR & Money" },
  { href: "/staff/expenses", label: "My Expenses", shortLabel: "Expenses", icon: Wallet, permKey: "staff-expenses", group: "HR & Money" },
  { href: "/staff/payslips", label: "My Payslips", shortLabel: "Payslips", icon: IndianRupee, permKey: "staff-payslips", group: "HR & Money" },
  { href: "/staff/documents", label: "My ID & Documents", shortLabel: "Docs", icon: FileCheck2, permKey: "staff-documents", group: "HR & Money" },
];

export default function StaffShell({
  user,
  children,
}: {
  user: any;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(user);
  const [livePhotoUrl, setLivePhotoUrl] = useState<string>(user?.photoUrl || "");
  const [openingConsoleHref, setOpeningConsoleHref] = useState<string | null>(null);
  const [featureControls, setFeatureControls] = useState<{
    dailySopEnabled?: boolean;
    fieldGpsEnabled?: boolean;
  }>({ dailySopEnabled: true, fieldGpsEnabled: true });

  useEffect(() => {
    setLiveUser(user);
    setLivePhotoUrl(user?.photoUrl || "");
  }, [user]);

  useEffect(() => {
    let active = true;
    const syncLiveStaffProfile = () => {
      fetch("/api/auth/staff-me", { credentials: "include", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !json?.success || !json?.data) return;
          setLiveUser(json.data);
          setLivePhotoUrl(json.data.photoUrl || "");
        })
        .catch(() => {});
    };

    syncLiveStaffProfile();
    const onFocus = () => syncLiveStaffProfile();
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncLiveStaffProfile();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname]);

  useEffect(() => {
    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ photoUrl?: string }>).detail;
      if (detail && typeof detail.photoUrl === "string") {
        setLivePhotoUrl(detail.photoUrl);
      }
    };
    window.addEventListener("staff-profile-updated", onProfileUpdated);
    return () => window.removeEventListener("staff-profile-updated", onProfileUpdated);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("hp_staff_features_v1");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.ts && Date.now() - parsed.ts < 60000 && parsed.data) {
            setFeatureControls(parsed.data);
            return;
          }
        }
      } catch {}
    }
    fetch("/api/work/org-config", {
      credentials: "include",
      cache: "no-store",
      headers: { "x-work-portal": "staff" },
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.workFeatureControls) {
          setFeatureControls(json.workFeatureControls);
          try {
            sessionStorage.setItem(
              "hp_staff_features_v1",
              JSON.stringify({ ts: Date.now(), data: json.workFeatureControls })
            );
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const staffPerms = parseUserPermissions(liveUser?.permissions ?? user?.permissions);

  const hasExplicitStaffConfig =
    staffPerms.includes("staff-tabs-configured") ||
    staffPerms.some((p) => p.startsWith("staff-"));
  const isWorkManager = staffPerms.includes("work-manage");

  const canUseOfficeEntry = staffPerms.includes("office-entry");
  const canUseCrm = staffPerms.some((p) =>
    ["crm", "leads", "quotes", "contacts", "marketing-ops"].includes(p)
  );
  const canUseErp = staffPerms.some((p) =>
    ["erp", "freshinbasket", "snaptech"].includes(p)
  );

  const consoleModules = getGrantedModulesForStaff(staffPerms).filter(
    (m) => m.portalTarget === "admin"
  );
  const syncedConsoleRef = useRef(false);

  useEffect(() => {
    if (consoleModules.length > 0 && !syncedConsoleRef.current) {
      syncedConsoleRef.current = true;
      fetch("/api/auth/staff-console-session", {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
    }
  }, [consoleModules.length]);

  const openAdminModule = async (href: string) => {
    setOpeningConsoleHref(href);
    try {
      const res = await fetch("/api/auth/staff-console-session", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        window.alert(json?.message || "Could not open this admin module right now. Please sign in again.");
        return;
      }
      setMobileOpen(false);
      router.push(href);
    } catch {
      window.alert("Network error opening admin module. Please check your connection.");
    } finally {
      setOpeningConsoleHref(null);
    }
  };

  const visibleNav = STAFF_NAV.filter((item) => {
    if (item.href === "/staff/sop" && featureControls.dailySopEnabled === false) return false;
    if (item.href === "/staff/field" && featureControls.fieldGpsEnabled === false) return false;
    if (item.href === "/staff/office-entry" && !canUseOfficeEntry) return false;
    if (item.href === "/staff/crm" && !canUseCrm) return false;
    if (item.href === "/staff/quotations" && !canUseCrm) return false;
    if (item.href === "/staff/erp" && !canUseErp) return false;
    if (item.permKey?.startsWith("staff-") && hasExplicitStaffConfig && !isWorkManager) {
      return staffPerms.includes(item.permKey);
    }
    return true;
  });

  const isRouteAllowed =
    pathname === "/staff" ||
    pathname === "/staff/profile" ||
    visibleNav.some((item) => item.href !== "/staff" && pathname?.startsWith(item.href));

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/staff-logout", { method: "POST", credentials: "include" });
    } finally {
      try {
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith("hp_fc_") || k === "hp_staff_features_v1" || k === "hp_portal_controls_v1") {
            sessionStorage.removeItem(k);
          }
        });
      } catch {}
      window.location.href = "/staff-login";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex text-slate-900">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed md:sticky md:top-0 inset-y-0 left-0 z-50 w-72 h-dvh bg-white border-r border-slate-200 flex flex-col overflow-hidden transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-wider text-slate-900 truncate">
                Staff Workspace
              </p>
              <p className="text-[10px] font-mono text-indigo-600 font-bold truncate">
                Hindustan Projects
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="md:hidden w-10 h-10 flex items-center justify-center -mr-1.5 rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-4">
          {(["Daily Work", "Operations & CRM", "HR & Money"] as const).map((groupName) => {
            const groupItems = visibleNav.filter((item) => item.group === groupName);
            if (groupItems.length === 0) return null;
            return (
              <div key={groupName} className="space-y-1">
                <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {groupName}
                </p>
                {groupItems.map((item) => {
                  const active =
                    item.href === "/staff"
                      ? pathname === "/staff"
                      : pathname?.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        active
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}

          {consoleModules.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-slate-100">
              <p className="px-3 text-[10px] font-black uppercase tracking-wider text-indigo-600">
                Assigned Portals ({consoleModules.length})
              </p>
              {consoleModules.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  disabled={openingConsoleHref === mod.href}
                  onClick={() => void openAdminModule(mod.href)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-all cursor-pointer disabled:opacity-60 text-left"
                >
                  <span className="truncate">
                    {openingConsoleHref === mod.href ? "Opening..." : mod.title}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[9px] font-mono font-black text-indigo-700 shrink-0">
                    {mod.badge}
                  </span>
                </button>
              ))}
            </div>
          )}
        </nav>

        <div className="p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-100 space-y-2.5 shrink-0 bg-white">
          <Link
            href="/staff/profile"
            onClick={() => setMobileOpen(false)}
            className="rounded-2xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 p-3 flex items-center gap-3 transition"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs uppercase shrink-0 overflow-hidden border border-slate-200">
              {livePhotoUrl ? (
                <img src={livePhotoUrl} alt={user?.name || "Staff"} className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0) || "S"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-black text-slate-900 truncate">{liveUser?.name || user?.name}</p>
                {(liveUser?.employeeCode || user?.employeeCode) && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold font-mono shrink-0">
                    {liveUser?.employeeCode || user.employeeCode}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 truncate">{liveUser?.email || user?.email}</p>
              <p className="text-[10px] font-mono text-indigo-700 font-bold mt-0.5 truncate">
                {liveUser?.designation || user?.designation || "Staff Officer"} · Open Profile →
              </p>
            </div>
          </Link>
          <PwaInstallButton label="Install Staff App" />
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 sticky top-0 z-30 px-3 sm:px-4 md:px-8 flex items-center justify-between gap-2">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-white/85 backdrop-blur-xl border-b border-slate-200/70"
          />
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="md:hidden w-10 h-10 -ml-1.5 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <span className="md:hidden block text-sm font-black text-slate-900 tracking-tight truncate">
                {pathname === "/staff/profile"
                  ? "My Profile"
                  : STAFF_NAV.find((n) => (n.href === "/staff" ? pathname === "/staff" : pathname?.startsWith(n.href)))?.label ||
                    "Staff Workspace"}
              </span>
              <span className="hidden md:block text-xs font-bold text-slate-700 truncate">
                Welcome, <strong className="text-slate-900">{liveUser?.name || user?.name}</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <WorkNotificationBell portal="staff" />
            <Link
              href="/staff/profile"
              aria-label="Open My Profile"
              title="My Profile & Account"
              className="w-9 h-9 rounded-full ring-2 ring-indigo-100 hover:ring-indigo-300 bg-indigo-600 text-white flex items-center justify-center font-black text-xs uppercase overflow-hidden shrink-0 transition-all shadow-2xs"
            >
              {livePhotoUrl ? (
                <img src={livePhotoUrl} alt={user?.name || "Staff"} className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0) || "S"
              )}
            </Link>
            <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hidden sm:inline-flex shrink-0">
              Staff Portal Active
            </span>
          </div>
        </header>

        <main className="flex-1 px-3.5 py-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:p-8 md:pb-8 max-w-7xl w-full mx-auto">
          {isRouteAllowed ? (
            children
          ) : (
            <div className="max-w-md mx-auto my-12 rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-black text-slate-900">Access Restricted</h2>
              <p className="text-xs text-slate-600">
                Aapke account ke liye yeh module abhi enabled nahi hai. Admin / HR se permission request karein.
              </p>
              <Link
                href="/staff"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Back to My Dashboard
              </Link>
            </div>
          )}
        </main>

        {/* Mobile App-Style Bottom Navigation Bar — 5 direct single-tap tabs (no duplicate Menu button) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
          {(() => {
            const coreHrefs = ["/staff", "/staff/tasks", "/staff/sop", "/staff/attendance"];
            const extraHrefs = ["/staff/field", "/staff/crm", "/staff/office-entry", "/staff/expenses", "/staff/requests"];
            const selectedTabs = [
              ...coreHrefs
                .map((h) => visibleNav.find((n) => n.href === h))
                .filter((x): x is (typeof STAFF_NAV)[number] => Boolean(x)),
              ...extraHrefs
                .map((h) => visibleNav.find((n) => n.href === h))
                .filter((x): x is (typeof STAFF_NAV)[number] => Boolean(x)),
            ].slice(0, 5);
            return selectedTabs.map((item) => {
              const active =
                item.href === "/staff"
                  ? pathname === "/staff"
                  : pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                    active ? "text-indigo-600" : "text-slate-500"
                  }`}
                >
                  <Icon className={`w-5 h-5 shrink-0 ${active ? "text-indigo-600" : "text-slate-400"}`} />
                  <span className="truncate max-w-[60px]">
                    {item.shortLabel || item.label}
                  </span>
                </Link>
              );
            });
          })()}
        </nav>
      </div>
    </div>
  );
}
