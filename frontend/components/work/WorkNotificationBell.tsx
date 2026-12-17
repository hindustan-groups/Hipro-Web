"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronRight, Loader2 } from "lucide-react";
import {
  dispatchWorkNotificationNavigate,
  resolveWorkNotificationHref,
  type WorkNotificationLike,
} from "@/lib/workNotifications";

interface NotificationItem extends WorkNotificationLike {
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [anchorRect, setAnchorRect] = useState<{ top: number; right: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const headers: Record<string, string> = portal === "staff" ? { "x-work-portal": "staff" } : {};

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateAnchorPosition = useCallback(() => {
    if (!buttonRef.current || typeof window === "undefined") return;
    const rect = buttonRef.current.getBoundingClientRect();
    setAnchorRect({
      top: Math.round(rect.bottom + 8),
      right: Math.max(12, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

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
    if (!open) return;
    updateAnchorPosition();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", updateAnchorPosition);
    window.addEventListener("scroll", updateAnchorPosition, true);
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("resize", updateAnchorPosition);
      window.removeEventListener("scroll", updateAnchorPosition, true);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open, updateAnchorPosition]);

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

  const handleOpenNotification = (n: NotificationItem) => {
    if (!n.isRead) void markOneRead(n.id);
    setOpen(false);
    const href = resolveWorkNotificationHref(n, portal);
    dispatchWorkNotificationNavigate(href);
    router.push(href);
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!open) {
            updateAnchorPosition();
            void fetchNotifications();
          }
          setOpen((prev) => !prev);
        }}
        className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-white/80 hover:bg-slate-100 border border-slate-200/70 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0 shadow-2xs"
        title="WorkSphere Notifications"
        aria-label="WorkSphere Notifications"
        aria-expanded={open}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center font-mono ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {mounted &&
        open &&
        createPortal(
          <>
            <div
              aria-hidden="true"
              className="fixed inset-0 z-[90] bg-slate-900/20 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none"
              onClick={() => setOpen(false)}
            />
            <div
              ref={panelRef}
              style={
                anchorRect && typeof window !== "undefined" && window.innerWidth >= 640
                  ? { top: `${anchorRect.top}px`, right: `${anchorRect.right}px` }
                  : undefined
              }
              className="fixed inset-x-3 top-16 sm:inset-auto sm:w-96 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl z-[95] animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 sticky top-0 z-10">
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
                      onClick={() => handleOpenNotification(n)}
                      className={`w-full text-left p-3.5 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer ${
                        !n.isRead ? "bg-blue-50/50" : "bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-xs min-w-0 truncate ${!n.isRead ? "font-bold text-slate-900" : "font-medium text-slate-700"}`}>
                          {n.title}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 mt-0.5" />}
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug line-clamp-2">{n.message}</p>
                      <p className="text-[10px] font-mono text-slate-400 mt-1">
                        {new Date(n.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
