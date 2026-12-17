"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  X,
  Bell,
  FileText,
  AlertTriangle,
  Info,
  CheckCircle2,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { vendorFetch } from "@/app/empanelment/portal/context";
import { useVendorHrefResolver } from "@/lib/vendorRoutes";

interface VendorNotification {
  id: string;
  type: "GENERAL" | "DOCUMENT_REQUEST" | "URGENT" | "INFO";
  title: string;
  message: string;
  isRead: boolean;
  sentBy?: string | null;
  createdAt: string;
}

// --- Type Config ---
const TYPE_CONFIG = {
  URGENT: {
    icon: AlertTriangle,
    banner: "bg-rose-600 text-white",
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    card: "border-rose-300 bg-rose-50",
    label: "Urgent Notice",
    dot: "bg-rose-500",
  },
  DOCUMENT_REQUEST: {
    icon: FileText,
    banner: "bg-amber-500 text-slate-950",
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    card: "border-amber-300 bg-amber-50",
    label: "Document Required",
    dot: "bg-amber-500",
  },
  INFO: {
    icon: Info,
    banner: "bg-blue-600 text-white",
    badge: "bg-blue-100 text-blue-800 border-blue-200",
    card: "border-blue-200 bg-blue-50",
    label: "Information",
    dot: "bg-blue-500",
  },
  GENERAL: {
    icon: Bell,
    banner: "bg-slate-900 text-white",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    card: "border-slate-200 bg-white",
    label: "Notice from Admin",
    dot: "bg-slate-500",
  },
};

export default function VendorNotificationPopup() {
  const { toHref } = useVendorHrefResolver();
  const [notifications, setNotifications] = useState<VendorNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissing, setDismissing] = useState<string | null>(null);
  const [allDismissed, setAllDismissed] = useState(false);

  const markRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    await vendorFetch(`/api/vendor/portal/notifications/${id}/read`, {
      method: "PATCH",
    }).catch(() => {});
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await vendorFetch("/api/vendor/portal/notifications");
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && Array.isArray(json.notifications) && json.notifications.length > 0) {
        setNotifications(json.notifications);
      }
    } catch (_e) {
      // silent — do not break vendor portal if notifications fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const active = notifications[activeIndex];
    if (active && !active.isRead) {
      void markRead(active.id);
    }
  }, [activeIndex, notifications, markRead]);

  const dismissBeforeNavigate = (id: string) => {
    void vendorFetch(`/api/vendor/portal/notifications/${id}/dismiss`, {
      method: "PATCH",
      keepalive: true,
    }).catch(() => {});
    const remaining = notifications.filter((n) => n.id !== id);
    setNotifications(remaining);
    if (remaining.length === 0) {
      setAllDismissed(true);
    } else {
      setActiveIndex((prev) => Math.min(prev, remaining.length - 1));
    }
  };

  useEffect(() => {
    // Small delay so it shows after dashboard loads
    const timer = setTimeout(fetchNotifications, 1200);
    return () => clearTimeout(timer);
  }, [fetchNotifications]);

  const handleDismiss = async (id: string) => {
    setDismissing(id);
    try {
      await vendorFetch(`/api/vendor/portal/notifications/${id}/dismiss`, {
        method: "PATCH",
      });
      const remaining = notifications.filter((n) => n.id !== id);
      setNotifications(remaining);
      if (remaining.length === 0) {
        setAllDismissed(true);
      } else {
        setActiveIndex((prev) => Math.min(prev, remaining.length - 1));
      }
    } catch (_e) {
      // ignore silently
    } finally {
      setDismissing(null);
    }
  };

  const handleDismissAll = async () => {
    for (const n of notifications) {
      await vendorFetch(`/api/vendor/portal/notifications/${n.id}/dismiss`, {
        method: "PATCH",
      }).catch(() => {});
    }
    setNotifications([]);
    setAllDismissed(true);
  };

  if (loading || notifications.length === 0 || allDismissed) return null;

  const current = notifications[activeIndex];
  const cfg = TYPE_CONFIG[current.type] || TYPE_CONFIG.GENERAL;
  const TypeIcon = cfg.icon;
  const hasMultiple = notifications.length > 1;

  return (
    // Full-screen overlay backdrop
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-3 sm:p-6 pointer-events-none">
      {/* Soft ambient backdrop */}
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] pointer-events-auto" onClick={() => handleDismiss(current.id)} />

      {/* Notification Card */}
      <div
        className={`relative w-full max-w-md rounded-3xl shadow-2xl border-2 overflow-hidden animate-in slide-in-from-bottom-4 duration-300 pointer-events-auto ${cfg.card}`}
        style={{ zIndex: 101 }}
      >
        {/* Colored Header Banner */}
        <div className={`px-5 py-3.5 ${cfg.banner} flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <TypeIcon className="w-5 h-5 shrink-0" />
            <span className="font-black text-sm uppercase tracking-wider truncate">
              {cfg.label}
            </span>
            {hasMultiple && (
              <span className="text-[10px] font-mono opacity-70 shrink-0">
                {activeIndex + 1}/{notifications.length}
              </span>
            )}
          </div>
          <button
            onClick={() => handleDismiss(current.id)}
            disabled={dismissing === current.id}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            {dismissing === current.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <X className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3">
          {/* Title */}
          <h3 className="text-base font-black text-slate-900 leading-snug">{current.title}</h3>

          {/* Message */}
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {current.message}
          </p>

          {/* Metadata */}
          <div className="flex items-center gap-2 pt-1">
            {current.sentBy && (
              <span className="text-[11px] text-slate-500 font-medium">
                From: <span className="font-bold text-slate-700">{current.sentBy}</span>
              </span>
            )}
            <span className="text-[11px] text-slate-400">
              {new Date(current.createdAt).toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
            <div className="flex gap-1">
              {hasMultiple &&
                notifications.map((n, idx) => (
                  <button
                    key={n.id}
                    onClick={() => setActiveIndex(idx)}
                    className={`w-2 h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex ? `${cfg.dot} scale-125` : "bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasMultiple && (
                <button
                  onClick={handleDismissAll}
                  className="text-xs text-slate-400 hover:text-rose-600 font-semibold transition-colors cursor-pointer"
                >
                  Dismiss All
                </button>
              )}

              {current.type === "DOCUMENT_REQUEST" && (
                <Link
                  href={toHref("/empanelment/portal/documents")}
                  onClick={() => dismissBeforeNavigate(current.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open Document Vault</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              )}

              <button
                onClick={() => handleDismiss(current.id)}
                disabled={dismissing === current.id}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
              >
                {dismissing === current.id ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>Got it</span>
              </button>

              {hasMultiple && notifications.length > activeIndex + 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => Math.min(i + 1, notifications.length - 1))}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  title="Next notice"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
