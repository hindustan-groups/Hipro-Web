"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import {
  Users,
  MessageCircle,
  Phone,
  Send,
  Search,
  Loader2,
  ClipboardList,
  ArrowLeft,
  X,
} from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

interface ColleagueItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  employeeCode?: string;
  designation?: string;
  department?: string;
  role: string;
  todayStatus?: "ON_LEAVE" | "CHECKED_OUT" | "CHECKED_IN" | "NOT_PUNCHED";
  lastPunchTimeLabel?: string | null;
  unreadCount?: number;
}

const STATUS_PILL: Record<string, { label: string; cls: string }> = {
  CHECKED_IN: { label: "On Duty", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CHECKED_OUT: { label: "Checked Out", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  ON_LEAVE: { label: "On Leave", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  NOT_PUNCHED: { label: "Not Punched", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

export default function StaffTeamPage() {
  const [tab, setTab] = useState<"directory" | "chat">("directory");
  const [me, setMe] = useState<{ id: string; name: string; department?: string } | null>(null);
  const [colleagues, setColleagues] = useState<ColleagueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");

  // Direct Chat state
  const [activePeerId, setActivePeerId] = useState<string>("");
  const [messages, setMessages] = useState<any[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draftMsg, setDraftMsg] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Quick Task Assignment state
  const [assignPeer, setAssignPeer] = useState<ColleagueItem | null>(null);
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDesc, setAssignDesc] = useState("");
  const [assignDeadline, setAssignDeadline] = useState(
    () => new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [assignPriority, setAssignPriority] = useState("MEDIUM");
  const [assigning, setAssigning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadColleagues = useCallback(async () => {
    try {
      const [meRes, colRes] = await Promise.all([
        fetch("/api/auth/staff-me", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/colleagues", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
      ]);
      const meJson = await meRes.json().catch(() => null);
      const colJson = await colRes.json().catch(() => null);
      if (meJson?.success && meJson.data) setMe(meJson.data);
      if (colJson?.success) setColleagues(colJson.colleagues || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (peerId: string, opts?: { silent?: boolean }) => {
    if (!peerId) return;
    if (!opts?.silent) setLoadingMsgs(true);
    try {
      const res = await fetch(`/api/work/messages?peerId=${encodeURIComponent(peerId)}`, {
        credentials: "include",
        cache: "no-store",
        headers: STAFF_HEADERS,
      });
      const json = await res.json();
      if (json?.success) {
        setMessages(json.messages || []);
        await fetch("/api/work/messages/read", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
          credentials: "include",
          body: JSON.stringify({ peerId }),
        }).catch(() => {});
        setColleagues((prev) => prev.map((c) => (c.id === peerId ? { ...c, unreadCount: 0 } : c)));
      }
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    void loadColleagues();
  }, [loadColleagues]);

  useEffect(() => {
    const applyParams = (href?: string) => {
      const peer = getSearchParamsFromHrefOrWindow(href).get("peerId");
      if (peer) {
        setActivePeerId(peer);
        setTab("chat");
      }
    };
    applyParams();
    const onNotifNav = (e: Event) => {
      applyParams((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, []);

  useEffect(() => {
    if (tab === "chat" && activePeerId) {
      void loadThread(activePeerId);
    }
  }, [tab, activePeerId, loadThread]);

  useEffect(() => {
    if (messages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  const refreshLive = useCallback(() => {
    void loadColleagues();
    if (tab === "chat" && activePeerId) {
      void loadThread(activePeerId, { silent: true });
    }
  }, [loadColleagues, loadThread, tab, activePeerId]);

  useAutoRefresh(refreshLive, 15000);

  const others = colleagues.filter((c) => c.id !== me?.id);
  const departments = Array.from(new Set(others.map((c) => c.department || "General"))).sort();
  const totalUnread = others.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const filtered = others.filter((c) => {
    if (deptFilter !== "ALL" && (c.department || "General") !== deptFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${c.name} ${c.employeeCode || ""} ${c.designation || ""} ${c.department || ""} ${c.phone || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activePeer = others.find((c) => c.id === activePeerId) || null;

  const openChatWith = (peerId: string) => {
    setActivePeerId(peerId);
    setTab("chat");
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeerId || !draftMsg.trim()) return;
    setSendingMsg(true);
    try {
      const res = await fetch("/api/work/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({ receiverId: activePeerId, message: draftMsg.trim() }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.message) {
        setDraftMsg("");
        setMessages((prev) => [...prev, json.message]);
      } else {
        setToast(json?.error || json?.message || "Failed to send message");
      }
    } catch {
      setToast("Network error sending message");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleQuickAssignWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignPeer || !assignTitle.trim() || !assignDesc.trim()) return;
    setAssigning(true);
    try {
      const res = await fetch("/api/work/tasks/delegate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({
          title: assignTitle.trim(),
          description: assignDesc.trim(),
          assignedToId: assignPeer.id,
          priority: assignPriority,
          deadline: assignDeadline,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast(`Task assigned to ${assignPeer.name}!`);
        setAssignPeer(null);
        setAssignTitle("");
        setAssignDesc("");
      } else {
        setToast(json?.error || "Failed to assign work");
      }
    } finally {
      setAssigning(false);
    }
  };

  const buildWhatsappHref = (phone?: string, name?: string) => {
    const digits = String(phone || "").replace(/\D/g, "");
    if (!digits) return null;
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const msg = encodeURIComponent(`Hi ${name || ""}, reaching out via HiPRO WorkSphere.`);
    return `https://wa.me/${intl}?text=${msg}`;
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Team Directory &amp; Work Chat</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
              1-tap Call, WhatsApp, Direct Work Message &amp; Quick Task Handoff with colleagues.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 bg-slate-100 p-1 rounded-2xl text-xs w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setTab("directory")}
            className={`h-9 px-3.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === "directory" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Team ({others.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("chat");
              if (!activePeerId && others[0]) setActivePeerId(others[0].id);
            }}
            className={`h-9 px-3.5 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === "chat" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Work Chat</span>
            {totalUnread > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                {totalUnread}
              </span>
            )}
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between ${
            /fail|error/i.test(toast)
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {tab === "directory" ? (
        <div className="space-y-4">
          {/* Search & Department Filter */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search colleague name, code, role or phone..."
                className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 text-xs font-medium outline-none focus:bg-white focus:border-indigo-400"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-xs font-bold text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="py-14 text-center"><Loader2 className="w-7 h-7 animate-spin text-sky-600 mx-auto" /></div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
              No active colleagues match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filtered.map((c) => {
                const pill = STATUS_PILL[c.todayStatus || "NOT_PUNCHED"] || STATUS_PILL.NOT_PUNCHED;
                const waHref = buildWhatsappHref(c.phone, c.name);
                return (
                  <div key={c.id} className="rounded-3xl bg-white border border-slate-200 p-4 space-y-3.5 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-full bg-indigo-600 text-white font-black text-sm flex items-center justify-center overflow-hidden shrink-0">
                        {c.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.photoUrl} alt={c.name} className="w-full h-full object-cover" />
                        ) : (
                          c.name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-sm font-black text-slate-900 truncate">{c.name}</p>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${pill.cls}`}>
                            {pill.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate">
                          {c.designation || "Staff"} · {c.department || "General"}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {c.employeeCode || "HP-EMP"} {c.lastPunchTimeLabel ? `· ${c.lastPunchTimeLabel}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => openChatWith(c.id)}
                        className="h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Message</span>
                        {(c.unreadCount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px]">
                            {c.unreadCount}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignPeer(c)}
                        className="h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        <span>Assign Work</span>
                      </button>
                      {c.phone ? (
                        <a
                          href={`tel:${c.phone}`}
                          className="h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 inline-flex items-center justify-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call</span>
                        </a>
                      ) : (
                        <span className="h-9 rounded-xl bg-slate-50 text-slate-400 inline-flex items-center justify-center gap-1.5">
                          No Phone
                        </span>
                      )}
                      {waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className="h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      ) : (
                        <a
                          href={`mailto:${c.email}`}
                          className="h-9 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 inline-flex items-center justify-center gap-1.5"
                        >
                          <span>Email</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Tab 2: 1-to-1 Work Chat */
        <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs grid grid-cols-1 md:grid-cols-3 min-h-[540px]">
          {/* Conversations List */}
          <div
            className={`border-b md:border-b-0 md:border-r border-slate-200 p-3 space-y-1.5 overflow-y-auto max-h-[540px] ${
              activePeer ? "hidden md:block" : "block"
            }`}
          >
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-2 pb-1">
              Colleagues ({others.length})
            </p>
            {others.map((c) => {
              const selected = c.id === activePeerId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActivePeerId(c.id)}
                  className={`w-full text-left p-2.5 rounded-2xl flex items-center gap-2.5 cursor-pointer transition ${
                    selected ? "bg-indigo-50 border border-indigo-200" : "hover:bg-slate-50 border border-transparent"
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 overflow-hidden">
                    {c.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={c.photoUrl} alt={c.name} className="w-full h-full object-cover" />
                    ) : (
                      c.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-black text-slate-900 truncate">{c.name}</p>
                      {(c.unreadCount || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 truncate">{c.designation || c.department}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chat Thread */}
          <div className={`md:col-span-2 flex flex-col h-[540px] ${!activePeer ? "hidden md:flex" : "flex"}`}>
            {activePeer ? (
              <>
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActivePeerId("")}
                      className="md:hidden w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{activePeer.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {activePeer.designation || "Staff"} · {activePeer.department}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activePeer.phone && (
                      <a
                        href={`tel:${activePeer.phone}`}
                        className="h-8 px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" /> Call
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setAssignPeer(activePeer)}
                      className="h-8 px-2.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardList className="w-3 h-3" /> Task
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-slate-50/40">
                  {loadingMsgs ? (
                    <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
                  ) : messages.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-14">
                      No messages yet with {activePeer.name}. Say hello or share work details below!
                    </p>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderId === me?.id;
                      return (
                        <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 shadow-2xs ${
                              isMine
                                ? "bg-indigo-600 text-white rounded-br-sm"
                                : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{m.message}</p>
                            <p className={`text-[9px] font-mono ${isMine ? "text-indigo-200 text-right" : "text-slate-400"}`}>
                              {new Date(m.createdAt).toLocaleTimeString("en-IN", {
                                timeZone: "Asia/Kolkata",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              })}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
                  <input
                    value={draftMsg}
                    onChange={(e) => setDraftMsg(e.target.value)}
                    placeholder={`Message ${activePeer.name}...`}
                    className="flex-1 h-10 bg-slate-50 border border-slate-200 rounded-xl px-3.5 text-xs outline-none focus:bg-white focus:border-indigo-400"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !draftMsg.trim()}
                    className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-8">
                Select a colleague on the left to start chatting.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Assign Task Modal */}
      {assignPeer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAssignPeer(null)}
        >
          <form
            onSubmit={handleQuickAssignWork}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900">Assign Work to {assignPeer.name}</h3>
                <p className="text-[11px] text-slate-500">{assignPeer.designation} · {assignPeer.department}</p>
              </div>
              <button type="button" onClick={() => setAssignPeer(null)} className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Task Title *</label>
              <input
                required
                value={assignTitle}
                onChange={(e) => setAssignTitle(e.target.value)}
                placeholder="e.g. Share site BOQ PDF with client today"
                className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Work Instructions *</label>
              <textarea
                required
                rows={3}
                value={assignDesc}
                onChange={(e) => setAssignDesc(e.target.value)}
                placeholder="Details..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Priority</label>
                <select value={assignPriority} onChange={(e) => setAssignPriority(e.target.value)} className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-bold">
                  <option value="LOW">LOW</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HIGH">HIGH</option>
                  <option value="URGENT">URGENT</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Deadline *</label>
                <input type="date" required value={assignDeadline} onChange={(e) => setAssignDeadline(e.target.value)} className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-mono font-bold" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssignPeer(null)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={assigning} className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50">
                {assigning ? "Assigning..." : "Assign Task"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
