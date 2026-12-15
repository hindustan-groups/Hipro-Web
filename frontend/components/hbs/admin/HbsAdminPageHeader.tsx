import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface HbsAdminPageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  description?: string;
  badge?: string;
  children?: React.ReactNode;
}

export default function HbsAdminPageHeader({
  breadcrumbs = [],
  title,
  description,
  badge,
  children,
}: HbsAdminPageHeaderProps) {
  return (
    <div className="relative bg-white/80 backdrop-blur-2xl border border-white/90 p-4 sm:p-6 md:p-7 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent" />
      <div className="space-y-1.5 max-w-2xl relative z-10 min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 font-mono">
          <Link href="/admin/hbs" scroll={false} className="hover:text-red-600 transition-colors inline-flex items-center gap-1 font-semibold">
            <span className="text-red-600 font-black">Hi</span>
            <span className="text-slate-900 font-extrabold">BUILD</span>
            <span className="text-slate-400 font-normal">Admin</span>
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
              {crumb.href ? (
                <Link href={crumb.href} scroll={false} className="hover:text-slate-800 transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-slate-700 font-medium">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
          {badge && (
            <span className="ml-1 inline-flex items-center px-2 py-0.5 text-[9px] font-bold font-mono uppercase tracking-wider bg-red-50 text-red-700 border border-red-200/80 rounded-md">
              {badge}
            </span>
          )}
        </nav>

        {/* Title */}
        <h1 className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-slate-900 font-display leading-snug">
          {title}
        </h1>

        {/* Short Description */}
        {description && (
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-normal">
            {description}
          </p>
        )}
      </div>

      {/* Primary Actions Slot */}
      {children && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {children}
        </div>
      )}
    </div>
  );
}
