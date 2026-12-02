"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Globe, ShieldCheck, Power, Loader2, Settings } from "lucide-react";

type PortalKey = "hipro" | "hbs" | "vendor";

interface PortalControlItem {
  webEnabled: boolean;
  adminEnabled: boolean;
  notice?: string;
}

type PortalControlsMap = Record<PortalKey, PortalControlItem>;

const DEFAULT_CONTROLS: PortalControlsMap = {
  hipro: { webEnabled: true, adminEnabled: true },
  hbs: { webEnabled: true, adminEnabled: true },
  vendor: { webEnabled: true, adminEnabled: true },
};

const PORTAL_CARDS: Array<{
  key: PortalKey;
  label: string;
  sublabel: string;
  accent: string;
  dot: string;
}> = [
  {
    key: "vendor",
    label: "Vendor Hub & Portal",
    sublabel: "empanelment.hindustanprojects.in",
    accent: "border-amber-200/80 bg-amber-50/40",
    dot: "bg-amber-500",
  },
  {
    key: "hbs",
    label: "Hind Building (HBS)",
    sublabel: "hindbuilding.hindustanprojects.in",
    accent: "border-orange-200/80 bg-orange-50/40",
    dot: "bg-orange-500",
  },
  {
    key: "hipro",
    label: "HiPRO Corporate Web",
    sublabel: "www.hindustanprojects.in",
    accent: "border-blue-200/80 bg-blue-50/40",
    dot: "bg-blue-600",
  },
];

export default function PortalKillSwitchBar() {
  const [controls, setControls] = useState<PortalControlsMap>(DEFAULT_CONTROLS);
  const [loading, setLoading] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadControls = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/hq/public", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data?.portalControls) {
        setControls({
          hipro: json.data.portalControls.hipro || DEFAULT_CONTROLS.hipro,
          hbs: json.data.portalControls.hbs || DEFAULT_CONTROLS.hbs,
          vendor: json.data.portalControls.vendor || DEFAULT_CONTROLS.vendor,
        });
      }
    } catch {
      // keep defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadControls();
  }, [loadControls]);

  const handleToggle = async (portal: PortalKey, target: "web" | "admin", nextEnabled: boolean) => {
    const busyId = `${portal}-${target}`;
    setTogglingKey(busyId);
    setFeedback(null);

    try {
      const res = await fetch("/api/settings/hq/portal-toggle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ portal, target, enabled: nextEnabled }),
      });

      const json = await res.json();
      if (res.ok && json?.success && json?.data?.portalControls) {
        setControls(json.data.portalControls);
        setFeedback(json.message || "Updated");
        window.dispatchEvent(new Event("portal-controls-updated"));
      } else {
        setFeedback(json?.error || "Only Master Admin can change portal status");
      }
    } catch {
      setFeedback("Network error while updating portal switch");
    } finally {
      setTogglingKey(null);
      setTimeout(() => setFeedback(null), 3500);
    }
  };

  return (
    <section className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 shadow-sm p-5 md:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Power className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider font-display">
              Master Portal &amp; Vendor ON / OFF Control Center
            </h2>
            <p className="text-[11px] text-slate-500">
              Instantly turn ON or OFF any portal&apos;s Live Public Website or Admin Console without affecting other portals.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {feedback && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-900 text-white font-mono">
              {feedback}
            </span>
          )}
          <Link
            href="/admin/hq-settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Notice &amp; Routing</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {PORTAL_CARDS.map((card) => {
          const state = controls[card.key];
          const webOn = state.webEnabled !== false;
          const adminOn = state.adminEnabled !== false;

          return (
            <div
              key={card.key}
              className={`rounded-2xl border p-4 space-y-3 transition-all ${
                !webOn || !adminOn ? "bg-amber-50/60 border-amber-300" : card.accent
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${webOn && adminOn ? card.dot : "bg-red-500"}`} />
                    <p className="text-xs font-black text-slate-900 truncate">{card.label}</p>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono truncate">{card.sublabel}</p>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full font-mono shrink-0 ${
                    webOn && adminOn
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : "bg-red-100 text-red-800 border border-red-200"
                  }`}
                >
                  {loading ? "..." : webOn && adminOn ? "LIVE" : "PAUSED"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={loading || togglingKey === `${card.key}-web`}
                  onClick={() => handleToggle(card.key, "web", !webOn)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    webOn
                      ? "bg-white border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                      : "bg-red-50 border-red-300 text-red-800 hover:bg-red-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Live Web</span>
                  </span>
                  {togglingKey === `${card.key}-web` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-[10px]">{webOn ? "ON" : "OFF"}</span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loading || togglingKey === `${card.key}-admin`}
                  onClick={() => handleToggle(card.key, "admin", !adminOn)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    adminOn
                      ? "bg-white border-blue-200 text-blue-800 hover:bg-blue-50"
                      : "bg-red-50 border-red-300 text-red-800 hover:bg-red-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Admin</span>
                  </span>
                  {togglingKey === `${card.key}-admin` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <span className="font-mono text-[10px]">{adminOn ? "ON" : "OFF"}</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
