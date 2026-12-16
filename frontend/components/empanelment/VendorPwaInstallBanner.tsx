"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, X, Share } from "lucide-react";
import { useVendorPortal } from "@/app/empanelment/portal/context";
import { isVendorSubdomainHost } from "@/lib/vendorRoutes";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function VendorPwaInstallBanner() {
  const { t } = useVendorPortal();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register Vendor PWA service worker with host-aware scope
    if ("serviceWorker" in navigator) {
      const scope = isVendorSubdomainHost() ? "/" : "/empanelment";
      navigator.serviceWorker.register("/vendor-sw.js", { scope }).catch(() => {
        navigator.serviceWorker.register("/vendor-sw.js").catch(() => {});
      });
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);

    const wasDismissed = localStorage.getItem("hipro_vendor_pwa_dismissed") === "1";
    setDismissed(wasDismissed);

    const ua = window.navigator.userAgent || "";
    const iosDevice = /iPhone|iPad|iPod/i.test(ua) && !(window as any).MSStream;
    setIsIos(iosDevice);

    const existingPrompt = (window as any).__hiproDeferredInstallPrompt as BeforeInstallPromptEvent | undefined;
    if (existingPrompt) {
      setDeferredPrompt(existingPrompt);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      (window as any).__hiproDeferredInstallPrompt = e;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onPromptReady = () => {
      const p = (window as any).__hiproDeferredInstallPrompt as BeforeInstallPromptEvent | undefined;
      if (p) setDeferredPrompt(p);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("hipro-pwa-prompt-ready", onPromptReady);
    window.addEventListener("hipro-pwa-installed", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("hipro-pwa-prompt-ready", onPromptReady);
      window.removeEventListener("hipro-pwa-installed", onInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      setShowManualHint((prev) => !prev);
      return;
    }
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setIsStandalone(true);
      }
    } catch (_e) {
      setShowManualHint(true);
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem("hipro_vendor_pwa_dismissed", "1");
    } catch (_e) {}
  };

  return (
    <div className="bg-gradient-to-r from-red-50/90 via-white to-amber-50/70 text-slate-900 rounded-2xl p-4 sm:p-5 border border-red-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div className="flex items-start sm:items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-100 border border-red-200 text-[#dc2626] flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="space-y-0.5">
          <h3 className="text-xs sm:text-sm font-black text-slate-950">
            {t("Install HiPRO Vendor App on Your Phone", "अपने फोन में HiPRO वेंडर ऐप इंस्टॉल करें")}
          </h3>
          {deferredPrompt ? (
            <p className="text-[11px] sm:text-xs text-slate-600">
              {t(
                "Use the vendor portal like a native mobile app with 1-tap access to tenders & updates.",
                "टेंडर और अपडेट्स के 1-टैप एक्सेस के लिए पोर्टल को मोबाइल ऐप की तरह इस्तेमाल करें।"
              )}
            </p>
          ) : isIos ? (
            <p className="text-[11px] sm:text-xs text-slate-600 flex flex-wrap items-center gap-1">
              <span>{t("Tap", "टैप करें")}</span>
              <Share className="w-3.5 h-3.5 inline text-sky-600" />
              <strong>{t("Share", "शेयर")}</strong>
              <span>{t("then", "फिर")}</span>
              <strong>&ldquo;Add to Home Screen&rdquo;</strong>
              <span>{t("to install as an app.", "चुनें।")}</span>
            </p>
          ) : (
            <p className="text-[11px] sm:text-xs text-slate-600">
              {t(
                "Open your browser menu (⋮) and tap “Install App” or “Add to Home Screen”.",
                "ब्राउज़र मेनू (⋮) खोलें और “Install App” या “Add to Home Screen” चुनें।"
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={installing}
          className="px-4 py-2 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{installing ? t("Installing...", "इंस्टॉल हो रहा है...") : t("Install Now", "इंस्टॉल करें")}</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {showManualHint && !deferredPrompt && (
        <div className="w-full sm:hidden mt-1 p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] text-slate-700">
          {isIos
            ? 'Tap Share ↑ at the bottom, then select "Add to Home Screen".'
            : 'Tap the ⋮ menu at top-right of Chrome and select "Add to Home screen" / "Install app".'}
        </div>
      )}
    </div>
  );
}
