"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import {
  MapPin,
  Navigation,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Layers,
  ExternalLink,
  Maximize2,
} from "lucide-react";
import "leaflet/dist/leaflet.css";
import {
  LEAFLET_TILE_LAYERS,
  escapeLeafletHtml,
  type LeafletMapLayer,
} from "./leafletShared";

export interface RouteStopItem {
  id: string;
  kind: "CHECK_IN" | "CHECK_OUT" | "SITE_VISIT";
  label: string;
  employeeName: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  address: string;
  purpose: string;
  photo: string;
  timestamp: string;
  notes?: string;
}

interface OrgGeofenceItem {
  id: string;
  name: string;
  kind: "OFFICE" | "SITE";
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "0m";
  const totalMins = Math.floor(ms / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

function hasValidGps(s?: { latitude?: number; longitude?: number } | null): boolean {
  if (!s) return false;
  return Math.abs(Number(s.latitude) || 0) > 0.001 || Math.abs(Number(s.longitude) || 0) > 0.001;
}

function toIstDay(ts: string): string {
  return new Date(new Date(ts).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
}

export default function FieldRouteMap({
  stops,
  selectedStopId,
  onSelectStop,
  onZoomPhoto,
}: {
  stops: RouteStopItem[];
  selectedStopId: string | null;
  onSelectStop: (id: string) => void;
  onZoomPhoto: (photo: string) => void;
}) {
  const [mapLayer, setMapLayer] = useState<LeafletMapLayer>("street");
  const [geofences, setGeofences] = useState<OrgGeofenceItem[]>([]);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const overlaysLayerRef = useRef<any>(null);
  const markerByIdRef = useRef<Record<string, any>>({});
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;

  useEffect(() => {
    let active = true;
    fetch("/api/work/org-config", { credentials: "include" })
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success) return;
        const list: OrgGeofenceItem[] = [];
        for (const b of json.officeBranches || []) {
          if (b?.enabled !== false && hasValidGps(b)) {
            list.push({
              id: `branch-${b.id}`,
              name: b.name,
              kind: "OFFICE",
              latitude: Number(b.latitude),
              longitude: Number(b.longitude),
              radiusMeters: Number(b.radiusMeters) || 150,
            });
          }
        }
        for (const s of json.workSites || []) {
          if (s?.enabled !== false && hasValidGps(s)) {
            list.push({
              id: `site-${s.id}`,
              name: s.name,
              kind: "SITE",
              latitude: Number(s.latitude),
              longitude: Number(s.longitude),
              radiusMeters: Number(s.radiusMeters) || 150,
            });
          }
        }
        setGeofences(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const orderedStops = useMemo(() => {
    return [...stops].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [stops]);

  const gpsStops = useMemo(() => orderedStops.filter((s) => hasValidGps(s)), [orderedStops]);

  const activeStop = useMemo(() => {
    if (orderedStops.length === 0) return null;
    return orderedStops.find((s) => s.id === selectedStopId) || orderedStops[orderedStops.length - 1];
  }, [orderedStops, selectedStopId]);

  useEffect(() => {
    if (!selectedStopId && orderedStops.length > 0) {
      onSelectStop(orderedStops[orderedStops.length - 1].id);
    }
  }, [orderedStops, selectedStopId, onSelectStop]);

  const totalDistanceMeters = useMemo(() => {
    let total = 0;
    let prevGpsStop: RouteStopItem | null = null;
    for (const stop of orderedStops) {
      if (!hasValidGps(stop)) continue;
      if (prevGpsStop && toIstDay(prevGpsStop.timestamp) === toIstDay(stop.timestamp)) {
        total += haversineMeters(
          prevGpsStop.latitude,
          prevGpsStop.longitude,
          stop.latitude,
          stop.longitude
        );
      }
      prevGpsStop = stop;
    }
    return total;
  }, [orderedStops]);

  const timeSummary = useMemo(() => {
    const firstCheckIn = orderedStops.find((s) => s.kind === "CHECK_IN") || orderedStops[0];
    const checkOuts = orderedStops.filter((s) => s.kind === "CHECK_OUT");
    const lastCheckOut = checkOuts.length > 0 ? checkOuts[checkOuts.length - 1] : null;
    const endStop = lastCheckOut || orderedStops[orderedStops.length - 1];
    const shiftMs =
      firstCheckIn && endStop
        ? new Date(endStop.timestamp).getTime() - new Date(firstCheckIn.timestamp).getTime()
        : 0;
    const siteVisitCount = orderedStops.filter((s) => s.kind === "SITE_VISIT").length;

    return {
      firstInTime: firstCheckIn
        ? new Date(firstCheckIn.timestamp).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })
        : "--",
      lastOutTime: lastCheckOut
        ? new Date(lastCheckOut.timestamp).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })
        : "On Duty",
      shiftDuration: formatDuration(shiftMs),
      siteVisitCount,
    };
  }, [orderedStops]);

  // Initialize Leaflet Map cleanly once container mounts
  useEffect(() => {
    let cancelled = false;
    const el = mapContainerRef.current;
    if (!el || orderedStops.length === 0) return;

    import("leaflet").then((mod) => {
      if (cancelled || !mapContainerRef.current) return;
      const L = (mod as any).default || mod;
      leafletRef.current = L;

      if ((el as any)._leaflet_id) {
        try {
          mapInstanceRef.current?.remove();
        } catch {
          /* ignore */
        }
        delete (el as any)._leaflet_id;
      }

      const initialStop = gpsStops[gpsStops.length - 1];
      const initCenter: [number, number] = initialStop
        ? [initialStop.latitude, initialStop.longitude]
        : [25.3510922, 74.6330429];

      const map = L.map(el, {
        center: initCenter,
        zoom: 16,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      const spec = LEAFLET_TILE_LAYERS[mapLayer];
      const baseLayer = L.tileLayer(spec.url, {
        attribution: spec.attribution,
        maxZoom: spec.maxZoom,
      }).addTo(map);

      const overlayGroup = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;
      tileLayerRef.current = baseLayer;
      overlaysLayerRef.current = overlayGroup;
    });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          /* ignore */
        }
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        overlaysLayerRef.current = null;
        markerByIdRef.current = {};
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderedStops.length > 0]);

  // Swap tile layer when user switches Street / OSM Detail / Satellite
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const spec = LEAFLET_TILE_LAYERS[mapLayer];
    tileLayerRef.current = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
    }).addTo(map);
  }, [mapLayer]);

  // Redraw route polylines, geofence rings, accuracy circle, and pins
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    const group = overlaysLayerRef.current;
    if (!map || !L || !group) return;

    group.clearLayers();
    markerByIdRef.current = {};

    // 1. Draw Office & Saved Site Geofence boundary rings
    for (const g of geofences) {
      const color = g.kind === "OFFICE" ? "#059669" : "#4f46e5";
      const circle = L.circle([g.latitude, g.longitude], {
        radius: g.radiusMeters,
        color,
        weight: 1.5,
        dashArray: "5, 5",
        fillColor: color,
        fillOpacity: 0.08,
      }).addTo(group);
      circle.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;"><strong>${
          g.kind === "OFFICE" ? "🏢 Office:" : "🏗️ Saved Site:"
        } ${escapeLeafletHtml(g.name)}</strong><br/><span style="color:#64748b;">Geofence Radius: ${
          g.radiusMeters
        }m</span></div>`
      );
    }

    // 2. Draw daily route polylines grouped by IST day
    const daySegments: Record<string, [number, number][]> = {};
    for (const stop of gpsStops) {
      const dayKey = toIstDay(stop.timestamp);
      if (!daySegments[dayKey]) daySegments[dayKey] = [];
      daySegments[dayKey].push([stop.latitude, stop.longitude]);
    }
    for (const coords of Object.values(daySegments)) {
      if (coords.length >= 2) {
        L.polyline(coords, {
          color: "#2563eb",
          weight: 3.5,
          opacity: 0.8,
          dashArray: "7, 6",
        }).addTo(group);
      }
    }

    // 3. Draw Accuracy radius circle for active stop
    if (activeStop && hasValidGps(activeStop) && Number(activeStop.accuracy) > 0) {
      const acc = Math.round(Number(activeStop.accuracy));
      const accColor =
        acc <= 20 ? "#10b981" : acc <= 80 ? "#2563eb" : acc <= 150 ? "#d97706" : "#dc2626";
      L.circle([activeStop.latitude, activeStop.longitude], {
        radius: Math.min(acc, 1000),
        color: accColor,
        weight: 1.5,
        fillColor: accColor,
        fillOpacity: 0.14,
      }).addTo(group);
    }

    // 4. Plot numbered markers for every valid GPS stop
    const bounds: [number, number][] = [];
    orderedStops.forEach((stop, idx) => {
      if (!hasValidGps(stop)) return;
      bounds.push([stop.latitude, stop.longitude]);

      const isSelected = activeStop?.id === stop.id;
      const bg =
        stop.kind === "CHECK_IN"
          ? "#059669"
          : stop.kind === "CHECK_OUT"
          ? "#d97706"
          : "#2563eb";
      const badgeText =
        stop.kind === "CHECK_IN"
          ? `${idx + 1}·IN`
          : stop.kind === "CHECK_OUT"
          ? `${idx + 1}·OUT`
          : `#${idx + 1}`;

      const icon = L.divIcon({
        className: "custom-leaflet-stop-pin",
        html: `<div style="display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:26px;padding:0 7px;border-radius:9999px;background:${bg};color:#ffffff;font-weight:800;font-size:10px;font-family:monospace;border:${
          isSelected ? "3px solid #0f172a" : "2px solid #ffffff"
        };box-shadow:${
          isSelected ? "0 6px 16px rgba(15,23,42,0.42)" : "0 2px 8px rgba(15,23,42,0.28)"
        };transform:${isSelected ? "scale(1.16)" : "scale(1)"};white-space:nowrap;">${escapeLeafletHtml(
          badgeText
        )}</div>`,
        iconSize: [44, 26],
        iconAnchor: [22, 13],
      });

      const marker = L.marker([stop.latitude, stop.longitude], {
        icon,
        zIndexOffset: isSelected ? 1000 : idx * 10,
      }).addTo(group);

      const timeStr = new Date(stop.timestamp).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      marker.bindPopup(
        `<div style="font-family:sans-serif;font-size:12px;max-width:240px;line-height:1.4;">
          <div style="font-weight:800;color:#0f172a;">#${idx + 1} ${escapeLeafletHtml(stop.employeeName)}</div>
          <div style="font-size:11px;font-weight:700;color:${bg};margin-top:2px;">${escapeLeafletHtml(stop.label)} · ${escapeLeafletHtml(timeStr)}</div>
          <div style="font-size:11px;color:#334155;margin-top:4px;">${escapeLeafletHtml(stop.address || "GPS Logged")}</div>
          <div style="font-size:10px;font-family:monospace;color:#64748b;margin-top:4px;">GPS: ${stop.latitude.toFixed(5)}°, ${stop.longitude.toFixed(5)}° (±${Math.round(
            stop.accuracy || 0
          )}m)</div>
        </div>`
      );

      marker.on("click", () => {
        onSelectStopRef.current(stop.id);
      });

      markerByIdRef.current[stop.id] = marker;
    });

    if (activeStop && hasValidGps(activeStop)) {
      map.flyTo([activeStop.latitude, activeStop.longitude], Math.max(map.getZoom(), 17), {
        duration: 0.45,
      });
      const m = markerByIdRef.current[activeStop.id];
      if (m) m.openPopup();
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
    }
  }, [orderedStops, gpsStops, activeStop, geofences]);

  const handleFitAllStops = () => {
    const map = mapInstanceRef.current;
    if (!map || gpsStops.length === 0) return;
    if (gpsStops.length === 1) {
      map.flyTo([gpsStops[0].latitude, gpsStops[0].longitude], 17, { duration: 0.45 });
      return;
    }
    const pts = gpsStops.map((s) => [s.latitude, s.longitude] as [number, number]);
    map.fitBounds(pts, { padding: [45, 45], maxZoom: 17 });
  };

  if (orderedStops.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
        No GPS check-ins or site visits match your selected staff/date filters to plot on the map.
      </div>
    );
  }

  const mapTargetStop = hasValidGps(activeStop)
    ? activeStop
    : [...orderedStops].reverse().find((s) => hasValidGps(s)) || null;

  return (
    <div className="space-y-4">
      {/* Daily Time, Shift & Distance Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">First Check-In</p>
          <p className="text-sm font-black text-emerald-700 mt-0.5 font-mono">{timeSummary.firstInTime}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Last Check-Out</p>
          <p className="text-sm font-black text-amber-700 mt-0.5 font-mono">{timeSummary.lastOutTime}</p>
        </div>
        <div className="rounded-2xl bg-blue-50/60 border border-blue-200/80 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 font-mono">Total Shift Time</p>
          <p className="text-sm font-black text-blue-900 mt-0.5 font-mono">{timeSummary.shiftDuration}</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Site Visits</p>
          <p className="text-sm font-black text-slate-900 mt-0.5 font-mono">{timeSummary.siteVisitCount} Stops</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-2xs col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Route Distance</p>
          <p className="text-sm font-black text-slate-900 mt-0.5 font-mono">{formatDistance(totalDistanceMeters)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Daily Route Timeline */}
        <div className="order-2 lg:order-1 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4 max-h-[300px] lg:max-h-[640px] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="min-w-0">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 font-mono">
                Daily Route Timeline ({orderedStops.length} Pins)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Est. route travel: <strong className="text-slate-800">{formatDistance(totalDistanceMeters)}</strong>
              </p>
            </div>
            <Navigation className="w-4 h-4 text-blue-600 shrink-0" />
          </div>

          <div className="space-y-2.5">
            {orderedStops.map((stop, idx) => {
              const isSelected = activeStop?.id === stop.id;
              const prevStop = idx > 0 ? orderedStops[idx - 1] : null;
              const sameDay = prevStop ? toIstDay(prevStop.timestamp) === toIstDay(stop.timestamp) : false;
              const validGps = hasValidGps(stop);
              const distFromPrev =
                prevStop && sameDay && validGps && hasValidGps(prevStop)
                  ? haversineMeters(
                      prevStop.latitude,
                      prevStop.longitude,
                      stop.latitude,
                      stop.longitude
                    )
                  : 0;
              const timeDiffMs =
                prevStop && sameDay
                  ? new Date(stop.timestamp).getTime() - new Date(prevStop.timestamp).getTime()
                  : 0;
              const isHighPrecision = validGps && stop.accuracy <= 20;
              const isCoarse = validGps && stop.accuracy > 60;

              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => onSelectStop(stop.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? "bg-blue-50/70 border-blue-400 ring-1 ring-blue-500/20"
                      : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono truncate min-w-0 ${
                        stop.kind === "CHECK_IN"
                          ? "bg-emerald-100 text-emerald-800"
                          : stop.kind === "CHECK_OUT"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      #{idx + 1} · {stop.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <Clock className="w-3 h-3 shrink-0" />
                      {new Date(stop.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>

                  <p className="text-xs font-bold text-slate-900 truncate">{stop.employeeName}</p>
                  <p className="text-[11px] text-slate-700 font-medium line-clamp-2">{stop.address || "Location recorded"}</p>
                  {validGps && (
                    <p className="text-[10px] font-mono text-slate-500">
                      GPS: {stop.latitude.toFixed(6)}°, {stop.longitude.toFixed(6)}°
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-[10px] font-mono">
                    {validGps ? (
                      <span
                        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-bold ${
                          isCoarse
                            ? "bg-red-100 text-red-700"
                            : isHighPrecision
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {isCoarse ? <AlertTriangle className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                        ±{Math.round(stop.accuracy || 0)}m
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold bg-slate-200 text-slate-700">
                        Manual Entry (No GPS)
                      </span>
                    )}
                    {idx > 0 && sameDay && (
                      <span className="text-slate-500 font-bold">
                        {distFromPrev > 0 ? `+${formatDistance(distFromPrev)} · ` : ""}+{formatDuration(timeDiffMs)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Interactive Open-Source Leaflet Route Map + Active Pin Inspector */}
        <div className="order-1 lg:order-2 lg:col-span-2 rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
          {activeStop && (
            <>
              <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    <p className="text-xs font-black text-slate-900 truncate">
                      {activeStop.employeeName} — {activeStop.label}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                    {hasValidGps(activeStop)
                      ? `${activeStop.latitude.toFixed(6)}°, ${activeStop.longitude.toFixed(6)}° · Precision ±${Math.round(activeStop.accuracy || 0)}m`
                      : "Admin Manual Attendance (No GPS Coordinates)"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {gpsStops.length > 1 && (
                    <button
                      type="button"
                      onClick={handleFitAllStops}
                      className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      title="Zoom map to show all route stops"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-indigo-600" />
                      <span>All Route</span>
                    </button>
                  )}

                  <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-0.5">
                    {(["street", "osm", "satellite"] as LeafletMapLayer[]).map((layerId) => (
                      <button
                        key={layerId}
                        type="button"
                        onClick={() => setMapLayer(layerId)}
                        className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                          mapLayer === layerId
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {layerId === "street" && <Layers className="w-3 h-3" />}
                        <span>{LEAFLET_TILE_LAYERS[layerId].label}</span>
                      </button>
                    ))}
                  </div>

                  {mapTargetStop && hasValidGps(mapTargetStop) && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${mapTargetStop.latitude},${mapTargetStop.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Google Maps</span>
                    </a>
                  )}
                </div>
              </div>

              <div className="w-full h-[300px] sm:h-[400px] bg-slate-100 relative z-0 isolate overflow-hidden">
                <div ref={mapContainerRef} className="w-full h-full" />
              </div>

              <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-white">
                {activeStop.photo && (
                  <button
                    type="button"
                    onClick={() => onZoomPhoto(activeStop.photo)}
                    className="w-28 h-20 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={activeStop.photo} alt={activeStop.label} className="w-full h-full object-cover" />
                  </button>
                )}
                <div className="min-w-0 flex-1 space-y-1 text-xs">
                  <p className="font-bold text-slate-900">{activeStop.address}</p>
                  {activeStop.notes && <p className="text-slate-600">{activeStop.notes}</p>}
                  <p className="text-[10px] font-mono text-slate-400">
                    {new Date(activeStop.timestamp).toLocaleString("en-IN")} · Purpose: {activeStop.purpose}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
