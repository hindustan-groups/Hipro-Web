"use client";

import { useEffect, useState, useCallback } from "react";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import Link from "next/link";
import {
  HelpCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  Building2,
  Clock,
  Filter,
  Trash2,
  ArrowLeft,
} from "lucide-react";

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  IN_PROGRESS: "bg-indigo-50 text-indigo-800 border-indigo-200",
  FULFILLED: "bg-purple-50 text-purple-800 border-purple-200",
  CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
};

export default function AdminWorkRequestsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [kpiCounts, setKpiCounts] = useState<Record<string, number>>({});
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [ventures, setVentures] = useState<{ key: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [ventureFilter, setVentureFilter] = useState("all");
  const [highlightedReqId, setHighlightedReqId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/work/colleagues", { credentials: "include" }).then((r) => r.json()).catch(() => null),
      fetch("/api/work/org-config", { credentials: "include" }).then((r) => r.json()).catch(() => null),
    ]).then(([colJson, orgJson]) => {
      if (colJson?.success) setColleagues(colJson.colleagues || []);
      if (orgJson?.success && Array.isArray(orgJson.ventures)) {
        setVentures(
          orgJson.ventures
            .filter((v: any) => v.enabled !== false)
            .map((v: any) => ({ key: v.code || v.id, name: v.name }))
        );
      }
    });
  }, []);

  const loadRequirements = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (ventureFilter !== "all") params.set("ventureKey", ventureFilter);

      const [res, allRes] = await Promise.all([
        fetch(`/api/work/requirements?${params.toString()}`, {
          credentials: "include",
          cache: "no-store",
        }),
        statusFilter !== "ALL"
          ? fetch(
              `/api/work/requirements${ventureFilter !== "all" ? `?ventureKey=${encodeURIComponent(ventureFilter)}` : ""}`,
              { credentials: "include", cache: "no-store" }
            )
          : Promise.resolve(null),
      ]);
      const json = await res.json();
      if (json?.success) {
        const list = json.requirements || [];
        setItems(list);
        const sourceList = allRes ? (await allRes.json())?.requirements || list : list;
        const counts: Record<string, number> = { ALL: sourceList.length };
        for (const row of sourceList) {
          counts[row.status] = (counts[row.status] || 0) + 1;
        }
        setKpiCounts(counts);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, ventureFilter]);

  useEffect(() => {
    loadRequirements();
  }, [loadRequirements]);

  useEffect(() => {
    const syncParam = (href?: string) => {
      const rId = getSearchParamsFromHrefOrWindow(href).get("reqId");
      if (rId) setHighlightedReqId(rId);
    };
    syncParam();
    const onNotifNav = (e: Event) => {
      syncParam((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, []);

  useEffect(() => {
    if (!loading && highlightedReqId) {
      document.getElementById(`req-${highlightedReqId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, highlightedReqId, items.length]);

  const updateRequirement = async (id: string, status: string, extra?: { note?: string; targetUserId?: string }) => {
    const res = await fetch(`/api/work/requirements/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status, ...(extra || {}) }),
    });
    if (res.ok) loadRequirements();
  };

  const deleteRequirement = async (id: string, reqNumber: string) => {
    if (!confirm(`Delete requirement ${reqNumber} permanently?`)) return;
    const res = await fetch(`/api/work/requirements/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) loadRequirements();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">Staff Requirements &amp; Help Requests</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitor every employee requirement across firms — assign owners, mark fulfilled, and verify closure.
            </p>
          </div>
        </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: "New Requested", status: "REQUESTED", tone: "bg-amber-50 border-amber-200 text-amber-900" },
          { label: "In Progress", status: "IN_PROGRESS", tone: "bg-indigo-50 border-indigo-200 text-indigo-900" },
          { label: "Awaiting Confirm", status: "FULFILLED", tone: "bg-purple-50 border-purple-200 text-purple-900" },
          { label: "Confirmed Done", status: "CONFIRMED", tone: "bg-emerald-50 border-emerald-200 text-emerald-900" },
          { label: "All Requests", status: "ALL", tone: "bg-slate-50 border-slate-200 text-slate-900" },
        ].map((k) => (
          <button
            key={k.status}
            type="button"
            onClick={() => setStatusFilter(k.status)}
            className={`rounded-2xl border p-3.5 text-left cursor-pointer transition ${k.tone} ${
              statusFilter === k.status ? "ring-2 ring-violet-500 shadow-xs" : ""
            }`}
          >
            <p className="text-[10px] font-bold uppercase font-mono opacity-80">{k.label}</p>
            <p className="text-xl font-black mt-0.5">
              {kpiCounts[k.status] ?? (k.status === "ALL" ? items.length : 0)}
            </p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
          <Filter className="w-3.5 h-3.5 text-violet-600" /> Filters:
        </span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="REQUESTED">REQUESTED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="FULFILLED">FULFILLED (Pending Staff Confirm)</option>
          <option value="CONFIRMED">CONFIRMED (Closed)</option>
          <option value="REJECTED">REJECTED</option>
        </select>

        <select
          value={ventureFilter}
          onChange={(e) => setVentureFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
        >
          <option value="all">All Companies / Ventures</option>
          <option value="general">General / Holding</option>
          {ventures.map((v) => (
            <option key={v.key} value={v.key.toLowerCase()}>{v.name}</option>
          ))}
        </select>
      </div>

      {/* List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
            <Loader2 className="w-6 h-6 animate-spin text-violet-600 mx-auto" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No requirements match these filters.
          </div>
        ) : (
          items.map((r) => (
            <div
              key={r.id}
              id={`req-${r.id}`}
              className={`rounded-3xl bg-white border p-5 space-y-3 shadow-2xs transition-all ${
                highlightedReqId === r.id ? "border-violet-500 ring-2 ring-violet-300 shadow-md" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black font-mono">
                      {r.reqNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                      {r.category}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">
                      <Building2 className="w-3 h-3" /> {r.ventureKey}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-mono font-bold">
                      {r.priority}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900">{r.title}</h3>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{r.description}</p>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-black font-mono border shrink-0 ${
                    STATUS_BADGE[r.status] || "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {r.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Requested by: <strong className="text-slate-900">{r.requester?.name}</strong>
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <span>Assigned To:</span>
                    <select
                      value={r.targetUserId || ""}
                      onChange={(e) =>
                        updateRequirement(r.id, r.status === "REQUESTED" ? "APPROVED" : r.status, {
                          targetUserId: e.target.value,
                        })
                      }
                      className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value="">Admin / Operations Pool</option>
                      {colleagues.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.department || c.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  {r.neededBy && (
                    <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                      <Clock className="w-3 h-3" /> {new Date(r.neededBy).toLocaleDateString("en-IN")}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {r.status === "REQUESTED" && (
                    <button
                      type="button"
                      onClick={() => updateRequirement(r.id, "APPROVED")}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {["REQUESTED", "APPROVED"].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => updateRequirement(r.id, "IN_PROGRESS")}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Mark In Progress
                    </button>
                  )}
                  {["REQUESTED", "APPROVED", "IN_PROGRESS"].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => updateRequirement(r.id, "FULFILLED", { note: "Fulfilled by Admin/Team" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Fulfilled
                    </button>
                  )}
                  {r.status === "FULFILLED" && (
                    <button
                      type="button"
                      onClick={() => updateRequirement(r.id, "CONFIRMED", { note: "Closed by Admin" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Force Close ✓
                    </button>
                  )}
                  {!["CONFIRMED", "REJECTED"].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => updateRequirement(r.id, "REJECTED", { note: "Rejected by Admin" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteRequirement(r.id, r.reqNumber)}
                    title="Delete Requirement"
                    className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
