"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  ListTodo,
  ClipboardCheck,
  MapPin,
  CalendarDays,
  Megaphone,
  Building2,
  BarChart3,
} from "lucide-react";
import WorkNotificationBell from "@/components/work/WorkNotificationBell";

const WORK_TABS = [
  { href: "/admin/work", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/work/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/work/tasks", label: "Tasks", icon: ListTodo },
  { href: "/admin/work/sop", label: "Daily SOPs", icon: ClipboardCheck },
  { href: "/admin/work/field", label: "Field GPS", icon: MapPin },
  { href: "/admin/work/attendance", label: "Attendance & Leave", icon: CalendarDays },
  { href: "/admin/work/notices", label: "Notice Board", icon: Megaphone },
  { href: "/admin/work/organization", label: "Companies & Offices", icon: Building2 },
  { href: "/admin/work/reports", label: "Reports", icon: BarChart3 },
];

export default function AdminWorkNav() {
  const pathname = usePathname();

  return (
    <div className="max-w-7xl mx-auto px-0 sm:px-2 pt-1 pb-4">
      <div className="relative rounded-2xl bg-white/95 border border-slate-200/90 shadow-2xs px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 sm:gap-3">
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
          {WORK_TABS.map((tab) => {
            const active = tab.exact
              ? pathname === tab.href
              : pathname?.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                  active
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 pl-2 border-l border-slate-200">
          <WorkNotificationBell portal="admin" />
        </div>
      </div>
    </div>
  );
}
