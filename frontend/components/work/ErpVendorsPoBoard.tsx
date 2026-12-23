"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Truck, Plus, Search, Loader2, ArrowLeft, Printer, Trash2, CheckCircle2, RefreshCw, Pencil, Sparkles } from "lucide-react";
import PrintableDocumentModal from "./PrintableDocumentModal";
import ExcelToolbar from "./ExcelToolbar";

export default function ErpVendorsPoBoard() {
  const [tab, setTab] = useState<"pos" | "vendors">("pos");
  const [vendors, setVendors] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [poStatusFilter, setPoStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [printPo, setPrintPo] = useState<any | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState<string | null>(null);
  const [syncingVendors, setSyncingVendors] = useState(false);
  const [vendorForm, setVendorForm] = useState({ ventureKey: "GENERAL", name: "", contactPerson: "", phone: "", gstin: "", city: "Bhilwara", category: "MATERIAL" });
  const [poForm, setPoForm] = useState({ ventureKey: "GENERAL", officeKey: "hq-bhilwara", vendorId: "", vendorName: "", billNumber: "", dueDate: "", expectedDate: "", notes: "" });
  const [poItems, setPoItems] = useState<Array<{ inventoryItemId: string; title: string; qty: number; unit: string; rate: number; gstPercent: number }>>([
    { inventoryItemId: "", title: "", qty: 1, unit: "Nos", rate: 0, gstPercent: 18 },
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (ventureFilter !== "ALL") p.set("ventureKey", ventureFilter);
      const poParams = new URLSearchParams(p);
      if (poStatusFilter !== "ALL") poParams.set("status", poStatusFilter);
      const [vRes, poRes, invRes, orgRes] = await Promise.all([
        fetch(`/api/erp/vendors?${p.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch(`/api/erp/purchase-orders?${poParams.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch("/api/erp/inventory", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store" }),
      ]);
      const vJson = await vRes.json();
      const poJson = await poRes.json();
      const invJson = await invRes.json();
      const orgJson = await orgRes.json();
      if (vJson?.success) setVendors(vJson.vendors || []);
      if (poJson?.success) setPos(poJson.purchaseOrders || []);
      if (invJson?.success) setInventory(invJson.items || []);
      if (orgJson?.success && Array.isArray(orgJson.ventures)) {
        setVentures(
          orgJson.ventures
            .filter((v: { enabled?: boolean }) => v.enabled !== false)
            .map((v: { code?: string; id: string; name: string }) => ({ key: (v.code || v.id).toUpperCase(), name: v.name }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, poStatusFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const resetVendorForm = () => {
    setEditingVendorId(null);
    setVendorForm({ ventureKey: "GENERAL", name: "", contactPerson: "", phone: "", gstin: "", city: "Bhilwara", category: "MATERIAL" });
  };

  const openEditVendor = (v: any) => {
    setEditingVendorId(v.id);
    setVendorForm({
      ventureKey: v.ventureKey || "GENERAL",
      name: v.name || "",
      contactPerson: v.contactPerson || "",
      phone: v.phone || "",
      gstin: v.gstin || "",
      city: v.city || "Bhilwara",
      category: v.category || "MATERIAL",
    });
    setShowForm(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingVendorId ? `/api/erp/vendors/${editingVendorId}` : "/api/erp/vendors";
    const method = editingVendorId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(vendorForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || "Vendor saved", type: "success" });
      setShowForm(false);
      resetVendorForm();
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to save vendor", type: "error" });
    }
  };

  const handleSyncEmpanelment = async () => {
    setSyncingVendors(true);
    try {
      const res = await fetch("/api/erp/vendors/sync-empanelment", {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to sync approved vendors", type: "error" });
      }
    } finally {
      setSyncingVendors(false);
    }
  };

  const handleAddPo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/erp/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ...poForm, items: poItems }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setShowForm(false);
      setPoForm({ ventureKey: "GENERAL", officeKey: "hq-bhilwara", vendorId: "", vendorName: "", billNumber: "", dueDate: "", expectedDate: "", notes: "" });
      setPoItems([{ inventoryItemId: "", title: "", qty: 1, unit: "Nos", rate: 0, gstPercent: 18 }]);
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to create purchase order", type: "error" });
    }
  };

  const handlePoBillPayment = async (po: any) => {
    const due = Math.max(0, Number(po.grandTotal || 0) - Number(po.paidAmount || 0));
    const val = window.prompt(`Record payment to ${po.vendorName} for ${po.poNumber} (Due ₹${due}):`, String(due));
    if (val === null) return;
    const amt = Number(val);
    if (!Number.isFinite(amt) || amt <= 0) {
      setToast({ message: "Enter a valid positive amount", type: "error" });
      return;
    }
    const res = await fetch(`/api/erp/purchase-orders/${po.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ addPayment: amt }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: `Payment of ₹${amt} recorded`, type: "success" });
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to record payment", type: "error" });
    }
  };

  const handlePoStatus = async (id: string, status: string) => {
    if (status === "RECEIVED" && !confirm("Mark this PO as RECEIVED and auto-credit linked inventory? This cannot be undone.")) return;
    if (status === "CANCELLED" && !confirm("Cancel this Purchase Order?")) return;
    try {
      const res = await fetch(`/api/erp/purchase-orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to update PO status", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating PO status", type: "error" });
    }
  };

  const handleDelete = async (kind: "vendors" | "purchase-orders", id: string) => {
    if (!confirm("Delete permanently?")) return;
    const res = await fetch(`/api/erp/${kind}/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) loadData();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back to Overview</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Suppliers &amp; Purchase Orders</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Create POs, print PDF &amp; auto-stock inventory on receive.</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <ExcelToolbar
            module={tab === "vendors" ? "vendors" : "purchase-orders"}
            canImport={tab === "vendors"}
            onImported={() => void loadData()}
            onNotify={(message, type) => setToast({ message, type })}
          />
          <button type="button" onClick={handleSyncEmpanelment} disabled={syncingVendors} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 shrink-0" /> <span>{syncingVendors ? "Syncing..." : "Sync Approved"}</span>
          </button>
          <button type="button" onClick={loadData} aria-label="Refresh suppliers and POs" className="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold cursor-pointer shrink-0"><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /></button>
          <button type="button" onClick={() => { resetVendorForm(); setShowForm(!showForm); }} className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap">
            <Plus className="w-4 h-4 shrink-0" /> <span>{tab === "pos" ? "Create PO" : "Add Supplier"}</span>
          </button>
        </div>
      </div>

      {toast && <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>{toast.message}</div>}

      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-slate-200/80 p-1 rounded-2xl text-xs">
        <button type="button" onClick={() => { setTab("pos"); setShowForm(false); }} className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${tab === "pos" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>Purchase Orders ({pos.length})</button>
        <button type="button" onClick={() => { setTab("vendors"); setShowForm(false); }} className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${tab === "vendors" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>Suppliers ({vendors.length})</button>
      </div>

      {showForm && tab === "vendors" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveVendor} className="rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 min-w-0">{editingVendorId ? "Edit Supplier / Vendor" : "Add Supplier / Vendor"}</h3>
              <button type="button" onClick={() => { setShowForm(false); resetVendorForm(); }} aria-label="Close modal" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 text-slate-600 font-bold cursor-pointer flex items-center justify-center shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={vendorForm.name} onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })} placeholder="Vendor / Shop Name *" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input value={vendorForm.contactPerson} onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })} placeholder="Contact Person" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
            <input value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} placeholder="Phone" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
            <input value={vendorForm.gstin} onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value.toUpperCase() })} placeholder="GSTIN" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs uppercase" />
            <input value={vendorForm.city} onChange={(e) => setVendorForm({ ...vendorForm, city: e.target.value })} placeholder="City" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
            <select value={vendorForm.ventureKey} onChange={(e) => setVendorForm({ ...vendorForm, ventureKey: e.target.value })} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => { setShowForm(false); resetVendorForm(); }} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">{editingVendorId ? "Update Vendor" : "Save Vendor"}</button>
            </div>
          </form>
        </div>
      )}

      {showForm && tab === "pos" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleAddPo} className="rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 min-w-0">Create Purchase Order</h3>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close modal" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 text-slate-600 font-bold cursor-pointer flex items-center justify-center shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={poForm.vendorId}
              onChange={(e) => {
                const v = vendors.find((x) => x.id === e.target.value);
                setPoForm({ ...poForm, vendorId: e.target.value, vendorName: v?.name || poForm.vendorName });
              }}
              className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs"
            >
              <option value="">-- Select Saved Vendor --</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
            <input required value={poForm.vendorName} onChange={(e) => setPoForm({ ...poForm, vendorName: e.target.value })} placeholder="Or Type Vendor Name *" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <select value={poForm.ventureKey} onChange={(e) => setPoForm({ ...poForm, ventureKey: e.target.value })} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <input value={poForm.billNumber} onChange={(e) => setPoForm({ ...poForm, billNumber: e.target.value })} placeholder="Supplier Bill # (Optional)" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
            <input type="date" value={poForm.dueDate} onChange={(e) => setPoForm({ ...poForm, dueDate: e.target.value })} title="Bill Payment Due Date" className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input type="date" value={poForm.expectedDate} onChange={(e) => setPoForm({ ...poForm, expectedDate: e.target.value })} title="Expected Delivery Date" className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} placeholder="PO Delivery Terms / Notes" className="sm:col-span-3 min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase text-slate-500">PO Items (Link Inventory item for auto stock-in on Receive)</p>
            {poItems.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 p-3 sm:p-0 rounded-2xl sm:rounded-none bg-slate-50/70 sm:bg-transparent border sm:border-0 border-slate-200">
                <select
                  value={it.inventoryItemId}
                  onChange={(e) => {
                    const inv = inventory.find((x) => x.id === e.target.value);
                    const n = [...poItems];
                    n[idx].inventoryItemId = e.target.value;
                    if (inv) {
                      n[idx].title = inv.name;
                      n[idx].unit = inv.unit;
                      n[idx].rate = inv.unitCost;
                    }
                    setPoItems(n);
                  }}
                  className="col-span-2 sm:col-span-4 min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs"
                >
                  <option value="">Link Inventory SKU (Optional)</option>
                  {inventory.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.sku})</option>)}
                </select>
                <input required value={it.title} onChange={(e) => { const n = [...poItems]; n[idx].title = e.target.value; setPoItems(n); }} placeholder="Item description" className="col-span-2 sm:col-span-3 min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
                <div className="col-span-1 sm:col-span-1">
                  <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">Qty</span>
                  <input type="number" min="0" step="any" value={it.qty} onChange={(e) => { const n = [...poItems]; n[idx].qty = Number(e.target.value); setPoItems(n); }} placeholder="Qty" className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-base sm:text-xs" />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">Rate ₹</span>
                  <input type="number" min="0" step="any" value={it.rate} onChange={(e) => { const n = [...poItems]; n[idx].rate = Number(e.target.value); setPoItems(n); }} placeholder="Rate" className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2 py-2 text-base sm:text-xs" />
                </div>
                <div className="col-span-1 sm:col-span-1">
                  <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">GST%</span>
                  <select value={it.gstPercent} onChange={(e) => { const n = [...poItems]; n[idx].gstPercent = Number(e.target.value); setPoItems(n); }} className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-1 py-2 text-xs">
                    {[0, 5, 12, 18, 28].map((g) => <option key={g} value={g}>{g}%</option>)}
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-1 flex gap-1">
                  {poItems.length > 1 && (
                    <button type="button" onClick={() => setPoItems(poItems.filter((_, i) => i !== idx))} aria-label="Remove row" className="flex-1 h-10 sm:h-auto rounded-xl bg-rose-50 text-rose-600 font-bold cursor-pointer">×</button>
                  )}
                  <button type="button" onClick={() => setPoItems([...poItems, { inventoryItemId: "", title: "", qty: 1, unit: "Nos", rate: 0, gstPercent: 18 }])} className="flex-1 h-10 sm:h-auto rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">+</button>
                </div>
              </div>
            ))}
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowForm(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">Create PO</button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3.5 sm:top-3" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "pos" ? "Search PO #, vendor, notes..." : "Search vendor..."} className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs" />
        </div>
        <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Ventures</option>
          {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
        </select>
        {tab === "pos" && (
          <select value={poStatusFilter} onChange={(e) => setPoStatusFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="ALL">All PO Statuses</option>
            <option value="ORDERED">ORDERED</option>
            <option value="RECEIVED">RECEIVED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        )}
      </div>

      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "pos" ? (
          <>
          {/* Mobile App Cards — POs */}
          <div className="md:hidden divide-y divide-slate-100">
            {pos.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No purchase orders found.</p>
            ) : pos.map((po) => (
              <div key={po.id} className="p-4 space-y-2.5 text-xs bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-indigo-600 text-[10px]">{po.poNumber} · {po.ventureKey}</p>
                    <p className="font-black text-slate-900 text-sm truncate">{po.vendorName}</p>
                    <span className="font-mono text-[10px] font-bold text-slate-600">{po.status}</span>
                  </div>
                  <p className="font-black text-slate-900 text-sm shrink-0">₹{Number(po.grandTotal).toLocaleString("en-IN")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {po.status !== "RECEIVED" && po.status !== "CANCELLED" && (
                    <>
                      <button type="button" onClick={() => handlePoStatus(po.id, "RECEIVED")} className="h-10 px-3 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Receive
                      </button>
                      <button type="button" onClick={() => handlePoStatus(po.id, "CANCELLED")} className="h-10 px-3 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer whitespace-nowrap">
                        Cancel
                      </button>
                    </>
                  )}
                  {po.paymentStatus !== "PAID" && (
                    <button type="button" onClick={() => handlePoBillPayment(po)} className="h-10 px-3 rounded-xl bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                      ₹ Pay Bill
                    </button>
                  )}
                  <button type="button" onClick={() => setPrintPo(po)} className="h-10 px-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Printer className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button type="button" onClick={() => handleDelete("purchase-orders", po.id)} aria-label="Delete purchase order" className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer ml-auto">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">PO # &amp; Vendor</th>
                  <th className="px-5 py-3.5 font-bold">Venture</th>
                  <th className="px-5 py-3.5 font-bold">Grand Total</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pos.map((po) => (
                  <tr key={po.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{po.poNumber}</p>
                      <p className="font-bold text-slate-900">{po.vendorName}</p>
                    </td>
                    <td className="px-5 py-4"><span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{po.ventureKey}</span></td>
                    <td className="px-5 py-4 font-black text-slate-900">₹{Number(po.grandTotal).toLocaleString("en-IN")}</td>
                    <td className="px-5 py-4 font-mono text-[10px] font-bold">{po.status}</td>
                    <td className="px-5 py-4 text-right space-x-1.5">
                      {po.status !== "RECEIVED" && po.status !== "CANCELLED" && (
                        <>
                          <button type="button" onClick={() => handlePoStatus(po.id, "RECEIVED")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">
                            <CheckCircle2 className="w-3 h-3" /> Receive &amp; Stock-In
                          </button>
                          <button type="button" onClick={() => handlePoStatus(po.id, "CANCELLED")} className="inline-flex items-center px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[10px] cursor-pointer">
                            Cancel
                          </button>
                        </>
                      )}
                      {po.paymentStatus !== "PAID" && (
                        <button type="button" onClick={() => handlePoBillPayment(po)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[10px] cursor-pointer">
                          ₹ Pay
                        </button>
                      )}
                      <button type="button" onClick={() => setPrintPo(po)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px] cursor-pointer">
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                      <button type="button" onClick={() => handleDelete("purchase-orders", po.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <>
          {/* Mobile App Cards — Vendors */}
          <div className="md:hidden divide-y divide-slate-100">
            {vendors.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No suppliers or vendors found.</p>
            ) : vendors.map((v) => (
              <div key={v.id} className="p-4 flex items-center justify-between gap-3 text-xs bg-white">
                <div className="min-w-0">
                  <p className="font-mono font-bold text-indigo-600 text-[10px]">{v.vendorCode}</p>
                  <p className="font-black text-slate-900 text-sm truncate">{v.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{[v.contactPerson, v.phone, v.city].filter(Boolean).join(" · ") || "-"}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {v.phone && (
                    <a href={`tel:${v.phone}`} className="h-8 px-2.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold inline-flex items-center">
                      Call
                    </a>
                  )}
                  <button type="button" onClick={() => openEditVendor(v)} className="h-8 px-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold inline-flex items-center cursor-pointer" aria-label="Edit vendor">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDelete("vendors", v.id)} className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Vendor</th>
                  <th className="px-5 py-3.5 font-bold">Contact</th>
                  <th className="px-5 py-3.5 font-bold">GSTIN &amp; City</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{v.vendorCode}</p>
                      <p className="font-bold text-slate-900">{v.name}</p>
                    </td>
                    <td className="px-5 py-4">{[v.contactPerson, v.phone].filter(Boolean).join(" · ") || "-"}</td>
                    <td className="px-5 py-4">{[v.gstin, v.city].filter(Boolean).join(" · ") || "-"}</td>
                    <td className="px-5 py-4 text-right space-x-1.5">
                      <button type="button" onClick={() => openEditVendor(v)} className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 cursor-pointer" title="Edit vendor"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => handleDelete("vendors", v.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {printPo && (
        <PrintableDocumentModal
          docType="PURCHASE ORDER"
          docNumber={printPo.poNumber}
          date={printPo.createdAt}
          ventureName={printPo.ventureKey}
          partyTitle="Supplier / Vendor"
          partyName={printPo.vendorName}
          partyPhone={printPo.vendor?.phone}
          subject={printPo.billNumber ? `Bill #${printPo.billNumber}` : undefined}
          items={(() => { try { return JSON.parse(printPo.itemsJson || "[]"); } catch { return []; } })()}
          subtotal={printPo.subtotal}
          gstTotal={printPo.gstTotal}
          grandTotal={printPo.grandTotal}
          terms={printPo.notes || "Deliver material at Bhilwara site/office with GST bill."}
          onClose={() => setPrintPo(null)}
        />
      )}
    </div>
  );
}
