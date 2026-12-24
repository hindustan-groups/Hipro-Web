"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Plus,
  Save,
  Loader2,
  Power,
  MapPin,
  Megaphone,
  Briefcase,
  Users,
  Pencil,
  Trash2,
  Check,
  X,
  Navigation,
  ShieldCheck,
  Map as MapIcon,
} from "lucide-react";
import LeafletPinPickerModal from "@/components/work/LeafletPinPickerModal";

interface VentureItem {
  id: string;
  name: string;
  code: string;
  category: string;
  enabled: boolean;
  marketingLeadId?: string;
  description?: string;
}

interface BranchItem {
  id: string;
  name: string;
  city: string;
  area?: string;
  fullAddress?: string;
  ventureCode?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  enabled: boolean;
}

interface SavedSiteItem {
  id: string;
  name: string;
  clientName?: string;
  city: string;
  area?: string;
  fullAddress?: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  enabled: boolean;
}

interface FeatureControls {
  dailySopEnabled: boolean;
  noticeBoardEnabled: boolean;
  fieldGpsEnabled: boolean;
  leaveSystemEnabled: boolean;
  marketingTrackingEnabled: boolean;
  strictGpsAccuracy?: boolean;
  maxGpsAccuracyMeters?: number;
}

function extractLatLngFromMapsText(input: string): { lat: string; lng: string } | null {
  const txt = input.trim();
  if (!txt) return null;
  // Match @lat,lng | q=lat,lng | !3dlat!4dlng | plain "lat, lng"
  const patterns = [
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/,
  ];
  for (const re of patterns) {
    const m = txt.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat: lat.toFixed(6), lng: lng.toFixed(6) };
      }
    }
  }
  return null;
}

export default function AdminWorkOrganizationPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [ventures, setVentures] = useState<VentureItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [workSites, setWorkSites] = useState<SavedSiteItem[]>([]);
  const [newSite, setNewSite] = useState({
    name: "",
    clientName: "",
    city: "Bhilwara",
    fullAddress: "",
    latitude: "",
    longitude: "",
    radiusMeters: "150",
  });
  const [pinningSiteGps, setPinningSiteGps] = useState(false);
  const [mapPickerTarget, setMapPickerTarget] = useState<null | "new-branch" | "edit-branch" | "new-site">(null);
  const [controls, setControls] = useState<FeatureControls>({
    dailySopEnabled: true,
    noticeBoardEnabled: true,
    fieldGpsEnabled: true,
    leaveSystemEnabled: true,
    marketingTrackingEnabled: true,
    strictGpsAccuracy: false,
    maxGpsAccuracyMeters: 150,
  });
  const [assignments, setAssignments] = useState<
    Record<string, { officeId?: string; ventureIds?: string[]; marketingVentures?: string[] }>
  >({});
  const [staff, setStaff] = useState<Array<{ id: string; name: string; designation?: string; department?: string }>>([]);

  // Add New Company / Venture form
  const [newVenture, setNewVenture] = useState({ name: "", category: "Business", description: "" });
  const [newBranch, setNewBranch] = useState({
    name: "",
    city: "Bhilwara",
    area: "",
    fullAddress: "",
    ventureCode: "",
    latitude: "",
    longitude: "",
    radiusMeters: "150",
  });
  const [pinningTarget, setPinningTarget] = useState<"new" | "edit" | null>(null);

  // Inline Edit states
  const [editingVentureId, setEditingVentureId] = useState<string | null>(null);
  const [editVentureForm, setEditVentureForm] = useState({ name: "", category: "", description: "" });
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchForm, setEditBranchForm] = useState({
    name: "",
    city: "",
    area: "",
    fullAddress: "",
    ventureCode: "",
    latitude: "",
    longitude: "",
    radiusMeters: "150",
  });

  // Selected Employee Assignment
  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [empOfficeId, setEmpOfficeId] = useState("");
  const [empVentures, setEmpVentures] = useState<string[]>([]);
  const [empMarketing, setEmpMarketing] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [orgRes, staffRes] = await Promise.all([
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" }),
      ]);
      const orgJson = await orgRes.json();
      const staffJson = await staffRes.json();

      if (orgJson?.success) {
        setVentures(orgJson.ventures || []);
        setBranches(orgJson.officeBranches || []);
        setWorkSites(orgJson.workSites || []);
        if (orgJson.workFeatureControls) setControls(orgJson.workFeatureControls);
        setAssignments(orgJson.employeeAssignments || {});
      }
      if (staffJson?.success && Array.isArray(staffJson.staff)) {
        setStaff(staffJson.staff);
        if (!selectedEmpId && staffJson.staff.length > 0) {
          setSelectedEmpId(staffJson.staff[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedEmpId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!selectedEmpId) return;
    const a = assignments[selectedEmpId] || {};
    setEmpOfficeId(a.officeId || "");
    setEmpVentures(a.ventureIds || []);
    setEmpMarketing(a.marketingVentures || []);
  }, [selectedEmpId, assignments]);

  const saveOrgConfig = async (
    nextVentures = ventures,
    nextBranches = branches,
    nextControls = controls,
    nextSites = workSites
  ) => {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/org-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ventures: nextVentures,
          officeBranches: nextBranches,
          workSites: nextSites,
          workFeatureControls: nextControls,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setVentures(json.ventures || nextVentures);
        setBranches(json.officeBranches || nextBranches);
        setWorkSites(json.workSites || nextSites);
        setControls(json.workFeatureControls || nextControls);
        setToast(json.message || "Saved!");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUseCurrentGpsForSite = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setToast("Browser geolocation is unavailable.");
      return;
    }
    setPinningSiteGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latStr = pos.coords.latitude.toFixed(6);
        const lngStr = pos.coords.longitude.toFixed(6);
        let addr = "";
        let city = "";
        try {
          const r = await fetch(`/api/work/reverse-geocode?lat=${latStr}&lon=${lngStr}`, {
            credentials: "include",
          });
          const j = await r.json();
          if (j?.success) {
            addr = j.address || "";
            city = j.city || "";
          }
        } catch {
          /* ignore */
        }
        setNewSite((prev) => ({
          ...prev,
          latitude: latStr,
          longitude: lngStr,
          city: prev.city || city || "Bhilwara",
          fullAddress: prev.fullAddress || addr,
        }));
        setPinningSiteGps(false);
        setToast(`Site GPS captured (${latStr}, ${lngStr})`);
      },
      () => {
        setPinningSiteGps(false);
        setToast("Unable to capture GPS. Allow Location or paste Google Maps URL.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleAddSite = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(newSite.latitude);
    const lng = Number(newSite.longitude);
    if (!newSite.name.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      setToast("Please enter Site Name and valid GPS coordinates (or click Pin My GPS / paste Maps link).");
      return;
    }
    const baseId = newSite.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
    const id = workSites.some((s) => s.id === baseId) ? `${baseId}-${Date.now().toString(36).slice(-4)}` : baseId;
    const next: SavedSiteItem[] = [
      ...workSites,
      {
        id,
        name: newSite.name.trim(),
        clientName: newSite.clientName.trim(),
        city: newSite.city.trim() || "Bhilwara",
        fullAddress: newSite.fullAddress.trim(),
        latitude: Number(lat.toFixed(7)),
        longitude: Number(lng.toFixed(7)),
        radiusMeters: Math.min(5000, Math.max(25, Math.round(Number(newSite.radiusMeters) || 150))),
        enabled: true,
      },
    ];
    setNewSite({
      name: "",
      clientName: "",
      city: "Bhilwara",
      fullAddress: "",
      latitude: "",
      longitude: "",
      radiusMeters: "150",
    });
    saveOrgConfig(ventures, branches, controls, next);
  };

  const handleAddVenture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVenture.name.trim()) return;
    const code = newVenture.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const next = [
      ...ventures,
      {
        id: code,
        code,
        name: newVenture.name.trim(),
        category: newVenture.category.trim() || "Business",
        description: newVenture.description.trim(),
        enabled: true,
        marketingLeadId: "",
      },
    ];
    setNewVenture({ name: "", category: "Business", description: "" });
    saveOrgConfig(next, branches, controls);
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranch.name.trim()) return;
    const baseId = newBranch.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const id = branches.some((b) => b.id === baseId) ? `${baseId}-${Date.now().toString(36).slice(-4)}` : baseId;
    const latNum = newBranch.latitude.trim() ? Number(newBranch.latitude) : undefined;
    const lngNum = newBranch.longitude.trim() ? Number(newBranch.longitude) : undefined;
    const radNum = Number(newBranch.radiusMeters) || 150;
    const next: BranchItem[] = [
      ...branches,
      {
        id,
        name: newBranch.name.trim(),
        city: newBranch.city.trim() || "Bhilwara",
        area: newBranch.area.trim(),
        fullAddress: newBranch.fullAddress.trim(),
        ventureCode: newBranch.ventureCode.trim(),
        ...(latNum !== undefined && Number.isFinite(latNum) && lngNum !== undefined && Number.isFinite(lngNum)
          ? { latitude: latNum, longitude: lngNum }
          : {}),
        radiusMeters: Math.min(5000, Math.max(25, Math.round(radNum))),
        enabled: true,
      },
    ];
    setNewBranch({
      name: "",
      city: "Bhilwara",
      area: "",
      fullAddress: "",
      ventureCode: "",
      latitude: "",
      longitude: "",
      radiusMeters: "150",
    });
    saveOrgConfig(ventures, next, controls);
  };

  const handleUseCurrentGpsForBranch = (target: "new" | "edit") => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setToast("Browser geolocation is unavailable on this device.");
      return;
    }
    setPinningTarget(target);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const latStr = pos.coords.latitude.toFixed(6);
        const lngStr = pos.coords.longitude.toFixed(6);
        let resolvedAddr = "";
        let resolvedCity = "";
        try {
          const r = await fetch(`/api/work/reverse-geocode?lat=${latStr}&lon=${lngStr}`, {
            credentials: "include",
          });
          const j = await r.json();
          if (j?.success) {
            resolvedAddr = j.address || "";
            resolvedCity = j.city || "";
          }
        } catch {
          /* ignore */
        }
        if (target === "new") {
          setNewBranch((prev) => ({
            ...prev,
            latitude: latStr,
            longitude: lngStr,
            city: prev.city || resolvedCity || "Bhilwara",
            fullAddress: prev.fullAddress || resolvedAddr,
          }));
        } else {
          setEditBranchForm((prev) => ({
            ...prev,
            latitude: latStr,
            longitude: lngStr,
            city: prev.city || resolvedCity || "Bhilwara",
            fullAddress: prev.fullAddress || resolvedAddr,
          }));
        }
        setPinningTarget(null);
        setToast(`Captured GPS pin (${latStr}, ${lngStr}) — click Save to apply!`);
      },
      () => {
        setPinningTarget(null);
        setToast("Unable to capture device GPS. Enable Location access or paste Google Maps URL/coords.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleSaveEditVenture = (id: string) => {
    if (!editVentureForm.name.trim()) return;
    const next = ventures.map((v) =>
      v.id === id
        ? {
            ...v,
            name: editVentureForm.name.trim(),
            category: editVentureForm.category.trim() || "Business",
            description: editVentureForm.description.trim(),
          }
        : v
    );
    setEditingVentureId(null);
    saveOrgConfig(next, branches, controls);
  };

  const handleDeleteVenture = (id: string, name: string) => {
    if (!confirm(`Delete company/venture "${name}"?`)) return;
    const next = ventures.filter((v) => v.id !== id);
    saveOrgConfig(next, branches, controls);
  };

  const handleSaveEditBranch = (id: string) => {
    if (!editBranchForm.name.trim()) return;
    const latNum = editBranchForm.latitude.trim() ? Number(editBranchForm.latitude) : undefined;
    const lngNum = editBranchForm.longitude.trim() ? Number(editBranchForm.longitude) : undefined;
    const radNum = Number(editBranchForm.radiusMeters) || 150;
    const next = branches.map((b) =>
      b.id === id
        ? {
            ...b,
            name: editBranchForm.name.trim(),
            city: editBranchForm.city.trim() || "Bhilwara",
            area: editBranchForm.area.trim(),
            fullAddress: editBranchForm.fullAddress.trim(),
            ventureCode: editBranchForm.ventureCode.trim(),
            latitude: latNum !== undefined && Number.isFinite(latNum) ? latNum : undefined,
            longitude: lngNum !== undefined && Number.isFinite(lngNum) ? lngNum : undefined,
            radiusMeters: Math.min(5000, Math.max(25, Math.round(radNum))),
          }
        : b
    );
    setEditingBranchId(null);
    saveOrgConfig(ventures, next, controls);
  };

  const handleDeleteBranch = (id: string, name: string) => {
    if (!confirm(`Delete office branch "${name}"?`)) return;
    const next = branches.filter((b) => b.id !== id);
    saveOrgConfig(ventures, next, controls);
  };

  const handleSaveEmployeeAssignment = async () => {
    if (!selectedEmpId) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/org-config/employee", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          employeeId: selectedEmpId,
          officeId: empOfficeId,
          ventureIds: empVentures,
          marketingVentures: empMarketing,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAssignments((prev) => ({ ...prev, [selectedEmpId]: json.assignment }));
        setToast(json.message || "Employee assignment saved!");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Companies, Branches &amp; Controls</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Manage businesses, offices, marketing leads &amp; module switches.
              </p>
            </div>
          </div>
        </div>
        <Link
          href="/admin/work/notices"
          className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 shadow-xs whitespace-nowrap"
        >
          <Megaphone className="w-3.5 h-3.5 shrink-0" /> <span>Notice Board</span>
        </Link>
      </div>

      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between ${
            /fail|error|unable|unavailable|please enter|required|invalid/i.test(toast)
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : (
        <>
          {/* Boss Master Feature Controls (ON / OFF) */}
          <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex items-start sm:items-center gap-2 border-b border-slate-100 pb-3">
              <Power className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5 sm:mt-0" />
              <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Boss Master Module Switches (ON / OFF)
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              {[
                { key: "dailySopEnabled", label: "Daily SOP System" },
                { key: "noticeBoardEnabled", label: "Notice Board" },
                { key: "fieldGpsEnabled", label: "Field GPS & Visits" },
                { key: "leaveSystemEnabled", label: "Leave System" },
                { key: "marketingTrackingEnabled", label: "Marketing Tracking" },
              ].map((item) => {
                const k = item.key as keyof FeatureControls;
                const on = controls[k];
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      const next = { ...controls, [k]: !on };
                      setControls(next);
                      saveOrgConfig(ventures, branches, next);
                    }}
                    className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                      on
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-slate-100 border-slate-200 text-slate-500"
                    }`}
                  >
                    <span className="font-bold">{item.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono ${on ? "bg-emerald-600 text-white" : "bg-slate-400 text-white"}`}>
                      {on ? "ON" : "OFF"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* GPS Accuracy Guard Rule */}
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-black text-slate-900">
                    Field GPS Accuracy Guard {controls.strictGpsAccuracy ? "(Strict Lock ON)" : "(Smart Warn Mode)"}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {controls.strictGpsAccuracy
                      ? `Blocks staff GPS check-ins if accuracy exceeds ±${controls.maxGpsAccuracyMeters || 150}m (prevents coarse Wi-Fi / far IP check-ins).`
                      : "Allows check-ins even with coarse GPS while flagging them cleanly in red and showing distance to nearest Office."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={String(controls.maxGpsAccuracyMeters || 150)}
                  onChange={(e) => {
                    const next = { ...controls, maxGpsAccuracyMeters: Number(e.target.value) };
                    setControls(next);
                    saveOrgConfig(ventures, branches, next);
                  }}
                  aria-label="Max allowed GPS accuracy meters"
                  className="min-h-[38px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold text-slate-800 text-xs"
                >
                  <option value="50">Max ±50m (Ultra Strict)</option>
                  <option value="100">Max ±100m (High)</option>
                  <option value="150">Max ±150m (Balanced)</option>
                  <option value="250">Max ±250m (Relaxed)</option>
                </select>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    const next = { ...controls, strictGpsAccuracy: !controls.strictGpsAccuracy };
                    setControls(next);
                    saveOrgConfig(ventures, branches, next);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-black text-[11px] font-mono border cursor-pointer transition-colors ${
                    controls.strictGpsAccuracy
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Strict Mode: {controls.strictGpsAccuracy ? "ON" : "OFF"}
                </button>
              </div>
            </div>
          </div>

          {/* Companies / Ventures Master */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Briefcase className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Companies &amp; Ventures ({ventures.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {ventures.map((v) => (
                <div key={v.id} className={`rounded-2xl border p-4 space-y-3 ${v.enabled ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200 opacity-75"}`}>
                  {editingVentureId === v.id ? (
                    <div className="space-y-2">
                      <input
                        value={editVentureForm.name}
                        onChange={(e) => setEditVentureForm({ ...editVentureForm, name: e.target.value })}
                        placeholder="Company Name"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold"
                      />
                      <input
                        value={editVentureForm.category}
                        onChange={(e) => setEditVentureForm({ ...editVentureForm, category: e.target.value })}
                        placeholder="Category"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold"
                      />
                      <input
                        value={editVentureForm.description}
                        onChange={(e) => setEditVentureForm({ ...editVentureForm, description: e.target.value })}
                        placeholder="Description"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => setEditingVentureId(null)} className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 font-bold cursor-pointer">
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleSaveEditVenture(v.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {v.category}
                        </span>
                        <h3 className="text-sm font-black text-slate-900 mt-1">{v.name}</h3>
                        {v.description && <p className="text-[11px] text-slate-500 mt-0.5">{v.description}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVentureId(v.id);
                            setEditVentureForm({ name: v.name, category: v.category, description: v.description || "" });
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 cursor-pointer"
                          title="Edit Company"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteVenture(v.id, v.name)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                          title="Delete Company"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = ventures.map((x) => (x.id === v.id ? { ...x, enabled: !x.enabled } : x));
                            setVentures(next);
                            saveOrgConfig(next, branches, controls);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black font-mono cursor-pointer ${
                            v.enabled ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                          }`}
                        >
                          {v.enabled ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Marketing / Ops Lead</label>
                    <select
                      value={v.marketingLeadId || ""}
                      onChange={(e) => {
                        const next = ventures.map((x) =>
                          x.id === v.id ? { ...x, marketingLeadId: e.target.value } : x
                        );
                        setVentures(next);
                        saveOrgConfig(next, branches, controls);
                      }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold"
                    >
                      <option value="">-- Unassigned --</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.department || "Staff"})</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddVenture} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
              <input
                required
                value={newVenture.name}
                onChange={(e) => setNewVenture({ ...newVenture, name: e.target.value })}
                placeholder="New Company / Venture Name..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              />
              <input
                value={newVenture.category}
                onChange={(e) => setNewVenture({ ...newVenture, category: e.target.value })}
                placeholder="Category (e.g. Tech, Retail, Civil)"
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              />
              <input
                value={newVenture.description}
                onChange={(e) => setNewVenture({ ...newVenture, description: e.target.value })}
                placeholder="Short description..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium"
              />
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Add New Company
              </button>
            </form>
          </div>

          {/* Office Branches (3-5+ Offices) */}
          <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                  Office Branches &amp; GPS Geofences ({branches.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                Pin office GPS so staff inside radius automatically tag your verified Office name
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {branches.map((b) => {
                const linkedVenture = ventures.find((v) => v.code === b.ventureCode || v.id === b.ventureCode);
                const hasGpsPin =
                  typeof b.latitude === "number" &&
                  Number.isFinite(b.latitude) &&
                  typeof b.longitude === "number" &&
                  Number.isFinite(b.longitude);
                return (
                  <div key={b.id} className={`rounded-2xl border p-3.5 space-y-2 ${b.enabled ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200 opacity-75"}`}>
                    {editingBranchId === b.id ? (
                      <div className="space-y-2.5">
                        <input
                          value={editBranchForm.name}
                          onChange={(e) => setEditBranchForm({ ...editBranchForm, name: e.target.value })}
                          placeholder="Office Name"
                          className="w-full min-h-[40px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold text-base sm:text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            value={editBranchForm.city}
                            onChange={(e) => setEditBranchForm({ ...editBranchForm, city: e.target.value })}
                            placeholder="City (e.g. Bhilwara)"
                            className="w-full min-h-[40px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold text-base sm:text-xs"
                          />
                          <input
                            value={editBranchForm.area}
                            onChange={(e) => setEditBranchForm({ ...editBranchForm, area: e.target.value })}
                            placeholder="Area / Local Address"
                            className="w-full min-h-[40px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-base sm:text-xs"
                          />
                        </div>
                        <input
                          value={editBranchForm.fullAddress}
                          onChange={(e) => setEditBranchForm({ ...editBranchForm, fullAddress: e.target.value })}
                          placeholder="Verified Full Office Address (shown on check-ins)"
                          className="w-full min-h-[40px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-base sm:text-xs"
                        />
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              GPS Geofence Pin
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={pinningTarget === "edit"}
                                onClick={() => handleUseCurrentGpsForBranch("edit")}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                <Navigation className="w-3 h-3" />
                                <span>{pinningTarget === "edit" ? "Pinning..." : "Use My Current GPS"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setMapPickerTarget("edit-branch")}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                <MapIcon className="w-3 h-3" />
                                <span>Pick on Map</span>
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            placeholder="Or paste Google Maps link / '25.35109, 74.63304'..."
                            onChange={(e) => {
                              const parsed = extractLatLngFromMapsText(e.target.value);
                              if (parsed) {
                                setEditBranchForm((prev) => ({
                                  ...prev,
                                  latitude: parsed.lat,
                                  longitude: parsed.lng,
                                }));
                                setToast(`Extracted GPS: ${parsed.lat}, ${parsed.lng}`);
                              }
                            }}
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px]"
                          />
                          <div className="grid grid-cols-3 gap-1.5">
                            <input
                              value={editBranchForm.latitude}
                              onChange={(e) => setEditBranchForm({ ...editBranchForm, latitude: e.target.value })}
                              placeholder="Latitude"
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-mono text-[11px]"
                            />
                            <input
                              value={editBranchForm.longitude}
                              onChange={(e) => setEditBranchForm({ ...editBranchForm, longitude: e.target.value })}
                              placeholder="Longitude"
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-mono text-[11px]"
                            />
                            <input
                              type="number"
                              min={25}
                              max={5000}
                              value={editBranchForm.radiusMeters}
                              onChange={(e) => setEditBranchForm({ ...editBranchForm, radiusMeters: e.target.value })}
                              placeholder="Radius (m)"
                              className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-mono text-[11px]"
                            />
                          </div>
                        </div>
                        <select
                          value={editBranchForm.ventureCode}
                          onChange={(e) => setEditBranchForm({ ...editBranchForm, ventureCode: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold"
                        >
                          <option value="">Shared / All Companies</option>
                          {ventures.map((v) => (
                            <option key={v.id} value={v.code}>{v.name}</option>
                          ))}
                        </select>
                        <div className="flex justify-end gap-1.5">
                          <button type="button" onClick={() => setEditingBranchId(null)} className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 font-bold cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleSaveEditBranch(b.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-black text-slate-900">{b.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {[b.area, b.city || "Bhilwara"].filter(Boolean).join(", ")}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            {linkedVenture && (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                {linkedVenture.name}
                              </span>
                            )}
                            {hasGpsPin ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold">
                                📍 GPS Pinned · {b.radiusMeters || 150}m
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                                No GPS Pin
                              </span>
                            )}
                          </div>
                          {hasGpsPin && (
                            <p className="text-[10px] text-slate-400 font-mono mt-1">
                              {b.latitude?.toFixed(5)}°, {b.longitude?.toFixed(5)}°
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBranchId(b.id);
                              setEditBranchForm({
                                name: b.name,
                                city: b.city || "Bhilwara",
                                area: b.area || "",
                                fullAddress: b.fullAddress || "",
                                ventureCode: b.ventureCode || "",
                                latitude: typeof b.latitude === "number" ? String(b.latitude) : "",
                                longitude: typeof b.longitude === "number" ? String(b.longitude) : "",
                                radiusMeters: String(b.radiusMeters || 150),
                              });
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 cursor-pointer"
                            title="Edit Office & GPS Pin"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBranch(b.id, b.name)}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                            title="Delete Office"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = branches.map((x) => (x.id === b.id ? { ...x, enabled: !x.enabled } : x));
                              setBranches(next);
                              saveOrgConfig(ventures, next, controls);
                            }}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black font-mono cursor-pointer ${
                              b.enabled ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                            }`}
                          >
                            {b.enabled ? "ON" : "OFF"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddBranch} className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  required
                  value={newBranch.name}
                  onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                  placeholder="Office Name (e.g. Jaipur Branch)..."
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
                />
                <input
                  value={newBranch.city}
                  onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })}
                  placeholder="City (e.g. Bhilwara)..."
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
                />
                <input
                  value={newBranch.area}
                  onChange={(e) => setNewBranch({ ...newBranch, area: e.target.value })}
                  placeholder="Local Area / Landmark..."
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-medium text-base sm:text-xs"
                />
                <select
                  value={newBranch.ventureCode}
                  onChange={(e) => setNewBranch({ ...newBranch, ventureCode: e.target.value })}
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
                >
                  <option value="">Shared / All Companies</option>
                  {ventures.map((v) => (
                    <option key={v.id} value={v.code}>{v.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pinningTarget === "new"}
                    onClick={() => handleUseCurrentGpsForBranch("new")}
                    className="flex-1 min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{pinningTarget === "new" ? "Fetching..." : "Pin GPS"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapPickerTarget("new-branch")}
                    title="Open interactive Leaflet map to drop pin"
                    className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shrink-0"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Map</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Paste Google Maps URL..."
                  onChange={(e) => {
                    const parsed = extractLatLngFromMapsText(e.target.value);
                    if (parsed) {
                      setNewBranch((prev) => ({
                        ...prev,
                        latitude: parsed.lat,
                        longitude: parsed.lng,
                      }));
                      setToast(`Extracted GPS: ${parsed.lat}, ${parsed.lng}`);
                    }
                  }}
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
                <input
                  value={newBranch.latitude}
                  onChange={(e) => setNewBranch({ ...newBranch, latitude: e.target.value })}
                  placeholder="Latitude (e.g. 25.35109)"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <input
                  value={newBranch.longitude}
                  onChange={(e) => setNewBranch({ ...newBranch, longitude: e.target.value })}
                  placeholder="Longitude (e.g. 74.63304)"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <input
                  type="number"
                  min={25}
                  max={5000}
                  value={newBranch.radiusMeters}
                  onChange={(e) => setNewBranch({ ...newBranch, radiusMeters: e.target.value })}
                  placeholder="Radius (m)"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <button type="submit" disabled={saving} className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Add Office Branch
                </button>
              </div>
            </form>
          </div>

          {/* Saved Project & Client Sites (Free Permanent Geofence Pins) */}
          <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                  Saved Project &amp; Client Sites ({workSites.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-500">
                Pin construction sites / client locations once — every visit auto-tags the exact Site name (₹0 Free!)
              </span>
            </div>

            {workSites.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {workSites.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-2xl border p-3.5 space-y-1.5 ${
                      s.enabled ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200 opacity-70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-slate-900 truncate">{s.name}</p>
                        {s.clientName && (
                          <p className="text-[11px] font-semibold text-indigo-700 truncate">Client: {s.clientName}</p>
                        )}
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {s.fullAddress || s.city}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Delete saved site "${s.name}"?`)) return;
                            const next = workSites.filter((x) => x.id !== s.id);
                            saveOrgConfig(ventures, branches, controls, next);
                          }}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                          title="Delete Saved Site"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = workSites.map((x) =>
                              x.id === s.id ? { ...x, enabled: !x.enabled } : x
                            );
                            saveOrgConfig(ventures, branches, controls, next);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono cursor-pointer ${
                            s.enabled ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
                          }`}
                        >
                          {s.enabled ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] font-mono text-slate-400">
                      📍 {s.latitude.toFixed(5)}°, {s.longitude.toFixed(5)}° · {s.radiusMeters || 150}m radius
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddSite} className="rounded-2xl bg-indigo-50/40 border border-indigo-200/70 p-3.5 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  required
                  value={newSite.name}
                  onChange={(e) => setNewSite({ ...newSite, name: e.target.value })}
                  placeholder="Project / Client Site Name *"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
                />
                <input
                  value={newSite.clientName}
                  onChange={(e) => setNewSite({ ...newSite, clientName: e.target.value })}
                  placeholder="Client / Owner Name"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
                <input
                  value={newSite.city}
                  onChange={(e) => setNewSite({ ...newSite, city: e.target.value })}
                  placeholder="City (e.g. Bhilwara)"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
                <input
                  value={newSite.fullAddress}
                  onChange={(e) => setNewSite({ ...newSite, fullAddress: e.target.value })}
                  placeholder="Site Full Address / Landmark"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pinningSiteGps}
                    onClick={handleUseCurrentGpsForSite}
                    className="flex-1 min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{pinningSiteGps ? "Fetching..." : "Pin GPS"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapPickerTarget("new-site")}
                    title="Open interactive Leaflet map to pick site pin"
                    className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shrink-0"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Map</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Paste Google Maps link..."
                  onChange={(e) => {
                    const parsed = extractLatLngFromMapsText(e.target.value);
                    if (parsed) {
                      setNewSite((prev) => ({ ...prev, latitude: parsed.lat, longitude: parsed.lng }));
                      setToast(`Extracted Site GPS: ${parsed.lat}, ${parsed.lng}`);
                    }
                  }}
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs"
                />
                <input
                  required
                  value={newSite.latitude}
                  onChange={(e) => setNewSite({ ...newSite, latitude: e.target.value })}
                  placeholder="Latitude *"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <input
                  required
                  value={newSite.longitude}
                  onChange={(e) => setNewSite({ ...newSite, longitude: e.target.value })}
                  placeholder="Longitude *"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <input
                  type="number"
                  min={25}
                  max={5000}
                  value={newSite.radiusMeters}
                  onChange={(e) => setNewSite({ ...newSite, radiusMeters: e.target.value })}
                  placeholder="Radius (m)"
                  className="min-h-[40px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-base sm:text-xs"
                />
                <button type="submit" disabled={saving} className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Add Project Site
                </button>
              </div>
            </form>
          </div>

          <LeafletPinPickerModal
            isOpen={mapPickerTarget !== null}
            title={
              mapPickerTarget === "edit-branch"
                ? `Pick Office Pin (${editBranchForm.name || "Branch"})`
                : mapPickerTarget === "new-branch"
                  ? "Pick New Office Branch Pin"
                  : "Pick Project / Client Site Pin"
            }
            initialLat={
              mapPickerTarget === "edit-branch"
                ? editBranchForm.latitude
                : mapPickerTarget === "new-branch"
                  ? newBranch.latitude
                  : newSite.latitude
            }
            initialLng={
              mapPickerTarget === "edit-branch"
                ? editBranchForm.longitude
                : mapPickerTarget === "new-branch"
                  ? newBranch.longitude
                  : newSite.longitude
            }
            initialRadius={
              mapPickerTarget === "edit-branch"
                ? editBranchForm.radiusMeters
                : mapPickerTarget === "new-branch"
                  ? newBranch.radiusMeters
                  : newSite.radiusMeters
            }
            onClose={() => setMapPickerTarget(null)}
            onConfirm={(res) => {
              if (mapPickerTarget === "edit-branch") {
                setEditBranchForm((prev) => ({
                  ...prev,
                  latitude: res.latitude,
                  longitude: res.longitude,
                  radiusMeters: res.radiusMeters,
                  city: !prev.city || prev.city === "Bhilwara" ? res.city || prev.city || "Bhilwara" : prev.city,
                  fullAddress: prev.fullAddress || res.address || "",
                }));
                setToast(`Updated map pin (${res.latitude}, ${res.longitude} · ${res.radiusMeters}m) — click Save Branch!`);
              } else if (mapPickerTarget === "new-branch") {
                setNewBranch((prev) => ({
                  ...prev,
                  latitude: res.latitude,
                  longitude: res.longitude,
                  radiusMeters: res.radiusMeters,
                  city: !prev.city || prev.city === "Bhilwara" ? res.city || prev.city || "Bhilwara" : prev.city,
                  fullAddress: prev.fullAddress || res.address || "",
                }));
                setToast(`Office map pin set (${res.latitude}, ${res.longitude} · ${res.radiusMeters}m)`);
              } else if (mapPickerTarget === "new-site") {
                setNewSite((prev) => ({
                  ...prev,
                  latitude: res.latitude,
                  longitude: res.longitude,
                  radiusMeters: res.radiusMeters,
                  city: !prev.city || prev.city === "Bhilwara" ? res.city || prev.city || "Bhilwara" : prev.city,
                  fullAddress: prev.fullAddress || res.address || "",
                }));
                setToast(`Site map pin set (${res.latitude}, ${res.longitude} · ${res.radiusMeters}m)`);
              }
              setMapPickerTarget(null);
            }}
          />

          {/* Employee Office, Venture & Marketing Assignment */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-5 text-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Users className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Assign Staff to Office, Companies &amp; Marketing
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Select Employee</label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-bold"
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.department || "General"})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assigned Office Branch</label>
                <select
                  value={empOfficeId}
                  onChange={(e) => setEmpOfficeId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-bold"
                >
                  <option value="">-- Any / All Offices --</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <p className="font-bold text-slate-800 uppercase text-[10px]">Working Companies / Ventures</p>
                <div className="flex flex-wrap gap-2">
                  {ventures.map((v) => {
                    const active = empVentures.includes(v.id);
                    return (
                      <button
                        key={`w-${v.id}`}
                        type="button"
                        onClick={() => setEmpVentures(toggleArr(empVentures, v.id))}
                        className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                          active ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 space-y-2">
                <p className="font-bold text-amber-900 uppercase text-[10px]">Handles Marketing For</p>
                <div className="flex flex-wrap gap-2">
                  {ventures.map((v) => {
                    const active = empMarketing.includes(v.id);
                    return (
                      <button
                        key={`m-${v.id}`}
                        type="button"
                        onClick={() => setEmpMarketing(toggleArr(empMarketing, v.id))}
                        className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                          active ? "bg-amber-600 text-white border-amber-600" : "bg-white text-slate-700 border-amber-200"
                        }`}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEmployeeAssignment}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Employee Assignment
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
