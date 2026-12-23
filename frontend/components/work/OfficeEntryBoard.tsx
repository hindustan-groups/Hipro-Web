"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  DoorOpen,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  LogOut,
  Clock,
  Building2,
  Phone,
  UserCheck,
  Download,
  Trash2,
  RefreshCw,
  X,
  MessageCircle,
  Eye,
} from "lucide-react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import ExcelToolbar from "@/components/work/ExcelToolbar";
import { buildWhatsAppUrl } from "@/lib/formatUtils";

interface OfficeEntryItem {
  id: string;
  passCode: string;
  officeKey: string;
  ventureKey: string;
  entryType: string;
  visitorName: string;
  phone: string;
  email: string;
  companyName: string;
  purpose: string;
  vehicleNo: string;
  idProofNote: string;
  whomToMeetId?: string | null;
  status: "WAITING" | "IN_OFFICE" | "CHECKED_OUT";
  checkInAt: string;
  checkOutAt?: string | null;
  notes: string;
  whomToMeet?: { id: string; name: string; designation?: string; department?: string } | null;
  loggedBy?: { id: string; name: string } | null;
}

const ENTRY_TYPES = [
  { key: "CLIENT_MEETING", label: "Client Meeting" },
  { key: "WALK_IN_LEAD", label: "Walk-In Lead" },
  { key: "VENDOR_DELIVERY", label: "Vendor / Delivery" },
  { key: "INTERVIEW", label: "Interview" },
  { key: "COURIER", label: "Courier / Dispatch" },
  { key: "OTHER", label: "Other" },
];

const STATUS_STYLE: Record<string, string> = {
  IN_OFFICE: "bg-emerald-50 text-emerald-800 border-emerald-200",
  WAITING: "bg-amber-50 text-amber-800 border-amber-200",
  CHECKED_OUT: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function OfficeEntryBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";
  const backLabel = portalMode === "admin" ? "Back to WorkSphere Overview" : "Back to Staff Dashboard";

  const [entries, setEntries] = useState<OfficeEntryItem[]>([]);
  const [summary, setSummary] = useState({ totalToday: 0, insideNow: 0, waitingNow: 0, checkedOutToday: 0 });
  const [offices, setOffices] = useState<Array<{ key: string; name: string; city?: string; area?: string }>>([]);
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [isManager, setIsManager] = useState(portalMode === "admin");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [officeFilter, setOfficeFilter] = useState("ALL");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  // Quick Register Form & Detail Modal
  const [showForm, setShowForm] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<OfficeEntryItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    visitorName: "",
    phone: "",
    email: "",
    companyName: "",
    officeKey: "hq-bhilwara",
    ventureKey: "GENERAL",
    entryType: "CLIENT_MEETING",
    whomToMeetId: "",
    purpose: "",
    vehicleNo: "",
    idProofNote: "",
    status: "IN_OFFICE",
  });

  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (officeFilter !== "ALL") params.set("officeKey", officeFilter);
      if (ventureFilter !== "ALL") params.set("ventureKey", ventureFilter);
      if (typeFilter !== "ALL") params.set("entryType", typeFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (dateFilter) params.set("date", dateFilter);

      const [eRes, oRes, sRes, dRes] = await Promise.all([
        fetch(`/api/work/office-entries?${params.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store", headers }),
      ]);

      const eJson = await eRes.json();
      const oJson = await oRes.json();
      const sJson = await sRes.json();
      const dJson = await dRes.json();

      if (eJson?.success) {
        setEntries(eJson.entries || []);
        if (eJson.summary) setSummary(eJson.summary);
      }
      if (oJson?.success) {
        const activeOffices = (oJson.officeBranches || [])
          .filter((o: { enabled?: boolean }) => o.enabled !== false)
          .map((o: { id: string; name: string; city?: string; area?: string }) => ({
            key: o.id,
            name: o.area ? `${o.name} (${o.area})` : o.name,
            city: o.city,
            area: o.area,
          }));
        const activeVentures = (oJson.ventures || [])
          .filter((v: { enabled?: boolean }) => v.enabled !== false)
          .map((v: { code?: string; id: string; name: string }) => ({
            key: (v.code || v.id).toUpperCase(),
            name: v.name,
          }));
        setOffices(activeOffices);
        setVentures(activeVentures);
        setForm((prev) => ({
          ...prev,
          officeKey: activeOffices.some((o: { key: string }) => o.key === prev.officeKey)
            ? prev.officeKey
            : activeOffices[0]?.key || "hq-bhilwara",
          ventureKey: activeVentures.some((v: { key: string }) => v.key === prev.ventureKey)
            ? prev.ventureKey
            : activeVentures[0]?.key || "GENERAL",
        }));
      }
      if (sJson?.success) setStaff(sJson.staff || []);
      if (dJson?.success) setIsManager(Boolean(dJson.isManager) && portalMode === "admin");
      hasLoadedRef.current = true;
    } catch {
      setToast({ message: "Failed to load In-Office entries", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, officeFilter, ventureFilter, typeFilter, statusFilter, dateFilter, portalMode]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000, !showForm && !selectedEntry);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/office-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message || "Visitor entry logged!", type: "success" });
        setShowForm(false);
        setForm((prev) => ({
          ...prev,
          visitorName: "",
          phone: "",
          email: "",
          companyName: "",
          purpose: "",
          vehicleNo: "",
          idProofNote: "",
        }));
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to log visitor", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while saving entry", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id: string, action: "CHECK_OUT" | "START_MEETING") => {
    try {
      const res = await fetch(`/api/work/office-entries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message || "Updated entry", type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to update entry", type: "error" });
      }
    } catch {
      setToast({ message: "Failed to update entry", type: "error" });
    }
  };

  const handlePushToCrm = async (entry: OfficeEntryItem) => {
    try {
      const res = await fetch("/api/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({
          name: entry.visitorName,
          phone: entry.phone || "",
          email: entry.email || "",
          companyName: entry.companyName || "",
          officeKey: entry.officeKey || "hq-bhilwara",
          ventureKey: entry.ventureKey || "GENERAL",
          source: "IN_OFFICE",
          assignedToId: entry.whomToMeetId || undefined,
          requirements: entry.purpose || `Office visitor (${entry.entryType})`,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setToast({ message: `Pushed ${entry.visitorName} to CRM Leads!`, type: "success" });
      } else {
        setToast({ message: json?.message || "Failed to push to CRM", type: "error" });
      }
    } catch {
      setToast({ message: "Network error pushing visitor to CRM", type: "error" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this office entry record?")) return;
    try {
      const res = await fetch(`/api/work/office-entries/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers,
      });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        setToast({ message: "Entry deleted", type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to delete entry", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while deleting entry", type: "error" });
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cols = ["Pass Code", "Visitor", "Phone", "Company", "Office", "Venture", "Type", "Whom To Meet", "Purpose", "Status", "Check In", "Check Out"];
    const rows = entries.map((e) =>
      [
        esc(e.passCode),
        esc(e.visitorName),
        esc(e.phone),
        esc(e.companyName),
        esc(e.officeKey),
        esc(e.ventureKey),
        esc(e.entryType),
        esc(e.whomToMeet?.name || "Reception / General"),
        esc(e.purpose),
        esc(e.status),
        esc(new Date(e.checkInAt).toLocaleString("en-IN")),
        esc(e.checkOutAt ? new Date(e.checkOutAt).toLocaleString("en-IN") : "-"),
      ].join(",")
    );
    const blob = new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `office-entries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      {/* Header */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-3.5">
        <div className="flex items-start sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-2">
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>{backLabel}</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <DoorOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-slate-900 leading-tight truncate">In-Office Visitor Entry</h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Visitors, clients, deliveries &amp; walk-in leads.</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadData({ silent: true })}
              aria-label="Refresh entries"
              className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? "animate-spin" : ""}`} />
            </button>
            <ExcelToolbar
              module="office-entries"
              canImport={true}
              portalMode={portalMode}
              onImported={() => void loadData()}
              onNotify={(message, type) => setToast({ message, type })}
              compact
            />
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="hidden sm:inline-flex h-10 items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
            >
              {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>New Visitor</span></>}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="sm:hidden w-full h-11 inline-flex items-center justify-center gap-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
        >
          {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>New Visitor Entry</span></>}
        </button>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* Clickable KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Today", count: summary.totalToday, status: "ALL", tone: "bg-white border-slate-200 text-slate-900" },
          { label: "Inside Office Now", count: summary.insideNow, status: "IN_OFFICE", tone: "bg-emerald-50/80 border-emerald-200 text-emerald-900" },
          { label: "Waiting", count: summary.waitingNow, status: "WAITING", tone: "bg-amber-50/80 border-amber-200 text-amber-900" },
          { label: "Checked Out Today", count: summary.checkedOutToday, status: "CHECKED_OUT", tone: "bg-slate-50 border-slate-200 text-slate-700" },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => setStatusFilter(statusFilter === k.status ? "ALL" : k.status)}
            className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${k.tone} ${
              statusFilter === k.status ? "ring-2 ring-indigo-500 shadow-sm" : "hover:shadow-xs"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{k.label}</p>
            <p className="text-xl font-black mt-0.5">{k.count}</p>
          </button>
        ))}
      </div>

      {/* Quick Visitor Registration Modal Popup */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Log New In-Office Entry</h3>
              <button type="button" onClick={() => setShowForm(false)} className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Visitor Name *</label>
              <input
                required
                value={form.visitorName}
                onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
                placeholder="e.g. Rajesh Sharma"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Email (Optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="visitor@company.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Visitor Company / Firm</label>
              <input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="e.g. ABC Infra Pvt Ltd"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Office Location</label>
              <select
                value={form.officeKey}
                onChange={(e) => setForm({ ...form, officeKey: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {offices.length === 0 ? (
                  <option value="hq-bhilwara">Head Office (Bhilwara)</option>
                ) : (
                  offices.map((o) => (
                    <option key={o.key} value={o.key}>{o.name}</option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Company / Venture</label>
              <select
                value={form.ventureKey}
                onChange={(e) => setForm({ ...form, ventureKey: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {ventures.length === 0 ? (
                  <option value="GENERAL">General / HQ</option>
                ) : (
                  ventures.map((v) => (
                    <option key={v.key} value={v.key}>{v.name}</option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Entry Type</label>
              <select
                value={form.entryType}
                onChange={(e) => setForm({ ...form, entryType: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {ENTRY_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Whom To Meet (Staff/Admin)</label>
              <select
                value={form.whomToMeetId}
                onChange={(e) => setForm({ ...form, whomToMeetId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                <option value="">Reception / General</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}{s.department ? ` (${s.department})` : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Initial Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                <option value="IN_OFFICE">IN_OFFICE (Entered)</option>
                <option value="WAITING">WAITING (Reception)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Vehicle No.</label>
              <input
                value={form.vehicleNo}
                onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                placeholder="e.g. RJ14-XX-1234"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">ID Proof / Gate Pass Note</label>
              <input
                value={form.idProofNote}
                onChange={(e) => setForm({ ...form, idProofNote: e.target.value })}
                placeholder="e.g. Aadhaar last 4 digits / DL"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Purpose / Notes</label>
              <input
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="e.g. Waterproofing quotation discussion, material delivery, interview..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium"
              />
            </div>
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button disabled={submitting} type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
                {submitting ? "Logging..." : "Check In Visitor"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3 text-xs">
        <div className="relative col-span-2 lg:col-span-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search visitor, phone, pass..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none text-base sm:text-xs"
          />
        </div>
        <select value={officeFilter} onChange={(e) => setOfficeFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 sm:px-3 py-2 font-semibold text-base sm:text-xs min-w-0">
          <option value="ALL">All Offices</option>
          {offices.map((o) => (
            <option key={o.key} value={o.key}>{o.name}</option>
          ))}
        </select>
        <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 sm:px-3 py-2 font-semibold text-base sm:text-xs min-w-0">
          <option value="ALL">All Ventures</option>
          {ventures.map((v) => (
            <option key={v.key} value={v.key}>{v.name}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 sm:px-3 py-2 font-semibold text-base sm:text-xs min-w-0">
          <option value="ALL">All Types</option>
          {ENTRY_TYPES.map((t) => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-2.5 sm:px-3 py-2 font-semibold text-base sm:text-xs min-w-0">
          <option value="ALL">All Statuses</option>
          <option value="IN_OFFICE">IN_OFFICE</option>
          <option value="WAITING">WAITING</option>
          <option value="CHECKED_OUT">CHECKED_OUT</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="col-span-2 lg:col-span-1 w-full min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs min-w-0"
        />
      </div>

      {/* Register List */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No in-office entries match these filters.</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {entries.map((e) => (
                <div key={e.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => setSelectedEntry(e)} className="text-left min-w-0 flex-1 cursor-pointer">
                      <p className="font-black text-slate-900 text-sm truncate">{e.visitorName}</p>
                      <p className="text-[10px] font-mono text-indigo-600 font-bold">{e.passCode}</p>
                    </button>
                    <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold font-mono shrink-0 ${STATUS_STYLE[e.status] || STATUS_STYLE.IN_OFFICE}`}>
                      {e.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    {e.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {e.phone}</span>}
                    <span className="inline-flex items-center gap-1"><Building2 className="w-3 h-3" /> {e.officeKey} · {e.ventureKey}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {e.entryType} {e.whomToMeet ? `· Meet: ${e.whomToMeet.name}` : ""} {e.purpose ? `· ${e.purpose}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {e.phone && (
                      <>
                        <a href={`tel:${e.phone}`} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-blue-600 text-white font-bold text-[11px]">
                          <Phone className="w-3 h-3 shrink-0" /> Call
                        </a>
                        <a href={buildWhatsAppUrl(e.phone, `Hello ${e.visitorName}, thank you for visiting our office.`)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold text-[11px]">
                          <MessageCircle className="w-3 h-3 shrink-0" /> WA
                        </a>
                      </>
                    )}
                    <button type="button" onClick={() => setSelectedEntry(e)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] cursor-pointer">
                      <Eye className="w-3 h-3 shrink-0" /> Details
                    </button>
                    {e.status === "WAITING" && (
                      <button type="button" onClick={() => handleStatusUpdate(e.id, "START_MEETING")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white font-bold text-[11px] cursor-pointer">
                        In Office
                      </button>
                    )}
                    {e.status !== "CHECKED_OUT" && (
                      <button type="button" onClick={() => handleStatusUpdate(e.id, "CHECK_OUT")} className="px-3 py-2 rounded-lg bg-slate-900 text-white font-bold text-[11px] cursor-pointer">
                        Check Out
                      </button>
                    )}
                    {isManager && (
                      <button type="button" onClick={() => handleDelete(e.id)} aria-label="Delete entry" className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center ml-auto cursor-pointer shrink-0">
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Pass &amp; Visitor</th>
                    <th className="px-5 py-3.5 font-bold">Office &amp; Venture</th>
                    <th className="px-5 py-3.5 font-bold">Type &amp; Purpose</th>
                    <th className="px-5 py-3.5 font-bold">Whom To Meet</th>
                    <th className="px-5 py-3.5 font-bold">Timing</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <button type="button" onClick={() => setSelectedEntry(e)} className="text-left font-bold text-slate-900 hover:text-indigo-700 cursor-pointer">
                          {e.visitorName}
                        </button>
                        <p className="text-[10px] font-mono text-indigo-600 font-bold">{e.passCode}</p>
                        <p className="text-[11px] text-slate-500">{[e.companyName, e.phone].filter(Boolean).join(" · ") || "-"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{e.officeKey}</p>
                        <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold uppercase mt-0.5">
                          {e.ventureKey}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                          {e.entryType}
                        </span>
                        <p className="text-[11px] text-slate-600 mt-1 max-w-xs truncate">{e.purpose || "-"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800 inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                          <span>{e.whomToMeet?.name || "Reception"}</span>
                        </p>
                        {e.whomToMeet?.department && (
                          <p className="text-[10px] text-slate-400 font-mono">{e.whomToMeet.department}</p>
                        )}
                      </td>
                      <td className="px-5 py-4 font-mono text-[11px] text-slate-600">
                        <div className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emerald-600" />
                          <span>{new Date(e.checkInAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                        {e.checkOutAt && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Out: {new Date(e.checkOutAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold font-mono ${STATUS_STYLE[e.status] || STATUS_STYLE.IN_OFFICE}`}>
                          {e.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {e.phone && (
                            <>
                              <a href={`tel:${e.phone}`} title={`Call ${e.phone}`} className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700">
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                              <a href={buildWhatsAppUrl(e.phone, `Hello ${e.visitorName}, thank you for visiting our office.`)} target="_blank" rel="noreferrer" title="WhatsApp" className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700">
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            </>
                          )}
                          <button type="button" onClick={() => setSelectedEntry(e)} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[10px] cursor-pointer">
                            View
                          </button>
                          {e.status === "WAITING" && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(e.id, "START_MEETING")}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Mark In Office
                            </button>
                          )}
                          {e.status !== "CHECKED_OUT" && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(e.id, "CHECK_OUT")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Check Out</span>
                            </button>
                          )}
                          {isManager && (
                            <button
                              type="button"
                              onClick={() => handleDelete(e.id)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                              title="Delete entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Visitor Detail Popup */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-mono font-bold text-indigo-600">{selectedEntry.passCode} · {selectedEntry.ventureKey}</p>
                <h2 className="text-lg font-black text-slate-900 break-words">{selectedEntry.visitorName}</h2>
                <p className="text-slate-500 break-words">{[selectedEntry.companyName, selectedEntry.phone, selectedEntry.email].filter(Boolean).join(" · ") || "No contact details"}</p>
              </div>
              <button type="button" onClick={() => setSelectedEntry(null)} aria-label="Close modal" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            {selectedEntry.phone && (
              <div className="flex flex-wrap items-center gap-2">
                <a href={`tel:${selectedEntry.phone}`} className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-blue-600 text-white font-bold whitespace-nowrap">
                  <Phone className="w-3.5 h-3.5 shrink-0" /> Call Visitor
                </a>
                <a href={buildWhatsAppUrl(selectedEntry.phone, `Hello ${selectedEntry.visitorName}, thank you for visiting our office.`)} target="_blank" rel="noreferrer" className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-emerald-600 text-white font-bold whitespace-nowrap">
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" /> WhatsApp
                </a>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Office</p><p className="font-bold text-slate-800 break-words">{selectedEntry.officeKey}</p></div>
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Entry Type</p><p className="font-bold text-slate-800 break-words">{selectedEntry.entryType}</p></div>
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Whom To Meet</p><p className="font-bold text-slate-800 break-words">{selectedEntry.whomToMeet?.name || "Reception"}</p></div>
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Status</p><p className="font-bold text-slate-800">{selectedEntry.status}</p></div>
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Check-In</p><p className="font-mono font-bold text-slate-800">{new Date(selectedEntry.checkInAt).toLocaleString("en-IN")}</p></div>
              <div className="min-w-0"><p className="text-[10px] uppercase text-slate-400 font-bold">Check-Out</p><p className="font-mono font-bold text-slate-800">{selectedEntry.checkOutAt ? new Date(selectedEntry.checkOutAt).toLocaleString("en-IN") : "Active"}</p></div>
            </div>
            {selectedEntry.purpose && (
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3.5">
                <p className="text-[10px] uppercase text-slate-400 font-bold mb-1">Purpose / Notes</p>
                <p className="text-slate-700">{selectedEntry.purpose}</p>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => { void handlePushToCrm(selectedEntry); setSelectedEntry(null); }}
                className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap"
              >
                Push to CRM Lead
              </button>
              {selectedEntry.status !== "CHECKED_OUT" && (
                <button
                  type="button"
                  onClick={() => { handleStatusUpdate(selectedEntry.id, "CHECK_OUT"); setSelectedEntry(null); }}
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 text-white font-bold cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" /> Check Out
                </button>
              )}
              {isManager && (
                <button
                  type="button"
                  onClick={() => { handleDelete(selectedEntry.id); setSelectedEntry(null); }}
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl bg-red-50 text-red-700 border border-red-200 font-bold cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
