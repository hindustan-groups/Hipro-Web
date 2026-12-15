"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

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

      {showHint && (
        <div className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-slate-200 shadow-2xl p-3 text-[11px] text-slate-700 z-50 leading-snug">
          <p className="font-black text-slate-900 mb-1">Install as Desktop / Mobile App</p>
          <p>
            Chrome / Edge (PC): Click the <strong>Install icon (⊕)</strong> in the address bar or menu (<strong>⋮</strong>) → <strong>Install HiPRO HQ</strong>.
          </p>
          <p className="mt-1">
            Phone (Android/iOS): Tap <strong>⋮</strong> or <strong>Share</strong> → <strong>Add to Home Screen</strong>.
          </p>
        </div>
      )}
    </div>
  );
}
