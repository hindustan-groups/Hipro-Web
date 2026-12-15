"use client";

import { useEffect, useState, useCallback } from "react";
import { MapPin, Camera, LogIn, LogOut, Loader2, Map, X } from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import FieldRouteMap, { type RouteStopItem } from "@/components/work/FieldRouteMap";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffFieldPage() {
  const [tab, setTab] = useState<"checkins" | "visits" | "map">("checkins");
  const [selectedDate, setSelectedDate] = useState(() => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10));
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [siteVisits, setSiteVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ATTENDANCE" | "DESTINATION">("ATTENDANCE");
  const [modalInitialType, setModalInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ciRes, svRes] = await Promise.all([
        fetch("/api/work/field-checkins", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/site-visits", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
      ]);
      const ciJson = await ciRes.json();
      const svJson = await svRes.json();
      if (ciJson?.success) setCheckIns(ciJson.checkIns || []);
      if (svJson?.success) setSiteVisits(svJson.siteVisits || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toIstDateStr = (ts: string) =>
    new Date(new Date(ts).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);

  const visibleCheckIns = selectedDate
    ? checkIns.filter((ci) => toIstDateStr(ci.timestamp) === selectedDate)
    : checkIns;
  const visibleSiteVisits = selectedDate
    ? siteVisits.filter((sv) => toIstDateStr(sv.timestamp) === selectedDate)
    : siteVisits;

  const combinedRouteStops: RouteStopItem[] = [
    ...visibleCheckIns.map((ci) => ({
      id: ci.id,
      kind: (ci.type === "CHECK_OUT" ? "CHECK_OUT" : "CHECK_IN") as "CHECK_IN" | "CHECK_OUT",
      label: ci.type,
      employeeName: ci.employee?.name || "Me",
      latitude: ci.latitude,
      longitude: ci.longitude,
      accuracy: ci.accuracy || 0,
      address: ci.address || "",
      purpose: ci.purpose || "",
      photo: ci.photo,
      timestamp: ci.timestamp,
      notes: ci.notes || "",
    })),
    ...visibleSiteVisits.map((sv) => ({
      id: sv.id,
      kind: "SITE_VISIT" as const,
      label: `STOP #${sv.stopNumber} · ${sv.destinationName}`,
      employeeName: sv.employee?.name || "Me",
      latitude: sv.latitude,
      longitude: sv.longitude,
      accuracy: sv.accuracy || 0,
      address: sv.address || sv.destinationName,
      purpose: sv.purpose || "",
      photo: sv.photo,
      timestamp: sv.timestamp,
      notes: sv.workDone || "",
    })),
  ];

  const todayIst = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const todayCheckLogs = checkIns.filter(
    (ci) => new Date(new Date(ci.timestamp).getTime() + 5.5 * 3600000).toISOString().slice(0, 10) === todayIst
  );
  const latestTodayCheck = todayCheckLogs[0] || null;
  const isCheckedInNow = latestTodayCheck?.type === "CHECK_IN";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">My Field GPS &amp; Site Visits</h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black font-mono border shrink-0 ${
                  isCheckedInNow
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {isCheckedInNow
                  ? `Checked In · ${new Date(latestTodayCheck.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                  : latestTodayCheck?.type === "CHECK_OUT"
                  ? `Checked Out · ${new Date(latestTodayCheck.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
                  : "Not Checked In Today"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Capture live GPS check-ins, check-outs &amp; daily site visits.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setModalMode("ATTENDANCE");
              setModalInitialType("CHECK_IN");
              setModalOpen(true);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl active:scale-[0.98] text-xs font-bold cursor-pointer ${
              isCheckedInNow
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-emerald-600 text-white shadow-xs"
            }`}
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" /> <span>Check-In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode("ATTENDANCE");
              setModalInitialType("CHECK_OUT");
              setModalOpen(true);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl active:scale-[0.98] text-xs font-bold cursor-pointer ${
              isCheckedInNow
                ? "bg-amber-600 text-white shadow-xs ring-2 ring-amber-300"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" /> <span>Check-Out</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode("DESTINATION");
              setModalOpen(true);
            }}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 active:scale-[0.98] text-white text-xs font-bold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" /> <span>Log Site Visit</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setTab("checkins")} className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "checkins" ? "bg-slate-900 text-white" : "bg-white border border-slate-200"}`}>
            Check-Ins ({visibleCheckIns.length})
          </button>
          <button type="button" onClick={() => setTab("visits")} className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "visits" ? "bg-slate-900 text-white" : "bg-white border border-slate-200"}`}>
            Site Visits ({visibleSiteVisits.length})
          </button>
          <button type="button" onClick={() => setTab("map")} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "map" ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-blue-700"}`}>
            <Map className="w-3.5 h-3.5" /> My Daily Route Map ({combinedRouteStops.length})
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSelectedStopId(null);
            }}
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 font-mono font-bold text-slate-800"
          />
          {selectedDate ? (
            <button
              type="button"
              onClick={() => {
                setSelectedDate("");
                setSelectedStopId(null);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
            >
              All Dates
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayIst);
                setSelectedStopId(null);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold cursor-pointer"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" /></div>
      ) : tab === "map" ? (
        <FieldRouteMap
          stops={combinedRouteStops}
          selectedStopId={selectedStopId}
          onSelectStop={setSelectedStopId}
          onZoomPhoto={setZoomedPhoto}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(tab === "checkins" ? visibleCheckIns : visibleSiteVisits).map((item) => (
            <div key={item.id} className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <button type="button" onClick={() => setZoomedPhoto(item.photo)} className="aspect-video w-full bg-slate-900 cursor-pointer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.photo} alt="GPS Proof" className="w-full h-full object-cover" />
              </button>
              <div className="p-4 text-xs space-y-1.5">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="font-bold text-blue-700">{tab === "checkins" ? item.type : `STOP #${item.stopNumber} · ${item.destinationName}`}</span>
                  <span className="text-slate-400">{new Date(item.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</span>
                </div>
                <p className="text-slate-700 line-clamp-2">{item.address || item.workDone}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStopId(item.id);
                    setTab("map");
                  }}
                  className="text-blue-600 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Map className="w-3 h-3" /> View on Map
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GPSMapCameraModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={loadData}
        mode={modalMode}
        initialType={modalInitialType}
        nextStopNumber={siteVisits.length + 1}
        portal="staff"
      />

      {zoomedPhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setZoomedPhoto(null)}>
          <button type="button" className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomedPhoto} alt="Zoomed Proof" className="max-w-4xl w-full rounded-2xl" />
        </div>
      )}
    </div>
  );
}
