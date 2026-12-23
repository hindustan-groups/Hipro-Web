"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { MapPin, Camera, LogIn, LogOut, Loader2, Map, X, Download, Printer } from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import FieldRouteMap, { type RouteStopItem } from "@/components/work/FieldRouteMap";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv } from "@/lib/exportUtils";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffFieldPage() {
  const [tab, setTab] = useState<"checkins" | "visits" | "map">("checkins");
  const [selectedDate, setSelectedDate] = useState(() => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10));
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [siteVisits, setSiteVisits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ATTENDANCE" | "DESTINATION">("ATTENDANCE");
  const [modalInitialType, setModalInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);
  const [todayStatus, setTodayStatus] = useState<any>(null);
  const [showPrintField, setShowPrintField] = useState(false);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const qs = selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : "";
      const [ciRes, svRes, statusRes] = await Promise.all([
        fetch(`/api/work/field-checkins${qs}`, { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch(`/api/work/site-visits${qs}`, { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/attendance/today-status", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
      ]);
      const ciJson = await ciRes.json();
      const svJson = await svRes.json();
      const stJson = await statusRes.json().catch(() => null);
      if (ciJson?.success) setCheckIns(ciJson.checkIns || []);
      if (svJson?.success) setSiteVisits(svJson.siteVisits || []);
      if (stJson?.success) setTodayStatus(stJson);
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const applyParams = (href?: string) => {
      const sp = getSearchParamsFromHrefOrWindow(href);
      const qTab = sp.get("tab");
      const qStopId = sp.get("stopId");
      if (qTab === "checkins" || qTab === "visits" || qTab === "map") {
        setTab(qTab);
      }
      if (qStopId) {
        setSelectedStopId(qStopId);
        setSelectedDate("");
      }
    };
    applyParams();
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href;
      applyParams(href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, []);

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
  const isCheckedInNow = todayStatus ? Boolean(todayStatus.isCheckedInNow) : latestTodayCheck?.type === "CHECK_IN";
  const hasCheckedInToday = todayStatus ? Boolean(todayStatus.hasCheckedIn) : todayCheckLogs.some((c) => c.type === "CHECK_IN");

  const handleExportMyFieldCsv = () => {
    const headers = ["Kind", "Type / Destination", "Purpose", "Latitude", "Longitude", "Accuracy (m)", "Address / Notes", "Timestamp IST"];
    const rows = [
      ...visibleCheckIns.map((c) => [
        "ATTENDANCE",
        c.type,
        c.purpose || "",
        String(c.latitude),
        String(c.longitude),
        String(Math.round(c.accuracy || 0)),
        c.address || "",
        new Date(c.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      ]),
      ...visibleSiteVisits.map((v) => [
        "SITE_VISIT",
        `STOP #${v.stopNumber} ${v.destinationName}`,
        v.purpose || "",
        String(v.latitude),
        String(v.longitude),
        String(Math.round(v.accuracy || 0)),
        v.workDone || v.address || "",
        new Date(v.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      ]),
    ];
    downloadExcelCsv(`my-field-gps-${selectedDate || "all"}.csv`, headers, rows);
  };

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
            disabled={!isCheckedInNow}
            title={!hasCheckedInToday ? "Pehle Check-In karein, tab Check-Out unlock hoga" : !isCheckedInNow ? "Already Checked-Out" : "Mark Shift Check-Out"}
            onClick={() => {
              setModalMode("ATTENDANCE");
              setModalInitialType("CHECK_OUT");
              setModalOpen(true);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl active:scale-[0.98] text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed ${
              isCheckedInNow
                ? "bg-amber-600 text-white shadow-xs ring-2 ring-amber-300 cursor-pointer"
                : "bg-slate-100 text-slate-400 border border-slate-200"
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
            <Map className="w-3.5 h-3.5 shrink-0" /> <span>My Daily Route Map ({combinedRouteStops.length})</span>
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs w-full sm:w-auto">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSelectedStopId(null);
            }}
            className="flex-1 sm:flex-initial min-w-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-mono font-bold text-slate-800"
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
          <button
            type="button"
            onClick={handleExportMyFieldCsv}
            className="h-9 px-2.5 inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintField(true)}
            className="h-9 px-2.5 inline-flex items-center gap-1 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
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
      ) : (tab === "checkins" ? visibleCheckIns : visibleSiteVisits).length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
          No {tab === "checkins" ? "check-in records" : "site visits"} found {selectedDate ? `for ${selectedDate}` : ""}.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(tab === "checkins" ? visibleCheckIns : visibleSiteVisits).map((item) => (
            <div key={item.id} className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
              {item.photo ? (
                <button type="button" onClick={() => setZoomedPhoto(item.photo)} className="aspect-video w-full bg-slate-900 cursor-pointer block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.photo} alt="GPS Proof" className="w-full h-full object-cover" />
                </button>
              ) : (
                <div className="aspect-video w-full bg-slate-100 flex items-center justify-center text-[11px] font-bold text-slate-400">
                  Manual Entry (No Photo)
                </div>
              )}
              <div className="p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="font-bold text-blue-700 truncate min-w-0">{tab === "checkins" ? item.type : `STOP #${item.stopNumber} · ${item.destinationName}`}</span>
                  <span className="text-slate-400 shrink-0 whitespace-nowrap">{new Date(item.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</span>
                </div>
                <p className="text-slate-700 line-clamp-2">{item.address || item.workDone}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStopId(item.id);
                    setTab("map");
                  }}
                  className="text-blue-600 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer py-1"
                >
                  <Map className="w-3 h-3 shrink-0" /> <span>View on Map</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <GPSMapCameraModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => void loadData({ silent: true })}
        mode={modalMode}
        initialType={modalInitialType}
        todayStatus={todayStatus}
        nextStopNumber={siteVisits.filter((sv) => toIstDateStr(sv.timestamp) === todayIst).length + 1}
        portal="staff"
      />

      <PrintableReportSheet
        isOpen={showPrintField}
        onClose={() => setShowPrintField(false)}
        title="My Field GPS & Site Visits Log"
        subtitle={`Date Filter: ${selectedDate || "All Dates"}`}
        ventureName="Staff Field Operations"
        sections={[
          {
            title: `Check-Ins & Check-Outs (${visibleCheckIns.length})`,
            columns: [
              { key: "type", label: "Type" },
              { key: "time", label: "Time (IST)" },
              { key: "acc", label: "Accuracy", align: "right" },
              { key: "address", label: "Address" },
            ],
            rows: visibleCheckIns.map((c) => ({
              type: c.type,
              time: new Date(c.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
              acc: `±${Math.round(c.accuracy || 0)}m`,
              address: c.address || "-",
            })),
          },
          {
            title: `Site Visits (${visibleSiteVisits.length})`,
            columns: [
              { key: "stop", label: "Stop / Destination" },
              { key: "time", label: "Time (IST)" },
              { key: "workDone", label: "Work / Summary" },
            ],
            rows: visibleSiteVisits.map((v) => ({
              stop: `#${v.stopNumber} ${v.destinationName}`,
              time: new Date(v.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
              workDone: v.workDone || v.address || "-",
            })),
          },
        ]}
        onDownloadCsv={handleExportMyFieldCsv}
      />

      {zoomedPhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3 sm:p-4" onClick={() => setZoomedPhoto(null)}>
          <button
            type="button"
            onClick={() => setZoomedPhoto(null)}
            aria-label="Close zoomed photo"
            className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomedPhoto}
            alt="Zoomed Proof"
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl max-h-[85dvh] w-full object-contain rounded-2xl"
          />
        </div>
      )}
    </div>
  );
}
