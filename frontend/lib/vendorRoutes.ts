"use client";

import { useEffect, useState } from "react";

export function isVendorSubdomainHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = (window.location.hostname || "").toLowerCase();
  return (
    host === "vendor.hindustanprojects.in" ||
    host === "empanelment.hindustanprojects.in" ||
    host === "vender.hindustanprojects.in"
  );
}

/**
 * Resolves canonical `/empanelment/*` links cleanly on both primary domain
 * (`www.hindustanprojects.in/empanelment/*`) and dedicated vendor subdomain
 * (`vendor.hindustanprojects.in/*`) once mounted on the client, avoiding extra
 * server 307 redirects without causing SSR hydration mismatch.
 */
export function useVendorHrefResolver() {
  const [isSubdomain, setIsSubdomain] = useState(false);

  useEffect(() => {
    setIsSubdomain(isVendorSubdomainHost());
  }, []);

  const toHref = (canonicalPath: string): string => {
    if (!isSubdomain || !canonicalPath.startsWith("/empanelment")) {
      return canonicalPath;
    }
    const stripped = canonicalPath.replace(/^\/empanelment/, "");
    return stripped || "/";
  };

  return { isSubdomain, toHref };
}
