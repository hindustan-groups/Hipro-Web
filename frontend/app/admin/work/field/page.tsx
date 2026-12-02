"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  MapPin,
  Camera,
  LogIn,
  LogOut,
  Building2,
  Search,
  ArrowLeft,
  Loader2,
  Calendar,
  X,
  Map,
} from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import FieldRouteMap, { type RouteStopItem } from "@/components/work/FieldRouteMap";

export default function WorkFieldOpsPage() {
  const [tab, setTab] = useState<"map" | "checkins" | "visits">("checkins");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [siteVisits, setSiteVisits] = useState<any[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [isManager, setIsManager] = useState(false);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  // Camera modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ATTENDANCE" | "DESTINATION">("ATTENDANCE");
  const [modalInitialType, setModalInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (employeeFilter !== "ALL") params.set("employeeId", employeeFilter);
      if (dateFilter) params.set("date", dateFilter);

      const ciParams = new URLSearchParams(params);
      if (tab === "checkins" && typeFilter !== "ALL") ciParams.set("type", typeFilter);

      const [ciRes, svRes, dRes, sRes] = await Promise.all([
        fetch(`/api/work/field-checkins?${ciParams.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch(`/api/work/site-visits?${params.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" }),
      ]);

      const ciJson = await ciRes.json();
      const svJson = await svRes.json();
      const dJson = await dRes.json();
      const sJson = await sRes.json();

      if (ciJson?.success) setCheckIns(ciJson.checkIns || []);
      if (svJson?.success) setSiteVisits(svJson.siteVisits || []);
      if (dJson?.success) setIsManager(Boolean(dJson.isManager));
      if (sJson?.success) setStaff(sJson.staff || []);
    } catch (err) {
      console.error("Failed to load field ops:", err);
    } finally {
      setLoading(false);
    }
  }, [tab, search, employeeFilter, typeFilter, dateFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const openAttendanceModal = (type: "CHECK_IN" | "CHECK_OUT") => {
    setModalMode("ATTENDANCE");
    setModalInitialType(type);
    setModalOpen(true);
  };

  const openSiteVisitModal = () => {
    setModalMode("DESTINATION");
    setModalOpen(true);
  };

  const openOnInBuiltMap = (id: string) => {
    setSelectedStopId(id);
    setTab("map");
  };

  const combinedRouteStops: RouteStopItem[] = [
    ...checkIns.map((ci) => ({
      id: ci.id,
      kind: (ci.type === "CHECK_OUT" ? "CHECK_OUT" : "CHECK_IN") as "CHECK_IN" | "CHECK_OUT",
      label: ci.type,
      employeeName: ci.employee?.name || "Staff",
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
      employeeName: sv.employee?.name || "Staff",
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
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-4 sm:px-6">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">Field GPS Check-In &amp; Site Visits</h1>
              <p className="text-xs text-slate-500">
                {isManager ? "Monitor team field attendance, GPS photos & site stops." : "Log your live GPS Check-In, Check-Out & daily site visits."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAttendanceModal("CHECK_IN")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Field Check-In</span>
          </button>
          <button
            type="button"
            onClick={() => openAttendanceModal("CHECK_OUT")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Field Check-Out</span>
          </button>
          <button
            type="button"
            onClick={openSiteVisitModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Log Site Visit</span>
          </button>
        </div>
      </div>

      {/* Tabs + Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
          <button
            type="button"
            onClick={() => setTab("checkins")}
            className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${
              tab === "checkins" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Field Check-Ins ({checkIns.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("visits")}
            className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${
              tab === "visits" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            Site Visits ({siteVisits.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("map")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold cursor-pointer ${
              tab === "map" ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-800 border border-blue-200"
            }`}
          >
            <Map className="w-3.5 h-3.5" />
            <span>In-Built Route Map ({combinedRouteStops.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search staff, city, site..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none"
            />
          </div>
          {isManager && (
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
            >
              <option value="ALL">All Staff Members</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
          {tab === "checkins" && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
            >
              <option value="ALL">All Types (In &amp; Out)</option>
              <option value="CHECK_IN">CHECK_IN Only</option>
              <option value="CHECK_OUT">CHECK_OUT Only</option>
            </select>
          )}
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
            />
          </div>
        </div>
      </div>

      {/* Records Grid / In-Built Map */}
      {loading ? (
        <div className="py-14 text-center"><Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" /></div>
      ) : tab === "map" ? (
        <FieldRouteMap
          stops={combinedRouteStops}
          selectedStopId={selectedStopId}
          onSelectStop={(id) => setSelectedStopId(id)}
          onZoomPhoto={(photo) => setZoomedPhoto(photo)}
        />
      ) : tab === "checkins" ? (
        checkIns.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
            No field check-ins found.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {checkIns.map((ci) => (
              <div key={ci.id} className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
                <button type="button" onClick={() => setZoomedPhoto(ci.photo)} className="aspect-video bg-slate-900 overflow-hidden cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ci.photo} alt={ci.type} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                </button>
                <div className="p-4 space-y-2 text-xs flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono ${ci.type === "CHECK_IN" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {ci.type}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(ci.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900">{ci.employee?.name}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{ci.address}</p>
                    {ci.notes && <p className="text-[11px] text-slate-500 italic">&ldquo;{ci.notes}&rdquo;</p>}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500">
                      {ci.purpose} · ±{Math.round(ci.accuracy || 0)}m
                    </span>
                    <button
                      type="button"
                      onClick={() => openOnInBuiltMap(ci.id)}
                      className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <Map className="w-3 h-3" />
                      <span>View on Map</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : siteVisits.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
          No site visits logged yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {siteVisits.map((sv) => (
            <div key={sv.id} className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
              <button type="button" onClick={() => setZoomedPhoto(sv.photo)} className="aspect-video bg-slate-900 overflow-hidden cursor-pointer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sv.photo} alt={sv.destinationName} className="w-full h-full object-cover hover:scale-105 transition-transform" />
              </button>
              <div className="p-4 space-y-2 text-xs flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono bg-blue-100 text-blue-800">
                      STOP #{sv.stopNumber}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {new Date(sv.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                    </span>
                  </div>
                  <p className="font-black text-slate-900 inline-flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-blue-600" /> {sv.destinationName}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-700">{sv.employee?.name}</p>
                  <p className="text-[11px] text-slate-600 line-clamp-2">{sv.workDone}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-500">
                    {sv.purpose} · ±{Math.round(sv.accuracy || 0)}m
                  </span>
                  <button
                    type="button"
                    onClick={() => openOnInBuiltMap(sv.id)}
                    className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    <Map className="w-3 h-3" />
                    <span>View on Map</span>
                  </button>
                </div>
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
      />

      {zoomedPhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setZoomedPhoto(null)}>
          <button type="button" className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomedPhoto} alt="Zoomed GPS Proof" className="max-w-4xl w-full rounded-2xl shadow-2xl" />
        </div>
      )}
    </div>
  );
}
