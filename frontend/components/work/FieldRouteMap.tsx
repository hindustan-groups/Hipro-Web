"use client";

import { useMemo, useState, useEffect } from "react";
import { MapPin, Navigation, Clock, AlertTriangle, CheckCircle2, Layers, ExternalLink } from "lucide-react";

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
  const [mapLayer, setMapLayer] = useState<"m" | "k">("m"); // 'm' = street, 'k' = satellite

  const orderedStops = useMemo(() => {
    return [...stops].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [stops]);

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

  const embedUrl = mapTargetStop
    ? `https://maps.google.com/maps?q=${mapTargetStop.latitude},${mapTargetStop.longitude}&t=${mapLayer}&z=18&ie=UTF8&iwloc=&output=embed`
    : "";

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
      <div className="order-2 lg:order-1 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4 max-h-[280px] lg:max-h-[640px] overflow-y-auto">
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

      {/* Right: In-Built Interactive Map + Active Pin Inspector */}
      <div className="order-1 lg:order-2 lg:col-span-2 rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
        {activeStop && (
          <>
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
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

              <div className="flex flex-wrap items-center gap-2">
                {hasValidGps(activeStop) && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${activeStop.latitude},${activeStop.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in Google Maps</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setMapLayer(mapLayer === "m" ? "k" : "m")}
                  className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>{mapLayer === "m" ? "Satellite View" : "Street View"}</span>
                </button>
              </div>
            </div>

            <div className="w-full h-[270px] sm:h-[380px] bg-slate-100 relative">
              <iframe
                key={`${activeStop.id}-${mapLayer}`}
                title="In-Built GPS Field Map"
                src={embedUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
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
