"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, X, Check, Loader2 } from "lucide-react";
import "leaflet/dist/leaflet.css";
import { LEAFLET_TILE_LAYERS, type LeafletMapLayer } from "./leafletShared";

interface LeafletPinPickerModalProps {
  isOpen: boolean;
  title: string;
  initialLat?: number | string;
  initialLng?: number | string;
  initialRadius?: number | string;
  onClose: () => void;
  onConfirm: (result: {
    latitude: string;
    longitude: string;
    radiusMeters: string;
    address?: string;
    city?: string;
  }) => void;
}

export default function LeafletPinPickerModal({
  isOpen,
  title,
  initialLat,
  initialLng,
  initialRadius = 150,
  onClose,
  onConfirm,
}: LeafletPinPickerModalProps) {
  const parsedInitLat = Number(initialLat);
  const parsedInitLng = Number(initialLng);
  const hasInit =
    Number.isFinite(parsedInitLat) &&
    Number.isFinite(parsedInitLng) &&
    (Math.abs(parsedInitLat) > 0.001 || Math.abs(parsedInitLng) > 0.001);

  const [lat, setLat] = useState<number>(hasInit ? parsedInitLat : 25.3510922);
  const [lng, setLng] = useState<number>(hasInit ? parsedInitLng : 74.6330429);
  const [radiusMeters, setRadiusMeters] = useState<number>(
    Math.min(1000, Math.max(25, Number(initialRadius) || 150))
  );
  const [mapLayer, setMapLayer] = useState<LeafletMapLayer>("street");
  const [resolvedAddress, setResolvedAddress] = useState<string>("");
  const [resolvedCity, setResolvedCity] = useState<string>("");
  const [resolvingAddr, setResolvingAddr] = useState<boolean>(false);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const tileRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const radiusRef = useRef(radiusMeters);
  radiusRef.current = radiusMeters;

  useEffect(() => {
    if (!isOpen) return;
    const pLat = Number(initialLat);
    const pLng = Number(initialLng);
    const valid =
      Number.isFinite(pLat) &&
      Number.isFinite(pLng) &&
      (Math.abs(pLat) > 0.001 || Math.abs(pLng) > 0.001);
    setLat(valid ? pLat : 25.3510922);
    setLng(valid ? pLng : 74.6330429);
    setRadiusMeters(Math.min(1000, Math.max(25, Number(initialRadius) || 150)));
  }, [isOpen, initialLat, initialLng, initialRadius]);

  // Lookup readable address whenever picked coordinates change
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setResolvingAddr(true);
      try {
        const res = await fetch(
          `/api/work/reverse-geocode?lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`,
          { credentials: "include", signal: controller.signal }
        );
        const json = await res.json();
        if (json?.success) {
          setResolvedAddress(json.address || "");
          setResolvedCity(json.city || "");
        }
      } catch {
        /* ignore aborted or network errors */
      } finally {
        setResolvingAddr(false);
      }
    }, 350);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isOpen, lat, lng]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const el = containerRef.current;
    if (!el) return;

    import("leaflet").then((mod) => {
      if (cancelled || !containerRef.current) return;
      const L = (mod as any).default || mod;
      leafletRef.current = L;

      if ((el as any)._leaflet_id) {
        try {
          mapRef.current?.remove();
        } catch {
          /* ignore */
        }
        delete (el as any)._leaflet_id;
      }

      const map = L.map(el, {
        center: [lat, lng],
        zoom: 17,
        zoomControl: true,
      });

      const spec = LEAFLET_TILE_LAYERS[mapLayer];
      tileRef.current = L.tileLayer(spec.url, {
        attribution: spec.attribution,
        maxZoom: spec.maxZoom,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "custom-leaflet-picker-pin",
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: pinIcon,
      }).addTo(map);

      const circle = L.circle([lat, lng], {
        radius: radiusRef.current,
        color: "#059669",
        weight: 2,
        dashArray: "5, 5",
        fillColor: "#10b981",
        fillOpacity: 0.16,
      }).addTo(map);

      const updatePos = (nextLat: number, nextLng: number) => {
        setLat(Number(nextLat.toFixed(7)));
        setLng(Number(nextLng.toFixed(7)));
        marker.setLatLng([nextLat, nextLng]);
        circle.setLatLng([nextLat, nextLng]);
      };

      marker.on("dragend", () => {
        const p = marker.getLatLng();
        updatePos(p.lat, p.lng);
      });

      map.on("click", (e: any) => {
        updatePos(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      markerRef.current = marker;
      circleRef.current = circle;

      setTimeout(() => map.invalidateSize(), 120);
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        try {
          mapRef.current.remove();
        } catch {
          /* ignore */
        }
        mapRef.current = null;
        tileRef.current = null;
        markerRef.current = null;
        circleRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Swap tile layer
  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const spec = LEAFLET_TILE_LAYERS[mapLayer];
    tileRef.current = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
    }).addTo(map);
  }, [mapLayer]);

  // Update live radius circle
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(radiusMeters);
    }
  }, [radiusMeters]);

  const handleLocateMe = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(7));
        const nextLng = Number(pos.coords.longitude.toFixed(7));
        setLat(nextLat);
        setLng(nextLng);
        markerRef.current?.setLatLng([nextLat, nextLng]);
        circleRef.current?.setLatLng([nextLat, nextLng]);
        mapRef.current?.flyTo([nextLat, nextLng], 18, { duration: 0.45 });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">{title}</h3>
              <p className="text-[11px] text-slate-500">Tap map or drag green pin directly onto your building roof</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map picker"
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-0.5">
            {(["street", "osm", "satellite"] as LeafletMapLayer[]).map((layerId) => (
              <button
                key={layerId}
                type="button"
                onClick={() => setMapLayer(layerId)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  mapLayer === layerId ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {LEAFLET_TILE_LAYERS[layerId].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={locatingGps}
            onClick={handleLocateMe}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
          >
            <Navigation className="w-3 h-3" />
            <span>{locatingGps ? "Locating..." : "Locate Me (GPS)"}</span>
          </button>
        </div>

        <div className="w-full h-[270px] sm:h-[340px] bg-slate-100 relative z-0 isolate overflow-hidden shrink-0">
          <div ref={containerRef} className="w-full h-full" />
        </div>

        <div className="p-4 sm:p-5 space-y-3 text-xs border-t border-slate-100 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="font-mono font-bold text-slate-900">
                📍 {lat.toFixed(6)}°, {lng.toFixed(6)}°
              </p>
              <p className="text-[11px] text-slate-600 truncate mt-0.5 flex items-center gap-1">
                {resolvingAddr ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>Looking up address...</span>
                  </>
                ) : (
                  <span>{resolvedAddress || "Pin positioned — ready to save"}</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                Radius: <span className="font-mono text-emerald-700">{radiusMeters}m</span>
              </label>
              <input
                type="range"
                min={50}
                max={500}
                step={25}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-24 accent-emerald-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] sm:min-h-0 px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm({
                  latitude: lat.toFixed(6),
                  longitude: lng.toFixed(6),
                  radiusMeters: String(radiusMeters),
                  address: resolvedAddress,
                  city: resolvedCity,
                });
                onClose();
              }}
              className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Use This Pin</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
