"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Search,
  Loader2,
  Pencil,
  Trash2,
  RefreshCw,
  Printer,
  X,
  IndianRupee,
  Landmark,
  Banknote,
} from "lucide-react";
import ExcelToolbar from "@/components/work/ExcelToolbar";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";

interface CashEntry {
  id: string;
  entryCode: string;
  date: string;
  entryType: "IN" | "OUT";
  amount: number;
  category: string;
  paymentMode: string;
  partyName: string;
  description: string;
  ventureKey: string;
  officeKey: string;
  billRef: string;
  createdByName?: string;
}

const IN_CATEGORIES = [
  "Client Payment",
  "Advance Received",
  "Cash Sale",
  "Site Recovery",
  "Refund Received",
  "Owner Deposit",
  "Other Income",
];

const OUT_CATEGORIES = [
  "Site Material",
  "Labour / Wages",
  "Petrol / Travel",
  "Food / Tea",
  "Office Expense",
  "Vendor Payment",
  "Salary / Advance",
  "Rent / Electricity",
  "Transport / Freight",
  "Other Expense",
];

const PAYMENT_MODES = ["CASH", "UPI", "BANK", "CHEQUE"] as const;

export default function DailyCashbookPage() {
  const istToday = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  const istMonth = istToday.slice(0, 7);

  const [entries, setEntries] = useState<CashEntry[]>([]);
  const [summary, setSummary] = useState({
    todayIn: 0,
    todayOut: 0,
    todayNet: 0,
    periodIn: 0,
    periodOut: 0,
    periodNet: 0,
    closingBalance: 0,
    cashBalance: 0,
    upiBankBalance: 0,
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Filters
  const [rangeMode, setRangeMode] = useState<"TODAY" | "MONTH" | "ALL">("MONTH");
  const [selectedDate, setSelectedDate] = useState(istToday);
  const [selectedMonth, setSelectedMonth] = useState(istMonth);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "IN" | "OUT">("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [showPrint, setShowPrint] = useState(false);

  // Modal Form
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date: istToday,
    entryType: "IN" as "IN" | "OUT",
    amount: "",
    category: "Client Payment",
    paymentMode: "CASH",
    partyName: "",
    description: "",
    ventureKey: "GENERAL",
    billRef: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (rangeMode === "TODAY" && selectedDate) p.set("date", selectedDate);
      else if (rangeMode === "MONTH" && selectedMonth) p.set("month", selectedMonth);
      if (typeFilter !== "ALL") p.set("entryType", typeFilter);
      if (modeFilter !== "ALL") p.set("paymentMode", modeFilter);
      if (search.trim()) p.set("search", search.trim());

      const res = await fetch(`/api/cashbook?${p.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setEntries(json.entries || []);
        if (json.summary) setSummary(json.summary);
      } else {
        setToast({ message: json?.message || "Failed to load cashbook", type: "error" });
      }
    } catch {
      setToast({ message: "Network error loading daily cashbook", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [rangeMode, selectedDate, selectedMonth, typeFilter, modeFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const openQuickAdd = (type: "IN" | "OUT") => {
    setEditingId(null);
    setForm({
      date: istToday,
      entryType: type,
      amount: "",
      category: type === "IN" ? IN_CATEGORIES[0] : OUT_CATEGORIES[0],
      paymentMode: "CASH",
      partyName: "",
      description: "",
      ventureKey: "GENERAL",
      billRef: "",
    });
    setShowModal(true);
  };

  const openEdit = (row: CashEntry) => {
    setEditingId(row.id);
    setForm({
      date: row.date,
      entryType: row.entryType,
      amount: String(row.amount),
      category: row.category,
      paymentMode: row.paymentMode,
      partyName: row.partyName || "",
      description: row.description || "",
      ventureKey: row.ventureKey || "GENERAL",
      billRef: row.billRef || "",
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const url = editingId ? `/api/cashbook/${editingId}` : "/api/cashbook";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setToast({ message: json.message || "Saved!", type: "success" });
        setShowModal(false);
        void loadData();
      } else {
        setToast({ message: json?.message || "Failed to save entry", type: "error" });
      }
    } catch {
      setToast({ message: "Network error saving entry", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this cashbook entry permanently?")) return;
    try {
      const res = await fetch(`/api/cashbook/${id}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        setToast({ message: "Entry deleted", type: "success" });
        void loadData();
      } else {
        setToast({ message: "Failed to delete entry", type: "error" });
      }
    } catch {
      setToast({ message: "Network error deleting entry", type: "error" });
    }
  };

  const categories = form.entryType === "IN" ? IN_CATEGORIES : OUT_CATEGORIES;

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-20 px-0 sm:px-2">
      {/* Header */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Daily Cashbook (Hisab-Kitab)</h1>
              <p className="text-xs text-slate-500 mt-0.5">Simple daily Money IN (Aaya) &amp; Money OUT (Gaya) tracker with live balance.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Refresh cashbook"
            className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-slate-600 ${loading ? "animate-spin" : ""}`} />
          </button>
          <ExcelToolbar
            module="cashbook"
            onNotify={(message, type) => setToast({ message, type })}
          />
          <button
            type="button"
            onClick={() => setShowPrint(true)}
            disabled={entries.length === 0}
            className="h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Big Simple Action Buttons */}
      <div className="grid grid-cols-2 gap-3 print:hidden">
        <button
          type="button"
          onClick={() => openQuickAdd("IN")}
          className="h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <ArrowDownLeft className="w-5 h-5 shrink-0" />
          <span>+ Money IN (Aaya)</span>
        </button>
        <button
          type="button"
          onClick={() => openQuickAdd("OUT")}
          className="h-14 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white font-black text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <ArrowUpRight className="w-5 h-5 shrink-0" />
          <span>− Money OUT (Gaya)</span>
        </button>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between print:hidden ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer font-bold px-1">✕</button>
        </div>
      )}

      {/* Live Balance Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Aaj Aaya (Today IN)</p>
          <p className="text-xl sm:text-2xl font-black text-emerald-900 mt-1">₹{summary.todayIn.toLocaleString("en-IN")}</p>
        </div>
        <div className="rounded-2xl bg-rose-50/80 border border-rose-200 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Aaj Gaya (Today OUT)</p>
          <p className="text-xl sm:text-2xl font-black text-rose-900 mt-1">₹{summary.todayOut.toLocaleString("en-IN")}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Aaj Ka Net</p>
          <p className={`text-xl sm:text-2xl font-black mt-1 ${summary.todayNet >= 0 ? "text-indigo-900" : "text-rose-700"}`}>
            {summary.todayNet >= 0 ? "+" : ""}₹{summary.todayNet.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl bg-slate-900 text-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Net Balance (Total)</p>
          <p className="text-xl sm:text-2xl font-black mt-1">₹{summary.closingBalance.toLocaleString("en-IN")}</p>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-300 mt-1 font-mono">
            <span className="inline-flex items-center gap-1"><Banknote className="w-3 h-3" /> Cash: ₹{summary.cashBalance.toLocaleString("en-IN")}</span>
            <span className="inline-flex items-center gap-1"><Landmark className="w-3 h-3" /> UPI/Bank: ₹{summary.upiBankBalance.toLocaleString("en-IN")}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-col gap-3 text-xs print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            {(["TODAY", "MONTH", "ALL"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRangeMode(r)}
                className={`h-8 px-3 rounded-lg font-bold cursor-pointer ${
                  rangeMode === r ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                {r === "TODAY" ? "Today / Date" : r === "MONTH" ? "Month" : "All Time"}
              </button>
            ))}
          </div>
          {rangeMode === "TODAY" && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold"
            />
          )}
          {rangeMode === "MONTH" && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold"
            />
          )}
          <div className="ml-auto text-[11px] font-mono text-slate-600">
            Showing IN: <strong className="text-emerald-700">₹{summary.periodIn.toLocaleString("en-IN")}</strong> · OUT:{" "}
            <strong className="text-rose-700">₹{summary.periodOut.toLocaleString("en-IN")}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search party, detail, category, bill #..."
              className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs"
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-base sm:text-xs">
            <option value="ALL">All (Money IN &amp; OUT)</option>
            <option value="IN">Only Money IN (Aaya)</option>
            <option value="OUT">Only Money OUT (Gaya)</option>
          </select>
          <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} className="h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-base sm:text-xs">
            <option value="ALL">All Modes (Cash / UPI / Bank)</option>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm print:hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            No entries found. Click <strong>+ Money IN (Aaya)</strong> or <strong>− Money OUT (Gaya)</strong> to add your first entry!
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {entries.map((row) => {
                const isIn = row.entryType === "IN";
                return (
                  <div key={row.id} className="p-4 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${isIn ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                            {isIn ? "AAYA (IN)" : "GAYA (OUT)"}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold font-mono">{row.paymentMode}</span>
                          <span className="text-[10px] font-mono text-slate-400">{row.date}</span>
                        </div>
                        <p className="font-black text-slate-900 text-sm break-words">{row.partyName || row.category}</p>
                        {row.description && <p className="text-slate-600 text-[11px] break-words">{row.description}</p>}
                      </div>
                      <p className={`text-base font-black shrink-0 ${isIn ? "text-emerald-700" : "text-rose-700"}`}>
                        {isIn ? "+" : "−"}₹{Number(row.amount).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                      <span>{row.category}{row.billRef ? ` · Ref: ${row.billRef}` : ""}</span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => openEdit(row)} className="h-8 px-2.5 rounded-lg bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button type="button" onClick={() => void handleDelete(row.id)} className="h-8 w-8 rounded-lg bg-red-50 text-red-600 inline-flex items-center justify-center cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Date &amp; Ref</th>
                    <th className="px-4 py-3.5 font-bold">Party &amp; Detail</th>
                    <th className="px-4 py-3.5 font-bold">Category</th>
                    <th className="px-4 py-3.5 font-bold">Mode</th>
                    <th className="px-4 py-3.5 font-bold text-right text-emerald-700">Aaya (IN)</th>
                    <th className="px-4 py-3.5 font-bold text-right text-rose-700">Gaya (OUT)</th>
                    <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((row) => {
                    const isIn = row.entryType === "IN";
                    return (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-mono whitespace-nowrap">
                          <p className="font-bold text-slate-800">{row.date}</p>
                          <p className="text-[10px] text-slate-400">{row.entryCode}{row.billRef ? ` · ${row.billRef}` : ""}</p>
                        </td>
                        <td className="px-4 py-3.5 max-w-sm">
                          <p className="font-bold text-slate-900">{row.partyName || "-"}</p>
                          {row.description && <p className="text-[11px] text-slate-500 break-words">{row.description}</p>}
                          <p className="text-[10px] text-slate-400">By {row.createdByName || "Admin"}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">{row.category}</span>
                        </td>
                        <td className="px-4 py-3.5 font-mono font-bold text-[10px] text-slate-600">{row.paymentMode}</td>
                        <td className="px-4 py-3.5 text-right font-mono font-black text-emerald-700 whitespace-nowrap">
                          {isIn ? `+₹${Number(row.amount).toLocaleString("en-IN")}` : "-"}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-black text-rose-700 whitespace-nowrap">
                          {!isIn ? `−₹${Number(row.amount).toLocaleString("en-IN")}` : "-"}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1">
                          <button type="button" onClick={() => openEdit(row)} className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-indigo-700 cursor-pointer" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => void handleDelete(row.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className={`text-base font-black ${form.entryType === "IN" ? "text-emerald-700" : "text-rose-700"}`}>
                {editingId ? "Edit Entry" : form.entryType === "IN" ? "+ Money IN (Aaya)" : "− Money OUT (Gaya)"}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setForm({ ...form, entryType: "IN", category: IN_CATEGORIES[0] })}
                className={`h-10 rounded-xl font-black cursor-pointer ${form.entryType === "IN" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-600"}`}
              >
                + Money IN (Aaya)
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, entryType: "OUT", category: OUT_CATEGORIES[0] })}
                className={`h-10 rounded-xl font-black cursor-pointer ${form.entryType === "OUT" ? "bg-rose-600 text-white shadow-xs" : "text-slate-600"}`}
              >
                − Money OUT (Gaya)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Amount (₹) *</label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="any"
                    autoFocus
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full h-11 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-base font-black"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Date *</label>
                <input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Payment Mode (Ya Custom Likhein)</label>
                <input
                  list="cashbook-modes"
                  value={form.paymentMode}
                  onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                  placeholder="CASH / UPI / BANK / Custom..."
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-base sm:text-xs"
                />
                <datalist id="cashbook-modes">
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m} />
                  ))}
                  <option value="CARD" />
                  <option value="NEFT / RTGS" />
                  <option value="PETTY CASH" />
                </datalist>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Category / Type (Choose ya Apna Likhein) *</label>
                <input
                  required
                  list="cashbook-categories"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder={form.entryType === "IN" ? "e.g. Client Payment, Advance, ya custom..." : "e.g. Site Material, Diesel, Chai, ya custom..."}
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-base sm:text-xs"
                />
                <datalist id="cashbook-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm({ ...form, category: c })}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer transition ${
                        form.category === c
                          ? form.entryType === "IN"
                            ? "bg-emerald-600 text-white border-emerald-600"
                            : "bg-rose-600 text-white border-rose-600"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Bill / UPI Ref #</label>
                <input value={form.billRef} onChange={(e) => setForm({ ...form, billRef: e.target.value })} placeholder="Optional" className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Party / Person Name</label>
                <input value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} placeholder={form.entryType === "IN" ? "Kis se aaya? (e.g. Verma Builders)" : "Kisko diya? (e.g. Cement Depot / Staff)"} className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Detail / Note</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Kis kaam ke liye? (e.g. Site cement 10 bags)" className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs" />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowModal(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`h-10 px-6 rounded-xl text-white font-black cursor-pointer disabled:opacity-50 ${
                  form.entryType === "IN" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {saving ? "Saving..." : editingId ? "Update Entry" : "Save Entry"}
              </button>
            </div>
          </form>
        </div>
      )}

      <PrintableReportSheet
        isOpen={showPrint}
        onClose={() => setShowPrint(false)}
        title="Daily Cashbook (Hisab-Kitab)"
        subtitle="Money IN (Aaya) & Money OUT (Gaya) Register"
        ventureName="Daily Cashbook"
        kpis={[
          { label: "Total IN (Aaya)", value: `₹${summary.periodIn.toLocaleString("en-IN")}`, tone: "emerald" },
          { label: "Total OUT (Gaya)", value: `₹${summary.periodOut.toLocaleString("en-IN")}`, tone: "slate" },
          { label: "Closing Balance", value: `₹${summary.closingBalance.toLocaleString("en-IN")}`, tone: "indigo" },
        ]}
        columns={[
          { key: "date", label: "Date" },
          { key: "party", label: "Party / Detail" },
          { key: "mode", label: "Mode" },
          { key: "in", label: "Aaya (IN)", align: "right" },
          { key: "out", label: "Gaya (OUT)", align: "right" },
        ]}
        rows={entries.map((r) => ({
          date: r.date,
          party: `${r.partyName || r.category}${r.description ? ` — ${r.description}` : ""}`,
          mode: r.paymentMode,
          in: r.entryType === "IN" ? `₹${Number(r.amount).toLocaleString("en-IN")}` : "-",
          out: r.entryType === "OUT" ? `₹${Number(r.amount).toLocaleString("en-IN")}` : "-",
        }))}
      />
    </div>
  );
}
