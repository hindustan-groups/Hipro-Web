"use client";

import { useEffect, useState, useCallback, useRef } from "react";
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
  Trash2,
  Lock,
  Download,
  RefreshCw,
  Printer,
} from "lucide-react";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import FieldRouteMap, { type RouteStopItem } from "@/components/work/FieldRouteMap";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv } from "@/lib/exportUtils";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

export default function WorkFieldOpsPage() {
  const [tab, setTab] = useState<"map" | "checkins" | "visits">("checkins");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [siteVisits, setSiteVisits] = useState<any[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [isManager, setIsManager] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  // Filters
  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [showPrintField, setShowPrintField] = useState(false);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  // Camera modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ATTENDANCE" | "DESTINATION">("ATTENDANCE");
  const [modalInitialType, setModalInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);
  const [threeSixtyTarget, setThreeSixtyTarget] = useState<{ employeeId: string; date?: string } | null>(null);

  // Admin password-protected GPS delete modal
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "checkin" | "visit";
    id: string;
    label: string;
  } | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [pinningSiteId, setPinningSiteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const handleQuickPinSite = async (record: {
    id: string;
    defaultName: string;
    clientName?: string;
    city?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  }) => {
    const lat = Number(record.latitude);
    const lng = Number(record.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001)) {
      setToast("This record has no valid GPS coordinates to pin.");
      return;
    }
    const siteName = window.prompt("Save this GPS location as a Verified Project/Client Site name:", record.defaultName);
    if (!siteName || !siteName.trim()) return;
    setPinningSiteId(record.id);
    try {
      const res = await fetch("/api/work/org-config/quick-pin-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: siteName.trim(),
          clientName: record.clientName || "",
          city: record.city || "",
          fullAddress: record.address || "",
          latitude: lat,
          longitude: lng,
          radiusMeters: 150,
        }),
      });
      const json = await res.json();
      setToast(json?.message || json?.error || "Site pin updated.");
    } catch {
      setToast("Network error while saving site pin.");
    } finally {
      setPinningSiteId(null);
    }
  };

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    const isSilent = Boolean(opts?.silent) || hasLoadedRef.current;
    if (!isSilent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (employeeFilter !== "ALL") params.set("employeeId", employeeFilter);
      if (dateFilter) params.set("date", dateFilter);

      const ciParams = new URLSearchParams(params);
      if (tab === "checkins" && typeFilter !== "ALL") ciParams.set("type", typeFilter);

      const [ciJson, svJson, dJson, sJson] = await Promise.all([
        fetch(`/api/work/field-checkins?${ciParams.toString()}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetch(`/api/work/site-visits?${params.toString()}`, { credentials: "include", cache: "no-store" }).then((r) => r.json()),
        fetchCachedJson("/api/work/dashboard", { ttlMs: 30000 }),
        fetchCachedJson("/api/work/staff-options", { ttlMs: 60000 }),
      ]);

      if (ciJson?.success) setCheckIns(ciJson.checkIns || []);
      if (svJson?.success) setSiteVisits(svJson.siteVisits || []);
      if (dJson?.success) setIsManager(Boolean(dJson.isManager));
      if (sJson?.success) setStaff(sJson.staff || []);
      hasLoadedRef.current = true;
    } catch (err) {
      console.error("Failed to load field ops:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab, search, employeeFilter, typeFilter, dateFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);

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

  // Disable focus-triggered auto-refresh so interacting/scrolling near embedded Map iframe never snaps scroll back to top
  useAutoRefresh(silentRefresh, 60000, !modalOpen && !deleteTarget && !zoomedPhoto && tab !== "map", {
    refreshOnFocus: false,
  });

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

  const handleExportFieldCsv = () => {
    const headers = ["Kind", "Staff", "Emp Code", "Type/Site", "Purpose", "Latitude", "Longitude", "Accuracy (m)", "Address", "Timestamp IST"];
    const ciRows = checkIns.map((c) => [
      "CHECKIN",
      c.employee?.name || "",
      c.employee?.employeeCode || "",
      c.type,
      c.purpose || "",
      String(c.latitude),
      String(c.longitude),
      String(Math.round(c.accuracy || 0)),
      c.address || "",
      new Date(c.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    ]);
    const svRows = siteVisits.map((v) => [
      "SITE_VISIT",
      v.employee?.name || "",
      v.employee?.employeeCode || "",
      `STOP #${v.stopNumber} ${v.destinationName}`,
      v.purpose || "",
      String(v.latitude),
      String(v.longitude),
      String(Math.round(v.accuracy || 0)),
      v.address || "",
      new Date(v.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    ]);
    downloadExcelCsv(`worksphere-field-gps-${new Date().toISOString().split("T")[0]}.csv`, headers, [...ciRows, ...svRows]);
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    if (!deletePassword.trim()) {
      setDeleteError("Please enter your Master Admin password.");
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      const endpoint =
        deleteTarget.kind === "checkin"
          ? `/api/work/field-checkins/${deleteTarget.id}`
          : `/api/work/site-visits/${deleteTarget.id}`;
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: deletePassword }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setDeleteTarget(null);
        setDeletePassword("");
        setToast(json.message || "GPS record deleted securely.");
        loadData();
      } else {
        setDeleteError(json.error || "Failed to delete GPS record.");
      }
    } catch {
      setDeleteError("Network error while verifying password.");
    } finally {
      setDeleting(false);
    }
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
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Field GPS &amp; Site Visits</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                {isManager ? "Monitor team field attendance, GPS photos & site stops." : "Log live GPS Check-In, Check-Out & daily site visits."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {!isManager && (
            <>
              <button
                type="button"
                onClick={() => openAttendanceModal("CHECK_IN")}
                className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Check-In</span>
              </button>
              <button
                type="button"
                onClick={() => openAttendanceModal("CHECK_OUT")}
                className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Check-Out</span>
              </button>
              <button
                type="button"
                onClick={openSiteVisitModal}
                className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Site Visit</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadData({ silent: true })}
            disabled={refreshing}
            aria-label="Refresh field records"
            className="w-10 h-10 sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
            title="Refresh check-ins & visits"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportFieldCsv}
            className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintField(true)}
            className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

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
            {checkIns.map((ci) => {
              const ciIstDate = new Date(new Date(ci.timestamp).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
              return (
              <div key={ci.id} className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
                {ci.photo ? (
                  <button type="button" onClick={() => setZoomedPhoto(ci.photo)} className="aspect-video bg-slate-900 overflow-hidden cursor-pointer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ci.photo} alt={ci.type} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                  </button>
                ) : (
                  <div className="aspect-video bg-slate-100 flex flex-col items-center justify-center text-slate-400 text-[11px] font-bold">
                    <Calendar className="w-6 h-6 mb-1 text-slate-300" />
                    <span>Manual / No Selfie Photo</span>
                  </div>
                )}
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
                    <button
                      type="button"
                      onClick={() => ci.employee?.id && setThreeSixtyTarget({ employeeId: ci.employee.id, date: ciIstDate })}
                      className="font-bold text-slate-900 hover:text-indigo-700 hover:underline text-left cursor-pointer"
                    >
                      {ci.employee?.name} →
                    </button>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{ci.address}</p>
                    {ci.notes && <p className="text-[11px] text-slate-500 italic">&ldquo;{ci.notes}&rdquo;</p>}
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-slate-500">
                      {ci.purpose} · ±{Math.round(ci.accuracy || 0)}m
                    </span>
                    <div className="flex items-center gap-2">
                      {isManager && (Math.abs(Number(ci.latitude) || 0) > 0.001 || Math.abs(Number(ci.longitude) || 0) > 0.001) && (
                        <button
                          type="button"
                          disabled={pinningSiteId === ci.id}
                          onClick={() =>
                            handleQuickPinSite({
                              id: ci.id,
                              defaultName: ci.city ? `Site · ${ci.city}` : "Saved Site",
                              city: ci.city,
                              address: ci.address,
                              latitude: ci.latitude,
                              longitude: ci.longitude,
                            })
                          }
                          title="Pin GPS coordinate as a permanent Saved Work Site"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] cursor-pointer disabled:opacity-50"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>{pinningSiteId === ci.id ? "Pinning..." : "Pin Site"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openOnInBuiltMap(ci.id)}
                        className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        <Map className="w-3 h-3" />
                        <span>View on Map</span>
                      </button>
                      {isManager && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError("");
                            setDeletePassword("");
                            setDeleteTarget({
                              kind: "checkin",
                              id: ci.id,
                              label: `${ci.employee?.name || "Staff"} — ${ci.type} (${new Date(ci.timestamp).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })})`,
                            });
                          }}
                          title="Admin Delete GPS Check-In (Password Required)"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )
      ) : siteVisits.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
          No site visits logged yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {siteVisits.map((sv) => {
            const svIstDate = new Date(new Date(sv.timestamp).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
            return (
            <div key={sv.id} className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
              {sv.photo ? (
                <button type="button" onClick={() => setZoomedPhoto(sv.photo)} className="aspect-video bg-slate-900 overflow-hidden cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sv.photo} alt={sv.destinationName} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                </button>
              ) : (
                <div className="aspect-video bg-slate-100 flex items-center justify-center text-slate-400 text-[11px] font-bold">
                  No Site Photo
                </div>
              )}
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
                  <button
                    type="button"
                    onClick={() => sv.employee?.id && setThreeSixtyTarget({ employeeId: sv.employee.id, date: svIstDate })}
                    className="block text-[11px] font-semibold text-indigo-700 hover:underline text-left cursor-pointer"
                  >
                    {sv.employee?.name} → View Full Day
                  </button>
                  <p className="text-[11px] text-slate-600 line-clamp-2">{sv.workDone}</p>
                  {sv.address && (
                    <p className="text-[10px] text-slate-500 line-clamp-1 font-mono">📍 {sv.address}</p>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="font-mono text-slate-500">
                    {sv.purpose} · ±{Math.round(sv.accuracy || 0)}m
                  </span>
                  <div className="flex items-center gap-2">
                    {isManager && (Math.abs(Number(sv.latitude) || 0) > 0.001 || Math.abs(Number(sv.longitude) || 0) > 0.001) && (
                      <button
                        type="button"
                        disabled={pinningSiteId === sv.id}
                        onClick={() =>
                          handleQuickPinSite({
                            id: sv.id,
                            defaultName: sv.destinationName || "Saved Client Site",
                            clientName: sv.contactPerson,
                            city: sv.city,
                            address: sv.address,
                            latitude: sv.latitude,
                            longitude: sv.longitude,
                          })
                        }
                        title="Pin GPS coordinate as a permanent Saved Work Site"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] cursor-pointer disabled:opacity-50"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>{pinningSiteId === sv.id ? "Pinning..." : "Pin Site"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openOnInBuiltMap(sv.id)}
                      className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      <Map className="w-3 h-3" />
                      <span>View on Map</span>
                    </button>
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError("");
                          setDeletePassword("");
                          setDeleteTarget({
                            kind: "visit",
                            id: sv.id,
                            label: `${sv.employee?.name || "Staff"} — STOP #${sv.stopNumber} (${sv.destinationName})`,
                          });
                        }}
                        title="Admin Delete Site Visit (Password Required)"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Admin Password Confirmation Modal for GPS Delete */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <form
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90dvh] overflow-y-auto"
          >
            <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <h3 className="text-sm font-black">Admin Password Required to Delete GPS</h3>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                You are permanently deleting: <strong className="text-slate-900">{deleteTarget.label}</strong>. This action is audited and requires your Master Admin password.
              </p>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Master Admin Password *
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your admin password..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:bg-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none"
                />
              </div>
              {deleteError && (
                <p className="text-red-600 font-bold bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {deleteError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>{deleting ? "Deleting..." : "Verify & Delete"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <GPSMapCameraModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => void loadData({ silent: true })}
        mode={modalMode}
        initialType={modalInitialType}
        nextStopNumber={siteVisits.length + 1}
      />

      {zoomedPhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4" onClick={() => setZoomedPhoto(null)}>
          <button type="button" onClick={() => setZoomedPhoto(null)} aria-label="Close photo preview" className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoomedPhoto} alt="Zoomed GPS Proof" className="max-w-4xl w-full rounded-2xl shadow-2xl" />
        </div>
      )}

      {threeSixtyTarget && (
        <Employee360Modal
          employeeId={threeSixtyTarget.employeeId}
          initialDate={threeSixtyTarget.date}
          onClose={() => setThreeSixtyTarget(null)}
          onDataUpdated={() => void loadData({ silent: true })}
        />
      )}

      <PrintableReportSheet
        isOpen={showPrintField}
        onClose={() => setShowPrintField(false)}
        title="Field GPS Attendance & Site Visits Log"
        subtitle="Verified Staff Check-Ins, Check-Outs & Live GPS Route Stops"
        ventureName="Field Operations & GPS Audit"
        kpis={[
          { label: "Total Check-Ins/Outs", value: checkIns.length, tone: "emerald" },
          { label: "Site Visits", value: siteVisits.length, tone: "indigo" },
        ]}
        sections={[
          {
            title: `Check-In / Check-Out Proofs (${checkIns.length})`,
            columns: [
              { key: "staff", label: "Staff" },
              { key: "type", label: "Action" },
              { key: "time", label: "Time (IST)" },
              { key: "acc", label: "Accuracy", align: "right" },
              { key: "address", label: "Location Address" },
            ],
            rows: checkIns.map((c) => ({
              staff: `${c.employee?.name || "-"} (${c.employee?.employeeCode || ""})`,
              type: `${c.type}${c.purpose ? ` · ${c.purpose}` : ""}`,
              time: new Date(c.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
              acc: `±${Math.round(c.accuracy || 0)}m`,
              address: c.address || `${c.latitude}, ${c.longitude}`,
            })),
          },
          {
            title: `Client & Site Visits (${siteVisits.length})`,
            columns: [
              { key: "staff", label: "Staff" },
              { key: "stop", label: "Destination" },
              { key: "contact", label: "Contact" },
              { key: "time", label: "Time (IST)" },
              { key: "workDone", label: "Work / Address" },
            ],
            rows: siteVisits.map((v) => ({
              staff: v.employee?.name || "-",
              stop: `#${v.stopNumber} ${v.destinationName}`,
              contact: `${v.contactPerson || "-"} ${v.contactPhone ? `(${v.contactPhone})` : ""}`,
              time: new Date(v.timestamp).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
              workDone: v.workDone || v.address || "-",
            })),
          },
        ]}
        onDownloadCsv={handleExportFieldCsv}
      />
    </div>
  );
}
