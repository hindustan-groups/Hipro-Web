"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Megaphone, Plus, Trash2, Loader2 } from "lucide-react";

export default function AdminWorkNoticesPage() {
  const [notices, setNotices] = useState<any[]>([]);
  const [ventures, setVentures] = useState<Array<{ id: string; name: string }>>([]);
  const [branches, setBranches] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    message: "",
    priority: "NORMAL",
    ventureCode: "ALL",
    officeId: "ALL",
    expiresAt: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, oRes] = await Promise.all([
        fetch("/api/work/notices", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store" }),
      ]);
      const nJson = await nRes.json();
      const oJson = await oRes.json();
      if (nJson?.success) setNotices(nJson.notices || []);
      if (oJson?.success) {
        setVentures(oJson.ventures || []);
        setBranches(oJson.officeBranches || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setForm({ title: "", message: "", priority: "NORMAL", ventureCode: "ALL", officeId: "ALL", expiresAt: "" });
        setToast(json.message || "Notice published!");
        loadData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id: string, currentActive: boolean) => {
    await fetch(`/api/work/notices/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !currentActive }),
    });
    loadData();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this notice?")) return;
    await fetch(`/api/work/notices/${id}`, { method: "DELETE", credentials: "include" });
    loadData();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Company Notice Board</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Post announcements across staff, companies &amp; branches.</p>
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      <form onSubmit={handleCreate} className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4 text-xs shadow-sm">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">Publish New Notice</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Notice Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Monthly Townhall / Site Safety Rule" className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Priority</label>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs">
              <option value="NORMAL">NORMAL</option>
              <option value="IMPORTANT">IMPORTANT</option>
              <option value="URGENT">URGENT</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Expires On (Optional)</label>
            <input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Target Company / Venture</label>
            <select value={form.ventureCode} onChange={(e) => setForm({ ...form, ventureCode: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              <option value="ALL">All Companies</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Target Office Branch</label>
            <select value={form.officeId} onChange={(e) => setForm({ ...form, officeId: e.target.value })} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
              <option value="ALL">All Offices</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Notice Message *</label>
            <textarea required rows={2} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Write clear instructions or announcement..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-medium text-base sm:text-xs" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={submitting} className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer whitespace-nowrap">
            <Plus className="w-3.5 h-3.5" /> {submitting ? "Publishing..." : "Publish Notice"}
          </button>
        </div>
      </form>

      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono border-b border-slate-100 pb-3">
          Published Notices ({notices.length})
        </h2>
        {loading ? (
          <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-amber-500 mx-auto" /></div>
        ) : notices.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No notices published yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {notices.map((n) => (
              <div key={n.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-black ${
                      n.priority === "URGENT"
                        ? "bg-red-100 text-red-800"
                        : n.priority === "IMPORTANT"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-700"
                    }`}>
                      {n.priority}
                    </span>
                    <h3 className="font-black text-slate-900">{n.title}</h3>
                    <span className="text-[10px] font-mono text-slate-500">
                      [{n.ventureCode}] · [{n.officeId}]
                    </span>
                  </div>
                  <p className="text-slate-600">{n.message}</p>
                  <p className="text-[10px] font-mono text-slate-400">
                    By {n.createdBy?.name || "Admin"} · {new Date(n.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(n.id, n.isActive)}
                    className={`h-9 px-3 rounded-xl font-bold font-mono text-[10px] cursor-pointer whitespace-nowrap ${
                      n.isActive ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {n.isActive ? "ON (Active)" : "OFF (Paused)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    aria-label="Delete notice"
                    className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
