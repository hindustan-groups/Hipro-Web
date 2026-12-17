"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";
import {
  ListTodo,
  Search,
  Loader2,
  Calendar,
  AlertTriangle,
  MessageSquare,
  CheckSquare,
  Square,
  Send,
  X,
  Trash2,
  Building2,
  Clock,
  LayoutGrid,
  List,
  UserPlus,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffTasksPage() {
  const searchParams = useSearchParams();
  const initialTaskId = searchParams.get("taskId");
  const initialProjectId = searchParams.get("projectId");

  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [taskToast, setTaskToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [dueTodayOnly, setDueTodayOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [taskScope, setTaskScope] = useState<"mine" | "delegated">("mine");
  const [colleagues, setColleagues] = useState<any[]>([]);
  const [ventures, setVentures] = useState<{ key: string; name: string }[]>([]);
  const [showDelegateModal, setShowDelegateModal] = useState(false);
  const [delegating, setDelegating] = useState(false);
  const [delegateErr, setDelegateErr] = useState("");
  const [delegateForm, setDelegateForm] = useState({
    title: "",
    description: "",
    assignedToId: "",
    ventureKey: "general",
    priority: "MEDIUM",
    deadline: new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0],
  });

  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newCommentText, setNewCommentText] = useState("");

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

  const loadTasks = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const params = new URLSearchParams({ scope: taskScope });
      if (initialProjectId) params.set("projectId", initialProjectId);
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (priorityFilter !== "ALL") params.set("priority", priorityFilter);
      if (dueTodayOnly) params.set("dueWindow", "TODAY");

      const res = await fetch(`/api/work/tasks?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
        headers: STAFF_HEADERS,
      });
      const json = await res.json();
      if (json?.success) {
        setTasks(json.tasks || []);
        hasLoadedRef.current = true;
      }
    } finally {
      setLoading(false);
    }
  }, [taskScope, initialProjectId, search, statusFilter, priorityFilter, dueTodayOnly]);

  useEffect(() => {
    const t = setTimeout(() => void loadTasks(), 180);
    return () => clearTimeout(t);
  }, [loadTasks]);

  const silentRefresh = useCallback(() => loadTasks({ silent: true }), [loadTasks]);
  useAutoRefresh(silentRefresh, 30000, !selectedTask && !showDelegateModal);

  const openTaskDetail = useCallback(async (taskId: string) => {
    const res = await fetch(`/api/work/tasks/${taskId}`, {
      credentials: "include",
      cache: "no-store",
      headers: STAFF_HEADERS,
    });
    const json = await res.json();
    if (json?.success && json.task) setSelectedTask(json.task);
  }, []);

  useEffect(() => {
    if (initialTaskId) openTaskDetail(initialTaskId);
  }, [initialTaskId, openTaskDetail]);

  useEffect(() => {
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href;
      const tId = getSearchParamsFromHrefOrWindow(href).get("taskId");
      if (tId) void openTaskDetail(tId);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, [openTaskDetail]);

  const handleStatusChange = async (taskId: string, status: string) => {
    try {
      const res = await fetch(`/api/work/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success !== false) {
        setTaskToast({ message: `Task marked ${status}`, type: "success" });
        void loadTasks({ silent: true });
        if (selectedTask?.id === taskId) openTaskDetail(taskId);
      } else {
        setTaskToast({ message: json?.error || "Cannot update this task status", type: "error" });
      }
    } catch {
      setTaskToast({ message: "Network error updating task status", type: "error" });
    }
  };

  const handleAddSubtask = async () => {
    if (!selectedTask || !newSubtaskTitle.trim()) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
      credentials: "include",
      body: JSON.stringify({ title: newSubtaskTitle.trim() }),
    });
    if (res.ok) {
      setNewSubtaskTitle("");
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleToggleSubtask = async (subtaskId: string) => {
    if (!selectedTask) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks/${subtaskId}`, {
      method: "PATCH",
      headers: STAFF_HEADERS,
      credentials: "include",
    });
    if (res.ok) {
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    if (!selectedTask) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks/${subtaskId}`, {
      method: "DELETE",
      headers: STAFF_HEADERS,
      credentials: "include",
    });
    if (res.ok) {
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleAddComment = async () => {
    if (!selectedTask || !newCommentText.trim()) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
      credentials: "include",
      body: JSON.stringify({ text: newCommentText.trim() }),
    });
    if (res.ok) {
      setNewCommentText("");
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleDelegateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDelegateErr("");
    setDelegating(true);
    try {
      const res = await fetch("/api/work/tasks/delegate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify(delegateForm),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setDelegateErr(json?.error || "Failed to assign task");
        return;
      }
      setShowDelegateModal(false);
      setDelegateForm({
        title: "",
        description: "",
        assignedToId: "",
        ventureKey: "general",
        priority: "MEDIUM",
        deadline: new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0],
      });
      setTaskScope("delegated");
      loadTasks();
    } finally {
      setDelegating(false);
    }
  };

  const handleVerifyTask = async (taskId: string, action: "VERIFY" | "REOPEN") => {
    const res = await fetch(`/api/work/tasks/${taskId}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
      credentials: "include",
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      loadTasks();
      if (selectedTask?.id === taskId) openTaskDetail(taskId);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ListTodo className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Tasks &amp; Colleague Handoffs</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
              Manage assigned tasks or delegate work with Admin verification.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowDelegateModal(true)}
          className="w-full sm:w-auto h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>Assign to Colleague</span>
        </button>
      </div>

      {/* Scope Tabs: Assigned to Me vs Delegated by Me */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTaskScope("mine")}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
            taskScope === "mine"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Assigned to Me
        </button>
        <button
          type="button"
          onClick={() => setTaskScope("delegated")}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
            taskScope === "delegated"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
          }`}
        >
          Delegated by Me (Verify &amp; Track)
        </button>
      </div>

      {/* Clickable KPI Strip */}
      {taskToast && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold flex items-center justify-between ${
            taskToast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{taskToast.message}</span>
          <button type="button" onClick={() => setTaskToast(null)} className="cursor-pointer font-black">✕</button>
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Pending", count: tasks.filter((t) => t.status === "PENDING").length, target: "PENDING", tone: "bg-amber-50/70 border-amber-200 text-amber-900" },
          { label: "In Progress", count: tasks.filter((t) => t.status === "IN_PROGRESS").length, target: "IN_PROGRESS", tone: "bg-blue-50/70 border-blue-200 text-blue-900" },
          { label: "Completed", count: tasks.filter((t) => t.status === "COMPLETED").length, target: "COMPLETED", tone: "bg-emerald-50/70 border-emerald-200 text-emerald-900" },
          { label: "Overdue", count: tasks.filter((t) => t.isOverdue).length, target: "OVERDUE", tone: "bg-red-50/70 border-red-200 text-red-900" },
        ].map((k) => {
          const active = statusFilter === k.target;
          return (
            <button
              key={k.target}
              type="button"
              onClick={() => setStatusFilter(statusFilter === k.target ? "ALL" : k.target)}
              className={`rounded-2xl border p-3.5 text-left transition cursor-pointer ${k.tone} ${
                active ? "ring-2 ring-indigo-500 shadow-sm" : "hover:shadow-xs"
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{k.label}</p>
              <p className="text-xl font-black mt-0.5">{k.count}</p>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search my tasks..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="OVERDUE">OVERDUE ONLY</option>
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Priorities</option>
          <option value="URGENT">URGENT</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      {/* Quick Chips & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("ALL");
              setDueTodayOnly(false);
            }}
            className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
              statusFilter === "ALL" && !dueTodayOnly ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            All ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setDueTodayOnly(!dueTodayOnly)}
            className={`h-9 inline-flex items-center gap-1 px-3 rounded-xl font-bold border cursor-pointer shrink-0 whitespace-nowrap ${
              dueTodayOnly ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Due Today</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "OVERDUE" ? "ALL" : "OVERDUE")}
            className={`h-9 inline-flex items-center gap-1 px-3 rounded-xl font-bold border cursor-pointer shrink-0 whitespace-nowrap ${
              statusFilter === "OVERDUE" ? "bg-red-600 text-white border-red-600" : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Overdue</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex items-center rounded-2xl bg-slate-200/80 p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              viewMode === "list" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("board")}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              viewMode === "board" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Board</span>
          </button>
        </div>
      </div>

      {viewMode === "board" ? (
        loading ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(["PENDING", "IN_PROGRESS", "COMPLETED"] as const).map((col) => {
              const colTasks = tasks.filter((t) => t.status === col);
              const colLabel = col === "PENDING" ? "Pending" : col === "IN_PROGRESS" ? "In Progress" : "Completed";
              const colAccent =
                col === "COMPLETED"
                  ? "border-t-emerald-500"
                  : col === "IN_PROGRESS"
                  ? "border-t-blue-500"
                  : "border-t-amber-500";
              return (
                <div key={col} className={`rounded-3xl bg-slate-50/90 border border-slate-200 border-t-4 ${colAccent} p-4 space-y-3`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">{colLabel}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold font-mono text-slate-700">
                      {colTasks.length}
                    </span>
                  </div>
                  {colTasks.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-8">No tasks in {colLabel}</p>
                  ) : (
                    <div className="space-y-3">
                      {colTasks.map((t) => (
                        <div key={t.id} className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-2xs space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold font-mono">
                              {t.priority}
                            </span>
                            {t.isOverdue && (
                              <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px] font-bold font-mono">
                                OVERDUE
                              </span>
                            )}
                          </div>
                          <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-bold text-slate-900 hover:text-indigo-700 block w-full cursor-pointer">
                            {t.title}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-[11px] text-slate-500 truncate">{t.project?.title}</p>
                            {t.project?.portal && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                                <Building2 className="w-2.5 h-2.5" /> {t.project.portal}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                            <span className="font-mono">{new Date(t.deadline).toLocaleDateString("en-IN")}</span>
                            <button type="button" onClick={() => openTaskDetail(t.id)} className="text-indigo-600 font-bold cursor-pointer">
                              Open
                            </button>
                          </div>
                          <select
                            value={t.status}
                            onChange={(e) => handleStatusChange(t.id, e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold font-mono"
                          >
                            <option value="PENDING">Move to PENDING</option>
                            <option value="IN_PROGRESS">Move to IN_PROGRESS</option>
                            <option value="COMPLETED">Move to COMPLETED</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tasks.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No tasks assigned to you match these filters.</div>
        ) : (
          <>
            {/* Mobile App-Style Task Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {tasks.map((t) => (
                <div key={t.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-black text-slate-900 text-sm leading-snug cursor-pointer min-w-0 flex-1">
                      {t.title}
                    </button>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px] font-bold shrink-0">
                      {t.priority}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[11px] text-slate-500">{t.project?.title}</p>
                    {t.project?.portal && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                        <Building2 className="w-2.5 h-2.5 shrink-0" /> {t.project.portal}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {taskScope === "delegated" ? (
                      <span className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-mono border bg-slate-100 border-slate-200 text-slate-700">
                        {t.status}
                      </span>
                    ) : (
                      <select
                        value={t.status}
                        onChange={(e) => handleStatusChange(t.id, e.target.value)}
                        className="px-2.5 py-2 rounded-xl text-[11px] font-bold font-mono border bg-slate-50 border-slate-200 cursor-pointer"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                      </select>
                    )}
                    <div className="flex items-center gap-2">
                      {t.isOverdue && (
                        <span className="text-[10px] text-red-600 font-bold inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" /> OVERDUE
                        </span>
                      )}
                      <button type="button" onClick={() => openTaskDetail(t.id)} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold text-[11px] cursor-pointer">
                        Open
                      </button>
                    </div>
                  </div>
                  {taskScope === "delegated" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-[11px] text-slate-600">
                        To: <span className="font-bold text-slate-900">{t.assignedTo?.name}</span>
                      </span>
                      {t.status === "COMPLETED" && !t.verifiedByCreatorAt ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleVerifyTask(t.id, "VERIFY")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3 shrink-0" /> Verify &amp; Close
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyTask(t.id, "REOPEN")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3 shrink-0" /> Reopen
                          </button>
                        </div>
                      ) : t.verifiedByCreatorAt ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          ✓ Verified &amp; Closed
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Task &amp; Project</th>
                  <th className="px-5 py-3.5 font-bold">Priority</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold">Deadline</th>
                  <th className="px-5 py-3.5 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-bold text-slate-900 hover:text-indigo-600 cursor-pointer">
                        {t.title}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <p className="text-[11px] text-slate-500">{t.project?.title}</p>
                        {(t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal) && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold uppercase">
                            <Building2 className="w-2.5 h-2.5" /> {t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal}
                          </span>
                        )}
                        {t.delegationType === "STAFF_HANDOFF" && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">
                            {taskScope === "delegated" ? `To: ${t.assignedTo?.name || "Colleague"}` : `By: ${t.createdBy?.name || "Colleague"}`}
                          </span>
                        )}
                        {t.verifiedByCreatorAt && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                            ✓ Verified
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono mt-1">
                        <MessageSquare className="w-3 h-3" /> {t._count?.comments ?? 0}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-[10px] font-bold">{t.priority}</td>
                    <td className="px-5 py-4">
                      {taskScope === "delegated" ? (
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border bg-slate-100 border-slate-200 text-slate-700">
                          {t.status}
                        </span>
                      ) : (
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border bg-slate-50 border-slate-200 cursor-pointer"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Calendar className="w-3 h-3" /> {new Date(t.deadline).toLocaleDateString("en-IN")}
                      </span>
                      {t.isOverdue && (
                        <span className="block text-[10px] text-red-600 font-bold mt-0.5 inline-flex items-center gap-0.5">
                          <AlertTriangle className="w-3 h-3" /> OVERDUE
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {taskScope === "delegated" && t.status === "COMPLETED" && !t.verifiedByCreatorAt && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleVerifyTask(t.id, "VERIFY")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyTask(t.id, "REOPEN")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Reopen
                            </button>
                          </>
                        )}
                        <button type="button" onClick={() => openTaskDetail(t.id)} className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold text-[11px] cursor-pointer">
                          Open
                        </button>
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

      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-base sm:text-lg font-black text-slate-900 break-words">{selectedTask.title}</h2>
                <p className="text-xs text-slate-500">{selectedTask.project?.title}</p>
              </div>
              <button type="button" onClick={() => setSelectedTask(null)} aria-label="Close task detail" className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700">
              {selectedTask.description}
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase text-slate-800 font-mono">Subtasks</h3>
              {(selectedTask.subtasks || []).map((sub: any) => (
                <div key={sub.id} className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 text-xs">
                  <button type="button" onClick={() => handleToggleSubtask(sub.id)} className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer">
                    {sub.isCompleted ? <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span className={sub.isCompleted ? "line-through text-slate-400 break-words" : "font-semibold break-words"}>{sub.title}</span>
                  </button>
                  <button type="button" onClick={() => handleDeleteSubtask(sub.id)} aria-label="Delete subtask" className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input value={newSubtaskTitle} onChange={(e) => setNewSubtaskTitle(e.target.value)} placeholder="Add subtask..." className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none" />
                <button type="button" onClick={handleAddSubtask} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer shrink-0">Add</button>
              </div>
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-black uppercase text-slate-800 font-mono">Comments</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedTask.comments || []).map((c: any) => (
                  <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                    <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 mb-1">
                      <span className="font-bold text-slate-800 truncate min-w-0">{c.user?.name}</span>
                      <span className="font-mono shrink-0">{new Date(c.createdAt).toLocaleString("en-IN")}</span>
                    </div>
                    <p>{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Write progress comment..." className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs outline-none" />
                <button type="button" onClick={handleAddComment} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer shrink-0">
                  <Send className="w-3.5 h-3.5 shrink-0" /> <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showDelegateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleDelegateSubmit}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4"
          >
            <div className="flex items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h2 className="text-base font-black text-slate-900">Assign Task to Colleague</h2>
                <p className="text-[11px] text-slate-500">
                  Admin automatically gets visibility &amp; you can verify once completed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDelegateModal(false)}
                aria-label="Close modal"
                className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {delegateErr && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                {delegateErr}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Colleague *</label>
                <select
                  required
                  value={delegateForm.assignedToId}
                  onChange={(e) => setDelegateForm({ ...delegateForm, assignedToId: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                >
                  <option value="">Select colleague...</option>
                  {colleagues.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.employeeCode || c.role}) · {c.department || "General"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Firm / Venture</label>
                  <select
                    value={delegateForm.ventureKey}
                    onChange={(e) => setDelegateForm({ ...delegateForm, ventureKey: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  >
                    <option value="general">General / Holding</option>
                    {ventures.map((v) => (
                      <option key={v.key} value={v.key}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={delegateForm.priority}
                    onChange={(e) => setDelegateForm({ ...delegateForm, priority: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Task Title *</label>
                <input
                  required
                  value={delegateForm.title}
                  onChange={(e) => setDelegateForm({ ...delegateForm, title: e.target.value })}
                  placeholder="e.g. Prepare BOQ & site measurements for Jaipur client"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Instructions / Details *</label>
                <textarea
                  required
                  rows={3}
                  value={delegateForm.description}
                  onChange={(e) => setDelegateForm({ ...delegateForm, description: e.target.value })}
                  placeholder="Exact kaam kya karna hai aur kya deliverables chahiye..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Deadline *</label>
                <input
                  required
                  type="date"
                  value={delegateForm.deadline}
                  onChange={(e) => setDelegateForm({ ...delegateForm, deadline: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDelegateModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={delegating}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {delegating ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : <UserPlus className="w-3.5 h-3.5 shrink-0" />}
                <span>{delegating ? "Assigning..." : "Assign Task"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
