"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Trash2, Users, Mail, Send } from "lucide-react";

interface Subscriber {
  id: string;
  email: string;
  active: boolean;
  createdAt: string;
}

export default function AdminNewsletter() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState("");
  const [search, setSearch]           = useState("");

  const fetchSubscribers = async () => {
    setLoading(true);
    setError("");
    try {
      const res  = await fetch("/api/newsletter");
      const json = await res.json();
      if (json.success) setSubscribers(json.data.subscribers ?? []);
      else setError(json.error || "Failed to load subscribers");
    } catch {
      setError("Network error — could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSubscribers(); }, []);

  const unsubscribe = async (email: string) => {
    if (!confirm(`Unsubscribe ${email}?`)) return;
    try {
      await fetch("/api/newsletter", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      fetchSubscribers();
    } catch { /* silent */ }
  };

  const filtered = subscribers.filter((s) =>
    s.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-none-none p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-none-none bg-gradient-to-br from-construction-navy to-blue-700 flex items-center justify-center shadow-sm">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">{subscribers.length}</div>
            <div className="text-slate-500 text-sm font-medium">Total Subscribers</div>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-none-none p-5 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-none-none bg-gradient-to-br from-construction-red to-red-700 flex items-center justify-center shadow-sm">
            <Mail className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900">
              {subscribers.filter((s) => {
                const d = new Date(s.createdAt);
                const now = new Date();
                return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
              }).length}
            </div>
            <div className="text-slate-500 text-sm font-medium">This Month</div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Search email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-white border border-slate-200 text-slate-900 placeholder-slate-400 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-construction-navy/20 focus:border-construction-navy w-full sm:w-64 shadow-sm transition-all"
        />
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <a
            href="/admin/automail/compose?brand=hipro&template=newsletter_digest"
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-bold transition-all shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Broadcast Newsletter via AutoMail</span>
          </a>
          <button
            onClick={fetchSubscribers}
            disabled={loading}
            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-600 px-3 py-2 rounded-none-none text-xs font-medium disabled:opacity-50 hover:bg-slate-50 hover:text-slate-900 transition-colors shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-none-none bg-red-50 border border-red-100 text-red-600 text-sm">{error}</div>
      )}

      {/* Table / Mobile Cards */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {/* Mobile App Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-400">Loading subscribers...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {search ? "No subscribers match your search" : "No subscribers yet"}
            </div>
          ) : (
            filtered.map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{s.email}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {new Date(s.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })} · Active
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => unsubscribe(s.email)}
                  className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  title="Unsubscribe"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3.5 font-semibold">#</th>
                <th className="text-left px-5 py-3.5 font-semibold">Email</th>
                <th className="text-left px-5 py-3.5 font-semibold">Subscribed On</th>
                <th className="text-left px-5 py-3.5 font-semibold">Status</th>
                <th className="text-left px-5 py-3.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {[...Array(5)].map((_, j) => (
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 bg-slate-100 rounded-none-none" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center text-slate-500 py-16">
                    {search ? "No subscribers match your search" : "No subscribers yet"}
                  </td>
                </tr>
              ) : (
                filtered.map((s, i) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-4 text-slate-400 font-medium text-xs">{i + 1}</td>
                    <td className="px-5 py-4 text-slate-900 font-semibold">{s.email}</td>
                    <td className="px-5 py-4 text-slate-500 text-xs">
                      {new Date(s.createdAt).toLocaleDateString("en-US", {
                        year: "numeric", month: "short", day: "numeric",
                      })}
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none-full text-[11px] font-bold bg-green-100 text-green-700">
                        <span className="w-1.5 h-1.5 rounded-none-full bg-green-500" />
                        Active
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => unsubscribe(s.email)}
                        className="w-8 h-8 rounded-none-none bg-white border border-slate-200 hover:bg-red-50 hover:border-red-200 text-slate-400 hover:text-red-600 flex items-center justify-center transition-colors shadow-sm"
                        title="Unsubscribe"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-slate-500 font-medium text-xs">
          {filtered.length} subscriber{filtered.length !== 1 ? "s" : ""}
        </div>
      </div>
    </div>
  );
}
