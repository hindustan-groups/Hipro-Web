"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import {
  HelpCircle,
  Plus,
  Loader2,
  CheckCircle2,
  RotateCcw,
  Building2,
  Clock,
  X,
  Send,
  Trash2,
  MessageSquare,
  Users,
} from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

const CATEGORIES = [
  { value: "MATERIAL", label: "Material / Stock" },
  { value: "IT_DEV", label: "IT / Dev Support" },
  { value: "DESIGN_MKT", label: "Design / Marketing" },
  { value: "PURCHASE", label: "Purchase / Vendor" },
  { value: "SITE_HELP", label: "Site / Field Help" },
  { value: "ADMIN_APPROVAL", label: "Admin Approval" },
  { value: "COLLEAGUE_HELP", label: "Colleague Help" },
];

const STATUS_BADGE: Record<string, string> = {
  REQUESTED: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  IN_PROGRESS: "bg-indigo-50 text-indigo-800 border-indigo-200",
  FULFILLED: "bg-purple-50 text-purple-800 border-purple-200",
  CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
};

export default function StaffRequestsPage() {
  const [scope, setScope] = useState<"mine" | "incoming">(() =>
    getSearchParamsFromHrefOrWindow().get("scope") === "incoming" ? "incoming" : "mine"
  );
  const [highlightedReqId, setHighlightedReqId] = useState<string | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [ventures, setVentures] = useState<{ key: string; name: string }[]>([]);

  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "COLLEAGUE_HELP",
    ventureKey: "general",
    priority: "MEDIUM",
    neededBy: "",
    targetUserId: "",
  });

  useEffect(() => {
    Promise.all([
      fetchCachedJson("/api/work/colleagues", { headers: STAFF_HEADERS, ttlMs: 60000 }),
      fetchCachedJson("/api/work/org-config", { headers: STAFF_HEADERS, ttlMs: 60000 }),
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
      const res = await fetch(`/api/work/requirements?scope=${scope}`, {
        credentials: "include",
        cache: "no-store",
        headers: STAFF_HEADERS,
      });
      const json = await res.json();
      if (json?.success) setItems(json.requirements || []);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    loadRequirements();
  }, [loadRequirements]);

  useEffect(() => {
    const syncParam = (href?: string) => {
      const sp = getSearchParamsFromHrefOrWindow(href);
      const qScope = sp.get("scope");
      const rId = sp.get("reqId");
      if (qScope === "incoming" || qScope === "mine") setScope(qScope);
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/work/requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || "Failed to submit requirement");
        return;
      }
      setShowCreate(false);
      setForm({
        title: "",
        description: "",
        category: "COLLEAGUE_HELP",
        ventureKey: "general",
        priority: "MEDIUM",
        neededBy: "",
        targetUserId: "",
      });
      setScope("mine");
      loadRequirements();
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: string, status: string, note?: string) => {
    const res = await fetch(`/api/work/requirements/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
      credentials: "include",
      body: JSON.stringify({ status, note }),
    });
    if (res.ok) loadRequirements();
  };

  const deleteRequirement = async (id: string, reqNumber: string) => {
    if (!confirm(`Delete requirement ${reqNumber}?`)) return;
    const res = await fetch(`/api/work/requirements/${id}`, {
      method: "DELETE",
      headers: STAFF_HEADERS,
      credentials: "include",
    });
    if (res.ok) loadRequirements();
  };

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentsByReq, setCommentsByReq] = useState<Record<string, any[]>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);
  const [postingCommentId, setPostingCommentId] = useState<string | null>(null);

  const toggleComments = async (reqId: string) => {
    if (openCommentsId === reqId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(reqId);
    setLoadingCommentsId(reqId);
    try {
      const res = await fetch(`/api/work/requirements/${reqId}/comments`, {
        credentials: "include",
        cache: "no-store",
        headers: STAFF_HEADERS,
      });
      const json = await res.json();
      if (json?.success) {
        setCommentsByReq((prev) => ({ ...prev, [reqId]: json.comments || [] }));
      }
    } finally {
      setLoadingCommentsId(null);
    }
  };

  const submitComment = async (reqId: string) => {
    const text = (commentDrafts[reqId] || "").trim();
    if (!text) return;
    setPostingCommentId(reqId);
    try {
      const res = await fetch(`/api/work/requirements/${reqId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({ text }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.comment) {
        setCommentDrafts((prev) => ({ ...prev, [reqId]: "" }));
        setCommentsByReq((prev) => ({
          ...prev,
          [reqId]: [...(prev[reqId] || []), json.comment],
        }));
      }
    } finally {
      setPostingCommentId(null);
    }
  };

  const pendingConfirmationCount = items.filter((r) => r.status === "FULFILLED").length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Requirements &amp; Help</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
              Raise material, IT, purchase or team support requests.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            href="/staff/team"
            className="h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-bold whitespace-nowrap"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Team Chat</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex-1 sm:flex-initial h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Raise Requirement</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setScope("mine")}
          className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
            scope === "mine"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span className="truncate">My Requirements</span>
          {scope === "mine" && pendingConfirmationCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-purple-600 text-white text-[10px] shrink-0">
              {pendingConfirmationCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setScope("incoming")}
          className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center ${
            scope === "incoming"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span className="truncate">Assigned to Me</span>
        </button>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
            <Loader2 className="w-6 h-6 animate-spin text-violet-600 mx-auto" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            {scope === "mine"
              ? "You haven't raised any requirements yet."
              : "No colleague requirements are currently assigned to you."}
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
                      {CATEGORIES.find((c) => c.value === r.category)?.label || r.category}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">
                      <Building2 className="w-3 h-3 shrink-0" /> {r.ventureKey}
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    From: <strong className="text-slate-800">{r.requester?.name}</strong>
                  </span>
                  <span>
                    To: <strong className="text-slate-800">{r.targetUser?.name || "Admin / Operations"}</strong>
                  </span>
                  {r.neededBy && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3 shrink-0" /> Need by {new Date(r.neededBy).toLocaleDateString("en-IN")}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {scope === "mine" && r.status === "FULFILLED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateStatus(r.id, "CONFIRMED", "Confirmed received & fulfilled")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Confirm Fulfilled ✓
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(r.id, "REOPEN", "Requirement not yet fulfilled")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" /> Not Done Yet
                      </button>
                    </>
                  )}

                  {scope === "incoming" && ["REQUESTED", "APPROVED", "IN_PROGRESS"].includes(r.status) && (
                    <>
                      {r.status !== "IN_PROGRESS" && (
                        <button
                          type="button"
                          onClick={() => updateStatus(r.id, "IN_PROGRESS")}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer"
                        >
                          Start Working
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateStatus(r.id, "FULFILLED", "Marked fulfilled by colleague")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Mark Fulfilled
                      </button>
                    </>
                  )}
                  {scope === "mine" && ["REQUESTED", "REJECTED"].includes(r.status) && (
                    <button
                      type="button"
                      onClick={() => deleteRequirement(r.id, r.reqNumber)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 text-[11px] font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" /> Delete
                    </button>
                  )}
                </div>
              </div>

              {r.fulfillmentNote && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-700">
                  <strong>Note:</strong> {r.fulfillmentNote}
                </div>
              )}

              {/* 2-Way Replies Thread */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void toggleComments(r.id)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>
                    {openCommentsId === r.id
                      ? "Hide Replies"
                      : `Replies (${commentsByReq[r.id]?.length ?? r._count?.comments ?? 0})`}
                  </span>
                </button>

                {openCommentsId === r.id && (
                  <div className="mt-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
                    {loadingCommentsId === r.id ? (
                      <p className="text-[11px] text-slate-400">Loading replies...</p>
                    ) : (commentsByReq[r.id] || []).length === 0 ? (
                      <p className="text-[11px] text-slate-400">No replies yet. Add a quick update or question below.</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {(commentsByReq[r.id] || []).map((cm: any) => (
                          <div key={cm.id} className="bg-white rounded-xl border border-slate-200/70 px-3 py-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-black text-slate-900">{cm.user?.name || "Team Member"}</span>
                              <span className="text-[10px] font-mono text-slate-400">
                                {new Date(cm.createdAt).toLocaleTimeString("en-IN", {
                                  timeZone: "Asia/Kolkata",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  hour12: true,
                                })}
                              </span>
                            </div>
                            <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">{cm.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        value={commentDrafts[r.id] || ""}
                        onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        placeholder="Write a reply..."
                        className="flex-1 h-9 bg-white border border-slate-200 rounded-xl px-3 text-[11px] outline-none"
                      />
                      <button
                        type="button"
                        disabled={postingCommentId === r.id || !(commentDrafts[r.id] || "").trim()}
                        onClick={() => void submitComment(r.id)}
                        className="h-9 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" /> Reply
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-base font-black text-slate-900">Raise Internal Requirement</h2>
                <p className="text-[11px] text-slate-500">
                  Tracked by Admin &amp; stays open until you confirm it is fulfilled.
                </p>
              </div>
              <button type="button" onClick={() => setShowCreate(false)} aria-label="Close modal" className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                {error}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Firm / Venture</label>
                  <select
                    value={form.ventureKey}
                    onChange={(e) => setForm({ ...form, ventureKey: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  >
                    <option value="general">General / Holding</option>
                    {ventures.map((v) => (
                      <option key={v.key} value={v.key}>{v.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Request From (Colleague or Admin)</label>
                <select
                  value={form.targetUserId}
                  onChange={(e) => setForm({ ...form, targetUserId: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                >
                  <option value="">Admin / Operations Pool (Default)</option>
                  {colleagues.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.employeeCode || c.role}) · {c.department || "General"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Requirement Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Need 20 bags waterproofing chemical or Laptop charger"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Details / Quantity / Urgency *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Kya chahiye, kitna chahiye, kis site/kaam ke liye..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Needed By</label>
                  <input
                    type="date"
                    value={form.neededBy}
                    onChange={(e) => setForm({ ...form, neededBy: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <Send className="w-3.5 h-3.5 shrink-0" />}
                <span>{submitting ? "Submitting..." : "Submit Requirement"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
