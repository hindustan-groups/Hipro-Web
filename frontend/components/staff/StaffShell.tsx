"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  Download,
  Smartphone,
} from "lucide-react";
import WorkNotificationBell from "@/components/work/WorkNotificationBell";

const STAFF_NAV = [
  { href: "/staff", label: "My Dashboard", icon: LayoutDashboard },
  { href: "/staff/tasks", label: "My Tasks", icon: ListTodo },
  { href: "/staff/requests", label: "Requests & Help", icon: HelpCircle },
  { href: "/staff/sop", label: "Daily SOP", icon: ClipboardCheck },
  { href: "/staff/projects", label: "My Projects", icon: FolderKanban },
  { href: "/staff/field", label: "Field GPS & Visits", icon: MapPin },
  { href: "/staff/office-entry", label: "In-Office Entry", icon: DoorOpen },
  { href: "/staff/crm", label: "CRM Leads", icon: TrendingUp },
  { href: "/staff/quotations", label: "Quotations & Clients", icon: FileText },
  { href: "/staff/erp", label: "Inventory & Assets", icon: Package },
  { href: "/staff/expenses", label: "My Expenses", icon: Wallet },
  { href: "/staff/payslips", label: "My Payslips", icon: IndianRupee },
  { href: "/staff/documents", label: "My ID & Documents", icon: FileCheck2 },
  { href: "/staff/profile", label: "My Profile", icon: UserCircle2 },
  { href: "/staff/attendance", label: "Attendance & Calendar", icon: CalendarDays },
];

export default function StaffShell({
  user,
  children,
}: {
  user: any;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [featureControls, setFeatureControls] = useState<{
    dailySopEnabled?: boolean;
    fieldGpsEnabled?: boolean;
  }>({ dailySopEnabled: true, fieldGpsEnabled: true });
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalledApp, setIsInstalledApp] = useState(false);
  const [installHint, setInstallHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as any)?.standalone === true;
    setIsInstalledApp(Boolean(standalone));

    if ((window as any).__hiproDeferredInstallPrompt) {
      setInstallPrompt((window as any).__hiproDeferredInstallPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__hiproDeferredInstallPrompt = e;
      setInstallPrompt(e);
    };
    const onPromptReady = () => {
      if ((window as any).__hiproDeferredInstallPrompt) {
        setInstallPrompt((window as any).__hiproDeferredInstallPrompt);
      }
    };
    const onInstalled = () => {
      (window as any).__hiproDeferredInstallPrompt = null;
      setInstallPrompt(null);
      setIsInstalledApp(true);
      setInstallHint(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("hipro-pwa-prompt-ready", onPromptReady);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("hipro-pwa-installed", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("hipro-pwa-prompt-ready", onPromptReady);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("hipro-pwa-installed", onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    const promptObj = installPrompt || (window as any).__hiproDeferredInstallPrompt;
    if (promptObj && typeof promptObj.prompt === "function") {
      promptObj.prompt();
      const choice = await promptObj.userChoice?.catch(() => null);
      if (choice?.outcome === "accepted") {
        setInstallPrompt(null);
        setIsInstalledApp(true);
      }
    } else {
      setInstallHint((prev) => !prev);
    }
  };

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

  const staffPerms: string[] = Array.isArray(user?.permissions)
    ? user.permissions
    : typeof user?.permissions === "string"
    ? (() => {
        try {
          const parsed = JSON.parse(user.permissions);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })()
    : [];

  const canUseOfficeEntry =
    staffPerms.includes("office-entry") || staffPerms.includes("work-manage");
  const canUseCrm = ["crm", "leads", "marketing-ops", "work-manage"].some((k) =>
    staffPerms.includes(k)
  );
  const canUseErp = ["erp", "freshinbasket", "snaptech", "work-manage"].some((k) =>
    staffPerms.includes(k)
  );

  const visibleNav = STAFF_NAV.filter((item) => {
    if (item.href === "/staff/sop" && featureControls.dailySopEnabled === false) return false;
    if (item.href === "/staff/field" && featureControls.fieldGpsEnabled === false) return false;
    if (item.href === "/staff/office-entry" && !canUseOfficeEntry) return false;
    if (item.href === "/staff/crm" && !canUseCrm) return false;
    if (item.href === "/staff/quotations" && !canUseCrm) return false;
    if (item.href === "/staff/erp" && !canUseErp) return false;
    return true;
  });

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/staff-logout", { method: "POST", credentials: "include" });
    } finally {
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
        className={`fixed md:static inset-y-0 left-0 z-50 w-68 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div>
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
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
              className="md:hidden p-1.5 rounded-lg text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {visibleNav.map((item) => {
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
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <Link
            href="/staff/profile"
            onClick={() => setMobileOpen(false)}
            className="rounded-2xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200/80 p-3 flex items-center gap-3 transition"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs uppercase shrink-0 overflow-hidden border border-slate-200">
              {user?.photoUrl ? (
                <img src={user.photoUrl} alt={user?.name || "Staff"} className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0) || "S"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-black text-slate-900 truncate">{user?.name}</p>
                {user?.employeeCode && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold font-mono shrink-0">
                    {user.employeeCode}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
              <p className="text-[10px] font-mono text-indigo-700 font-bold mt-0.5 truncate">
                {user?.designation || "Staff Officer"} · Open Profile →
              </p>
            </div>
          </Link>
          {!isInstalledApp && (
            <div className="md:hidden space-y-1.5">
              <button
                type="button"
                onClick={handleInstallApp}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Install Staff App</span>
                <Download className="w-3.5 h-3.5 opacity-80" />
              </button>
              {installHint && (
                <p className="text-[10px] text-slate-600 bg-indigo-50 border border-indigo-200 rounded-xl px-2.5 py-1.5 leading-snug">
                  Tap browser menu (<strong>⋮</strong> or <strong>Share</strong>) → <strong>Add to Home Screen</strong> / <strong>Install App</strong>.
                </p>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-bold text-slate-700">
              Welcome, <strong className="text-slate-900">{user?.name}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <WorkNotificationBell portal="staff" />
            <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hidden sm:inline-flex">
              Staff Portal Active
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8 max-w-7xl w-full mx-auto">{children}</main>

        {/* Mobile App-Style Bottom Navigation Bar (4 core quick tabs; full menu in top-left drawer) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-1 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
          {visibleNav
            .filter((item) =>
              ["/staff", "/staff/tasks", "/staff/sop", "/staff/attendance"].includes(item.href)
            )
            .slice(0, 4)
            .map((item) => {
              const active =
                item.href === "/staff"
                  ? pathname === "/staff"
                  : pathname?.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                    active ? "text-indigo-600" : "text-slate-500"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? "text-indigo-600" : "text-slate-400"}`} />
                  <span className="truncate max-w-[64px]">
                    {item.label.replace("My ", "").replace(" & Calendar", "").replace("Daily ", "")}
                  </span>
                </Link>
              );
            })}
        </nav>
      </div>
    </div>
  );
}
