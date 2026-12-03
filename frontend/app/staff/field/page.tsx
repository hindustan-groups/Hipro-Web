"use client";

import { useEffect, useState, useCallback } from "react";
import { MapPin, Camera, LogIn, LogOut, Loader2, Map, X } from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import FieldRouteMap, { type RouteStopItem } from "@/components/work/FieldRouteMap";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffFieldPage() {
  const [tab, setTab] = useState<"checkins" | "visits" | "map">("checkins");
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

  const combinedRouteStops: RouteStopItem[] = [
    ...checkIns.map((ci) => ({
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
    ...siteVisits.map((sv) => ({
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

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900">My Field GPS &amp; Site Visits</h1>
            <p className="text-xs text-slate-500">Capture live GPS check-ins, check-outs &amp; daily site visits.</p>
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
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 active:scale-[0.98] text-white text-xs font-bold cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" /> Check-In
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode("ATTENDANCE");
              setModalInitialType("CHECK_OUT");
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 active:scale-[0.98] text-white text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Check-Out
          </button>
          <button
            type="button"
            onClick={() => {
              setModalMode("DESTINATION");
              setModalOpen(true);
            }}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 active:scale-[0.98] text-white text-xs font-bold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> Log Site Visit
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setTab("checkins")} className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "checkins" ? "bg-slate-900 text-white" : "bg-white border border-slate-200"}`}>
          Check-Ins ({checkIns.length})
        </button>
        <button type="button" onClick={() => setTab("visits")} className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "visits" ? "bg-slate-900 text-white" : "bg-white border border-slate-200"}`}>
          Site Visits ({siteVisits.length})
        </button>
        <button type="button" onClick={() => setTab("map")} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "map" ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-blue-700"}`}>
          <Map className="w-3.5 h-3.5" /> My Daily Route Map ({combinedRouteStops.length})
        </button>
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
          {(tab === "checkins" ? checkIns : siteVisits).map((item) => (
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
