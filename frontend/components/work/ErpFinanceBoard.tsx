"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Wallet,
  Receipt,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Printer,
  Trash2,
  Download,
  RefreshCw,
  X,
  Upload,
} from "lucide-react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { compressImageToDataUrl } from "@/lib/imageUploadHelper";
import PrintableDocumentModal from "./PrintableDocumentModal";
import PrintableReportSheet from "./PrintableReportSheet";
import ExcelToolbar from "./ExcelToolbar";
import { downloadExcelCsv } from "@/lib/exportUtils";

export default function ErpFinanceBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";

  const [tab, setTab] = useState<"expenses" | "invoices">("expenses");
  const [expenses, setExpenses] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [isManager, setIsManager] = useState(portalMode === "admin");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [expForm, setExpForm] = useState({
    ventureKey: "GENERAL",
    entryType: "CLAIM",
    paymentMode: "CASH",
    category: "TRAVEL",
    title: "",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    receiptNote: "",
    receiptUrl: "",
  });

  const [invForm, setInvForm] = useState({
    ventureKey: "GENERAL",
    docType: "TAX_INVOICE",
    clientName: "",
    companyName: "",
    phone: "",
    email: "",
    gstin: "",
    placeOfSupplyState: "Rajasthan",
    subject: "",
    dueDate: "",
  });
  const [invItems, setInvItems] = useState([{ title: "Execution / Service Billing", qty: 1, unit: "Job", rate: 10000, gstPercent: 18 }]);
  const [printInv, setPrintInv] = useState<any | null>(null);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (ventureFilter !== "ALL") p.set("ventureKey", ventureFilter);
      if (statusFilter !== "ALL") p.set("status", statusFilter);

      const reqs: Promise<Response>[] = [
        fetch(`/api/erp/expenses?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers }),
      ];
      if (portalMode === "admin") {
        reqs.push(fetch(`/api/erp/invoices?${p.toString()}`, { credentials: "include", cache: "no-store", headers }));
      }
      const [eRes, oRes, iRes] = await Promise.all(reqs);
      const eJson = await eRes.json();
      const oJson = await oRes.json();
      const iJson = iRes ? await iRes.json() : null;

      if (eJson?.success) {
        setExpenses(eJson.expenses || []);
        setIsManager(Boolean(eJson.isManager) && portalMode === "admin");
      }
      if (iJson?.success) setInvoices(iJson.invoices || []);
      if (oJson?.success && Array.isArray(oJson.ventures)) {
        setVentures(
          oJson.ventures
            .filter((v: { enabled?: boolean }) => v.enabled !== false)
            .map((v: { code?: string; id: string; name: string }) => ({ key: (v.code || v.id).toUpperCase(), name: v.name }))
        );
      }
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, statusFilter, portalMode]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000, !showForm && !printInv && !previewReceiptUrl);

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/erp/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ ...expForm, amount: Number(expForm.amount) }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setShowForm(false);
      setExpForm((p) => ({ ...p, title: "", amount: "", receiptNote: "", receiptUrl: "" }));
      loadData();
    } else {
      setToast({ message: json?.message || "Failed", type: "error" });
    }
  };

  const handleExpenseAction = async (id: string, status: "APPROVED" | "REJECTED" | "PAID") => {
    const res = await fetch(`/api/erp/expenses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      loadData();
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/erp/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ ...invForm, items: invItems }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      setShowForm(false);
      setInvForm({ ventureKey: "GENERAL", docType: "TAX_INVOICE", clientName: "", companyName: "", phone: "", email: "", gstin: "", placeOfSupplyState: "Rajasthan", subject: "", dueDate: "" });
      setInvItems([{ title: "Execution / Service Billing", qty: 1, unit: "Job", rate: 10000, gstPercent: 18 }]);
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to create invoice", type: "error" });
    }
  };

  const handleRecordPayment = async (inv: any) => {
    const due = Math.max(0, (inv.grandTotal || 0) - (inv.paidAmount || 0));
    const val = prompt(`Enter payment received for ${inv.invoiceNumber} (Due ₹${due}):`, String(due));
    if (val === null) return;
    const amount = Number(val);
    if (!Number.isFinite(amount) || amount <= 0) {
      setToast({ message: "Please enter a valid positive payment amount", type: "error" });
      return;
    }
    const res = await fetch(`/api/erp/invoices/${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ addPayment: amount }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success !== false) {
      setToast({ message: json?.message || "Payment recorded!", type: "success" });
      loadData();
    } else {
      setToast({ message: json?.message || "Failed to record payment", type: "error" });
    }
  };

  const handleDelete = async (kind: "expenses" | "invoices", id: string) => {
    if (!confirm("Delete permanently?")) return;
    const res = await fetch(`/api/erp/${kind}/${id}`, { method: "DELETE", credentials: "include", headers });
    if (res.ok) loadData();
  };

  const handleExportCsv = () => {
    const cols =
      tab === "invoices"
        ? ["Invoice #", "Client", "Venture", "Grand Total", "Paid", "Status"]
        : ["Code", "Staff", "Title", "Category", "Venture", "Amount", "Status"];
    const rows =
      tab === "invoices"
        ? invoices.map((i) => [i.invoiceNumber, i.clientName, i.ventureKey, i.grandTotal, i.paidAmount, i.status])
        : expenses.map((e) => [e.expenseCode, e.employee?.name, e.title, e.category, e.ventureKey, e.amount, e.status]);
    downloadExcelCsv(`erp-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, cols, rows);
  };

  const [showPrintFinance, setShowPrintFinance] = useState(false);

  const pendingExpTotal = expenses.filter((e) => e.status === "PENDING").reduce((s, e) => s + (e.amount || 0), 0);
  const unpaidInvTotal = invoices.reduce((s, i) => s + Math.max(0, (i.grandTotal || 0) - (i.paidAmount || 0)), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div className="min-w-0">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">
                {portalMode === "staff" ? "My Expense Claims" : "ERP Expenses & Invoices"}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                {portalMode === "staff" ? "Submit expense claims & track approval." : "Approve staff expenses and track GST client invoices."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button type="button" onClick={() => void loadData({ silent: true })} aria-label="Refresh finance records" className="w-10 h-10 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer shrink-0 whitespace-nowrap">
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} /> <span className="hidden sm:inline">Refresh</span>
          </button>
          <ExcelToolbar
            module={tab === "invoices" ? "invoices" : "expenses"}
            portalMode={portalMode}
            onNotify={(message, type) => setToast({ message, type })}
          />
          <button type="button" onClick={handleExportCsv} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer whitespace-nowrap">
            <Download className="w-3.5 h-3.5 shrink-0" /> <span>CSV</span>
          </button>
          <button type="button" onClick={() => setShowPrintFinance(true)} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer whitespace-nowrap">
            <Printer className="w-3.5 h-3.5 shrink-0" /> <span>PDF</span>
          </button>
          <button type="button" onClick={() => setShowForm(!showForm)} className="flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap">
            <Plus className="w-4 h-4 shrink-0" /> <span>{tab === "invoices" ? "New Invoice" : "Submit Expense"}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold print:hidden ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* KPI Strip */}
      <div className={`grid ${portalMode === "staff" ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4"} gap-3 print:hidden`}>
        <div className="rounded-2xl border bg-white border-slate-200 p-3.5">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Expenses</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{expenses.length}</p>
        </div>
        <div className="rounded-2xl border bg-amber-50/70 border-amber-200 text-amber-900 p-3.5">
          <p className="text-[10px] font-bold uppercase opacity-75">Pending Expense Value</p>
          <p className="text-xl font-black mt-0.5">₹{pendingExpTotal.toLocaleString("en-IN")}</p>
        </div>
        {portalMode === "admin" && (
          <>
            <div className="rounded-2xl border bg-indigo-50/70 border-indigo-200 text-indigo-900 p-3.5">
              <p className="text-[10px] font-bold uppercase opacity-75">Total Invoices</p>
              <p className="text-xl font-black mt-0.5">{invoices.length}</p>
            </div>
            <div className="rounded-2xl border bg-red-50/70 border-red-200 text-red-900 p-3.5">
              <p className="text-[10px] font-bold uppercase opacity-75">Receivable Due</p>
              <p className="text-xl font-black mt-0.5">₹{unpaidInvTotal.toLocaleString("en-IN")}</p>
            </div>
          </>
        )}
      </div>

      {portalMode === "admin" && (
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-slate-200/80 p-1 rounded-2xl text-xs print:hidden">
          <button type="button" onClick={() => { setTab("expenses"); setStatusFilter("ALL"); setShowForm(false); }} className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${tab === "expenses" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>
            Expenses ({expenses.length})
          </button>
          <button type="button" onClick={() => { setTab("invoices"); setStatusFilter("ALL"); setShowForm(false); }} className={`h-10 sm:h-9 px-3 sm:px-4 rounded-xl font-bold transition cursor-pointer whitespace-nowrap truncate ${tab === "invoices" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>
            Invoices ({invoices.length})
          </button>
        </div>
      )}

      {/* Expense Modal Popup */}
      {showForm && tab === "expenses" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <form onSubmit={handleSubmitExpense} className="rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 min-w-0">Submit Expense Claim</h3>
              <button type="button" onClick={() => setShowForm(false)} className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 font-bold cursor-pointer flex items-center justify-center shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <select value={expForm.entryType} onChange={(e) => setExpForm({ ...expForm, entryType: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="CLAIM">Staff Expense Claim</option>
              <option value="ADVANCE">Cash Advance / Imprest</option>
              <option value="OVERHEAD">Company Overhead Bill</option>
            </select>
            <input required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="Expense Description (e.g. Bhilwara-Udaipur Fuel) *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <input required type="number" min="1" step="any" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} placeholder="Amount (₹) *" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold" />
            <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="TRAVEL">Travel / Fuel</option>
              <option value="SITE_MATERIAL">Site Material</option>
              <option value="OFFICE_SUPPLY">Office Supply</option>
              <option value="FOOD">Food / Client Meeting</option>
              <option value="MARKETING">Marketing / Ads</option>
              <option value="RENT_UTILITY">Rent / Electricity / Bills</option>
              <option value="OTHER">Other</option>
            </select>
            <select value={expForm.paymentMode} onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank Transfer</option>
              <option value="CARD">Card</option>
            </select>
            <select value={expForm.ventureKey} onChange={(e) => setExpForm({ ...expForm, ventureKey: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs min-h-[44px] sm:min-h-0">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <input type="date" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs min-h-[44px] sm:min-h-0" />
            <input value={expForm.receiptNote} onChange={(e) => setExpForm({ ...expForm, receiptNote: e.target.value })} placeholder="Bill No. / Note" className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs min-h-[44px] sm:min-h-0" />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-0 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 shrink-0" /> <span>Upload Bill Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setExpForm({ ...expForm, receiptUrl: await compressImageToDataUrl(f) });
                  }}
                  className="hidden"
                />
              </label>
              {expForm.receiptUrl && <img src={expForm.receiptUrl} alt="Bill" className="w-10 h-10 rounded-xl object-cover border border-slate-200" />}
            </div>
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowForm(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">Submit Claim</button>
            </div>
          </form>
        </div>
      )}

      {/* Invoice Modal Popup */}
      {showForm && tab === "invoices" && portalMode === "admin" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <form onSubmit={handleCreateInvoice} className="rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 min-w-0">Create GST Client Invoice</h3>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close modal" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 text-slate-600 font-bold cursor-pointer flex items-center justify-center shrink-0">✕</button>
            </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select value={invForm.docType} onChange={(e) => setInvForm({ ...invForm, docType: e.target.value })} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              <option value="TAX_INVOICE">Tax Invoice (GST)</option>
              <option value="PROFORMA">Proforma Invoice</option>
              <option value="CHALLAN">Delivery Challan</option>
            </select>
            <select value={invForm.ventureKey} onChange={(e) => setInvForm({ ...invForm, ventureKey: e.target.value })} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
            </select>
            <input required value={invForm.clientName} onChange={(e) => setInvForm({ ...invForm, clientName: e.target.value })} placeholder="Client Name *" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input value={invForm.companyName} onChange={(e) => setInvForm({ ...invForm, companyName: e.target.value })} placeholder="Company / Firm" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input value={invForm.phone} onChange={(e) => setInvForm({ ...invForm, phone: e.target.value })} placeholder="Client Phone" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input type="email" value={invForm.email} onChange={(e) => setInvForm({ ...invForm, email: e.target.value })} placeholder="Client Email" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input value={invForm.gstin} onChange={(e) => setInvForm({ ...invForm, gstin: e.target.value.toUpperCase() })} placeholder="Client GSTIN" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs uppercase" />
            <input value={invForm.placeOfSupplyState} onChange={(e) => setInvForm({ ...invForm, placeOfSupplyState: e.target.value })} placeholder="State (e.g. Rajasthan)" className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input required value={invForm.subject} onChange={(e) => setInvForm({ ...invForm, subject: e.target.value })} placeholder="Billing Subject *" className="sm:col-span-2 lg:col-span-3 min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            <input type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
          </div>
          {invItems.map((it, idx) => (
            <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 p-3 sm:p-0 rounded-2xl sm:rounded-none bg-slate-50/70 sm:bg-transparent border sm:border-0 border-slate-200">
              <input required value={it.title} onChange={(e) => { const n = [...invItems]; n[idx].title = e.target.value; setInvItems(n); }} placeholder="Item description" className="col-span-2 sm:col-span-5 min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
              <div className="col-span-1 sm:col-span-2">
                <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">Qty</span>
                <input type="number" min="0.01" step="any" value={it.qty} onChange={(e) => { const n = [...invItems]; n[idx].qty = Number(e.target.value); setInvItems(n); }} placeholder="Qty" className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
              </div>
              <div className="col-span-1 sm:col-span-2">
                <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">Rate ₹</span>
                <input type="number" min="0" value={it.rate} onChange={(e) => { const n = [...invItems]; n[idx].rate = Number(e.target.value); setInvItems(n); }} placeholder="Rate" className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
              </div>
              <div className="col-span-2 sm:col-span-2">
                <span className="block sm:hidden text-[10px] font-bold uppercase text-slate-400 mb-0.5">GST %</span>
                <input type="number" min="0" value={it.gstPercent} onChange={(e) => { const n = [...invItems]; n[idx].gstPercent = Number(e.target.value); setInvItems(n); }} placeholder="GST%" className="w-full min-h-[44px] sm:min-h-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-base sm:text-xs" />
              </div>
              <button type="button" onClick={() => setInvItems([...invItems, { title: "", qty: 1, unit: "Nos", rate: 0, gstPercent: 18 }])} className="col-span-2 sm:col-span-1 h-10 sm:h-auto rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">+ <span className="sm:hidden">Add Line</span></button>
            </div>
          ))}
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowForm(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
              <button type="submit" className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">Create Invoice</button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs print:hidden">
        <div className="relative">
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3.5 sm:top-3" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, title, client..." className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs" />
        </div>
        <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Ventures</option>
          {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Statuses</option>
          {tab === "expenses" ? (
            <>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PAID">PAID</option>
              <option value="REJECTED">REJECTED</option>
            </>
          ) : (
            <>
              <option value="UNPAID">UNPAID</option>
              <option value="PARTIAL">PARTIAL</option>
              <option value="OVERDUE">OVERDUE</option>
              <option value="PAID">PAID</option>
            </>
          )}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm print:hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "expenses" ? (
          <>
          {/* Mobile App Cards — Expenses */}
          <div className="md:hidden divide-y divide-slate-100">
            {expenses.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No expense claims found.</p>
            ) : expenses.map((ex) => (
              <div key={ex.id} className="p-4 space-y-2.5 text-xs bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-indigo-600 text-[10px]">{ex.expenseCode} · {new Date(ex.expenseDate).toLocaleDateString("en-IN")}</p>
                    <p className="font-black text-slate-900 text-sm truncate">{ex.title}</p>
                    <p className="text-[11px] text-slate-500">{ex.employee?.name} · {ex.ventureKey} · {ex.category}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-slate-900 text-sm">₹{Number(ex.amount).toLocaleString("en-IN")}</p>
                    <span className="font-mono text-[10px] font-bold text-slate-600">{ex.status}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ex.receiptUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewReceiptUrl(ex.receiptUrl)}
                      className="h-10 px-3 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center cursor-pointer whitespace-nowrap"
                    >
                      View Receipt
                    </button>
                  )}
                  {isManager && ex.status === "PENDING" && (
                    <>
                      <button type="button" onClick={() => handleExpenseAction(ex.id, "APPROVED")} className="h-9 px-3 rounded-xl bg-emerald-50 text-emerald-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Approve
                      </button>
                      <button type="button" onClick={() => handleExpenseAction(ex.id, "REJECTED")} className="h-9 px-3 rounded-xl bg-rose-50 text-rose-600 font-bold inline-flex items-center gap-1 cursor-pointer">
                        <XCircle className="w-3.5 h-3.5 shrink-0" /> Reject
                      </button>
                    </>
                  )}
                  {isManager && ex.status === "APPROVED" && (
                    <button type="button" onClick={() => handleExpenseAction(ex.id, "PAID")} className="h-9 px-3 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                      Mark Paid
                    </button>
                  )}
                  {(isManager || ex.status === "PENDING") && (
                    <button type="button" onClick={() => handleDelete("expenses", ex.id)} aria-label="Delete expense" className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer ml-auto">
                      <Trash2 className="w-4 h-4 shrink-0" />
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
                  <th className="px-5 py-3.5 font-bold">Expense &amp; Staff</th>
                  <th className="px-5 py-3.5 font-bold">Venture &amp; Category</th>
                  <th className="px-5 py-3.5 font-bold">Amount</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{ex.expenseCode} · {new Date(ex.expenseDate).toLocaleDateString("en-IN")}</p>
                      <p className="font-bold text-slate-900">{ex.title}</p>
                      <p className="text-[11px] text-slate-500">{ex.employee?.name} {ex.receiptNote ? `· ${ex.receiptNote}` : ""}</p>
                      {ex.receiptUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewReceiptUrl(ex.receiptUrl)}
                          className="inline-block mt-1 cursor-pointer"
                          title="Preview receipt photo"
                        >
                          <img src={ex.receiptUrl} alt="Receipt" className="w-10 h-10 rounded-lg object-cover border border-slate-200 hover:ring-2 hover:ring-indigo-400" />
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">{ex.ventureKey}</span>
                      <p className="text-[10px] text-slate-400 font-mono mt-1">{ex.category}</p>
                    </td>
                    <td className="px-5 py-4 font-black text-slate-900">₹{Number(ex.amount).toLocaleString("en-IN")}</td>
                    <td className="px-5 py-4 font-mono text-[10px] font-bold">{ex.status}</td>
                    <td className="px-5 py-4 text-right space-x-1">
                      {isManager && ex.status === "PENDING" && (
                        <>
                          <button type="button" onClick={() => handleExpenseAction(ex.id, "APPROVED")} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer" title="Approve">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleExpenseAction(ex.id, "REJECTED")} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer" title="Reject">
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {isManager && ex.status === "APPROVED" && (
                        <button type="button" onClick={() => handleExpenseAction(ex.id, "PAID")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">
                          Mark Paid
                        </button>
                      )}
                      {(isManager || ex.status === "PENDING") && (
                        <button type="button" onClick={() => handleDelete("expenses", ex.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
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
        ) : (
          <>
          {/* Mobile App Cards — Invoices */}
          <div className="md:hidden divide-y divide-slate-100">
            {invoices.length === 0 ? (
              <p className="p-10 text-center text-xs text-slate-500">No invoices found.</p>
            ) : invoices.map((inv) => (
              <div key={inv.id} className="p-4 space-y-2.5 text-xs bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-indigo-600 text-[10px]">{inv.invoiceNumber} · {inv.ventureKey}</p>
                    <p className="font-black text-slate-900 text-sm truncate">{inv.clientName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{inv.subject}</p>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <p className="font-black text-slate-900">₹{Number(inv.grandTotal).toLocaleString("en-IN")}</p>
                    <p className="text-[10px] text-emerald-700">{inv.status}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {inv.status !== "PAID" && (
                    <button type="button" onClick={() => handleRecordPayment(inv)} className="h-10 px-3 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer whitespace-nowrap">
                      + Payment
                    </button>
                  )}
                  <button type="button" onClick={() => setPrintInv(inv)} className="h-9 px-3 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Printer className="w-3.5 h-3.5 shrink-0" /> PDF
                  </button>
                  <button type="button" onClick={() => handleDelete("invoices", inv.id)} aria-label="Delete invoice" className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 inline-flex items-center justify-center cursor-pointer ml-auto">
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Invoice # &amp; Client</th>
                  <th className="px-5 py-3.5 font-bold">Subject</th>
                  <th className="px-5 py-3.5 font-bold">Total / Paid</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-4">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{inv.invoiceNumber} · {inv.ventureKey}</p>
                      <p className="font-bold text-slate-900">{inv.clientName}</p>
                      {inv.companyName && <p className="text-[11px] text-slate-500">{inv.companyName}</p>}
                    </td>
                    <td className="px-5 py-4">{inv.subject}</td>
                    <td className="px-5 py-4 font-mono">
                      <p className="font-black text-slate-900">₹{Number(inv.grandTotal).toLocaleString("en-IN")}</p>
                      <p className="text-[10px] text-emerald-700">Paid: ₹{Number(inv.paidAmount).toLocaleString("en-IN")}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-[10px] font-bold">{inv.status}</td>
                    <td className="px-5 py-4 text-right space-x-1.5">
                      {inv.status !== "PAID" && (
                        <button type="button" onClick={() => handleRecordPayment(inv)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">
                          + Payment
                        </button>
                      )}
                      <button type="button" onClick={() => setPrintInv(inv)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px] cursor-pointer">
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                      <button type="button" onClick={() => handleDelete("invoices", inv.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Receipt Photo Lightbox Modal (safe for base64 data URLs on mobile Safari/PWA) */}
      {previewReceiptUrl && (
        <div
          onClick={() => setPreviewReceiptUrl(null)}
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5 space-y-3 shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-slate-800">Expense Bill / Receipt</p>
              <button
                type="button"
                onClick={() => setPreviewReceiptUrl(null)}
                aria-label="Close receipt modal"
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewReceiptUrl} alt="Expense Receipt" className="w-full max-h-[70vh] object-contain rounded-2xl border border-slate-200 bg-slate-50" />
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {printInv && (
        <PrintableDocumentModal
          docType={
            printInv.docType === "PROFORMA"
              ? "PROFORMA INVOICE"
              : printInv.docType === "CHALLAN"
              ? "DELIVERY CHALLAN"
              : "TAX INVOICE"
          }
          docNumber={printInv.invoiceNumber}
          date={printInv.createdAt}
          ventureName={printInv.ventureKey}
          partyTitle="Billed To"
          partyName={printInv.clientName}
          partyCompany={printInv.companyName}
          partyPhone={printInv.phone}
          partyEmail={printInv.email}
          partyGstin={printInv.gstin}
          placeOfSupplyState={printInv.placeOfSupplyState}
          subject={printInv.subject}
          items={(() => { try { return JSON.parse(printInv.itemsJson || "[]"); } catch { return []; } })()}
          subtotal={printInv.subtotal}
          discountAmount={printInv.discountAmount}
          cgstTotal={printInv.cgstTotal}
          sgstTotal={printInv.sgstTotal}
          igstTotal={printInv.igstTotal}
          gstTotal={printInv.gstTotal}
          grandTotal={printInv.grandTotal}
          paidAmount={printInv.paidAmount}
          terms={printInv.notes || "Subject to Bhilwara jurisdiction. Thank you for your business."}
          onClose={() => setPrintInv(null)}
        />
      )}

      <PrintableReportSheet
        isOpen={showPrintFinance}
        onClose={() => setShowPrintFinance(false)}
        title={tab === "invoices" ? "Invoices & Collections Register" : "Staff Expense Claims Ledger"}
        subtitle="Financial Control & Approvals Summary"
        ventureName="ERP Finance"
        columns={
          tab === "invoices"
            ? [
                { key: "num", label: "Invoice #" },
                { key: "client", label: "Client" },
                { key: "venture", label: "Venture" },
                { key: "total", label: "Grand Total", align: "right" },
                { key: "paid", label: "Paid", align: "right" },
                { key: "status", label: "Status" },
              ]
            : [
                { key: "code", label: "Code" },
                { key: "staff", label: "Staff" },
                { key: "title", label: "Expense Title" },
                { key: "category", label: "Category" },
                { key: "amount", label: "Amount", align: "right" },
                { key: "status", label: "Status" },
              ]
        }
        rows={
          tab === "invoices"
            ? invoices.map((i) => ({
                num: i.invoiceNumber,
                client: i.clientName,
                venture: i.ventureKey,
                total: `₹${Number(i.grandTotal || 0).toLocaleString("en-IN")}`,
                paid: `₹${Number(i.paidAmount || 0).toLocaleString("en-IN")}`,
                status: i.status,
              }))
            : expenses.map((e) => ({
                code: e.expenseCode,
                staff: e.employee?.name || "-",
                title: e.title,
                category: e.category,
                amount: `₹${Number(e.amount || 0).toLocaleString("en-IN")}`,
                status: e.status,
              }))
        }
        onDownloadCsv={handleExportCsv}
      />
    </div>
  );
}
