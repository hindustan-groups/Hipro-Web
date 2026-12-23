"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Laptop,
  Trash2,
  Download,
  RefreshCw,
  Pencil,
  Upload,
  X,
  Printer,
} from "lucide-react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { compressImageToDataUrl } from "@/lib/imageUploadHelper";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import ExcelToolbar from "@/components/work/ExcelToolbar";
import { downloadExcelCsv } from "@/lib/exportUtils";

const INVENTORY_CATEGORIES = [
  { key: "MATERIAL", label: "Civil Material" },
  { key: "CHEMICAL", label: "Waterproofing Chemical" },
  { key: "HARDWARE", label: "Hardware & Tools" },
  { key: "IT_EQUIPMENT", label: "IT & Electronics" },
  { key: "GROCERY_PACK", label: "Grocery & Fresh Produce" },
  { key: "PACKAGING", label: "Packaging & Boxes" },
  { key: "OFFICE_SUPPLY", label: "Office Supplies" },
  { key: "SPARE_PARTS", label: "Spare Parts" },
  { key: "OTHER", label: "Other" },
];

const UNITS = ["Nos", "Kg", "Gram", "Litre", "Bag", "Box", "Pack", "Sqft", "Rft", "Set", "Pair", "Hour"];

const ASSET_CATEGORIES = [
  { key: "IT_EQUIPMENT", label: "Laptop / Computer / IT" },
  { key: "PHONE", label: "Mobile Phone / SIM" },
  { key: "SITE_TOOL", label: "Site Machine / Tool" },
  { key: "VEHICLE", label: "Vehicle / Two-Wheeler" },
  { key: "FURNITURE", label: "Office Furniture" },
  { key: "OTHER", label: "Other Asset" },
];

export default function ErpInventoryAssetsBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";

  const [tab, setTab] = useState<"inventory" | "movements" | "assets">("inventory");
  const [items, setItems] = useState<any[]>([]);
  const [summary, setSummary] = useState({ totalItems: 0, lowStockCount: 0, totalStockValue: 0 });
  const [movements, setMovements] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [offices, setOffices] = useState<Array<{ key: string; name: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [isManager, setIsManager] = useState(portalMode === "admin");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [search, setSearch] = useState("");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Add/Edit Item Form
  const [showForm, setShowForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({
    ventureKey: "GENERAL",
    officeKey: "hq-bhilwara",
    name: "",
    category: "MATERIAL",
    unit: "Nos",
    currentStock: "0",
    lowStockThreshold: "5",
    unitCost: "0",
    sellingPrice: "0",
    hsnCode: "",
    barcode: "",
    imageUrl: "",
    supplierName: "",
    notes: "",
  });

  // Add/Edit Asset Form
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState({
    ventureKey: "GENERAL",
    officeKey: "hq-bhilwara",
    name: "",
    category: "IT_EQUIPMENT",
    serialNo: "",
    purchaseValue: "0",
    condition: "GOOD",
    warrantyUntil: "",
    imageUrl: "",
    assignedToId: "",
    notes: "",
  });

  // Quick stock move modal
  const [moveTarget, setMoveTarget] = useState<any | null>(null);
  const [moveType, setMoveType] = useState<"IN" | "OUT" | "ADJUST" | "TRANSFER">("IN");
  const [moveToOffice, setMoveToOffice] = useState("hq-bhilwara");
  const [moveQty, setMoveQty] = useState("1");
  const [moveRef, setMoveRef] = useState("");
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (ventureFilter !== "ALL") p.set("ventureKey", ventureFilter);
      if (lowStockOnly) p.set("lowStockOnly", "true");

      const [iRes, mRes, aRes, oRes, sRes] = await Promise.all([
        fetch(`/api/erp/inventory?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/erp/movements", { credentials: "include", cache: "no-store", headers }),
        fetch(`/api/erp/assets?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store", headers }),
      ]);

      const iJson = await iRes.json();
      const mJson = await mRes.json();
      const aJson = await aRes.json();
      const oJson = await oRes.json();
      const sJson = await sRes.json();

      if (iJson?.success) {
        const list = (iJson.items || []).filter((it: any) => categoryFilter === "ALL" || it.category === categoryFilter);
        setItems(list);
        if (iJson.summary) setSummary(iJson.summary);
        setIsManager(Boolean(iJson.isManager) && portalMode === "admin");
      }
      if (mJson?.success) setMovements(mJson.movements || []);
      if (aJson?.success) setAssets(aJson.assets || []);
      if (oJson?.success) {
        const av = (oJson.ventures || [])
          .filter((v: { enabled?: boolean }) => v.enabled !== false)
          .map((v: { code?: string; id: string; name: string }) => ({ key: (v.code || v.id).toUpperCase(), name: v.name }));
        const ao = (oJson.officeBranches || [])
          .filter((o: { enabled?: boolean }) => o.enabled !== false)
          .map((o: { id: string; name: string; area?: string }) => ({ key: o.id, name: o.area ? `${o.name} (${o.area})` : o.name }));
        setVentures(av);
        setOffices(ao);
      }
      if (sJson?.success) setStaff(sJson.staff || []);
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, categoryFilter, lowStockOnly, portalMode]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000, !showForm && !moveTarget && !previewImg);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>, target: "item" | "asset") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    if (target === "item") setItemForm((p) => ({ ...p, imageUrl: dataUrl }));
    else setAssetForm((p) => ({ ...p, imageUrl: dataUrl }));
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingItemId ? `/api/erp/inventory/${editingItemId}` : "/api/erp/inventory";
    const method = editingItemId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(itemForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || "Saved!", type: "success" });
      setShowForm(false);
      setEditingItemId(null);
      setItemForm((p) => ({ ...p, name: "", hsnCode: "", barcode: "", imageUrl: "", supplierName: "", notes: "" }));
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to save item", type: "error" });
    }
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingAssetId ? `/api/erp/assets/${editingAssetId}` : "/api/erp/assets";
    const method = editingAssetId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(assetForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || "Asset saved!", type: "success" });
      setShowForm(false);
      setEditingAssetId(null);
      setAssetForm((p) => ({ ...p, name: "", serialNo: "", imageUrl: "", warrantyUntil: "", notes: "" }));
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to save asset", type: "error" });
    }
  };

  const handleStockMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    const res = await fetch(`/api/erp/inventory/${moveTarget.id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({
        type: moveType,
        quantity: Number(moveQty),
        reference: moveRef,
        fromOfficeKey: moveTarget.officeKey || "hq-bhilwara",
        toOfficeKey: moveType === "TRANSFER" ? moveToOffice : undefined,
      }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setMoveTarget(null);
      setMoveRef("");
      loadData();
    } else {
      setToast({ message: json?.message || "Failed", type: "error" });
    }
  };

  const handleAssetPatch = async (id: string, patch: Record<string, unknown>) => {
    await fetch(`/api/erp/assets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(patch),
    });
    loadData();
  };

  const handleDelete = async (kind: "inventory" | "assets", id: string) => {
    if (!confirm("Delete this record permanently?")) return;
    const res = await fetch(`/api/erp/${kind}/${id}`, { method: "DELETE", credentials: "include", headers });
    if (res.ok) loadData();
  };

  const handleExportCsv = () => {
    const cols =
      tab === "assets"
        ? ["Asset Code", "Name", "Category", "Venture", "Serial", "Value", "Condition", "Status", "Assigned To"]
        : tab === "movements"
        ? ["Timestamp IST", "Item", "SKU", "Venture", "Type", "Quantity", "Unit", "Reference", "Notes", "Logged By"]
        : ["SKU", "Item Name", "Category", "Venture", "Office", "Stock", "Unit", "Cost", "Selling Price", "HSN", "Barcode", "Supplier"];
    const rows =
      tab === "assets"
        ? assets.map((a) => [a.assetCode, a.name, a.category, a.ventureKey, a.serialNo, a.purchaseValue, a.condition || "GOOD", a.status, a.assignedTo?.name || "Unassigned"])
        : tab === "movements"
        ? movements.map((m) => [
            new Date(m.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
            m.item?.name || "",
            m.item?.sku || "",
            m.item?.ventureKey || "",
            m.type,
            m.quantity,
            m.item?.unit || "",
            m.reference || "",
            m.notes || "",
            m.loggedBy?.name || "",
          ])
        : items.map((i) => [i.sku, i.name, i.category, i.ventureKey, i.officeKey, i.currentStock, i.unit, i.unitCost, i.sellingPrice || 0, i.hsnCode || "", i.barcode || "", i.supplierName]);
    downloadExcelCsv(`erp-${tab}-${new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10)}.csv`, cols, rows);
  };

  const [showPrintErp, setShowPrintErp] = useState(false);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-3.5">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-2">
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Package className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-slate-900 leading-tight truncate">Inventory, Stock &amp; Assets</h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Products, IN/OUT log, alerts &amp; company assets.</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => void loadData({ silent: true })} aria-label="Refresh inventory" className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer shrink-0">
              <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? "animate-spin" : ""}`} />
            </button>
            <ExcelToolbar
              module={tab === "assets" ? "assets" : "inventory"}
              canImport={tab === "inventory" || (tab === "assets" && isManager)}
              portalMode={portalMode}
              onImported={() => void loadData()}
              onNotify={(message, type) => setToast({ message, type })}
              compact
            />
            <button type="button" onClick={handleExportCsv} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer whitespace-nowrap">
              <Download className="w-3.5 h-3.5 shrink-0" /> <span>CSV</span>
            </button>
            <button type="button" onClick={() => setShowPrintErp(true)} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer whitespace-nowrap">
              <Printer className="w-3.5 h-3.5 shrink-0" /> <span>PDF</span>
            </button>
            {(tab === "inventory" || (tab === "assets" && isManager)) && (
              <button
                type="button"
                onClick={() => {
                  setEditingItemId(null);
                  setEditingAssetId(null);
                  setItemForm({
                    ventureKey: ventures[0]?.key || "GENERAL",
                    officeKey: offices[0]?.key || "hq-bhilwara",
                    name: "",
                    category: "MATERIAL",
                    unit: "Nos",
                    currentStock: "0",
                    lowStockThreshold: "5",
                    unitCost: "0",
                    sellingPrice: "0",
                    hsnCode: "",
                    barcode: "",
                    imageUrl: "",
                    supplierName: "",
                    notes: "",
                  });
                  setAssetForm({
                    ventureKey: ventures[0]?.key || "GENERAL",
                    officeKey: offices[0]?.key || "hq-bhilwara",
                    name: "",
                    category: "IT_EQUIPMENT",
                    serialNo: "",
                    purchaseValue: "0",
                    condition: "GOOD",
                    warrantyUntil: "",
                    imageUrl: "",
                    assignedToId: "",
                    notes: "",
                  });
                  setShowForm(!showForm);
                }}
                className="hidden sm:inline-flex h-10 items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" /> <span>{tab === "assets" ? "Register Asset" : "Add Product"}</span>
              </button>
            )}
          </div>
        </div>
        {(tab === "inventory" || (tab === "assets" && isManager)) && (
          <button
            type="button"
            onClick={() => {
              setEditingItemId(null);
              setEditingAssetId(null);
              setItemForm({
                ventureKey: ventures[0]?.key || "GENERAL",
                officeKey: offices[0]?.key || "hq-bhilwara",
                name: "",
                category: "MATERIAL",
                unit: "Nos",
                currentStock: "0",
                lowStockThreshold: "5",
                unitCost: "0",
                sellingPrice: "0",
                hsnCode: "",
                barcode: "",
                imageUrl: "",
                supplierName: "",
                notes: "",
              });
              setAssetForm({
                ventureKey: ventures[0]?.key || "GENERAL",
                officeKey: offices[0]?.key || "hq-bhilwara",
                name: "",
                category: "IT_EQUIPMENT",
                serialNo: "",
                purchaseValue: "0",
                condition: "GOOD",
                warrantyUntil: "",
                imageUrl: "",
                assignedToId: "",
                notes: "",
              });
              setShowForm(!showForm);
            }}
            className="sm:hidden w-full h-11 inline-flex items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" /> <span>{tab === "assets" ? "Register Asset" : "Add Product / Stock"}</span>
          </button>
        )}
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button type="button" onClick={() => { setTab("inventory"); setLowStockOnly(false); }} className="rounded-2xl border bg-white border-slate-200 p-3.5 text-left cursor-pointer">
          <p className="text-[10px] font-bold uppercase text-slate-500">Inventory SKUs</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{summary.totalItems}</p>
        </button>
        <button type="button" onClick={() => { setTab("inventory"); setLowStockOnly(!lowStockOnly); }} className={`rounded-2xl border p-3.5 text-left cursor-pointer ${lowStockOnly ? "ring-2 ring-red-500" : ""} bg-red-50/70 border-red-200 text-red-900`}>
          <p className="text-[10px] font-bold uppercase opacity-75">Low Stock Alerts</p>
          <p className="text-xl font-black mt-0.5">{summary.lowStockCount}</p>
        </button>
        <div className="rounded-2xl border bg-emerald-50/70 border-emerald-200 text-emerald-900 p-3.5">
          <p className="text-[10px] font-bold uppercase opacity-75">Stock Value</p>
          <p className="text-xl font-black mt-0.5">₹{Math.round(summary.totalStockValue).toLocaleString("en-IN")}</p>
        </div>
        <button type="button" onClick={() => setTab("assets")} className="rounded-2xl border bg-indigo-50/70 border-indigo-200 text-indigo-900 p-3.5 text-left cursor-pointer">
          <p className="text-[10px] font-bold uppercase opacity-75">Company Assets</p>
          <p className="text-xl font-black mt-0.5">{assets.length}</p>
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 lg:inline-grid lg:grid-cols-3 p-1 rounded-2xl bg-slate-200/75 border border-slate-200/80 gap-1 text-[11px] sm:text-xs font-bold">
        {[
          { id: "inventory", label: "Stock" },
          { id: "movements", label: "Movements" },
          { id: "assets", label: "Assets" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id as any); setShowForm(false); }}
            className={`py-2 px-3 sm:px-5 rounded-xl transition-all cursor-pointer whitespace-nowrap truncate ${tab === t.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Add/Edit Inventory Modal */}
      {showForm && tab === "inventory" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveItem} className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">{editingItemId ? "Edit Product / Stock Item" : "Add New Product / Inventory Item"}</h3>
              <button type="button" onClick={() => { setShowForm(false); setEditingItemId(null); }} aria-label="Close modal" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Product / Item Name *</label>
              <input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="e.g. Dr. Fixit 20L" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Category</label>
              <select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
                {INVENTORY_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Unit</label>
              <select value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Company / Venture</label>
              <select value={itemForm.ventureKey} onChange={(e) => setItemForm({ ...itemForm, ventureKey: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
                {ventures.length === 0 ? <option value="HOLDING">Holding HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Office / Store</label>
              <select value={itemForm.officeKey} onChange={(e) => setItemForm({ ...itemForm, officeKey: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
                {offices.length === 0 ? <option value="bhilwara-hq">Head Office (Bhilwara)</option> : offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
              </select>
            </div>
            {!editingItemId && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Opening Stock</label>
                <input type="number" step="0.01" value={itemForm.currentStock} onChange={(e) => setItemForm({ ...itemForm, currentStock: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Low Stock Alert Limit</label>
              <input type="number" step="0.01" value={itemForm.lowStockThreshold} onChange={(e) => setItemForm({ ...itemForm, lowStockThreshold: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Purchase Cost (₹)</label>
              <input type="number" step="0.01" value={itemForm.unitCost} onChange={(e) => setItemForm({ ...itemForm, unitCost: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Selling Price / MRP (₹)</label>
              <input type="number" step="0.01" value={itemForm.sellingPrice} onChange={(e) => setItemForm({ ...itemForm, sellingPrice: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">HSN Code</label>
              <input value={itemForm.hsnCode} onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })} placeholder="HSN Code" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Barcode / EAN</label>
              <input value={itemForm.barcode} onChange={(e) => setItemForm({ ...itemForm, barcode: e.target.value })} placeholder="Barcode" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Supplier Name</label>
              <input value={itemForm.supplierName} onChange={(e) => setItemForm({ ...itemForm, supplierName: e.target.value })} placeholder="Vendor / Brand" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Notes</label>
              <input value={itemForm.notes} onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })} placeholder="Shelf / specs notes..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Product Photo</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> <span>Upload Photo</span>
                  <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, "item")} className="hidden" />
                </label>
                {itemForm.imageUrl && <img src={itemForm.imageUrl} alt="Product" className="w-9 h-9 rounded-lg object-cover border" />}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingItemId(null); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">{editingItemId ? "Update Product" : "Save Product"}</button>
          </div>
          </form>
        </div>
      )}

      {/* Add/Edit Asset Modal */}
      {showForm && tab === "assets" && isManager && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveAsset} className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">{editingAssetId ? "Edit Company Asset" : "Register Company Asset"}</h3>
              <button type="button" onClick={() => { setShowForm(false); setEditingAssetId(null); }} aria-label="Close modal" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Asset Name *</label>
              <input required value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} placeholder="e.g. Dell Latitude / Drill Machine" className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Category</label>
              <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                {ASSET_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Venture</label>
              <select value={assetForm.ventureKey} onChange={(e) => setAssetForm({ ...assetForm, ventureKey: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                {ventures.length === 0 ? <option value="HOLDING">Holding HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Serial / Reg No.</label>
              <input value={assetForm.serialNo} onChange={(e) => setAssetForm({ ...assetForm, serialNo: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Purchase Value (₹)</label>
              <input type="number" value={assetForm.purchaseValue} onChange={(e) => setAssetForm({ ...assetForm, purchaseValue: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Condition</label>
              <select value={assetForm.condition} onChange={(e) => setAssetForm({ ...assetForm, condition: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                <option value="GOOD">Good</option>
                <option value="FAIR">Fair</option>
                <option value="NEEDS_REPAIR">Needs Repair</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Warranty Until</label>
              <input type="date" value={assetForm.warrantyUntil} onChange={(e) => setAssetForm({ ...assetForm, warrantyUntil: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assign to Staff</label>
              <select value={assetForm.assignedToId} onChange={(e) => setAssetForm({ ...assetForm, assignedToId: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                <option value="">Keep in Store (Available)</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Asset Photo</label>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> <span>Upload Photo</span>
                  <input type="file" accept="image/*" onChange={(e) => handleImagePick(e, "asset")} className="hidden" />
                </label>
                {assetForm.imageUrl && <img src={assetForm.imageUrl} alt="Asset" className="w-9 h-9 rounded-lg object-cover border" />}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingAssetId(null); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">{editingAssetId ? "Update Asset" : "Register Asset"}</button>
          </div>
          </form>
        </div>
      )}

      {/* Search & Filters */}
      {tab !== "movements" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, name, supplier..." className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs" />
          </div>
          <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="ALL">All Ventures</option>
            {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
          </select>
          {tab === "inventory" && (
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              <option value="ALL">All Categories</option>
              {INVENTORY_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </select>
          )}
        </div>
      )}

      {/* Tables */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "inventory" ? (
          <>
          {/* Mobile App Cards — Inventory */}
          <div className="md:hidden divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No inventory items found.</p>
            ) : items.map((it) => {
              const isLow = it.currentStock <= it.lowStockThreshold;
              return (
                <div key={it.id} className="p-4 space-y-2.5 text-xs bg-white">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {it.imageUrl && (
                        <button type="button" onClick={() => setPreviewImg(it.imageUrl)} className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer">
                          <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-mono font-bold text-indigo-600 text-[10px]">{it.sku} · {it.category}</p>
                        <p className="font-black text-slate-900 text-sm truncate">{it.name}</p>
                        <p className="text-[11px] text-slate-500">{it.ventureKey} · {it.officeKey}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-black text-sm ${isLow ? "text-red-600" : "text-emerald-700"}`}>{it.currentStock} {it.unit}</p>
                      <p className="font-mono text-[10px] text-slate-500">₹{Number(it.unitCost).toLocaleString("en-IN")}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button type="button" onClick={() => { setMoveTarget(it); setMoveType("IN"); setMoveQty("1"); }} className="h-9 px-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                      <ArrowDownCircle className="w-3.5 h-3.5 shrink-0" /> IN
                    </button>
                    <button type="button" onClick={() => { setMoveTarget(it); setMoveType("OUT"); setMoveQty("1"); }} className="h-9 px-3 rounded-xl bg-amber-50 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer">
                      <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" /> OUT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItemId(it.id);
                        setItemForm({
                          ventureKey: it.ventureKey || "HOLDING",
                          officeKey: it.officeKey || "bhilwara-hq",
                          name: it.name || "",
                          category: it.category || "MATERIAL",
                          unit: it.unit || "Nos",
                          currentStock: String(it.currentStock || 0),
                          lowStockThreshold: String(it.lowStockThreshold ?? 5),
                          unitCost: String(it.unitCost || 0),
                          sellingPrice: String(it.sellingPrice || 0),
                          hsnCode: it.hsnCode || "",
                          barcode: it.barcode || "",
                          imageUrl: it.imageUrl || "",
                          supplierName: it.supplierName || "",
                          notes: it.notes || "",
                        });
                        setShowForm(true);
                      }}
                      className="h-10 px-3.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
                    </button>
                    {isManager && (
                      <button type="button" onClick={() => handleDelete("inventory", it.id)} aria-label="Delete item" className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer ml-auto">
                        <Trash2 className="w-4 h-4 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Product &amp; Photo</th>
                  <th className="px-5 py-3.5 font-bold">Category &amp; Venture</th>
                  <th className="px-5 py-3.5 font-bold">Stock</th>
                  <th className="px-5 py-3.5 font-bold">Cost / MRP</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => {
                  const isLow = it.currentStock <= it.lowStockThreshold;
                  return (
                    <tr key={it.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {it.imageUrl ? (
                            <button type="button" onClick={() => setPreviewImg(it.imageUrl)} className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer">
                              <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5" />
                            </div>
                          )}
                          <div>
                            <p className="font-mono font-bold text-indigo-600 text-[10px]">{it.sku}{it.hsnCode ? ` · HSN ${it.hsnCode}` : ""}</p>
                            <p className="font-bold text-slate-900">{it.name}</p>
                            {it.supplierName && <p className="text-[11px] text-slate-500">Supplier: {it.supplierName}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">{it.category}</span>
                        <p className="text-[10px] text-slate-500 mt-1">{it.ventureKey} · {it.officeKey}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`font-black text-sm ${isLow ? "text-red-600" : "text-emerald-700"}`}>
                          {it.currentStock} {it.unit}
                        </span>
                        {isLow && (
                          <span className="block text-[10px] text-red-600 font-bold inline-flex items-center gap-0.5 mt-0.5">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono">
                        <p>Cost: ₹{Number(it.unitCost).toLocaleString("en-IN")}</p>
                        {it.sellingPrice > 0 && <p className="text-[10px] text-emerald-700 font-bold">MRP: ₹{Number(it.sellingPrice).toLocaleString("en-IN")}</p>}
                      </td>
                      <td className="px-5 py-4 text-right space-x-1">
                        <button type="button" onClick={() => { setMoveTarget(it); setMoveType("IN"); setMoveQty("1"); }} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px] cursor-pointer">
                          <ArrowDownCircle className="w-3.5 h-3.5" /> IN
                        </button>
                        <button type="button" onClick={() => { setMoveTarget(it); setMoveType("OUT"); setMoveQty("1"); }} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold text-[11px] cursor-pointer">
                          <ArrowUpCircle className="w-3.5 h-3.5" /> OUT
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(it.id);
                            setItemForm({
                              ventureKey: it.ventureKey || "HOLDING",
                              officeKey: it.officeKey || "bhilwara-hq",
                              name: it.name || "",
                              category: it.category || "MATERIAL",
                              unit: it.unit || "Nos",
                              currentStock: String(it.currentStock || 0),
                              lowStockThreshold: String(it.lowStockThreshold ?? 5),
                              unitCost: String(it.unitCost || 0),
                              sellingPrice: String(it.sellingPrice || 0),
                              hsnCode: it.hsnCode || "",
                              barcode: it.barcode || "",
                              imageUrl: it.imageUrl || "",
                              supplierName: it.supplierName || "",
                              notes: it.notes || "",
                            });
                            setShowForm(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {isManager && (
                          <button type="button" onClick={() => handleDelete("inventory", it.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        ) : tab === "movements" ? (
          <>
          {/* Mobile App Cards — Movements */}
          <div className="md:hidden divide-y divide-slate-100">
            {movements.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No stock movements logged yet.</p>
            ) : movements.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-2 text-xs bg-white">
                <div className="min-w-0">
                  <p className="font-black text-slate-900 truncate">{m.item?.name}</p>
                  <p className="text-[10px] font-mono text-slate-500">{new Date(m.createdAt).toLocaleString("en-IN")} · {m.loggedBy?.name}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-xl font-mono font-bold text-[10px] shrink-0 ${m.type === "IN" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                  {m.type} {m.quantity} {m.item?.unit}
                </span>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Date</th>
                  <th className="px-5 py-3.5 font-bold">Item</th>
                  <th className="px-5 py-3.5 font-bold">Type &amp; Qty</th>
                  <th className="px-5 py-3.5 font-bold">Reference</th>
                  <th className="px-5 py-3.5 font-bold">Logged By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">{new Date(m.createdAt).toLocaleString("en-IN")}</td>
                    <td className="px-5 py-3.5 font-bold text-slate-900">{m.item?.name} ({m.item?.sku})</td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${m.type === "IN" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                        {m.type} {m.quantity} {m.item?.unit}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{m.reference || m.notes || "-"}</td>
                    <td className="px-5 py-3.5 font-semibold">{m.loggedBy?.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <>
          {/* Mobile App Cards — Assets */}
          <div className="md:hidden divide-y divide-slate-100">
            {assets.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No company assets found.</p>
            ) : assets.map((a) => (
              <div key={a.id} className="p-4 space-y-2 text-xs bg-white">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {a.imageUrl && (
                      <button type="button" onClick={() => setPreviewImg(a.imageUrl)} className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer">
                        <img src={a.imageUrl} alt={a.name} className="w-full h-full object-cover" />
                      </button>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{a.assetCode} · {a.ventureKey}</p>
                      <p className="font-black text-slate-900 text-sm truncate">{a.name}</p>
                      <p className="text-[11px] text-slate-500">{a.assignedTo?.name ? `Assigned: ${a.assignedTo.name}` : "In Store"} · {a.condition}</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px] shrink-0">{a.status}</span>
                </div>
                {isManager && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssetId(a.id);
                        setAssetForm({
                          ventureKey: a.ventureKey || "HOLDING",
                          officeKey: a.officeKey || "bhilwara-hq",
                          name: a.name || "",
                          category: a.category || "IT_EQUIPMENT",
                          serialNo: a.serialNo || "",
                          purchaseValue: String(a.purchaseValue || 0),
                          condition: a.condition || "GOOD",
                          warrantyUntil: a.warrantyUntil ? a.warrantyUntil.slice(0, 10) : "",
                          imageUrl: a.imageUrl || "",
                          assignedToId: a.assignedToId || "",
                          notes: a.notes || "",
                        });
                        setShowForm(true);
                      }}
                      className="h-10 px-3.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
                    </button>
                    <button type="button" onClick={() => handleDelete("assets", a.id)} aria-label="Delete asset" className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer ml-auto">
                      <Trash2 className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Asset &amp; Photo</th>
                  <th className="px-5 py-3.5 font-bold">Venture &amp; Condition</th>
                  <th className="px-5 py-3.5 font-bold">Assigned Staff</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {a.imageUrl ? (
                          <button type="button" onClick={() => setPreviewImg(a.imageUrl)} className="w-10 h-10 rounded-xl overflow-hidden border shrink-0 cursor-pointer">
                            <img src={a.imageUrl} alt={a.name} className="w-full h-full object-cover" />
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0"><Laptop className="w-4 h-4" /></div>
                        )}
                        <div>
                          <p className="font-mono font-bold text-indigo-600 text-[10px]">{a.assetCode}</p>
                          <p className="font-bold text-slate-900">{a.name}</p>
                          {a.serialNo && <p className="text-[11px] text-slate-500">SN: {a.serialNo}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{a.ventureKey}</span>
                      <p className="text-[10px] text-slate-500 mt-1">Condition: {a.condition || "GOOD"}</p>
                    </td>
                    <td className="px-5 py-4">
                      {isManager ? (
                        <select value={a.assignedToId || ""} onChange={(e) => handleAssetPatch(a.id, { assignedToId: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 font-semibold">
                          <option value="">Unassigned (In Store)</option>
                          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      ) : (
                        <span>{a.assignedTo?.name || "In Store"}</span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-[10px] font-bold">{a.status}</td>
                    <td className="px-5 py-4 text-right space-x-1">
                      {isManager && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAssetId(a.id);
                              setAssetForm({
                                ventureKey: a.ventureKey || "HOLDING",
                                officeKey: a.officeKey || "bhilwara-hq",
                                name: a.name || "",
                                category: a.category || "IT_EQUIPMENT",
                                serialNo: a.serialNo || "",
                                purchaseValue: String(a.purchaseValue || 0),
                                condition: a.condition || "GOOD",
                                warrantyUntil: a.warrantyUntil ? a.warrantyUntil.slice(0, 10) : "",
                                imageUrl: a.imageUrl || "",
                                assignedToId: a.assignedToId || "",
                                notes: a.notes || "",
                              });
                              setShowForm(true);
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDelete("assets", a.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Stock IN / OUT / ADJUST / TRANSFER Modal */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleStockMove} className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs shadow-2xl">
            <h3 className="text-sm font-black text-slate-900">
              Stock {moveType}: {moveTarget.name} ({moveTarget.currentStock} {moveTarget.unit})
            </h3>
            <div>
              <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">Movement Type</label>
              <select
                value={moveType}
                onChange={(e) => setMoveType(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs min-h-[44px] sm:min-h-0"
              >
                <option value="IN">IN (Add Stock)</option>
                <option value="OUT">OUT (Issue / Consume)</option>
                <option value="ADJUST">ADJUST (Set Exact Physical Count)</option>
                <option value="TRANSFER">TRANSFER (Move to Another Branch)</option>
              </select>
            </div>
            {moveType === "TRANSFER" && (
              <div>
                <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">Destination Branch / Office</label>
                <select
                  value={moveToOffice}
                  onChange={(e) => setMoveToOffice(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs min-h-[44px] sm:min-h-0"
                >
                  {offices.length === 0 ? (
                    <option value="hq-bhilwara">Head Office (Bhilwara)</option>
                  ) : (
                    offices
                      .filter((o) => o.key !== (moveTarget.officeKey || "hq-bhilwara"))
                      .map((o) => <option key={o.key} value={o.key}>{o.name}</option>)
                  )}
                </select>
              </div>
            )}
            <div>
              <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">
                {moveType === "ADJUST" ? "New Exact Count" : "Quantity"} ({moveTarget.unit}) *
              </label>
              <input required type="number" min={moveType === "ADJUST" ? "0" : "0.01"} step="0.01" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs min-h-[44px] sm:min-h-0" />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">Site / Project / Reference</label>
              <input value={moveRef} onChange={(e) => setMoveRef(e.target.value)} placeholder="e.g. Bhilwara Site #2 or Purchase Bill #104" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs min-h-[44px] sm:min-h-0" />
            </div>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button type="button" onClick={() => setMoveTarget(null)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">Confirm Stock {moveType}</button>
            </div>
          </form>
        </div>
      )}

      {/* Image Preview Modal */}
      {previewImg && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setPreviewImg(null)}>
          <div className="relative max-w-lg w-full bg-white rounded-t-3xl sm:rounded-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-3" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreviewImg(null)} aria-label="Close image preview" className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center rounded-full bg-slate-900 text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
            <img src={previewImg} alt="Preview" className="w-full rounded-2xl max-h-[75dvh] object-contain" />
          </div>
        </div>
      )}

      <PrintableReportSheet
        isOpen={showPrintErp}
        onClose={() => setShowPrintErp(false)}
        title={`ERP ${tab === "assets" ? "Fixed Assets Register" : tab === "movements" ? "Stock Movements Log" : "Inventory Valuation"}`}
        subtitle="Multi-Venture Store, Stock & Fixed Asset Audit"
        ventureName="ERP Inventory & Assets"
        columns={
          tab === "assets"
            ? [
                { key: "code", label: "Code" },
                { key: "name", label: "Asset" },
                { key: "venture", label: "Venture" },
                { key: "value", label: "Value", align: "right" },
                { key: "assignee", label: "Assigned To" },
              ]
            : tab === "movements"
            ? [
                { key: "time", label: "Timestamp" },
                { key: "item", label: "Item" },
                { key: "type", label: "Type" },
                { key: "qty", label: "Qty", align: "right" },
                { key: "by", label: "Logged By" },
              ]
            : [
                { key: "sku", label: "SKU" },
                { key: "name", label: "Item" },
                { key: "venture", label: "Venture" },
                { key: "stock", label: "Stock", align: "right" },
                { key: "cost", label: "Unit Cost", align: "right" },
              ]
        }
        rows={
          tab === "assets"
            ? assets.map((a) => ({
                code: a.assetCode,
                name: `${a.name} (${a.category})`,
                venture: a.ventureKey,
                value: `₹${Number(a.purchaseValue || 0).toLocaleString("en-IN")}`,
                assignee: a.assignedTo?.name || "Unassigned",
              }))
            : tab === "movements"
            ? movements.map((m) => ({
                time: new Date(m.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
                item: `${m.item?.name || "-"} (${m.item?.sku || ""})`,
                type: m.type,
                qty: `${m.quantity} ${m.item?.unit || ""}`,
                by: m.loggedBy?.name || "-",
              }))
            : items.map((i) => ({
                sku: i.sku,
                name: i.name,
                venture: i.ventureKey,
                stock: `${i.currentStock} ${i.unit}`,
                cost: `₹${Number(i.unitCost || 0).toLocaleString("en-IN")}`,
              }))
        }
        onDownloadCsv={handleExportCsv}
      />
    </div>
  );
}
