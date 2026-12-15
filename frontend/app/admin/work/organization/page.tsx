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
} from "lucide-react";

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
  ventureCode?: string;
  enabled: boolean;
}

interface FeatureControls {
  dailySopEnabled: boolean;
  noticeBoardEnabled: boolean;
  fieldGpsEnabled: boolean;
  leaveSystemEnabled: boolean;
  marketingTrackingEnabled: boolean;
}

export default function AdminWorkOrganizationPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [ventures, setVentures] = useState<VentureItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [controls, setControls] = useState<FeatureControls>({
    dailySopEnabled: true,
    noticeBoardEnabled: true,
    fieldGpsEnabled: true,
    leaveSystemEnabled: true,
    marketingTrackingEnabled: true,
  });
  const [assignments, setAssignments] = useState<
    Record<string, { officeId?: string; ventureIds?: string[]; marketingVentures?: string[] }>
  >({});
  const [staff, setStaff] = useState<Array<{ id: string; name: string; designation?: string; department?: string }>>([]);

  // Add New Company / Venture form
  const [newVenture, setNewVenture] = useState({ name: "", category: "Business", description: "" });
  const [newBranch, setNewBranch] = useState({ name: "", city: "Bhilwara", area: "", ventureCode: "" });

  // Inline Edit states
  const [editingVentureId, setEditingVentureId] = useState<string | null>(null);
  const [editVentureForm, setEditVentureForm] = useState({ name: "", category: "", description: "" });
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchForm, setEditBranchForm] = useState({ name: "", city: "", area: "", ventureCode: "" });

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
    nextControls = controls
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
          workFeatureControls: nextControls,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setVentures(json.ventures || nextVentures);
        setBranches(json.officeBranches || nextBranches);
        setControls(json.workFeatureControls || nextControls);
        setToast(json.message || "Saved!");
      }
    } finally {
      setSaving(false);
    }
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
    const next = [
      ...branches,
      {
        id,
        name: newBranch.name.trim(),
        city: newBranch.city.trim() || "Bhilwara",
        area: newBranch.area.trim(),
        ventureCode: newBranch.ventureCode.trim(),
        enabled: true,
      },
    ];
    setNewBranch({ name: "", city: "Bhilwara", area: "", ventureCode: "" });
    saveOrgConfig(ventures, next, controls);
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
    const next = branches.map((b) =>
      b.id === id
        ? {
            ...b,
            name: editBranchForm.name.trim(),
            city: editBranchForm.city.trim() || "Bhilwara",
            area: editBranchForm.area.trim(),
            ventureCode: editBranchForm.ventureCode.trim(),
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
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Companies, Offices, Marketing &amp; Boss Controls</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Add new businesses (SnapTech, Fresh In Basket, etc.), manage 3–5+ offices, assign marketing leads, and turn any module ON/OFF.
              </p>
            </div>
          </div>
        </div>
        <Link
          href="/admin/work/notices"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 shadow-xs"
        >
          <Megaphone className="w-3.5 h-3.5 shrink-0" /> <span>Notice Board</span>
        </Link>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between">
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
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Office Branches ({branches.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {branches.map((b) => {
                const linkedVenture = ventures.find((v) => v.code === b.ventureCode || v.id === b.ventureCode);
                return (
                  <div key={b.id} className={`rounded-2xl border p-3.5 space-y-2 ${b.enabled ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200 opacity-75"}`}>
                    {editingBranchId === b.id ? (
                      <div className="space-y-2">
                        <input
                          value={editBranchForm.name}
                          onChange={(e) => setEditBranchForm({ ...editBranchForm, name: e.target.value })}
                          placeholder="Office Name"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            value={editBranchForm.city}
                            onChange={(e) => setEditBranchForm({ ...editBranchForm, city: e.target.value })}
                            placeholder="City (e.g. Bhilwara)"
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold"
                          />
                          <input
                            value={editBranchForm.area}
                            onChange={(e) => setEditBranchForm({ ...editBranchForm, area: e.target.value })}
                            placeholder="Area / Local Address"
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
                          />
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
                        <div>
                          <p className="font-black text-slate-900">{b.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {[b.area, b.city || "Bhilwara"].filter(Boolean).join(", ")}
                          </p>
                          {linkedVenture && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                              {linkedVenture.name}
                            </span>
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
                                ventureCode: b.ventureCode || "",
                              });
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 cursor-pointer"
                            title="Edit Office"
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

            <form onSubmit={handleAddBranch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 text-xs">
              <input
                required
                value={newBranch.name}
                onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                placeholder="Office Name (e.g. Snaptech Bhilwara)..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              />
              <input
                value={newBranch.city}
                onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })}
                placeholder="City (e.g. Bhilwara)..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              />
              <input
                value={newBranch.area}
                onChange={(e) => setNewBranch({ ...newBranch, area: e.target.value })}
                placeholder="Local Area / Address..."
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium"
              />
              <select
                value={newBranch.ventureCode}
                onChange={(e) => setNewBranch({ ...newBranch, ventureCode: e.target.value })}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
              >
                <option value="">Shared / All Companies</option>
                {ventures.map((v) => (
                  <option key={v.id} value={v.code}>{v.name}</option>
                ))}
              </select>
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Add Office Branch
              </button>
            </form>
          </div>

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
