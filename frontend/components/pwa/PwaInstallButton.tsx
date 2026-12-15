"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Smartphone, X } from "lucide-react";

export default function PwaInstallButton({
  label = "Install App",
  compact = false,
  className = "",
}: {
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalledApp, setIsInstalledApp] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as any)?.standalone === true;
    setIsInstalledApp(Boolean(standalone));

    if ((window as any).__hiproDeferredInstallPrompt) {
      setInstallPrompt((window as any).__hiproDeferredInstallPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__hiproDeferredInstallPrompt = e;
      setInstallPrompt(e);
    };
    const onPromptReady = () => {
      if ((window as any).__hiproDeferredInstallPrompt) {
        setInstallPrompt((window as any).__hiproDeferredInstallPrompt);
      }
    };
    const onInstalled = () => {
      (window as any).__hiproDeferredInstallPrompt = null;
      setInstallPrompt(null);
      setIsInstalledApp(true);
      setShowHint(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("hipro-pwa-prompt-ready", onPromptReady);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("hipro-pwa-installed", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("hipro-pwa-prompt-ready", onPromptReady);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("hipro-pwa-installed", onInstalled);
    };
  }, []);

  if (isInstalledApp) return null;

  const handleInstall = async () => {
    const promptObj = installPrompt || (window as any).__hiproDeferredInstallPrompt;
    if (promptObj && typeof promptObj.prompt === "function") {
      promptObj.prompt();
      const choice = await promptObj.userChoice?.catch(() => null);
      if (choice?.outcome === "accepted") {
        setInstallPrompt(null);
        setIsInstalledApp(true);
      }
    } else {
      setShowHint((prev) => !prev);
    }
  };

  const hintModal =
    showHint ? (
      <div
        onClick={() => setShowHint(false)}
        className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 shadow-2xl p-5 space-y-3 text-xs text-slate-700"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <p className="font-black text-sm text-slate-900 leading-tight">Install as Mobile / Desktop App</p>
            </div>
            <button
              type="button"
              onClick={() => setShowHint(false)}
              aria-label="Close install instructions"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 leading-relaxed">
            <p>
              <strong>Phone (Android / Chrome):</strong> Tap <strong>⋮</strong> menu → <strong>Add to Home Screen</strong> or <strong>Install App</strong>.
            </p>
            <p>
              <strong>iPhone / iPad (Safari):</strong> Tap the <strong>Share (□↑)</strong> icon → <strong>Add to Home Screen</strong>.
            </p>
            <p>
              <strong>PC (Chrome / Edge):</strong> Click the <strong>Install (⊕)</strong> icon in the address bar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHint(false)}
            className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    ) : null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstall}
        title={`${label} (Desktop & Mobile)`}
        className={
          className ||
          (compact
            ? "inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-2xs cursor-pointer"
            : "w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs")
        }
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? "hidden sm:inline" : ""}>{label}</span>
        <Download className="w-3.5 h-3.5 opacity-80 shrink-0" />
      </button>

      {hintModal && typeof document !== "undefined" ? createPortal(hintModal, document.body) : hintModal}
    </div>
  );
}
