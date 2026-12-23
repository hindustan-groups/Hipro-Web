"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  Users,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  Printer,
  Trash2,
  Download,
  X,
  Receipt,
  Pencil,
} from "lucide-react";
import PrintableDocumentModal from "./PrintableDocumentModal";
import ExcelToolbar from "./ExcelToolbar";
import { INDIAN_STATES, CRM_LEAD_TYPES } from "@/lib/formatUtils";

interface QuoteLineItem {
  title: string;
  qty: number;
  unit: string;
  rate: number;
  gstPercent: number;
}

export default function CrmQuotationsBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const searchParams = useSearchParams();
  const prefillLeadId = searchParams.get("leadId") || "";
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work/crm" : "/staff/crm";

  const [tab, setTab] = useState<"quotations" | "clients">("quotations");
  const [quotations, setQuotations] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [isManager, setIsManager] = useState(portalMode === "admin");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Quotation form
  const [showQuoteForm, setShowQuoteForm] = useState(Boolean(prefillLeadId));
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    clientId: "",
    ventureKey: "GENERAL",
    clientName: "",
    companyName: "",
    phone: "",
    email: "",
    gstin: "",
    placeOfSupplyState: "Rajasthan",
    discountAmount: "",
    subject: "",
    validUntil: "",
    terms: "50% advance with work order, 50% upon completion. GST extra as applicable.",
  });
  const [items, setItems] = useState<QuoteLineItem[]>([
    { title: "Waterproofing / Execution Service", qty: 1, unit: "Job", rate: 25000, gstPercent: 18 },
  ]);
  const [printQuote, setPrintQuote] = useState<any | null>(null);

  // Client form
  const [showClientForm, setShowClientForm] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [clientForm, setClientForm] = useState({
    ventureKey: "GENERAL",
    clientType: "B2C_HOMEOWNER",
    name: "",
    companyName: "",
    designation: "",
    phone: "",
    alternatePhone: "",
    email: "",
    gstin: "",
    pan: "",
    state: "Rajasthan",
    city: "Bhilwara",
    address: "",
    creditTerms: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (ventureFilter !== "ALL") p.set("ventureKey", ventureFilter);
      if (statusFilter !== "ALL") p.set("status", statusFilter);

      const [qRes, cRes, oRes] = await Promise.all([
        fetch(`/api/crm/quotations?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch(`/api/crm/clients?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers }),
      ]);
      const qJson = await qRes.json();
      const cJson = await cRes.json();
      const oJson = await oRes.json();

      if (qJson?.success) {
        setQuotations(qJson.quotations || []);
        setIsManager(Boolean(qJson.isManager) && portalMode === "admin");
      }
      if (cJson?.success) setClients(cJson.clients || []);
      if (oJson?.success && Array.isArray(oJson.ventures)) {
        setVentures(
          oJson.ventures
            .filter((v: { enabled?: boolean }) => v.enabled !== false)
            .map((v: { code?: string; id: string; name: string }) => ({
              key: (v.code || v.id).toUpperCase(),
              name: v.name,
            }))
        );
      }
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, statusFilter, portalMode]);

  useEffect(() => {
    const t = setTimeout(loadData, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  useEffect(() => {
    if (!prefillLeadId) return;
    fetch("/api/crm/leads", { credentials: "include", cache: "no-store", headers })
      .then((r) => r.json())
      .then((json) => {
        const found = (json?.leads || []).find((l: any) => l.id === prefillLeadId);
        if (found) {
          setQuoteForm((prev) => ({
            ...prev,
            ventureKey: found.ventureKey || "HIPRO",
            clientName: found.name || "",
            companyName: found.companyName || "",
            phone: found.phone || "",
            email: found.email || "",
            subject: found.requirements ? found.requirements.slice(0, 80) : `Proposal for ${found.name}`,
          }));
        }
      })
      .catch(() => {});
  }, [prefillLeadId]);

  const calcTotals = () => {
    const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
    const discount = Math.max(0, Math.min(Number(quoteForm.discountAmount) || 0, subtotal));
    const ratio = subtotal > 0 ? (subtotal - discount) / subtotal : 0;
    const gstTotal = items.reduce(
      (s, it) => s + ((Number(it.qty) || 0) * (Number(it.rate) || 0) * ratio * (Number(it.gstPercent) || 0)) / 100,
      0
    );
    const isInterState =
      Boolean(quoteForm.placeOfSupplyState) && quoteForm.placeOfSupplyState.toLowerCase() !== "rajasthan";
    return {
      subtotal,
      discount,
      gstTotal,
      cgst: isInterState ? 0 : gstTotal / 2,
      sgst: isInterState ? 0 : gstTotal / 2,
      igst: isInterState ? gstTotal : 0,
      isInterState,
      grandTotal: subtotal - discount + gstTotal,
    };
  };

  const resetQuoteForm = () => {
    setEditingQuoteId(null);
    setQuoteForm({
      clientId: "",
      ventureKey: "GENERAL",
      clientName: "",
      companyName: "",
      phone: "",
      email: "",
      gstin: "",
      placeOfSupplyState: "Rajasthan",
      discountAmount: "",
      subject: "",
      validUntil: "",
      terms: "50% advance with work order, 50% upon completion. GST extra as applicable.",
    });
    setItems([{ title: "Waterproofing / Execution Service", qty: 1, unit: "Job", rate: 25000, gstPercent: 18 }]);
  };

  const openEditQuotation = (q: any) => {
    let parsedItems: QuoteLineItem[] = [];
    try {
      parsedItems = Array.isArray(q.itemsJson) ? q.itemsJson : JSON.parse(q.itemsJson || "[]");
    } catch {
      parsedItems = [];
    }
    setEditingQuoteId(q.id);
    setQuoteForm({
      clientId: q.clientId || "",
      ventureKey: q.ventureKey || "GENERAL",
      clientName: q.clientName || "",
      companyName: q.companyName || "",
      phone: q.phone || "",
      email: q.email || "",
      gstin: q.gstin || "",
      placeOfSupplyState: q.placeOfSupplyState || "Rajasthan",
      discountAmount: q.discountAmount ? String(q.discountAmount) : "",
      subject: q.subject || "",
      validUntil: q.validUntil ? String(q.validUntil).slice(0, 10) : "",
      terms: q.terms || "",
    });
    setItems(
      parsedItems.length > 0
        ? parsedItems.map((it) => ({
            title: String(it.title || ""),
            qty: Number(it.qty) || 1,
            unit: String(it.unit || "Job"),
            rate: Number(it.rate) || 0,
            gstPercent: Number(it.gstPercent) || 0,
          }))
        : [{ title: "", qty: 1, unit: "Job", rate: 0, gstPercent: 18 }]
    );
    setShowQuoteForm(true);
  };

  const handleSaveQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingQuoteId ? `/api/crm/quotations/${editingQuoteId}` : "/api/crm/quotations";
    const method = editingQuoteId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({
        ...quoteForm,
        discountAmount: Number(quoteForm.discountAmount) || 0,
        leadId: !editingQuoteId && prefillLeadId ? prefillLeadId : undefined,
        items,
      }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || (editingQuoteId ? "Quotation updated!" : "Quotation created!"), type: "success" });
      setShowQuoteForm(false);
      resetQuoteForm();
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to save quotation", type: "error" });
    }
  };

  const resetClientForm = () => {
    setEditingClientId(null);
    setClientForm({
      ventureKey: "GENERAL",
      clientType: "B2C_HOMEOWNER",
      name: "",
      companyName: "",
      designation: "",
      phone: "",
      alternatePhone: "",
      email: "",
      gstin: "",
      pan: "",
      state: "Rajasthan",
      city: "Bhilwara",
      address: "",
      creditTerms: "",
    });
  };

  const openEditClient = (c: any) => {
    setEditingClientId(c.id);
    setClientForm({
      ventureKey: c.ventureKey || "GENERAL",
      clientType: c.clientType || "B2C_HOMEOWNER",
      name: c.name || "",
      companyName: c.companyName || "",
      designation: c.designation || "",
      phone: c.phone || "",
      alternatePhone: c.alternatePhone || "",
      email: c.email || "",
      gstin: c.gstin || "",
      pan: c.pan || "",
      state: c.state || "Rajasthan",
      city: c.city || "",
      address: c.address || "",
      creditTerms: c.creditTerms || "",
    });
    setShowClientForm(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingClientId ? `/api/crm/clients/${editingClientId}` : "/api/crm/clients";
    const method = editingClientId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify(clientForm),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || (editingClientId ? "Client updated!" : "Client added!"), type: "success" });
      setShowClientForm(false);
      resetClientForm();
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to save client", type: "error" });
    }
  };

  const handleQuoteStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/crm/quotations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setToast({ message: `Status updated to ${status}`, type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to update quotation status", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating status", type: "error" });
    }
  };

  const handleDelete = async (kind: "quotations" | "clients", id: string) => {
    if (!confirm("Delete this record permanently?")) return;
    try {
      const res = await fetch(`/api/crm/${kind}/${id}`, { method: "DELETE", credentials: "include", headers });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        setToast({ message: "Record deleted", type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to delete record", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while deleting record", type: "error" });
    }
  };

  const handleConvertToInvoice = async (quoteId: string) => {
    if (!confirm("Convert this Quotation into a Tax Invoice in ERP Accounts?")) return;
    const res = await fetch(`/api/erp/invoices/from-quotation/${quoteId}`, {
      method: "POST",
      credentials: "include",
      headers,
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || "Invoice created!", type: "success" });
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to convert", type: "error" });
    }
  };

  const handleExportClientsCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cols = ["Client Code", "Name", "Company", "Phone", "Email", "GSTIN", "City", "Venture"];
    const rows = clients.map((c) =>
      [esc(c.clientCode), esc(c.name), esc(c.companyName), esc(c.phone), esc(c.email), esc(c.gstin), esc(c.city), esc(c.ventureKey)].join(",")
    );
    const blob = new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crm-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totals = calcTotals();

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="min-w-0">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to CRM Pipeline</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Quotations, Proposals &amp; Clients Master</h1>
              <p className="text-xs text-slate-500 mt-0.5">Create GST-ready quotes, print PDFs, and manage active company clients.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setTab("quotations")}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "quotations" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"}`}
          >
            Quotations ({quotations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("clients")}
            className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${tab === "clients" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"}`}
          >
            Clients ({clients.length})
          </button>
          <ExcelToolbar
            module={tab === "clients" ? "clients" : "quotations"}
            canImport={tab === "clients" && isManager}
            portalMode={portalMode}
            onImported={() => void loadData()}
            onNotify={(message, type) => setToast({ message, type })}
          />
          {tab === "clients" && (
            <button type="button" onClick={handleExportClientsCsv} disabled={clients.length === 0} className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer disabled:opacity-50">
              <Download className="w-3.5 h-3.5 shrink-0" /> <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (tab === "quotations") {
                resetQuoteForm();
                setShowQuoteForm(!showQuoteForm);
              } else {
                resetClientForm();
                setShowClientForm(!showClientForm);
              }
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{tab === "quotations" ? "New Quotation" : "New Client"}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold print:hidden ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* Quotation Builder Form Modal */}
      {tab === "quotations" && showQuoteForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden">
          <form onSubmit={handleSaveQuotation} className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 min-w-0">
                {editingQuoteId ? "Edit Quotation (New Revision)" : "Create Quotation / Proposal"}
              </h3>
              <button type="button" onClick={() => { setShowQuoteForm(false); resetQuoteForm(); }} className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={quoteForm.clientId}
              onChange={(e) => {
                const c = clients.find((x) => x.id === e.target.value);
                setQuoteForm((prev) => ({
                  ...prev,
                  clientId: e.target.value,
                  ventureKey: c?.ventureKey || prev.ventureKey,
                  clientName: c?.name || prev.clientName,
                  companyName: c?.companyName || prev.companyName,
                  phone: c?.phone || prev.phone,
                  email: c?.email || prev.email,
                  gstin: c?.gstin || prev.gstin,
                  placeOfSupplyState: c?.state || prev.placeOfSupplyState,
                }));
              }}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
            >
              <option value="">-- Select Saved Client (Optional) --</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.companyName ? ` (${c.companyName})` : ""}</option>)}
            </select>
            <select value={quoteForm.ventureKey} onChange={(e) => setQuoteForm({ ...quoteForm, ventureKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <input required value={quoteForm.clientName} onChange={(e) => setQuoteForm({ ...quoteForm, clientName: e.target.value })} placeholder="Client Name *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={quoteForm.companyName} onChange={(e) => setQuoteForm({ ...quoteForm, companyName: e.target.value })} placeholder="Company / Firm" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={quoteForm.phone} onChange={(e) => setQuoteForm({ ...quoteForm, phone: e.target.value })} placeholder="Phone" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="email" value={quoteForm.email} onChange={(e) => setQuoteForm({ ...quoteForm, email: e.target.value })} placeholder="Client Email" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={quoteForm.gstin} onChange={(e) => setQuoteForm({ ...quoteForm, gstin: e.target.value.toUpperCase() })} placeholder="Client GSTIN (Optional)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold uppercase" />
            <select value={quoteForm.placeOfSupplyState} onChange={(e) => setQuoteForm({ ...quoteForm, placeOfSupplyState: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" title="Place of Supply State">
              {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input required value={quoteForm.subject} onChange={(e) => setQuoteForm({ ...quoteForm, subject: e.target.value })} placeholder="Subject / Work Scope *" className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="number" min="0" step="any" value={quoteForm.discountAmount} onChange={(e) => setQuoteForm({ ...quoteForm, discountAmount: e.target.value })} placeholder="Discount (₹)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input type="date" value={quoteForm.validUntil} onChange={(e) => setQuoteForm({ ...quoteForm, validUntil: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" title="Valid Until" />
            <textarea rows={2} value={quoteForm.terms} onChange={(e) => setQuoteForm({ ...quoteForm, terms: e.target.value })} placeholder="Payment Terms & Notes..." className="sm:col-span-2 lg:col-span-4 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium" />
          </div>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-bold text-slate-700 uppercase text-[10px]">BOQ / Line Items</p>
              <button type="button" onClick={() => setItems([...items, { title: "", qty: 1, unit: "Nos", rate: 0, gstPercent: 18 }])} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
                + Add Item
              </button>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-3 sm:p-0 rounded-2xl sm:rounded-none bg-slate-50/70 sm:bg-transparent border sm:border-0 border-slate-200">
                <input required value={it.title} onChange={(e) => { const n = [...items]; n[idx].title = e.target.value; setItems(n); }} placeholder="Item / Service description" className="col-span-2 sm:col-span-5 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
                <input type="number" min="0" step="any" value={it.qty} onChange={(e) => { const n = [...items]; n[idx].qty = Number(e.target.value); setItems(n); }} placeholder="Qty" className="col-span-1 sm:col-span-2 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
                <input value={it.unit} onChange={(e) => { const n = [...items]; n[idx].unit = e.target.value; setItems(n); }} placeholder="Unit" className="col-span-1 sm:col-span-1 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
                <input type="number" min="0" step="any" value={it.rate} onChange={(e) => { const n = [...items]; n[idx].rate = Number(e.target.value); setItems(n); }} placeholder="Rate" className="col-span-1 sm:col-span-2 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
                <input type="number" min="0" step="any" value={it.gstPercent} onChange={(e) => { const n = [...items]; n[idx].gstPercent = Number(e.target.value); setItems(n); }} placeholder="GST%" className="col-span-1 sm:col-span-1 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
                <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))} aria-label="Remove item" className="col-span-2 sm:col-span-1 p-2 rounded-lg bg-red-50 text-red-600 cursor-pointer flex items-center justify-center gap-1">
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden text-[11px] font-bold">Remove</span>
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="font-mono text-slate-700 flex flex-wrap gap-x-4 gap-y-1">
              <span>Subtotal: <strong>₹{totals.subtotal.toLocaleString("en-IN")}</strong></span>
              {totals.discount > 0 && <span>Disc: <strong>-₹{totals.discount.toLocaleString("en-IN")}</strong></span>}
              {totals.isInterState ? (
                <span>IGST: <strong>₹{totals.igst.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></span>
              ) : (
                <span>CGST+SGST: <strong>₹{totals.cgst.toLocaleString("en-IN", { maximumFractionDigits: 2 })} + ₹{totals.sgst.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></span>
              )}
              <span className="text-indigo-700">Grand Total: <strong>₹{totals.grandTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></span>
            </div>
            <div className="flex flex-col-reverse sm:flex-row w-full sm:w-auto gap-2">
              <button type="button" onClick={() => { setShowQuoteForm(false); resetQuoteForm(); }} className="px-4 py-2.5 sm:py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2.5 sm:py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
                {editingQuoteId ? "Update Quotation" : "Save Quotation"}
              </button>
            </div>
          </div>
          </form>
        </div>
      )}

      {/* Client Form Modal */}
      {tab === "clients" && showClientForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden">
          <form onSubmit={handleSaveClient} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 min-w-0">{editingClientId ? "Edit Client Profile" : "Add New Client (B2B / B2C)"}</h3>
              <button type="button" onClick={() => { setShowClientForm(false); resetClientForm(); }} className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select value={clientForm.ventureKey} onChange={(e) => setClientForm({ ...clientForm, ventureKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <select value={clientForm.clientType} onChange={(e) => setClientForm({ ...clientForm, clientType: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {CRM_LEAD_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <input required value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} placeholder="Contact Name *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.companyName} onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })} placeholder="Company / Firm" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.designation} onChange={(e) => setClientForm({ ...clientForm, designation: e.target.value })} placeholder="Designation (e.g. Director)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} placeholder="Phone" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.alternatePhone} onChange={(e) => setClientForm({ ...clientForm, alternatePhone: e.target.value })} placeholder="Alt Phone" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} placeholder="Email" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.gstin} onChange={(e) => setClientForm({ ...clientForm, gstin: e.target.value.toUpperCase() })} placeholder="GSTIN" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold uppercase" />
            <input value={clientForm.pan} onChange={(e) => setClientForm({ ...clientForm, pan: e.target.value.toUpperCase() })} placeholder="PAN" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold uppercase" />
            <select value={clientForm.state} onChange={(e) => setClientForm({ ...clientForm, state: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input value={clientForm.city} onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })} placeholder="City (e.g. Bhilwara)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.creditTerms} onChange={(e) => setClientForm({ ...clientForm, creditTerms: e.target.value })} placeholder="Credit Terms (e.g. Net 15)" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input value={clientForm.address} onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })} placeholder="Billing Address" className="sm:col-span-2 lg:col-span-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowClientForm(false); resetClientForm(); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">{editingClientId ? "Update Client" : "Save Client"}</button>
          </div>
          </form>
        </div>
      )}

      {/* Filter */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs print:hidden">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search quote #, client, company..." className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
        </div>
        <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Ventures</option>
          {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
        </select>
        {tab === "quotations" && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Quote Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="SENT">SENT</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        )}
      </div>

      {/* Table */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm print:hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "quotations" ? (
          quotations.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">No quotations found.</div>
          ) : (
            <>
            {/* Mobile App Cards — Quotations */}
            <div className="md:hidden divide-y divide-slate-100">
              {quotations.map((q) => (
                <div key={q.id} className="p-4 space-y-2.5 text-xs bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{q.quoteNumber} · {q.ventureKey}</p>
                      <p className="font-black text-slate-900 text-sm truncate">{q.clientName}</p>
                      <p className="text-[11px] text-slate-600 truncate">{q.subject}</p>
                    </div>
                    <span className="font-black text-emerald-700 text-sm shrink-0">₹{(q.grandTotal || 0).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1.5">
                    <select value={q.status} onChange={(e) => handleQuoteStatus(q.id, e.target.value)} className="h-10 bg-slate-50 border border-slate-200 rounded-xl px-2.5 text-base sm:text-xs font-bold font-mono">
                      <option value="DRAFT">DRAFT</option>
                      <option value="SENT">SENT</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                    <button type="button" onClick={() => openEditQuotation(q)} className="h-10 px-3 rounded-xl bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                      <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
                    </button>
                    <button type="button" onClick={() => setPrintQuote(q)} className="h-10 px-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                      <Printer className="w-3.5 h-3.5 shrink-0" /> PDF
                    </button>
                    {isManager && (
                      <button type="button" onClick={() => handleConvertToInvoice(q.id)} className="h-10 px-3 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                        <Receipt className="w-3.5 h-3.5 shrink-0" /> Invoice
                      </button>
                    )}
                    {isManager && (
                      <button type="button" onClick={() => handleDelete("quotations", q.id)} aria-label="Delete quotation" className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 inline-flex items-center justify-center cursor-pointer ml-auto">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Quote # &amp; Client</th>
                    <th className="px-5 py-3.5 font-bold">Subject</th>
                    <th className="px-5 py-3.5 font-bold">Grand Total</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quotations.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-mono font-bold text-indigo-600">{q.quoteNumber} · {q.ventureKey}</p>
                        <p className="font-bold text-slate-900">{q.clientName}</p>
                        <p className="text-[11px] text-slate-500">{[q.companyName, q.phone].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">{q.subject}</td>
                      <td className="px-5 py-4 font-black text-emerald-700">₹{(q.grandTotal || 0).toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4">
                        <select value={q.status} onChange={(e) => handleQuoteStatus(q.id, e.target.value)} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold font-mono">
                          <option value="DRAFT">DRAFT</option>
                          <option value="SENT">SENT</option>
                          <option value="APPROVED">APPROVED</option>
                          <option value="REJECTED">REJECTED</option>
                        </select>
                      </td>
                      <td className="px-5 py-4 text-right space-x-1.5">
                        {isManager && (
                          <button type="button" onClick={() => handleConvertToInvoice(q.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer" title="Convert to Tax Invoice">
                            <Receipt className="w-3 h-3" /> → Invoice
                          </button>
                        )}
                        <button type="button" onClick={() => openEditQuotation(q)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px] cursor-pointer" title="Edit quotation">
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button type="button" onClick={() => setPrintQuote(q)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] cursor-pointer">
                          <Printer className="w-3 h-3" /> Print / PDF
                        </button>
                        {isManager && (
                          <button type="button" onClick={() => handleDelete("quotations", q.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )
        ) : clients.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No clients found.</div>
        ) : (
          <>
          {/* Mobile App Cards — Clients */}
          <div className="md:hidden divide-y divide-slate-100">
            {clients.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-3 text-xs bg-white">
                <div className="min-w-0">
                  <p className="font-mono font-bold text-indigo-600 text-[10px]">{c.clientCode} · {c.ventureKey}</p>
                  <p className="font-black text-slate-900 text-sm truncate">{c.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">{[c.companyName, c.phone, c.city].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {c.phone && (
                    <a href={`tel:${c.phone}`} className="h-8 px-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center">
                      Call
                    </a>
                  )}
                  {isManager && (
                    <>
                      <button type="button" onClick={() => openEditClient(c)} className="h-8 px-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => handleDelete("clients", c.id)} className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 inline-flex items-center justify-center cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Client</th>
                  <th className="px-5 py-3.5 font-bold">Venture</th>
                  <th className="px-5 py-3.5 font-bold">Contact</th>
                  <th className="px-5 py-3.5 font-bold">GSTIN &amp; City</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{c.clientCode}</p>
                      <p className="font-bold text-slate-900">{c.name}</p>
                      {c.companyName && <p className="text-[11px] text-slate-500">{c.companyName}</p>}
                    </td>
                    <td className="px-5 py-4"><span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{c.ventureKey}</span></td>
                    <td className="px-5 py-4 text-slate-600">{[c.phone, c.email].filter(Boolean).join(" · ") || "-"}</td>
                    <td className="px-5 py-4 text-slate-600">{[c.gstin, c.city].filter(Boolean).join(" · ") || "-"}</td>
                    <td className="px-5 py-4 text-right space-x-1.5">
                      {isManager && (
                        <>
                          <button type="button" onClick={() => openEditClient(c)} className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 cursor-pointer" title="Edit client">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDelete("clients", c.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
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

      {/* Printable Quotation Modal */}
      {printQuote && (
        <PrintableDocumentModal
          docType="QUOTATION"
          docNumber={printQuote.quoteNumber}
          date={printQuote.createdAt}
          ventureName={printQuote.ventureKey}
          partyTitle="Quotation To"
          partyName={printQuote.clientName}
          partyCompany={printQuote.companyName}
          partyPhone={printQuote.phone}
          partyEmail={printQuote.email}
          partyGstin={printQuote.gstin}
          placeOfSupplyState={printQuote.placeOfSupplyState}
          validUntil={printQuote.validUntil}
          revisionNo={printQuote.revisionNo}
          subject={printQuote.subject}
          items={(() => { try { return JSON.parse(printQuote.itemsJson || "[]"); } catch { return []; } })()}
          subtotal={printQuote.subtotal}
          discountAmount={printQuote.discountAmount}
          cgstTotal={printQuote.cgstTotal}
          sgstTotal={printQuote.sgstTotal}
          igstTotal={printQuote.igstTotal}
          gstTotal={printQuote.gstTotal}
          grandTotal={printQuote.grandTotal}
          terms={printQuote.terms}
          onClose={() => setPrintQuote(null)}
        />
      )}
    </div>
  );
}
