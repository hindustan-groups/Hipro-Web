"use client";

const MEMORY_HUB_KEY = "__qr_hub_public__";
const firmMemoryCache = new Map<string, { data: any; ts: number }>();
let hubMemoryCache: { data: any; ts: number } | null = null;
const inflightFirms = new Map<string, Promise<any>>();

const TTL_MS = 60_000;

export function getCachedHub(): any | null {
  if (hubMemoryCache && Date.now() - hubMemoryCache.ts < TTL_MS) {
    return hubMemoryCache.data;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(MEMORY_HUB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - parsed.ts < TTL_MS * 5) {
          hubMemoryCache = parsed;
          return parsed.data;
        }
      }
    } catch {}
  }
  return null;
}

export function setCachedHub(data: any) {
  const entry = { data, ts: Date.now() };
  hubMemoryCache = entry;
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(MEMORY_HUB_KEY, JSON.stringify(entry));
    } catch {}
  }
}

export function getCachedFirm(slug: string): any | null {
  const key = slug.toLowerCase();
  const mem = firmMemoryCache.get(key);
  if (mem && Date.now() - mem.ts < TTL_MS) {
    return mem.data;
  }
  if (typeof window !== "undefined") {
    try {
      const raw = sessionStorage.getItem(`__qr_firm_${key}__`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - parsed.ts < TTL_MS * 5) {
          firmMemoryCache.set(key, parsed);
          return parsed.data;
        }
      }
    } catch {}
  }
  return null;
}

export function setCachedFirm(slug: string, data: any) {
  const key = slug.toLowerCase();
  const entry = { data, ts: Date.now() };
  firmMemoryCache.set(key, entry);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(`__qr_firm_${key}__`, JSON.stringify(entry));
    } catch {}
  }
}

export async function prefetchFirm(slug: string) {
  const key = slug.toLowerCase();
  if (getCachedFirm(key) || inflightFirms.has(key)) return;
  const p = fetch(`/api/qr-hub/public/firms/${encodeURIComponent(key)}?preview=1`)
    .then((r) => r.json())
    .then((json) => {
      if (json.success && json.data?.firm) {
        setCachedFirm(key, json.data.firm);
      }
    })
    .catch(() => {})
    .finally(() => {
      inflightFirms.delete(key);
    });
  inflightFirms.set(key, p);
}
