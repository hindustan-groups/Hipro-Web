"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  CalendarDays,
  TrendingUp,
  HelpCircle,
  Users,
  IndianRupee,
  FileCheck2,
  Package,
  Home,
} from "lucide-react";
import { parseUserPermissions } from "@/lib/grantedModules";

interface MobileTabItem {
  href: string;
  label: string;
  icon: any;
  exact?: boolean;
  matchWorkRoot?: boolean;
}

const ADMIN_MOBILE_TABS: MobileTabItem[] = [
  { href: "/admin", label: "Cockpit", icon: LayoutDashboard, exact: true },
  { href: "/admin/work", label: "Work", icon: Briefcase, matchWorkRoot: true },
  { href: "/admin/work/attendance", label: "Attend", icon: CalendarDays },
  { href: "/admin/work/crm", label: "CRM", icon: TrendingUp },
  { href: "/admin/work/requests", label: "Requests", icon: HelpCircle },
];

export default function AdminMobileBottomBar({ user }: { user?: any }) {
  const pathname = usePathname();
  const isAdmin = !user || user?.role === "admin";
  const perms = parseUserPermissions(user?.permissions);
  const has = (k: string) => perms.includes(k);
  const hasAny = (keys: string[]) => keys.some((k) => perms.includes(k));

  const tabs: MobileTabItem[] = isAdmin
    ? ADMIN_MOBILE_TABS
    : (() => {
        const list: MobileTabItem[] = [
          { href: "/admin", label: "Hub", icon: LayoutDashboard, exact: true },
        ];
        if (hasAny(["work-manage", "work"])) {
          list.push({ href: "/admin/work", label: "Work", icon: Briefcase, matchWorkRoot: true });
          list.push({ href: "/admin/work/attendance", label: "Attend", icon: CalendarDays });
        }
        if (has("users")) {
          list.push({ href: "/admin/users", label: "Staff", icon: Users });
        }
        if (hasAny(["crm", "leads", "quotes", "contacts", "marketing-ops"])) {
          list.push({ href: "/admin/work/crm", label: "CRM", icon: TrendingUp });
        }
        if (has("erm")) {
          list.push({ href: "/admin/work/payroll", label: "Payroll", icon: IndianRupee });
        } else if (has("erm-docs")) {
          list.push({ href: "/admin/work/documents", label: "KYC", icon: FileCheck2 });
        }
        if (hasAny(["erp", "freshinbasket", "snaptech"])) {
          list.push({ href: "/admin/work/erp", label: "ERP", icon: Package });
        }
        if (hasAny(["work-manage", "work"])) {
          list.push({ href: "/admin/work/requests", label: "Requests", icon: HelpCircle });
        }
        if (list.length < 5) {
          list.push({ href: "/staff", label: "Staff App", icon: Home, exact: true });
        }
        return list.slice(0, 5);
      })();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
      {tabs.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : item.matchWorkRoot
          ? pathname === "/admin/work" ||
            (pathname?.startsWith("/admin/work/") &&
              !pathname.startsWith("/admin/work/attendance") &&
              !pathname.startsWith("/admin/work/crm") &&
              !pathname.startsWith("/admin/work/requests") &&
              !pathname.startsWith("/admin/work/payroll") &&
              !pathname.startsWith("/admin/work/documents") &&
              !pathname.startsWith("/admin/work/erp"))
          : pathname?.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] rounded-xl text-[10px] font-bold transition-colors min-w-0 whitespace-nowrap ${
              active ? "text-blue-700" : "text-slate-500"
            }`}
          >
            <Icon className={`w-5 h-5 shrink-0 ${active ? "text-blue-700" : "text-slate-400"}`} />
            <span className="truncate max-w-[64px]">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
