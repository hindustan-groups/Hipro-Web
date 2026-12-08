"use client";

const memCache = new Map<string, { ts: number; data: any }>();

export async function fetchCachedJson<T = any>(
  url: string,
  options?: { headers?: Record<string, string>; ttlMs?: number; force?: boolean }
): Promise<T | null> {
  const ttlMs = options?.ttlMs ?? 60000;
  const cacheKey = `hp_fc_${url}_${options?.headers?.["x-work-portal"] || "admin"}`;
  const now = Date.now();

  if (!options?.force) {
    const mem = memCache.get(cacheKey);
    if (mem && now - mem.ts < ttlMs) {
      return mem.data as T;
    }
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ts && now - parsed.ts < ttlMs && parsed.data) {
            memCache.set(cacheKey, parsed);
            return parsed.data as T;
          }
        }
      } catch {}
    }
  }

  try {
    const res = await fetch(url, {
      credentials: "include",
      headers: options?.headers,
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success !== false) {
      const entry = { ts: now, data: json };
      memCache.set(cacheKey, entry);
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify(entry));
        } catch {}
      }
    }
    return json as T;
  } catch {
    return null;
  }
}

export function invalidateFastCache(prefix?: string) {
  for (const k of Array.from(memCache.keys())) {
    if (!prefix || k.includes(prefix)) memCache.delete(k);
  }
  if (typeof window !== "undefined") {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith("hp_fc_") && (!prefix || k.includes(prefix))) {
          sessionStorage.removeItem(k);
        }
      }
    } catch {}
  }
}
