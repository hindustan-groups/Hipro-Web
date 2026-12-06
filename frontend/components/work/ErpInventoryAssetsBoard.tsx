"use client";

import { useEffect, useState, useCallback } from "react";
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
} from "lucide-react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";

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
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Add item / asset form
  const [showForm, setShowForm] = useState(false);
  const [itemForm, setItemForm] = useState({
    ventureKey: "HOLDING",
    officeKey: "bhilwara-hq",
    name: "",
    category: "MATERIAL",
    unit: "Nos",
    currentStock: "0",
    lowStockThreshold: "5",
    unitCost: "0",
    supplierName: "",
  });
  const [assetForm, setAssetForm] = useState({
    ventureKey: "HOLDING",
    officeKey: "bhilwara-hq",
    name: "",
    category: "IT_EQUIPMENT",
    serialNo: "",
    purchaseValue: "0",
    assignedToId: "",
  });

  // Quick stock move modal
  const [moveTarget, setMoveTarget] = useState<any | null>(null);
  const [moveType, setMoveType] = useState<"IN" | "OUT">("IN");
  const [moveQty, setMoveQty] = useState("1");
  const [moveRef, setMoveRef] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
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
        setItems(iJson.items || []);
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
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, lowStockOnly, portalMode]);

  useEffect(() => {
    const t = setTimeout(loadData, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  useAutoRefresh(loadData, 30000, !showForm && !moveTarget);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/erp/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(itemForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setShowForm(false);
      setItemForm((p) => ({ ...p, name: "", supplierName: "" }));
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to add item", type: "error" });
    }
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/erp/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(assetForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setShowForm(false);
      setAssetForm((p) => ({ ...p, name: "", serialNo: "" }));
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to add asset", type: "error" });
    }
  };

  const handleStockMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    const res = await fetch(`/api/erp/inventory/${moveTarget.id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ type: moveType, quantity: Number(moveQty), reference: moveRef }),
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
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cols = tab === "assets"
      ? ["Asset Code", "Name", "Category", "Venture", "Serial", "Value", "Status", "Assigned To"]
      : ["SKU", "Item Name", "Category", "Venture", "Office", "Stock", "Unit", "Unit Cost", "Supplier"];
    const rows = tab === "assets"
      ? assets.map((a) => [esc(a.assetCode), esc(a.name), esc(a.category), esc(a.ventureKey), esc(a.serialNo), esc(a.purchaseValue), esc(a.status), esc(a.assignedTo?.name || "Unassigned")].join(","))
      : items.map((i) => [esc(i.sku), esc(i.name), esc(i.category), esc(i.ventureKey), esc(i.officeKey), esc(i.currentStock), esc(i.unit), esc(i.unitCost), esc(i.supplierName)].join(","));
    const blob = new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `erp-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-4 sm:px-6">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> <span>Back to Overview</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">ERP Inventory, Stock &amp; Assets Register</h1>
              <p className="text-xs text-slate-500">Track materials, stock IN/OUT, low-stock alerts, and staff-assigned assets across offices.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> <span>Refresh</span>
          </button>
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> <span>Export CSV</span>
          </button>
          {(tab === "inventory" || (tab === "assets" && isManager)) && (
            <button type="button" onClick={() => setShowForm(!showForm)} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold cursor-pointer">
              <Plus className="w-4 h-4" /> <span>{tab === "assets" ? "Register Asset" : "Add Stock Item"}</span>
            </button>
          )}
        </div>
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
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[
          { id: "inventory", label: "Inventory & Stock" },
          { id: "movements", label: "Stock Movements Log" },
          { id: "assets", label: "Company & Staff Assets" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id as any); setShowForm(false); }}
            className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${tab === t.id ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Create Form */}
      {showForm && tab === "inventory" && (
        <form onSubmit={handleCreateItem} className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6 space-y-4 text-xs">
          <h3 className="text-sm font-black text-slate-900">Add New Inventory / Material Item</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="Item Name *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <select value={itemForm.ventureKey} onChange={(e) => setItemForm({ ...itemForm, ventureKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {ventures.length === 0 ? <option value="HOLDING">Holding HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <select value={itemForm.officeKey} onChange={(e) => setItemForm({ ...itemForm, officeKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {offices.length === 0 ? <option value="bhilwara-hq">Head Office (Bhilwara)</option> : offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
            </select>
            <input value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="Unit (Kg, Bag, Nos, Box)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="number" value={itemForm.currentStock} onChange={(e) => setItemForm({ ...itemForm, currentStock: e.target.value })} placeholder="Opening Stock" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="number" value={itemForm.lowStockThreshold} onChange={(e) => setItemForm({ ...itemForm, lowStockThreshold: e.target.value })} placeholder="Low Alert Limit" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="number" value={itemForm.unitCost} onChange={(e) => setItemForm({ ...itemForm, unitCost: e.target.value })} placeholder="Unit Cost (₹)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={itemForm.supplierName} onChange={(e) => setItemForm({ ...itemForm, supplierName: e.target.value })} placeholder="Supplier / Vendor Name" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Save Item</button>
          </div>
        </form>
      )}

      {showForm && tab === "assets" && isManager && (
        <form onSubmit={handleCreateAsset} className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6 space-y-4 text-xs">
          <h3 className="text-sm font-black text-slate-900">Register Company Asset</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} placeholder="Asset Name (e.g. Dell Latitude / Drill Machine) *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <select value={assetForm.ventureKey} onChange={(e) => setAssetForm({ ...assetForm, ventureKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {ventures.length === 0 ? <option value="HOLDING">Holding HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="IT_EQUIPMENT">Laptop / IT</option>
              <option value="PHONE">Mobile / SIM</option>
              <option value="SITE_TOOL">Site Tool / Machine</option>
              <option value="VEHICLE">Vehicle</option>
              <option value="FURNITURE">Furniture</option>
            </select>
            <input value={assetForm.serialNo} onChange={(e) => setAssetForm({ ...assetForm, serialNo: e.target.value })} placeholder="Serial / Reg No." className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="number" value={assetForm.purchaseValue} onChange={(e) => setAssetForm({ ...assetForm, purchaseValue: e.target.value })} placeholder="Value (₹)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <select value={assetForm.assignedToId} onChange={(e) => setAssetForm({ ...assetForm, assignedToId: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="">Keep in Store (Available)</option>
              {staff.map((s) => <option key={s.id} value={s.id}>Assign to {s.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Register Asset</button>
          </div>
        </form>
      )}

      {/* Search & Venture Filter */}
      {tab !== "movements" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, name, supplier, serial..." className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
          </div>
          <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Ventures</option>
            {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
          </select>
        </div>
      )}

      {/* Tables */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "inventory" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">SKU &amp; Item</th>
                  <th className="px-5 py-3.5 font-bold">Venture &amp; Office</th>
                  <th className="px-5 py-3.5 font-bold">Current Stock</th>
                  <th className="px-5 py-3.5 font-bold">Unit Cost</th>
                  <th className="px-5 py-3.5 font-bold text-right">Stock IN / OUT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => {
                  const isLow = it.currentStock <= it.lowStockThreshold;
                  return (
                    <tr key={it.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-mono font-bold text-indigo-600 text-[10px]">{it.sku}</p>
                        <p className="font-bold text-slate-900">{it.name}</p>
                        {it.supplierName && <p className="text-[11px] text-slate-500">Supplier: {it.supplierName}</p>}
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold">{it.ventureKey}</span>
                        <p className="text-[10px] text-slate-400 mt-1">{it.officeKey}</p>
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
                      <td className="px-5 py-4 font-mono">₹{Number(it.unitCost).toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4 text-right space-x-1.5">
                        <button type="button" onClick={() => { setMoveTarget(it); setMoveType("IN"); setMoveQty("1"); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[11px] cursor-pointer">
                          <ArrowDownCircle className="w-3.5 h-3.5" /> IN
                        </button>
                        <button type="button" onClick={() => { setMoveTarget(it); setMoveType("OUT"); setMoveQty("1"); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold text-[11px] cursor-pointer">
                          <ArrowUpCircle className="w-3.5 h-3.5" /> OUT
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
        ) : tab === "movements" ? (
          <div className="overflow-x-auto">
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Asset &amp; Serial</th>
                  <th className="px-5 py-3.5 font-bold">Venture</th>
                  <th className="px-5 py-3.5 font-bold">Assigned Staff</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{a.assetCode}</p>
                      <p className="font-bold text-slate-900 inline-flex items-center gap-1"><Laptop className="w-3.5 h-3.5 text-slate-400" /> {a.name}</p>
                      {a.serialNo && <p className="text-[11px] text-slate-500">SN: {a.serialNo}</p>}
                    </td>
                    <td className="px-5 py-4"><span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{a.ventureKey}</span></td>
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
                    <td className="px-5 py-4 text-right">
                      {isManager && (
                        <button type="button" onClick={() => handleDelete("assets", a.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock IN / OUT Modal */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleStockMove} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <h3 className="text-sm font-black text-slate-900">
              Stock {moveType}: {moveTarget.name} ({moveTarget.currentStock} {moveTarget.unit})
            </h3>
            <div>
              <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">Quantity ({moveTarget.unit}) *</label>
              <input required type="number" min="0.01" step="0.01" value={moveQty} onChange={(e) => setMoveQty(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" />
            </div>
            <div>
              <label className="block font-bold uppercase text-[10px] text-slate-500 mb-1">Site / Project / Reference</label>
              <input value={moveRef} onChange={(e) => setMoveRef(e.target.value)} placeholder="e.g. Bhilwara Site #2 or Purchase Bill #104" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMoveTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Confirm Stock {moveType}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
