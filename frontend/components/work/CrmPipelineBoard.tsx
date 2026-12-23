"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  Phone,
  Mail,
  Building2,
  Calendar,
  Download,
  RefreshCw,
  LayoutGrid,
  List,
  MessageSquare,
  Send,
  X,
  Trash2,
  Sparkles,
  Upload,
  Rocket,
  FileText,
  MessageCircle,
  Eye,
  Printer,
  Pencil,
} from "lucide-react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import ExcelToolbar from "@/components/work/ExcelToolbar";
import { downloadExcelCsv } from "@/lib/exportUtils";
import { CRM_LEAD_TYPES, INDIAN_STATES, buildWhatsAppUrl, getLeadTypeLabel } from "@/lib/formatUtils";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

interface CrmLeadItem {
  id: string;
  leadCode: string;
  ventureKey: string;
  officeKey: string;
  leadType?: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  email: string;
  companyName: string;
  designation?: string;
  gstin?: string;
  pan?: string;
  billingAddress?: string;
  siteAddress?: string;
  state?: string;
  city: string;
  source: string;
  stage: string;
  priority: string;
  estimatedValue: number;
  expectedCloseDate?: string | null;
  nextFollowUpAt?: string | null;
  requirements: string;
  lostReason: string;
  convertedProjectId?: string | null;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string; department?: string } | null;
  _count?: { followUps: number };
  updatedAt: string;
}

const STAGES = [
  { key: "NEW", label: "New", accent: "border-t-slate-500", pill: "bg-slate-100 text-slate-800" },
  { key: "CONTACTED", label: "Contacted", accent: "border-t-sky-500", pill: "bg-sky-50 text-sky-800" },
  { key: "MEETING_SITE_VISIT", label: "Meeting / Site Visit", accent: "border-t-indigo-500", pill: "bg-indigo-50 text-indigo-800" },
  { key: "QUOTED", label: "Quoted", accent: "border-t-amber-500", pill: "bg-amber-50 text-amber-800" },
  { key: "NEGOTIATION", label: "Negotiation", accent: "border-t-purple-500", pill: "bg-purple-50 text-purple-800" },
  { key: "WON", label: "Won", accent: "border-t-emerald-500", pill: "bg-emerald-50 text-emerald-800" },
  { key: "LOST", label: "Lost", accent: "border-t-red-500", pill: "bg-red-50 text-red-700" },
];

const SOURCES = ["MANUAL", "IN_OFFICE", "QUOTE_REQUEST", "CONTACT_FORM", "HBS_LEAD", "MARKETING", "REFERRAL", "CSV_IMPORT"];

export default function CrmPipelineBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";
  const backLabel = portalMode === "admin" ? "Back to WorkSphere Overview" : "Back to Staff Dashboard";

  const [leads, setLeads] = useState<CrmLeadItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, newCount: 0, wonCount: 0, activePipelineValue: 0, todayFollowUps: 0 });
  const [isManager, setIsManager] = useState(portalMode === "admin");
  const [ventures, setVentures] = useState<Array<{ key: string; name: string }>>([]);
  const [offices, setOffices] = useState<Array<{ key: string; name: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // View & filters
  const [viewMode, setViewMode] = useState<"list" | "board">("board");
  const [search, setSearch] = useState("");
  const [ventureFilter, setVentureFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [leadTypeFilter, setLeadTypeFilter] = useState("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");
  const [followUpWindow, setFollowUpWindow] = useState<"ALL" | "TODAY" | "OVERDUE">("ALL");

  // Create / Edit form
  const [showForm, setShowForm] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    alternatePhone: "",
    email: "",
    companyName: "",
    designation: "",
    leadType: "B2C_HOMEOWNER",
    gstin: "",
    pan: "",
    state: "Rajasthan",
    city: "",
    billingAddress: "",
    siteAddress: "",
    ventureKey: "GENERAL",
    officeKey: "hq-bhilwara",
    source: "MANUAL",
    priority: "MEDIUM",
    estimatedValue: "",
    expectedCloseDate: "",
    nextFollowUpAt: "",
    assignedToId: "",
    requirements: "",
  });

  // Detail modal
  const [selectedLead, setSelectedLead] = useState<CrmLeadItem | null>(null);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [fuChannel, setFuChannel] = useState("CALL");
  const [fuSummary, setFuSummary] = useState("");
  const [fuNextDate, setFuNextDate] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvRows, setCsvRows] = useState<any[]>([]);
  const [csvBusy, setCsvBusy] = useState(false);
  const [converting, setConverting] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (ventureFilter !== "ALL") params.set("ventureKey", ventureFilter);
      if (stageFilter !== "ALL") params.set("stage", stageFilter);
      if (sourceFilter !== "ALL") params.set("source", sourceFilter);
      if (leadTypeFilter !== "ALL") params.set("leadType", leadTypeFilter);
      if (assigneeFilter !== "ALL") params.set("assignedToId", assigneeFilter);
      if (followUpWindow !== "ALL") params.set("followUpWindow", followUpWindow);

      const [lRes, oRes, sRes] = await Promise.all([
        fetch(`/api/crm/leads?${params.toString()}`, { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store", headers }),
      ]);

      const lJson = await lRes.json();
      const oJson = await oRes.json();
      const sJson = await sRes.json();

      if (lJson?.success) {
        setLeads(lJson.leads || []);
        if (lJson.summary) setSummary(lJson.summary);
        setIsManager(Boolean(lJson.isManager) && portalMode === "admin");
      }
      if (oJson?.success) {
        const activeVentures = (oJson.ventures || [])
          .filter((v: { enabled?: boolean }) => v.enabled !== false)
          .map((v: { code?: string; id: string; name: string }) => ({
            key: (v.code || v.id).toUpperCase(),
            name: v.name,
          }));
        const activeOffices = (oJson.officeBranches || [])
          .filter((o: { enabled?: boolean }) => o.enabled !== false)
          .map((o: { id: string; name: string; area?: string }) => ({
            key: o.id,
            name: o.area ? `${o.name} (${o.area})` : o.name,
          }));
        setVentures(activeVentures);
        setOffices(activeOffices);
        setForm((prev) => ({
          ...prev,
          officeKey: prev.officeKey || activeOffices[0]?.key || "hq-bhilwara",
          ventureKey: prev.ventureKey || activeVentures[0]?.key || "GENERAL",
        }));
      }
      if (sJson?.success) setStaff(sJson.staff || []);
      hasLoadedRef.current = true;
    } catch {
      setToast({ message: "Failed to load CRM leads", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, ventureFilter, stageFilter, sourceFilter, leadTypeFilter, assigneeFilter, followUpWindow, portalMode]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("list");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000, !showForm && !selectedLead && !showCsvModal && selectedIds.length === 0);

  const openLeadDetail = useCallback(async (lead: CrmLeadItem) => {
    setSelectedLead(lead);
    setFuSummary("");
    setFuNextDate(lead.nextFollowUpAt ? lead.nextFollowUpAt.slice(0, 10) : "");
    try {
      const res = await fetch(`/api/crm/leads/${lead.id}/followups`, { credentials: "include", cache: "no-store", headers });
      const json = await res.json();
      if (json?.success) setFollowUps(json.followUps || []);
    } catch {
      setFollowUps([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalMode]);

  const openLeadById = useCallback(async (leadId: string) => {
    if (!leadId) return;
    try {
      const res = await fetch(`/api/crm/leads/${encodeURIComponent(leadId)}`, {
        credentials: "include",
        cache: "no-store",
        headers,
      });
      const json = await res.json();
      if (res.ok && json?.success && json.lead) {
        void openLeadDetail(json.lead);
      }
    } catch {
      // ignore if inaccessible
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalMode, openLeadDetail]);

  useEffect(() => {
    const initialLeadId = getSearchParamsFromHrefOrWindow().get("leadId");
    if (initialLeadId) {
      void openLeadById(initialLeadId);
    }
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href;
      const leadId = getSearchParamsFromHrefOrWindow(href).get("leadId");
      if (leadId) void openLeadById(leadId);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, [openLeadById]);

  const resetLeadForm = () => {
    setEditingLeadId(null);
    setForm((prev) => ({
      ...prev,
      name: "",
      phone: "",
      alternatePhone: "",
      email: "",
      companyName: "",
      designation: "",
      leadType: "B2C_HOMEOWNER",
      gstin: "",
      pan: "",
      state: "Rajasthan",
      city: "",
      billingAddress: "",
      siteAddress: "",
      priority: "MEDIUM",
      estimatedValue: "",
      expectedCloseDate: "",
      nextFollowUpAt: "",
      assignedToId: "",
      requirements: "",
    }));
  };

  const openEditLead = (lead: CrmLeadItem) => {
    setEditingLeadId(lead.id);
    setForm({
      name: lead.name || "",
      phone: lead.phone || "",
      alternatePhone: lead.alternatePhone || "",
      email: lead.email || "",
      companyName: lead.companyName || "",
      designation: lead.designation || "",
      leadType: lead.leadType || "B2C_HOMEOWNER",
      gstin: lead.gstin || "",
      pan: lead.pan || "",
      state: lead.state || "Rajasthan",
      city: lead.city || "",
      billingAddress: lead.billingAddress || "",
      siteAddress: lead.siteAddress || "",
      ventureKey: lead.ventureKey || "GENERAL",
      officeKey: lead.officeKey || "hq-bhilwara",
      source: lead.source || "MANUAL",
      priority: lead.priority || "MEDIUM",
      estimatedValue: lead.estimatedValue ? String(lead.estimatedValue) : "",
      expectedCloseDate: lead.expectedCloseDate ? String(lead.expectedCloseDate).slice(0, 10) : "",
      nextFollowUpAt: lead.nextFollowUpAt ? String(lead.nextFollowUpAt).slice(0, 10) : "",
      assignedToId: lead.assignedToId || "",
      requirements: lead.requirements || "",
    });
    setSelectedLead(null);
    setShowForm(true);
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const url = editingLeadId ? `/api/crm/leads/${editingLeadId}` : "/api/crm/leads";
      const method = editingLeadId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          estimatedValue: Number(form.estimatedValue) || 0,
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message || (editingLeadId ? "Lead updated!" : "Lead created!"), type: "success" });
        setShowForm(false);
        resetLeadForm();
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to save lead", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while saving lead", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePatchLead = async (id: string, patch: Record<string, unknown>) => {
    try {
      let nextPatch = { ...patch };
      if (patch.stage === "LOST" && !patch.lostReason) {
        const reason = window.prompt("Optional: Why was this lead lost? (e.g. Budget, Competitor, Postponed)");
        if (reason !== null && reason.trim()) {
          nextPatch.lostReason = reason.trim();
        }
      }
      const res = await fetch(`/api/crm/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify(nextPatch),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (selectedLead?.id === id && json.lead) setSelectedLead(json.lead);
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to update lead", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while updating lead", type: "error" });
    }
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !fuSummary.trim()) return;
    const res = await fetch(`/api/crm/leads/${selectedLead.id}/followups`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({
        channel: fuChannel,
        summary: fuSummary.trim(),
        nextFollowUpAt: fuNextDate || null,
      }),
    });
    if (res.ok) {
      setFuSummary("");
      openLeadDetail(selectedLead);
      loadData();
    }
  };

  const handleImportSources = async () => {
    setImporting(true);
    setToast(null);
    try {
      const res = await fetch("/api/crm/import-sources", {
        method: "POST",
        credentials: "include",
        headers,
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Import failed", type: "error" });
      }
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!confirm("Delete this CRM lead permanently?")) return;
    const res = await fetch(`/api/crm/leads/${id}`, { method: "DELETE", credentials: "include", headers });
    if (res.ok) {
      if (selectedLead?.id === id) setSelectedLead(null);
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      loadData();
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} selected junk lead(s) permanently?`)) return;
    const res = await fetch("/api/crm/leads/bulk", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ ids: selectedIds }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message || "Deleted selected leads", type: "success" });
      setSelectedIds([]);
      loadData();
    } else {
      setToast({ message: json?.message || "Bulk delete failed", type: "error" });
    }
  };

  const handleConvertWon = async (leadId: string) => {
    if (!confirm("Mark deal WON and create a Client + WorkSphere Project with starter tasks?")) return;
    setConverting(true);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}/convert`, {
        method: "POST",
        credentials: "include",
        headers,
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message || "Converted to WorkSphere Project!", type: "success" });
        setSelectedLead(null);
        loadData();
      } else {
        setToast({ message: json?.message || "Conversion failed", type: "error" });
      }
    } finally {
      setConverting(false);
    }
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((ln) => ln.trim());
    if (lines.length < 2) {
      setToast({ message: "CSV must have header row and at least 1 lead row", type: "error" });
      return;
    }
    const parseLine = (line: string) => {
      const out: string[] = [];
      let cur = "";
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQ = !inQ;
          }
        } else if (ch === "," && !inQ) {
          out.push(cur.trim());
          cur = "";
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };
    const hdr = parseLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (keys: string[]) => hdr.findIndex((h) => keys.some((k) => h.includes(k)));
    const iName = idx(["name"]);
    const iPhone = idx(["phone", "mobile"]);
    const iEmail = idx(["email"]);
    const iCompany = idx(["company", "firm"]);
    const iCity = idx(["city"]);
    const iVenture = idx(["venture"]);
    const iVal = idx(["value", "amount"]);
    const iReq = idx(["req", "note", "detail"]);

    const parsed = lines.slice(1).map((ln) => {
      const cols = parseLine(ln);
      return {
        name: cols[iName >= 0 ? iName : 0] || "",
        phone: iPhone >= 0 ? cols[iPhone] || "" : "",
        email: iEmail >= 0 ? cols[iEmail] || "" : "",
        companyName: iCompany >= 0 ? cols[iCompany] || "" : "",
        city: iCity >= 0 ? cols[iCity] || "" : "",
        ventureKey: iVenture >= 0 ? cols[iVenture] || "HOLDING" : "HOLDING",
        estimatedValue: iVal >= 0 ? Number(cols[iVal]) || 0 : 0,
        requirements: iReq >= 0 ? cols[iReq] || "" : "",
      };
    }).filter((r) => r.name.trim());
    setCsvRows(parsed);
  };

  const handleImportCsvSubmit = async () => {
    if (csvRows.length === 0) return;
    setCsvBusy(true);
    try {
      const res = await fetch("/api/crm/leads/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ rows: csvRows }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        setShowCsvModal(false);
        setCsvRows([]);
        loadData();
      } else {
        setToast({ message: json?.message || "CSV import failed", type: "error" });
      }
    } finally {
      setCsvBusy(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    downloadExcelCsv(
      "crm-leads-sample.csv",
      ["Name", "Phone", "Email", "Company", "City", "Venture", "Value", "Requirements"],
      [
        ["Ramesh Verma", "9829012345", "ramesh@example.com", "Verma Builders", "Bhilwara", "HIPRO", "250000", "Terrace waterproofing 4500 sqft"],
        ["Ankit Jain", "9928011223", "ankit@snap.in", "Jain Traders", "Bhilwara", "SNAPTECH", "45000", "Website + Billing Software"],
      ]
    );
  };

  const handleExportCsv = () => {
    const cols = ["Code", "Name", "Company", "Phone", "Email", "Venture", "Source", "Stage", "Est Value", "Assignee", "Next Follow-up"];
    const rows = leads.map((l) => [
      l.leadCode,
      l.name,
      l.companyName,
      l.phone,
      l.email,
      l.ventureKey,
      l.source,
      l.stage,
      l.estimatedValue,
      l.assignedTo?.name || "Unassigned",
      l.nextFollowUpAt ? new Date(l.nextFollowUpAt).toLocaleDateString("en-IN") : "-",
    ]);
    downloadExcelCsv(`crm-leads-${new Date().toISOString().slice(0, 10)}.csv`, cols, rows);
  };

  const [showPrintCrm, setShowPrintCrm] = useState(false);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      {/* Header */}
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>{backLabel}</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">CRM Pipeline &amp; Leads</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Manage HiPRO, HBS, Snaptech &amp; FIB leads and follow-ups.</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData({ silent: true })}
            aria-label="Refresh CRM leads"
            className="w-10 h-10 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {isManager && (
            <>
              <button
                type="button"
                disabled={importing}
                onClick={handleImportSources}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{importing ? "Syncing..." : "Sync Leads"}</span>
              </button>
              <button
                type="button"
                onClick={() => { setCsvRows([]); setShowCsvModal(true); }}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Import</span>
              </button>
            </>
          )}
          <ExcelToolbar
            module="leads"
            canImport={isManager}
            portalMode={portalMode}
            onImported={() => void loadData()}
            onNotify={(message, type) => setToast({ message, type })}
          />
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={leads.length === 0}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintCrm(true)}
            disabled={leads.length === 0}
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!showForm) resetLeadForm();
              setShowForm(!showForm);
            }}
            className="flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
          >
            {showForm ? "Cancel" : <><Plus className="w-4 h-4 shrink-0" /> <span>New Lead</span></>}
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {/* Clickable KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "Total Leads", val: summary.total, onClick: () => { setStageFilter("ALL"); setFollowUpWindow("ALL"); }, tone: "bg-white border-slate-200 text-slate-900" },
          { label: "New Inquiries", val: summary.newCount, onClick: () => setStageFilter(stageFilter === "NEW" ? "ALL" : "NEW"), tone: "bg-sky-50/70 border-sky-200 text-sky-900" },
          { label: "Due Follow-Ups", val: summary.todayFollowUps, onClick: () => setFollowUpWindow(followUpWindow === "TODAY" ? "ALL" : "TODAY"), tone: "bg-amber-50/70 border-amber-200 text-amber-900" },
          { label: "Won Deals", val: summary.wonCount, onClick: () => setStageFilter(stageFilter === "WON" ? "ALL" : "WON"), tone: "bg-emerald-50/70 border-emerald-200 text-emerald-900" },
          { label: "Pipeline Value", val: `₹${summary.activePipelineValue.toLocaleString("en-IN")}`, onClick: () => setStageFilter("ALL"), tone: "bg-indigo-50/70 border-indigo-200 text-indigo-900" },
        ].map((k, kIdx) => (
          <button
            key={k.label}
            type="button"
            onClick={k.onClick}
            className={`rounded-2xl border p-3.5 text-left transition cursor-pointer hover:shadow-xs ${
              kIdx === 4 ? "col-span-2 sm:col-span-1 " : ""
            }${k.tone}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{k.label}</p>
            <p className="text-lg sm:text-xl font-black mt-0.5 truncate">{k.val}</p>
          </button>
        ))}
      </div>

      {/* New / Edit Lead Modal Popup */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateLead} className="rounded-3xl bg-white border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">{editingLeadId ? "Edit CRM Lead" : "Add New CRM Lead (B2B / B2C)"}</h3>
              <button type="button" onClick={() => { setShowForm(false); resetLeadForm(); }} className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Client Type (B2B / B2C)</label>
              <select value={form.leadType} onChange={(e) => setForm({ ...form, leadType: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                {CRM_LEAD_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Client / Lead Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Suresh Mehta" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Alt Phone</label>
              <input value={form.alternatePhone} onChange={(e) => setForm({ ...form, alternatePhone: e.target.value })} placeholder="Secondary phone" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@company.com" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Company / Firm</label>
              <input value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} placeholder="Company name" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Designation</label>
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Purchase Manager" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Bhilwara" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">State</label>
              <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">GSTIN (B2B)</label>
              <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} placeholder="08ABCDE1234F1Z5" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold uppercase" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">PAN</label>
              <input value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold uppercase" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Company / Venture</label>
              <select value={form.ventureKey} onChange={(e) => setForm({ ...form, ventureKey: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                {ventures.length === 0 ? <option value="GENERAL">General / HQ</option> : ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Office</label>
              <select value={form.officeKey} onChange={(e) => setForm({ ...form, officeKey: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                {offices.length === 0 ? <option value="hq-bhilwara">Head Office (Bhilwara)</option> : offices.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Source</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Est. Value (₹)</label>
              <input type="number" min="0" step="any" value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })} placeholder="50000" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Next Follow-Up</label>
              <input type="date" value={form.nextFollowUpAt} onChange={(e) => setForm({ ...form, nextFollowUpAt: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Expected Close Date</label>
              <input type="date" value={form.expectedCloseDate} onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
            </div>
            {isManager && (
              <div>
                <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Assign Staff</label>
                <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold">
                  <option value="">Assign to Me</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} placeholder="Billing address (optional)" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium" />
              <input value={form.siteAddress} onChange={(e) => setForm({ ...form, siteAddress: e.target.value })} placeholder="Site / Delivery address (optional)" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium" />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Requirements / Notes</label>
              <input value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} placeholder="Project scope, product interest, site location..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium" />
            </div>
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => { setShowForm(false); resetLeadForm(); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button disabled={submitting} type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
                {submitting ? "Saving..." : editingLeadId ? "Update Lead" : "Create Lead"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Bar + View Toggle */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col gap-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, GST..." className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none" />
          </div>
          <select value={leadTypeFilter} onChange={(e) => setLeadTypeFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Types (B2B/B2C)</option>
            {CRM_LEAD_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
          <select value={ventureFilter} onChange={(e) => setVentureFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Ventures</option>
            {ventures.map((v) => <option key={v.key} value={v.key}>{v.name}</option>)}
          </select>
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Stages</option>
            {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Sources</option>
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {isManager && (
            <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
              <option value="ALL">All Staff</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
            {(["ALL", "TODAY", "OVERDUE"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setFollowUpWindow(w)}
                className={`h-9 px-2.5 sm:px-3 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all ${
                  followUpWindow === w ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"
                }`}
              >
                {w === "ALL" ? "All Leads" : w === "TODAY" ? "Today" : "Overdue"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:inline-flex items-center rounded-2xl bg-slate-100 p-1">
            <button type="button" onClick={() => setViewMode("board")} className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap transition-all ${viewMode === "board" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}`}>
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" /> <span>Pipeline</span>
            </button>
            <button type="button" onClick={() => setViewMode("list")} className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap transition-all ${viewMode === "list" ? "bg-white text-indigo-700 shadow-xs" : "text-slate-600"}`}>
              <List className="w-3.5 h-3.5 shrink-0" /> <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pipeline / List View */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
      ) : viewMode === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STAGES.map((col) => {
            const colLeads = leads.filter((l) => l.stage === col.key);
            return (
              <div key={col.key} className={`min-w-[265px] w-[265px] shrink-0 rounded-3xl bg-slate-50/90 border border-slate-200 border-t-4 ${col.accent} p-3.5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-800 font-mono">{col.label}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold font-mono">{colLeads.length}</span>
                </div>
                {colLeads.length === 0 ? (
                  <p className="text-[11px] text-slate-400 text-center py-8">No leads</p>
                ) : (
                  <div className="space-y-2.5">
                    {colLeads.map((l) => (
                      <div key={l.id} className="rounded-2xl bg-white border border-slate-200/90 p-3 shadow-2xs space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-mono font-bold text-indigo-600">{l.leadCode}</span>
                          <div className="flex items-center gap-1">
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                              <Building2 className="w-2.5 h-2.5" /> {l.ventureKey}
                            </span>
                            {isManager && (
                              <button type="button" onClick={() => handleDeleteLead(l.id)} className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer" title="Delete junk lead">
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <button type="button" onClick={() => openLeadDetail(l)} className="text-left font-bold text-slate-900 hover:text-indigo-700 block w-full cursor-pointer truncate">
                          {l.name}
                        </button>
                        {(l.companyName || l.city) && (
                          <p className="text-[11px] text-slate-500 truncate">
                            {[l.companyName, l.city].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span className="font-bold text-emerald-700">₹{(l.estimatedValue || 0).toLocaleString("en-IN")}</span>
                          <span>{l.assignedTo?.name || "Unassigned"}</span>
                        </div>
                        <div className="flex items-center gap-1.5 pt-1">
                          {l.phone && (
                            <>
                              <a
                                href={`tel:${l.phone}`}
                                title={`Call ${l.phone}`}
                                className="inline-flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px]"
                              >
                                <Phone className="w-3 h-3" /> Call
                              </a>
                              <a
                                href={buildWhatsAppUrl(l.phone, `Hello ${l.name}, following up regarding your inquiry.`)}
                                target="_blank"
                                rel="noreferrer"
                                title="WhatsApp"
                                className="inline-flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px]"
                              >
                                <MessageCircle className="w-3 h-3" /> WA
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openLeadDetail(l)}
                            className="inline-flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px] cursor-pointer"
                          >
                            <Eye className="w-3 h-3" /> View
                          </button>
                        </div>
                        <select
                          value={l.stage}
                          onChange={(e) => handlePatchLead(l.id, { stage: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold font-mono"
                        >
                          {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
          {isManager && selectedIds.length > 0 && (
            <div className="bg-red-950 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">{selectedIds.length} lead(s) selected</span>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleBulkDelete} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 font-bold cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5 shrink-0" /> Delete Selected
                </button>
                <button type="button" onClick={() => setSelectedIds([])} className="px-3 py-1.5 rounded-xl bg-white/10 font-semibold cursor-pointer">
                  Clear
                </button>
              </div>
            </div>
          )}
          {leads.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">No leads match these filters.</div>
          ) : (
            <>
              {/* Mobile JustDial-Style App Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {leads.map((l) => (
                  <div key={`m-${l.id}`} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => openLeadDetail(l)} className="text-left min-w-0 flex-1 cursor-pointer">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="text-[10px] font-mono font-bold text-indigo-600">{l.leadCode}</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold uppercase">{l.ventureKey}</span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-black">
                            ₹{(l.estimatedValue || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <p className="text-sm font-black text-slate-900 truncate">{l.name}</p>
                        {(l.companyName || l.city) && (
                          <p className="text-[11px] text-slate-500 truncate">{[l.companyName, l.city].filter(Boolean).join(" · ")}</p>
                        )}
                      </button>
                      {isManager && (
                        <button type="button" onClick={() => handleDeleteLead(l.id)} aria-label="Delete lead" className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-50 text-red-600 shrink-0 cursor-pointer">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {l.requirements && (
                      <p className="text-[11px] text-slate-600 line-clamp-2 bg-slate-50 rounded-xl px-3 py-2">{l.requirements}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      {l.phone && (
                        <>
                          <a href={`tel:${l.phone}`} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-blue-600 text-white font-bold text-xs whitespace-nowrap">
                            <Phone className="w-3.5 h-3.5 shrink-0" /> Call
                          </a>
                          <a href={buildWhatsAppUrl(l.phone, `Hello ${l.name}, following up regarding your inquiry.`)} target="_blank" rel="noreferrer" className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-emerald-600 text-white font-bold text-xs whitespace-nowrap">
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" /> WhatsApp
                          </a>
                        </>
                      )}
                      <button type="button" onClick={() => openLeadDetail(l)} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs flex-1 cursor-pointer whitespace-nowrap">
                        <Eye className="w-3.5 h-3.5 shrink-0" /> Details ({l._count?.followUps ?? 0})
                      </button>
                    </div>
                    <select value={l.stage} onChange={(e) => handlePatchLead(l.id, { stage: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs font-bold font-mono">
                      {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase font-mono">
                    {isManager && (
                      <th className="pl-5 pr-2 py-3.5 w-8">
                        <input
                          type="checkbox"
                          checked={leads.length > 0 && selectedIds.length === leads.length}
                          onChange={() => setSelectedIds(selectedIds.length === leads.length ? [] : leads.map((x) => x.id))}
                          className="rounded border-slate-300 cursor-pointer"
                        />
                      </th>
                    )}
                    <th className="px-5 py-3.5 font-bold">Lead &amp; Contact</th>
                    <th className="px-5 py-3.5 font-bold">Venture &amp; Source</th>
                    <th className="px-5 py-3.5 font-bold">Stage</th>
                    <th className="px-5 py-3.5 font-bold">Value</th>
                    <th className="px-5 py-3.5 font-bold">Follow-Up</th>
                    <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leads.map((l) => (
                    <tr key={l.id} className={`hover:bg-slate-50/60 ${selectedIds.includes(l.id) ? "bg-red-50/30" : ""}`}>
                      {isManager && (
                        <td className="pl-5 pr-2 py-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(l.id)}
                            onChange={() => setSelectedIds((prev) => prev.includes(l.id) ? prev.filter((x) => x !== l.id) : [...prev, l.id])}
                            className="rounded border-slate-300 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-5 py-4">
                        <button type="button" onClick={() => openLeadDetail(l)} className="text-left font-bold text-slate-900 hover:text-indigo-700 cursor-pointer">
                          {l.name}
                        </button>
                        <p className="text-[10px] font-mono text-indigo-600">{l.leadCode} {l.companyName ? `· ${l.companyName}` : ""}</p>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                          {l.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {l.phone}</span>}
                          {l.email && <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {l.email}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">{l.ventureKey}</span>
                        <p className="text-[10px] text-slate-400 font-mono mt-1">{l.source}</p>
                      </td>
                      <td className="px-5 py-4">
                        <select value={l.stage} onChange={(e) => handlePatchLead(l.id, { stage: e.target.value })} className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold font-mono">
                          {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                      </td>
                      <td className="px-5 py-4 font-bold text-emerald-700">₹{(l.estimatedValue || 0).toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4 font-mono text-[11px] text-slate-600">
                        {l.nextFollowUpAt ? (
                          <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(l.nextFollowUpAt).toLocaleDateString("en-IN")}</span>
                        ) : "-"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {l.phone && (
                            <>
                              <a href={`tel:${l.phone}`} title={`Call ${l.phone}`} className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700">
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                              <a href={buildWhatsAppUrl(l.phone, `Hello ${l.name}, following up regarding your inquiry.`)} target="_blank" rel="noreferrer" title="WhatsApp" className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700">
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            </>
                          )}
                          <button type="button" onClick={() => openLeadDetail(l)} className="px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] cursor-pointer">
                            Open ({l._count?.followUps ?? 0})
                          </button>
                          {isManager && (
                            <button type="button" onClick={() => handleDeleteLead(l.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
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
      )}

      {/* Lead Detail & Follow-Up Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-5 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-start justify-between gap-2 min-w-0 flex-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-mono font-bold text-indigo-600">{selectedLead.leadCode} · {selectedLead.ventureKey} · {getLeadTypeLabel(selectedLead.leadType)}</p>
                  <h2 className="text-lg font-black text-slate-900 mt-0.5 break-words">{selectedLead.name}</h2>
                  <p className="text-slate-500 break-words">{[selectedLead.companyName, selectedLead.designation, selectedLead.phone, selectedLead.email].filter(Boolean).join(" · ")}</p>
                  {selectedLead.gstin && (
                    <p className="text-[10px] font-mono text-slate-600 mt-0.5">GSTIN: {selectedLead.gstin}{selectedLead.state ? ` · ${selectedLead.state}` : ""}</p>
                  )}
                  {selectedLead.phone && (
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <a href={`tel:${selectedLead.phone}`} className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs">
                        <Phone className="w-3.5 h-3.5 shrink-0" /> Call
                      </a>
                      <a href={buildWhatsAppUrl(selectedLead.phone, `Hello ${selectedLead.name}, following up regarding your inquiry.`)} target="_blank" rel="noreferrer" className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs">
                        WhatsApp
                      </a>
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => setSelectedLead(null)} aria-label="Close lead detail" className="sm:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 cursor-pointer shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditLead(selectedLead)}
                  className="h-10 sm:h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
                </button>
                <Link
                  href={`${portalMode === "admin" ? "/admin/work/quotations" : "/staff/quotations"}?leadId=${selectedLead.id}`}
                  className="h-10 sm:h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" /> Quote
                </Link>
                {isManager && !selectedLead.convertedProjectId && (
                  <button
                    type="button"
                    disabled={converting}
                    onClick={() => handleConvertWon(selectedLead.id)}
                    className="h-10 sm:h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Rocket className="w-3.5 h-3.5 shrink-0" /> {converting ? "Converting..." : "Mark WON → Project"}
                  </button>
                )}
                {isManager && (
                  <button
                    type="button"
                    onClick={() => handleDeleteLead(selectedLead.id)}
                    className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                    title="Delete lead"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button type="button" onClick={() => setSelectedLead(null)} aria-label="Close lead detail" className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {selectedLead.requirements && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-slate-700">
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Requirements</p>
                <p>{selectedLead.requirements}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Stage</label>
                <select value={selectedLead.stage} onChange={(e) => handlePatchLead(selectedLead.id, { stage: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs">
                  {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>
              {isManager && (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assignee</label>
                  <select value={selectedLead.assignedToId || ""} onChange={(e) => handlePatchLead(selectedLead.id, { assignedToId: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs">
                    <option value="">Unassigned</option>
                    {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Est. Value (₹)</label>
                <input
                  type="number"
                  defaultValue={selectedLead.estimatedValue}
                  onBlur={(e) => handlePatchLead(selectedLead.id, { estimatedValue: Number(e.target.value) || 0 })}
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                />
              </div>
            </div>

            {/* Follow-up Logger */}
            <form onSubmit={handleAddFollowUp} className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3">
              <p className="font-black text-slate-800 flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5 text-indigo-600" /> Log Follow-Up / Call Note</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select value={fuChannel} onChange={(e) => setFuChannel(e.target.value)} className="min-h-[44px] sm:min-h-0 bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="CALL">Phone Call</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="MEETING">In-Office Meeting</option>
                  <option value="SITE_VISIT">Site Visit</option>
                  <option value="EMAIL">Email</option>
                  <option value="NOTE">Internal Note</option>
                </select>
                <input type="date" value={fuNextDate} onChange={(e) => setFuNextDate(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold" title="Next Follow-Up Date" />
              </div>
              <div className="flex gap-2">
                <input required value={fuSummary} onChange={(e) => setFuSummary(e.target.value)} placeholder="Discussion summary & next action..." className="flex-1 min-w-0 bg-white border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" />
                <button type="submit" className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer shrink-0">
                  <Send className="w-3.5 h-3.5 shrink-0" /> <span>Log</span>
                </button>
              </div>
            </form>

            {/* Follow-up History */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Follow-Up Timeline ({followUps.length})</p>
              {followUps.length === 0 ? (
                <p className="text-slate-400 py-3">No follow-ups logged yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {followUps.map((f) => (
                    <div key={f.id} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                        <span className="font-bold text-indigo-700">{f.channel} · {f.author?.name}</span>
                        <span>{new Date(f.createdAt).toLocaleString("en-IN")}</span>
                      </div>
                      <p className="text-slate-800 mt-1">{f.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 min-w-0">Import Leads from CSV</h3>
              <button type="button" onClick={() => setShowCsvModal(false)} className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 cursor-pointer flex items-center justify-center shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600">
              Upload a `.csv` file with columns: <code className="break-words">Name, Phone, Email, Company, City, Venture, Value, Requirements</code>.
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <input type="file" accept=".csv,text/csv" onChange={handleCsvFileChange} className="w-full min-w-0 text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-bold" />
              <button type="button" onClick={handleDownloadSampleCsv} className="px-3 py-2 sm:py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer shrink-0">
                Sample CSV
              </button>
            </div>
            {csvRows.length > 0 && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-900 font-bold">
                Ready to import {csvRows.length} lead(s). First: {csvRows[0].name} ({csvRows[0].ventureKey})
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCsvModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="button" disabled={csvBusy || csvRows.length === 0} onClick={handleImportCsvSubmit} className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer disabled:opacity-50">
                {csvBusy ? "Importing..." : `Import ${csvRows.length} Leads`}
              </button>
            </div>
          </div>
        </div>
      )}

      <PrintableReportSheet
        isOpen={showPrintCrm}
        onClose={() => setShowPrintCrm(false)}
        title="CRM Pipeline & Leads Register"
        subtitle="Sales Leads, Follow-ups & Revenue Pipeline Across Ventures"
        ventureName="Unified CRM"
        kpis={[
          { label: "Total Leads", value: leads.length, tone: "indigo" },
          { label: "Won Deals", value: leads.filter((l) => l.stage === "WON").length, tone: "emerald" },
          { label: "Pipeline Value", value: `₹${leads.reduce((s, l) => s + (Number(l.estimatedValue) || 0), 0).toLocaleString("en-IN")}`, tone: "slate" },
        ]}
        columns={[
          { key: "code", label: "Code" },
          { key: "name", label: "Client / Contact" },
          { key: "venture", label: "Venture" },
          { key: "stage", label: "Stage" },
          { key: "value", label: "Est. Value", align: "right" },
          { key: "assignee", label: "Assignee" },
        ]}
        rows={leads.map((l) => ({
          code: l.leadCode,
          name: `${l.name}${l.companyName ? ` (${l.companyName})` : ""}${l.phone ? ` · ${l.phone}` : ""}`,
          venture: l.ventureKey,
          stage: l.stage,
          value: `₹${Number(l.estimatedValue || 0).toLocaleString("en-IN")}`,
          assignee: l.assignedTo?.name || "Unassigned",
        }))}
        onDownloadCsv={handleExportCsv}
      />
    </div>
  );
}
