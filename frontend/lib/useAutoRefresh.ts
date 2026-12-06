"use client";

import { useEffect, useRef } from "react";

/**
 * Periodically invokes `callback` while the browser tab is visible and
 * immediately syncs when the user returns to the tab/window.
 */
export function useAutoRefresh(
  callback: () => void | Promise<void>,
  intervalMs = 30000,
  enabled = true,
) {
  const cbRef = useRef(callback);
  const lastRunRef = useRef<number>(0);

  useEffect(() => {
    cbRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return;

    const trigger = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      const now = Date.now();
      if (now - lastRunRef.current < 3000) return;
      lastRunRef.current = now;
      void cbRef.current();
    };

    const timer = window.setInterval(trigger, intervalMs);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        trigger();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", trigger);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", trigger);
    };
  }, [intervalMs, enabled]);
}
