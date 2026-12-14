"use client";

import React, { useState, useEffect } from "react";
import {
  Save,
  RotateCw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  SlidersHorizontal,
  Building2,
  Layers,
  Clock,
  Users,
  MapPin,
  ToggleLeft,
} from "lucide-react";
import {
  EmpanelmentFormConfig,
  FormDropdownOption,
  DEFAULT_EMPANELMENT_FORM_CONFIG,
  mergeFormConfig,
} from "@/lib/empanelmentFormConfig";

type OptionListKey =
  | "supplierTypes"
  | "vendorTypes"
  | "supplierScaleOptions"
  | "projectScaleOptions"
  | "experienceOptions"
  | "teamSizeOptions";

const SECTION_META: Array<{
  key: OptionListKey;
  title: string;
  subtitle: string;
  badge: string;
  Icon: React.ComponentType<{ className?: string }>;
  isVendorType?: boolean;
}> = [
  {
    key: "supplierTypes",
    title: "Supplier Types (Step 3 — When Applicant Chooses Supplier)",
    subtitle: "Add, edit, or reorder supplier classifications shown in the registration form.",
    badge: "Suppliers",
    Icon: Building2,
  },
  {
    key: "vendorTypes",
    title: "Vendor / Working Types (Step 2 Dropdown)",
    subtitle: "Control entity options and whether each type activates Supplier Flow, Firm Name, GSTIN, or Team Size.",
    badge: "Step 2",
    Icon: SlidersHorizontal,
    isVendorType: true,
  },
  {
    key: "supplierScaleOptions",
    title: "Supplier Order / Supply Capacity Options",
    subtitle: "Options shown to Suppliers in Step 3 for order/supply volume they can handle.",
    badge: "Supply Scale",
    Icon: Layers,
  },
  {
    key: "projectScaleOptions",
    title: "Contractor Project Scale Options",
    subtitle: "Options shown to Workers & Contractors in Step 3 for project sizes.",
    badge: "Project Scale",
    Icon: Layers,
  },
  {
    key: "experienceOptions",
    title: "Experience Brackets",
    subtitle: "Years in business / trade experience options shown in Step 3.",
    badge: "Experience",
    Icon: Clock,
  },
  {
    key: "teamSizeOptions",
    title: "Team Size Brackets (Contractors / Firms)",
    subtitle: "Manpower bracket options shown when Team Size is enabled for a vendor type.",
    badge: "Team Size",
    Icon: Users,
  },
];

export default function FormOptionsEditor() {
  const [config, setConfig] = useState<EmpanelmentFormConfig>(DEFAULT_EMPANELMENT_FORM_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [newStateInput, setNewStateInput] = useState("");
  const [activeSection, setActiveSection] = useState<OptionListKey>("supplierTypes");

  const loadConfig = async () => {
    setLoading(true);
    setError("");
    try {
      let res = await fetch("/api/empanelment/admin/form-config", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        res = await fetch("/api/empanelment/form-config", { cache: "no-store" });
      }
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.config) {
          setConfig(mergeFormConfig(json.config));
        }
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load registration form options.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const normalizedConfig: EmpanelmentFormConfig = {
        ...config,
        vendorTypes: config.vendorTypes.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
        supplierTypes: config.supplierTypes.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
        experienceOptions: config.experienceOptions.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
        teamSizeOptions: config.teamSizeOptions.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
        projectScaleOptions: config.projectScaleOptions.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
        supplierScaleOptions: config.supplierScaleOptions.map((o, idx) => ({ ...o, sortOrder: idx + 1 })),
      };

      const res = await fetch("/api/empanelment/admin/form-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ config: normalizedConfig }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save registration form settings.");
      }
      setConfig(mergeFormConfig(json.config));
      setSuccess("Registration form options & Supplier Types saved! Live form is updated immediately.");
      setTimeout(() => setSuccess(""), 5000);
    } catch (err: any) {
      setError(err?.message || "Failed to save registration form settings.");
    } finally {
      setSaving(false);
    }
  };

  const updateListOption = (
    listKey: OptionListKey,
    index: number,
    patch: Partial<FormDropdownOption>
  ) => {
    setConfig((prev) => {
      const nextList = [...prev[listKey]];
      nextList[index] = { ...nextList[index], ...patch };
      return { ...prev, [listKey]: nextList };
    });
  };

  const addListOption = (listKey: OptionListKey, isVendorType = false) => {
    const uniqueNum = config[listKey].length + 1;
    const baseOption: FormDropdownOption = {
      value: isVendorType ? `CUSTOM_TYPE_${uniqueNum}` : `New Option ${uniqueNum}`,
      en: `New Option ${uniqueNum}`,
      hi: `नया विकल्प ${uniqueNum}`,
      isActive: true,
      sortOrder: uniqueNum,
      ...(isVendorType
        ? {
            requireFirmName: false,
            showGstin: false,
            isSupplierFlow: false,
            showTeamSize: true,
          }
        : {}),
    };
    setConfig((prev) => ({
      ...prev,
      [listKey]: [...prev[listKey], baseOption],
    }));
  };

  const moveListOption = (listKey: OptionListKey, index: number, direction: -1 | 1) => {
    setConfig((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev[listKey].length) return prev;
      const nextList = [...prev[listKey]];
      const temp = nextList[index];
      nextList[index] = nextList[target];
      nextList[target] = temp;
      return { ...prev, [listKey]: nextList };
    });
  };

  const removeListOption = (listKey: OptionListKey, index: number) => {
    setConfig((prev) => {
      if (prev[listKey].length <= 1) return prev;
      return {
        ...prev,
        [listKey]: prev[listKey].filter((_, i) => i !== index),
      };
    });
  };

  const handleAddState = () => {
    const clean = newStateInput.trim();
    if (!clean) return;
    if (!config.states.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setConfig((prev) => ({
        ...prev,
        states: [...prev.states, clean],
      }));
    }
    setNewStateInput("");
  };

  const handleRemoveState = (stateVal: string) => {
    if (config.states.length <= 1) return;
    setConfig((prev) => {
      const nextStates = prev.states.filter((s) => s !== stateVal);
      return {
        ...prev,
        states: nextStates,
        defaultState: prev.defaultState === stateVal ? nextStates[0] || "Rajasthan" : prev.defaultState,
      };
    });
  };

  const activeMeta = SECTION_META.find((s) => s.key === activeSection) || SECTION_META[0];
  const currentList = config[activeSection];

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-slate-400 bg-white/80 rounded-3xl border border-slate-200/70">
        <RotateCw className="w-5 h-5 animate-spin mx-auto text-amber-600 mb-2" />
        Loading registration form configuration...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-white/90 rounded-3xl border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Dynamic Registration Form Controls (`/apply`)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage all dropdown lists, Supplier types, Working types, Scales, States &amp; form rules directly from Admin.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setConfig(DEFAULT_EMPANELMENT_FORM_CONFIG);
              setSuccess("Reset to default options in preview. Click Save Changes to publish.");
              setTimeout(() => setSuccess(""), 4000);
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save All Form Settings"}</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Behavior Toggles */}
      <div className="bg-white/90 rounded-3xl border border-slate-200/80 p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <ToggleLeft className="w-4 h-4 text-amber-600" />
          <span>Form Behavior &amp; Validation Switches</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            {
              key: "allowCustomCategory" as const,
              title: 'Allow "Other" Category Input',
              desc: "Applicants can type a custom work/material if not listed",
            },
            {
              key: "allowCustomSupplierType" as const,
              title: 'Allow "Other" Supplier Type',
              desc: "Suppliers can type a custom supplier classification",
            },
            {
              key: "multiSelectSubcategories" as const,
              title: "Multi-Select Subcategories",
              desc: "Vendors/Suppliers can pick multiple scopes/materials at once",
            },
            {
              key: "allowUploadLater" as const,
              title: 'Allow "Upload Docs Later"',
              desc: "Vendors can submit now & upload Aadhaar/PAN in Portal",
            },
            {
              key: "allowNoPan" as const,
              title: 'Allow "No PAN" Checkbox',
              desc: "Individual workers without PAN can still register",
            },
          ].map((toggle) => (
            <label
              key={toggle.key}
              className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white cursor-pointer transition-colors"
            >
              <input
                type="checkbox"
                checked={Boolean(config[toggle.key])}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    [toggle.key]: e.target.checked,
                  }))
                }
                className="mt-0.5 w-4 h-4 accent-amber-600 rounded cursor-pointer"
              />
              <div>
                <div className="font-bold text-slate-900">{toggle.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{toggle.desc}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Section Pills */}
      <div className="flex flex-wrap gap-2">
        {SECTION_META.map((sec) => {
          const Icon = sec.Icon;
          const isSelected = activeSection === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveSection(sec.key)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-amber-400" : "text-slate-500"}`} />
              <span>{sec.badge}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {config[sec.key].filter((i) => i.isActive !== false).length}/{config[sec.key].length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Dropdown Option Editor */}
      <div className="bg-white/95 rounded-3xl border border-slate-200/80 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{activeMeta.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{activeMeta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => addListOption(activeSection, activeMeta.isVendorType)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Add Option</span>
          </button>
        </div>

        <div className="space-y-3">
          {currentList.map((item, idx) => (
            <div
              key={`${activeSection}-${idx}`}
              className={`p-3.5 rounded-2xl border space-y-3 transition-colors ${
                item.isActive !== false
                  ? "bg-slate-50/70 border-slate-200"
                  : "bg-slate-100/60 border-slate-200/70 opacity-65"
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Stored Value / Code
                  </label>
                  <input
                    type="text"
                    value={item.value}
                    onChange={(e) => updateListOption(activeSection, idx, { value: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-mono text-xs text-slate-900"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    English Label
                  </label>
                  <input
                    type="text"
                    value={item.en}
                    onChange={(e) => updateListOption(activeSection, idx, { en: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Hindi Label (हिन्दी)
                  </label>
                  <input
                    type="text"
                    value={item.hi}
                    onChange={(e) => updateListOption(activeSection, idx, { hi: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  />
                </div>
                <div className="md:col-span-2 flex items-center justify-end gap-1 pt-4 md:pt-0">
                  <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 mr-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.isActive !== false}
                      onChange={(e) => updateListOption(activeSection, idx, { isActive: e.target.checked })}
                      className="accent-emerald-600"
                    />
                    <span>Active</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => moveListOption(activeSection, idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveListOption(activeSection, idx, 1)}
                    disabled={idx === currentList.length - 1}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeListOption(activeSection, idx)}
                    disabled={currentList.length <= 1}
                    className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 disabled:opacity-30 cursor-pointer"
                    title="Delete Option"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {activeMeta.isVendorType && (
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200/70 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.isSupplierFlow)}
                      onChange={(e) =>
                        updateListOption(activeSection, idx, {
                          isSupplierFlow: e.target.checked,
                          showTeamSize: e.target.checked ? false : item.showTeamSize,
                        })
                      }
                      className="accent-indigo-600"
                    />
                    <span>Uses Supplier Flow (Shows Supplier Types &amp; Supply Scale)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.requireFirmName)}
                      onChange={(e) => updateListOption(activeSection, idx, { requireFirmName: e.target.checked })}
                      className="accent-amber-600"
                    />
                    <span>Require Shop / Firm Name</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(item.showGstin)}
                      onChange={(e) => updateListOption(activeSection, idx, { showGstin: e.target.checked })}
                      className="accent-amber-600"
                    />
                    <span>Show GSTIN &amp; Business Docs</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.showTeamSize !== false}
                      onChange={(e) => updateListOption(activeSection, idx, { showTeamSize: e.target.checked })}
                      className="accent-amber-600"
                    />
                    <span>Ask Team Size</span>
                  </label>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* States List & Default State */}
      <div className="bg-white/95 rounded-3xl border border-slate-200/80 p-5 space-y-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Operating States &amp; Default State</h3>
              <p className="text-xs text-slate-500">Add/remove states shown in Step 2 Address dropdown.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">Default State:</span>
            <select
              value={config.defaultState}
              onChange={(e) => setConfig((prev) => ({ ...prev, defaultState: e.target.value }))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800"
            >
              {config.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newStateInput}
            onChange={(e) => setNewStateInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddState();
              }
            }}
            placeholder="Add new state / region name..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70"
          />
          <button
            type="button"
            onClick={handleAddState}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
          >
            Add State
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {config.states.map((st) => (
            <span
              key={st}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-semibold"
            >
              <span>{st}</span>
              {config.states.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveState(st)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer font-bold"
                  title={`Remove ${st}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
