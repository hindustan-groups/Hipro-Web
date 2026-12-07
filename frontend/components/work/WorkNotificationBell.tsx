"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Bell, CheckCheck, Loader2 } from "lucide-react";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function WorkNotificationBell({
  portal = "admin",
}: {
  portal?: "admin" | "staff";
}) {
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
        className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
        title="WorkSphere Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center font-mono">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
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
                  onClick={() => !n.isRead && markOneRead(n.id)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                    !n.isRead ? "bg-blue-50/50" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{n.title}</p>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />}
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
