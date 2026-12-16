"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronRight, Loader2 } from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  href?: string;
}

function resolveNotificationHref(n: NotificationItem, portal: "admin" | "staff"): string {
  if (n.href) return n.href;
  const text = `${n.title} ${n.message}`.toLowerCase();
  if (text.includes("document") || text.includes("aadhaar") || text.includes("pan") || text.includes("kyc")) {
    return portal === "staff" ? "/staff/documents" : "/admin/work/documents";
  }
  if (text.includes("task") || text.includes("subtask") || text.includes("handoff")) {
    return portal === "staff" ? "/staff/tasks" : "/admin/work/tasks";
  }
  if (text.includes("request") || text.includes("requirement") || text.includes("help")) {
    return portal === "staff" ? "/staff/requests" : "/admin/work/requests";
  }
  if (text.includes("leave") || text.includes("attendance") || text.includes("check-in") || text.includes("shift")) {
    return portal === "staff" ? "/staff/attendance" : "/admin/work/attendance";
  }
  if (text.includes("sop") || text.includes("daily work report") || text.includes("report")) {
    return portal === "staff" ? "/staff/sop" : "/admin/work/sop";
  }
  if (text.includes("payslip") || text.includes("salary") || text.includes("payroll")) {
    return portal === "staff" ? "/staff/payslips" : "/admin/work/payroll";
  }
  if (text.includes("expense") || text.includes("invoice") || text.includes("reimbursement")) {
    return portal === "staff" ? "/staff/expenses" : "/admin/work/finance";
  }
  if (text.includes("office entry") || text.includes("visitor") || text.includes("in-office")) {
    return portal === "staff" ? "/staff/office-entry" : "/admin/work/office-entry";
  }
  if (text.includes("quotation") || text.includes("quote ")) {
    return portal === "staff" ? "/staff/quotations" : "/admin/work/quotations";
  }
  if (text.includes("crm") || text.includes("lead") || text.includes("follow-up")) {
    return portal === "staff" ? "/staff/crm" : "/admin/work/crm";
  }
  if (text.includes("project")) {
    return portal === "staff" ? "/staff/projects" : "/admin/work/projects";
  }
  if (text.includes("purchase order") || text.includes("vendor") || text.includes("supplier")) {
    return portal === "staff" ? "/staff/erp" : "/admin/work/vendors";
  }
  if (text.includes("inventory") || text.includes("stock") || text.includes("asset")) {
    return portal === "staff" ? "/staff/erp" : "/admin/work/inventory";
  }
  if (text.includes("notice")) {
    return portal === "staff" ? "/staff" : "/admin/work/notices";
  }
  return portal === "staff" ? "/staff" : "/admin/work";
}

export default function WorkNotificationBell({
  portal = "admin",
}: {
  portal?: "admin" | "staff";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const headers: Record<string, string> = portal === "staff" ? { "x-work-portal": "staff" } : {};

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/work/notifications", {
        credentials: "include",
        cache: "no-store",
        headers,
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success) {
        setItems(json.notifications || []);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal]);

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) {
        fetchNotifications();
      }
    }, 90000);
    return () => clearInterval(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const markOneRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await fetch(`/api/work/notifications/${id}/read`, {
      method: "PATCH",
      credentials: "include",
      headers,
    }).catch(() => {});
  };

  const markAllRead = async () => {
    setLoading(true);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch("/api/work/notifications/read-all", {
      method: "PATCH",
      credentials: "include",
      headers,
    }).catch(() => {});
    setLoading(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) fetchNotifications();
        }}
        className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-white/80 hover:bg-slate-100 border border-slate-200/70 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0 shadow-2xs"
        title="WorkSphere Notifications"
        aria-label="WorkSphere Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center font-mono">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-14 sm:inset-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl z-50">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono truncate">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markOneRead(n.id);
                    setOpen(false);
                    router.push(resolveNotificationHref(n, portal));
                  }}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                    !n.isRead ? "bg-blue-50/50" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 min-w-0 truncate">{n.title}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 mt-0.5" />}
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{n.message}</p>
                  <p className="text-[10px] font-mono text-slate-400 mt-1">
                    {new Date(n.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
