"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Briefcase, TrendingUp, HelpCircle, Menu } from "lucide-react";

const ADMIN_MOBILE_TABS = [
  { href: "/admin", label: "Cockpit", icon: LayoutDashboard, exact: true },
  { href: "/admin/work", label: "WorkSphere", icon: Briefcase, exact: true },
  { href: "/admin/work/crm", label: "CRM", icon: TrendingUp },
  { href: "/admin/work/requests", label: "Requests", icon: HelpCircle },
];

export default function AdminMobileBottomBar() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200 px-1 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
      {ADMIN_MOBILE_TABS.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname?.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
              active ? "text-blue-700" : "text-slate-500"
            }`}
          >
            <Icon className={`w-5 h-5 ${active ? "text-blue-700" : "text-slate-400"}`} />
            <span className="truncate max-w-[64px]">{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("toggle-admin-sidebar"))}
        className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold text-slate-500 cursor-pointer"
      >
        <Menu className="w-5 h-5 text-slate-400" />
        <span>Menu</span>
      </button>
    </nav>
  );
}
