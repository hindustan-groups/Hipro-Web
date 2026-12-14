"use client";

import React, { createContext, useContext } from "react";

export type PortalLang = "en" | "hi";

export interface VendorPortalUser {
  id: string;
  email: string;
  status: string;
  applicationId: string;
  application?: {
    id: string;
    trackingId: string;
    companyName: string;
    tradeName?: string | null;
    entityType?: string | null;
    supplierType?: string | null;
    category?: string | null;
    primaryRole?: string | null;
    skillsDetails?: string | null;
    tier: string;
    status: string;
    city?: string | null;
    phone: string;
    contactName: string;
    passportPhotoUrl?: string | null;
    adminRemarks?: string | null;
    hasAadhar?: boolean;
    hasPanCard?: boolean;
    documentsPending?: boolean;
  };
}

export interface VendorPortalContextType {
  vendor: VendorPortalUser | null;
  loading: boolean;
  lang: PortalLang;
  setLang: (lang: PortalLang) => void;
  t: (en: string, hi: string) => string;
  refreshVendor: () => Promise<void>;
  logout: () => Promise<void>;
}

export const VendorPortalContext = createContext<VendorPortalContextType>({
  vendor: null,
  loading: true,
  lang: "en",
  setLang: () => {},
  t: (en) => en,
  refreshVendor: async () => {},
  logout: async () => {},
});

export const useVendorPortal = () => useContext(VendorPortalContext);

export function getVendorToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("vendor_token") || localStorage.getItem("hipro_vendor_token");
}

export function getVendorAuthHeaders(): Record<string, string> {
  const token = getVendorToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function vendorFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  const token = getVendorToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });
}

// Fast in-memory + sessionStorage SWR cache so tab switches are instant (0ms)
const memoryPortalCache = new Map<string, any>();

function cacheKey(key: string): string {
  const token = getVendorToken();
  const suffix = token ? token.slice(-10) : "anon";
  return `hipro_vp_${suffix}_${key}`;
}

export function getPortalCache<T = any>(key: string): T | null {
  const fullKey = cacheKey(key);
  if (memoryPortalCache.has(fullKey)) {
    return memoryPortalCache.get(fullKey) as T;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(fullKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    memoryPortalCache.set(fullKey, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function setPortalCache<T = any>(key: string, value: T): void {
  const fullKey = cacheKey(key);
  memoryPortalCache.set(fullKey, value);
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(fullKey, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors for large payloads; in-memory Map still works
  }
}

export function clearPortalCache(): void {
  memoryPortalCache.clear();
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith("hipro_vp_")) toRemove.push(k);
    }
    toRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
