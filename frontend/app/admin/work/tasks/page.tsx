"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ListTodo,
  Plus,
  Search,
  Loader2,
  ArrowLeft,
  Calendar,
  AlertTriangle,
  MessageSquare,
  CheckSquare,
  Square,
  Trash2,
  Send,
  X,
  Pencil,
  LayoutGrid,
  List,
} from "lucide-react";

interface WorkTask {
  id: string;
  title: string;
  description: string;
  projectId: string;
  assignedToId: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  deadline: string;
  isOverdue: boolean;
  project?: { id: string; title: string; portal?: string };
  assignedTo?: { id: string; name: string; designation?: string; department?: string };
  subtasks?: Array<{ id: string; title: string; isCompleted: boolean }>;
  comments?: Array<{ id: string; text: string; createdAt: string; user?: { name: string; designation?: string } }>;
  _count?: { comments: number };
}

const PRIORITY_STYLE: Record<string, string> = {
  LOW: "bg-slate-100 text-slate-700",
  MEDIUM: "bg-blue-50 text-blue-700",
  HIGH: "bg-orange-50 text-orange-700",
  URGENT: "bg-red-100 text-red-800",
};

export default function WorkTasksPage() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "ALL";
  const initialTaskId = searchParams.get("taskId");

  const [tasks, setTasks] = useState<WorkTask[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; title: string }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string; department?: string }>>([]);
  const [isManager, setIsManager] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState(initialProjectId);
  const [assigneeFilter, setAssigneeFilter] = useState("ALL");
  const [scopeFilter, setScopeFilter] = useState<"all" | "mine">("all");
  const [viewMode, setViewMode] = useState<"list" | "board">("list");

  // Detail Drawer
  const [selectedTask, setSelectedTask] = useState<WorkTask | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [newCommentText, setNewCommentText] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: initialProjectId !== "ALL" ? initialProjectId : "",
    assignedToId: "",
    priority: "MEDIUM",
    deadline: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
  });

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (priorityFilter !== "ALL") params.set("priority", priorityFilter);
      if (projectFilter !== "ALL") params.set("projectId", projectFilter);
      if (assigneeFilter !== "ALL") params.set("assignedToId", assigneeFilter);
      if (scopeFilter === "mine") params.set("scope", "mine");

      const [tRes, pRes, sRes, dRes] = await Promise.all([
        fetch(`/api/work/tasks?${params.toString()}`, { credentials: "include", cache: "no-store" }),
        fetch("/api/work/projects", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store" }),
      ]);

      const tJson = await tRes.json();
      const pJson = await pRes.json();
      const sJson = await sRes.json();
      const dJson = await dRes.json();

      if (tJson?.success) setTasks(tJson.tasks || []);
      if (pJson?.success) {
        const pList = pJson.projects || [];
        setProjects(pList);
        setForm((prev) => ({ ...prev, projectId: prev.projectId || pList[0]?.id || "" }));
      }
      if (sJson?.success) {
        const sList = sJson.staff || [];
        setStaff(sList);
        setForm((prev) => ({ ...prev, assignedToId: prev.assignedToId || sList[0]?.id || "" }));
      }
      if (dJson?.success) setIsManager(Boolean(dJson.isManager));
    } catch {
      setToast({ message: "Failed to load tasks", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, projectFilter, assigneeFilter, scopeFilter]);

  useEffect(() => {
    const t = setTimeout(loadTasks, 180);
    return () => clearTimeout(t);
  }, [loadTasks]);

  const openTaskDetail = useCallback(async (taskId: string) => {
    try {
      const res = await fetch(`/api/work/tasks/${taskId}`, { credentials: "include", cache: "no-store" });
      const json = await res.json();
      if (json?.success && json.task) {
        setSelectedTask(json.task);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (initialTaskId) {
      openTaskDetail(initialTaskId);
    }
  }, [initialTaskId, openTaskDetail]);

  const openEditTask = (t: WorkTask) => {
    setEditingTaskId(t.id);
    setForm({
      title: t.title,
      description: t.description,
      projectId: t.projectId,
      assignedToId: t.assignedToId,
      priority: t.priority,
      deadline: new Date(t.deadline).toISOString().split("T")[0],
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const url = editingTaskId ? `/api/work/tasks/${editingTaskId}` : "/api/work/tasks";
      const method = editingTaskId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setShowForm(false);
        setEditingTaskId(null);
        setForm((prev) => ({ ...prev, title: "", description: "" }));
        setToast({ message: editingTaskId ? "Task updated!" : "Task assigned successfully!", type: "success" });
        loadTasks();
      } else {
        setToast({ message: json.error || "Failed to save task", type: "error" });
      }
    } catch {
      setToast({ message: "Network error", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubtask = async (subtaskId: string) => {
    if (!selectedTask) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks/${subtaskId}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleStatusChange = async (taskId: string, status: string) => {
    const res = await fetch(`/api/work/tasks/${taskId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      loadTasks();
      if (selectedTask?.id === taskId) openTaskDetail(taskId);
    }
  };

  const handleAddSubtask = async () => {
    if (!selectedTask || !newSubtaskTitle.trim()) return;
    const res = await fetch(`/api/work/tasks/${selectedTask.id}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ text: newCommentText.trim() }),
    });
    if (res.ok) {
      setNewCommentText("");
      openTaskDetail(selectedTask.id);
      loadTasks();
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm("Delete this task permanently?")) return;
    const res = await fetch(`/api/work/tasks/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) {
      if (selectedTask?.id === id) setSelectedTask(null);
      loadTasks();
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-4 sm:px-6">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to WorkSphere Overview</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
              <ListTodo className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">Task Management &amp; Execution Board</h1>
              <p className="text-xs text-slate-500">Filter by status, overdue, priority, project, or staff member.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isManager && (
            <>
              <button
                type="button"
                onClick={() => setScopeFilter(scopeFilter === "all" ? "mine" : "all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  scopeFilter === "mine" ? "bg-indigo-50 border-indigo-300 text-indigo-800" : "bg-white border-slate-200 text-slate-700"
                }`}
              >
                {scopeFilter === "mine" ? "Showing: My Tasks" : "Showing: All Team"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (showForm) {
                    setShowForm(false);
                    setEditingTaskId(null);
                  } else {
                    setEditingTaskId(null);
                    setForm((prev) => ({ ...prev, title: "", description: "" }));
                    setShowForm(true);
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                {showForm ? "Cancel" : <><Plus className="w-4 h-4" /> <span>Assign Task</span></>}
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {showForm && isManager && (
        <form onSubmit={handleCreateTask} className="rounded-3xl bg-white border border-slate-200 shadow-lg p-6 space-y-4 text-xs">
          <h3 className="text-sm font-black text-slate-900">{editingTaskId ? "Edit Task" : "Assign New Task"}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Task Title *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
                placeholder="e.g. Complete terrace waterproofing inspection"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Project *</label>
              <select
                required
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Assign To Staff *</label>
              <select
                required
                value={form.assignedToId}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.department || "General"})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Deadline *</label>
              <input
                required
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold"
              />
            </div>
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block font-bold text-slate-600 uppercase mb-1 text-[10px]">Instructions / Description *</label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-medium"
                placeholder="Clear task instructions and acceptance criteria..."
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setShowForm(false); setEditingTaskId(null); }} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button disabled={submitting} type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">
              {submitting ? "Saving..." : editingTaskId ? "Update Task" : "Create & Assign Task"}
            </button>
          </div>
        </form>
      )}

      {/* Super Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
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
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
          <option value="ALL">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        {isManager && (
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold">
            <option value="ALL">All Staff</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* View Mode & Quick Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
              statusFilter === "ALL" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            All ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "OVERDUE" ? "ALL" : "OVERDUE")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
              statusFilter === "OVERDUE" ? "bg-red-600 text-white border-red-600" : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Overdue Only</span>
          </button>
        </div>

        <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 text-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              viewMode === "list" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("board")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              viewMode === "board" ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
          </button>
        </div>
      </div>

      {/* Tasks Table or Kanban Board */}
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
                        <div key={t.id} className="rounded-2xl bg-white border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono ${PRIORITY_STYLE[t.priority] || PRIORITY_STYLE.MEDIUM}`}>
                              {t.priority}
                            </span>
                            {t.isOverdue && (
                              <span className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px] font-bold font-mono">
                                OVERDUE
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openTaskDetail(t.id)}
                            className="text-left font-bold text-slate-900 hover:text-indigo-700 block w-full cursor-pointer"
                          >
                            {t.title}
                          </button>
                          <p className="text-[11px] text-slate-500 truncate">{t.project?.title}</p>
                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                            <span className="font-semibold text-slate-700 truncate">{t.assignedTo?.name || "Unassigned"}</span>
                            <span className="font-mono shrink-0">{new Date(t.deadline).toLocaleDateString("en-IN")}</span>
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
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tasks.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No tasks match your filters.</div>
        ) : (
          <>
            {/* Mobile App-Style Task Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {tasks.map((t) => (
                <div key={t.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-black text-slate-900 text-sm leading-snug cursor-pointer">
                      {t.title}
                    </button>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono shrink-0 ${PRIORITY_STYLE[t.priority]}`}>
                      {t.priority}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {t.project?.title} · <strong>{t.assignedTo?.name}</strong>
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <select
                      value={t.status}
                      onChange={(e) => handleStatusChange(t.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-mono border bg-slate-50 border-slate-200 cursor-pointer"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => openTaskDetail(t.id)} className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-[11px] cursor-pointer">
                        Open
                      </button>
                      {isManager && (
                        <button type="button" onClick={() => openEditTask(t)} className="p-1.5 rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Task &amp; Project</th>
                  <th className="px-5 py-3.5 font-bold">Assignee</th>
                  <th className="px-5 py-3.5 font-bold">Priority</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold">Deadline</th>
                  <th className="px-5 py-3.5 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => {
                  const doneSubs = (t.subtasks || []).filter((s) => s.isCompleted).length;
                  const totalSubs = (t.subtasks || []).length;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <button type="button" onClick={() => openTaskDetail(t.id)} className="text-left font-bold text-slate-900 hover:text-indigo-600 cursor-pointer">
                          {t.title}
                        </button>
                        <p className="text-[11px] text-slate-500 mt-0.5">{t.project?.title}</p>
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-400 font-mono">
                          {totalSubs > 0 && <span>Subtasks: {doneSubs}/{totalSubs}</span>}
                          <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {t._count?.comments ?? 0}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-800">{t.assignedTo?.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{t.assignedTo?.department || "General"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${PRIORITY_STYLE[t.priority]}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border cursor-pointer ${
                            t.status === "COMPLETED"
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : t.status === "IN_PROGRESS"
                              ? "bg-blue-50 border-blue-200 text-blue-800"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                        </select>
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
                      <td className="px-5 py-4 text-right space-x-1">
                        <button type="button" onClick={() => openTaskDetail(t.id)} className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-bold text-[11px] cursor-pointer">
                          Open
                        </button>
                        {isManager && (
                          <>
                            <button type="button" onClick={() => openEditTask(t)} title="Edit task" className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleDeleteTask(t.id)} title="Delete task" className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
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
      )}

      {/* Task Detail Modal (Subtasks + Comments) */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 md:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${PRIORITY_STYLE[selectedTask.priority]}`}>
                  {selectedTask.priority}
                </span>
                <h2 className="text-lg font-black text-slate-900 mt-1">{selectedTask.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedTask.project?.title} · Assigned to <strong>{selectedTask.assignedTo?.name}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setSelectedTask(null)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 text-xs text-slate-700 leading-relaxed">
              {selectedTask.description}
            </div>

            {/* Subtasks */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Subtasks Checklist ({(selectedTask.subtasks || []).filter((s) => s.isCompleted).length}/{(selectedTask.subtasks || []).length})
              </h3>
              <div className="space-y-1.5">
                {(selectedTask.subtasks || []).map((sub) => (
                  <div
                    key={sub.id}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSubtask(sub.id)}
                      className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                    >
                      {sub.isCompleted ? <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                      <span className={sub.isCompleted ? "line-through text-slate-400" : "text-slate-800 font-semibold"}>{sub.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubtask(sub.id)}
                      title="Delete subtask"
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add subtask..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button type="button" onClick={handleAddSubtask} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                  Add
                </button>
              </div>
            </div>

            {/* Comments */}
            <div className="space-y-3 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Team Updates &amp; Comments ({(selectedTask.comments || []).length})
              </h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedTask.comments || []).map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                      <span className="font-bold text-slate-800">{c.user?.name || "Team Member"}</span>
                      <span className="font-mono">{new Date(c.createdAt).toLocaleString("en-IN")}</span>
                    </div>
                    <p className="text-slate-700">{c.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder="Write a progress comment..."
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none"
                />
                <button type="button" onClick={handleAddComment} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
