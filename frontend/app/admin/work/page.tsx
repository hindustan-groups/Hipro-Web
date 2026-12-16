"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  FolderKanban,
  ArrowRight,
  Activity,
  Bell,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import WorkNotificationBell from "@/components/work/WorkNotificationBell";
import Employee360Modal from "@/components/work/Employee360Modal";
import { useAutoRefresh } from "@/lib/useAutoRefresh";

interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  overdueTasks: number;
  myPendingTasks: number;
  unreadNotifications: number;
  completionRate: number;
}

export default function WorkSphereOverviewPage() {
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [isManager, setIsManager] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [staffSnapshot, setStaffSnapshot] = useState<{
    date: string;
    totalStaff: number;
    presentCount: number;
    presentNames: string[];
    presentStaff?: Array<{ id: string; name: string }>;
    onLeaveCount: number;
    onLeaveNames: string[];
    onLeaveStaff?: Array<{ id: string; name: string }>;
    notCheckedInCount: number;
    notCheckedInNames: string[];
    notCheckedInStaff?: Array<{ id: string; name: string }>;
    openRequirementsCount: number;
  } | null>(null);
  const [threeSixtyTarget, setThreeSixtyTarget] = useState<{ id: string; date?: string } | null>(null);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [myTasks, setMyTasks] = useState<any[]>([]);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [autoCleanup7Days, setAutoCleanup7Days] = useState(true);
  const [activityBusy, setActivityBusy] = useState(false);
  const [activityMsg, setActivityMsg] = useState<string | null>(null);
  const [opsSummary, setOpsSummary] = useState<{
    sopOnTime: number;
    sopPending: number;
    sopLateOrMissed: number;
    pendingLeaves: number;
    activeNotices: number;
  }>({ sopOnTime: 0, sopPending: 0, sopLateOrMissed: 0, pendingLeaves: 0, activeNotices: 0 });

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const [dashRes, tasksRes, sopRes, lvRes, ntRes] = await Promise.all([
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/tasks?scope=mine", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/sop/daily", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/leaves?status=PENDING", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/notices", { credentials: "include", cache: "no-store" }),
      ]);
      const dashJson = await dashRes.json();
      const tasksJson = await tasksRes.json();
      const sopJson = await sopRes.json();
      const lvJson = await lvRes.json();
      const ntJson = await ntRes.json();

      if (dashJson?.success) {
        setIsManager(Boolean(dashJson.isManager));
        setStats(dashJson.stats);
        if (dashJson.todayStaffSnapshot) setStaffSnapshot(dashJson.todayStaffSnapshot);
        setRecentActivity(dashJson.recentActivity || []);
        if (typeof dashJson.autoCleanup7Days === "boolean") {
          setAutoCleanup7Days(dashJson.autoCleanup7Days);
        }
        setSelectedLogIds([]);
      }
      if (tasksJson?.success) {
        setMyTasks((tasksJson.tasks || []).slice(0, 6));
      }
      setOpsSummary({
        sopOnTime: sopJson?.summary?.onTime ?? 0,
        sopPending: sopJson?.summary?.pending ?? 0,
        sopLateOrMissed: (sopJson?.summary?.late ?? 0) + (sopJson?.summary?.missed ?? 0),
        pendingLeaves: Array.isArray(lvJson?.leaves) ? lvJson.leaves.length : 0,
        activeNotices: Array.isArray(ntJson?.notices) ? ntJson.notices.filter((n: any) => n.isActive).length : 0,
      });
      hasLoadedRef.current = true;
    } catch (err) {
      console.error("Failed to load WorkSphere overview:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000, selectedLogIds.length === 0);

  const toggleSelectLog = (id: string) => {
    setSelectedLogIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllLogs = () => {
    if (selectedLogIds.length === recentActivity.length && recentActivity.length > 0) {
      setSelectedLogIds([]);
    } else {
      setSelectedLogIds(recentActivity.map((log) => log.id));
    }
  };

  const handleToggleAutoCleanup = async () => {
    setActivityBusy(true);
    setActivityMsg(null);
    try {
      const res = await fetch("/api/work/activity-logs/auto-cleanup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ enabled: !autoCleanup7Days }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAutoCleanup7Days(Boolean(json.autoCleanup7Days));
        setActivityMsg(json.message || "Auto-delete setting updated.");
        loadData();
      }
    } finally {
      setActivityBusy(false);
    }
  };

  const handleDeleteLogs = async (deleteAll: boolean) => {
    if (deleteAll && !window.confirm("Delete ALL recent activity logs? This cannot be undone.")) return;
    if (!deleteAll && selectedLogIds.length === 0) return;

    setActivityBusy(true);
    setActivityMsg(null);
    try {
      const res = await fetch("/api/work/activity-logs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(deleteAll ? { deleteAll: true } : { ids: selectedLogIds }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setActivityMsg(json.message || "Activity logs deleted.");
        setSelectedLogIds([]);
        loadData();
      }
    } finally {
      setActivityBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      {/* Header */}
      <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 shadow-sm p-4 sm:p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Briefcase className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                WorkSphere
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                {isManager ? "Admin View" : "Staff"}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 font-display tracking-tight mt-1 leading-snug">
              Projects, Tasks &amp; Team Execution
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
              Track internal projects, deadlines, assigned tasks, subtasks, and real-time completion progress.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/work/projects"
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold"
          >
            <FolderKanban className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Projects</span>
          </Link>
          <Link
            href="/admin/work/tasks"
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
          >
            <ListTodo className="w-3.5 h-3.5 shrink-0" />
            <span>Tasks</span>
          </Link>
        </div>
      </div>

      {/* Today's Live Staff Strength (Total, Present, On Leave, Not Checked-In) */}
      {isManager && staffSnapshot && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <Link href="/admin/users" className="rounded-2xl bg-white border border-slate-200 p-4 hover:border-slate-300 transition">
            <p className="text-[10px] font-bold uppercase text-slate-500 font-mono">Total Active Staff</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{staffSnapshot.totalStaff}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{staffSnapshot.openRequirementsCount} open request(s)</p>
          </Link>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono">Present Today</p>
              <Link href="/admin/work/attendance" className="text-[10px] font-bold text-emerald-700 hover:underline">Calendar →</Link>
            </div>
            <p className="text-2xl font-black text-emerald-900">{staffSnapshot.presentCount}</p>
            {staffSnapshot.presentStaff && staffSnapshot.presentStaff.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {staffSnapshot.presentStaff.slice(0, 6).map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setThreeSixtyTarget({ id: s.id, date: staffSnapshot.date })}
                    className={`${idx >= 3 ? "hidden sm:inline-flex" : "inline-flex"} px-2 py-0.5 rounded-full bg-white/80 hover:bg-white border border-emerald-300 text-[10px] font-bold text-emerald-900 cursor-pointer whitespace-nowrap`}
                  >
                    {s.name}
                  </button>
                ))}
                {staffSnapshot.presentStaff.length > 3 && (
                  <span className="sm:hidden text-[10px] text-emerald-800 font-bold">+{staffSnapshot.presentStaff.length - 3}</span>
                )}
                {staffSnapshot.presentStaff.length > 6 && (
                  <span className="hidden sm:inline text-[10px] text-emerald-800 font-bold">+{staffSnapshot.presentStaff.length - 6}</span>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-emerald-800 truncate">{staffSnapshot.presentNames.join(", ") || "No check-ins yet"}</p>
            )}
          </div>
          <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase text-teal-700 font-mono">On Leave Today</p>
              <Link href="/admin/work/attendance" className="text-[10px] font-bold text-teal-700 hover:underline">Leaves →</Link>
            </div>
            <p className="text-2xl font-black text-teal-900">{staffSnapshot.onLeaveCount}</p>
            {staffSnapshot.onLeaveStaff && staffSnapshot.onLeaveStaff.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {staffSnapshot.onLeaveStaff.slice(0, 6).map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setThreeSixtyTarget({ id: s.id, date: staffSnapshot.date })}
                    className={`${idx >= 3 ? "hidden sm:inline-flex" : "inline-flex"} px-2 py-0.5 rounded-full bg-white/80 hover:bg-white border border-teal-300 text-[10px] font-bold text-teal-900 cursor-pointer whitespace-nowrap`}
                  >
                    {s.name}
                  </button>
                ))}
                {staffSnapshot.onLeaveStaff.length > 3 && (
                  <span className="sm:hidden text-[10px] text-teal-800 font-bold">+{staffSnapshot.onLeaveStaff.length - 3}</span>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-teal-800 truncate">{staffSnapshot.onLeaveNames.join(", ") || "None on approved leave"}</p>
            )}
          </div>
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase text-rose-700 font-mono">Not Checked-In Today</p>
              <Link href="/admin/work/attendance" className="text-[10px] font-bold text-rose-700 hover:underline">Mark →</Link>
            </div>
            <p className="text-2xl font-black text-rose-900">{staffSnapshot.notCheckedInCount}</p>
            {staffSnapshot.notCheckedInStaff && staffSnapshot.notCheckedInStaff.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {staffSnapshot.notCheckedInStaff.slice(0, 6).map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setThreeSixtyTarget({ id: s.id, date: staffSnapshot.date })}
                    className={`${idx >= 3 ? "hidden sm:inline-flex" : "inline-flex"} px-2 py-0.5 rounded-full bg-white/80 hover:bg-white border border-rose-300 text-[10px] font-bold text-rose-900 cursor-pointer whitespace-nowrap`}
                  >
                    {s.name}
                  </button>
                ))}
                {staffSnapshot.notCheckedInStaff.length > 3 && (
                  <span className="sm:hidden text-[10px] text-rose-800 font-bold">+{staffSnapshot.notCheckedInStaff.length - 3}</span>
                )}
                {staffSnapshot.notCheckedInStaff.length > 6 && (
                  <span className="hidden sm:inline text-[10px] text-rose-800 font-bold">+{staffSnapshot.notCheckedInStaff.length - 6}</span>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-rose-800 truncate">{staffSnapshot.notCheckedInNames.join(", ") || "Everyone accounted for!"}</p>
            )}
          </div>
        </div>
      )}

      {/* Today's Operations Strip (SOPs, Leaves & Notices) */}
      {isManager && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <Link href="/admin/work/sop" className="rounded-2xl bg-violet-50 border border-violet-200 p-4 flex items-center justify-between hover:bg-violet-100/70 transition-colors">
            <div>
              <p className="text-[10px] font-bold uppercase text-violet-700 font-mono">Today&apos;s Daily SOPs</p>
              <p className="font-black text-violet-950 mt-0.5">
                {opsSummary.sopOnTime} On Time · {opsSummary.sopPending} Pending · {opsSummary.sopLateOrMissed} Late/Missed
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-violet-600 shrink-0" />
          </Link>
          <Link href="/admin/work/attendance" className="rounded-2xl bg-teal-50 border border-teal-200 p-4 flex items-center justify-between hover:bg-teal-100/70 transition-colors">
            <div>
              <p className="text-[10px] font-bold uppercase text-teal-700 font-mono">Leave Requests</p>
              <p className="font-black text-teal-950 mt-0.5">
                {opsSummary.pendingLeaves} Pending Approval
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-teal-600 shrink-0" />
          </Link>
          <Link href="/admin/work/notices" className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between hover:bg-amber-100/70 transition-colors">
            <div>
              <p className="text-[10px] font-bold uppercase text-amber-700 font-mono">Notice Board</p>
              <p className="font-black text-amber-950 mt-0.5">
                {opsSummary.activeNotices} Active Notice(s)
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-600 shrink-0" />
          </Link>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Projects</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats?.totalProjects ?? 0}</p>
          <p className="text-[10px] text-indigo-600 font-semibold mt-0.5">{stats?.activeProjects ?? 0} active</p>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Total Tasks</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats?.totalTasks ?? 0}</p>
          <p className="text-[10px] text-slate-500 font-semibold mt-0.5">{stats?.completionRate ?? 0}% done</p>
        </div>
        <div className="rounded-2xl bg-amber-50/70 border border-amber-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 font-mono">Pending</p>
          <p className="text-2xl font-black text-amber-800 mt-1">{stats?.pendingTasks ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-blue-50/70 border border-blue-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 font-mono">In Progress</p>
          <p className="text-2xl font-black text-blue-800 mt-1">{stats?.inProgressTasks ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 font-mono">Completed</p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{stats?.completedTasks ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-red-50/70 border border-red-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-red-700 font-mono">Overdue</p>
          <p className="text-2xl font-black text-red-800 mt-1">{stats?.overdueTasks ?? 0}</p>
        </div>
      </div>

      {/* Main Split: My Tasks + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <ListTodo className="w-4 h-4 text-indigo-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 font-mono truncate">
                My Assigned Tasks ({stats?.myPendingTasks ?? 0} Open)
              </h2>
            </div>
            <Link href="/admin/work/tasks" className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 shrink-0">
              <span>Open Full Board</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
            </div>
          ) : myTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No tasks assigned to you right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {myTasks.map((task) => (
                <Link
                  key={task.id}
                  href={`/admin/work/tasks?taskId=${task.id}`}
                  className="block p-3.5 rounded-2xl border border-slate-200/80 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 truncate">{task.title}</p>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {task.isOverdue && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold font-mono">
                          <AlertTriangle className="w-3 h-3" /> OVERDUE
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                          task.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : task.status === "IN_PROGRESS"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
                    <span className="truncate">{task.project?.title || "Project"}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] shrink-0">
                      <Clock className="w-3 h-3" />
                      {new Date(task.deadline).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 font-mono">
                Recent Activity
              </h2>
              {(stats?.unreadNotifications ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold font-mono">
                  <Bell className="w-3 h-3" /> {stats?.unreadNotifications}
                </span>
              )}
            </div>

            {isManager && (
              <button
                type="button"
                disabled={activityBusy}
                onClick={handleToggleAutoCleanup}
                title="Automatically delete activity logs older than 7 days"
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono border transition-colors cursor-pointer disabled:opacity-50 ${
                  autoCleanup7Days
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                }`}
              >
                7-Day Auto-Delete: {autoCleanup7Days ? "ON" : "OFF"}
              </button>
            )}
          </div>

          {isManager && recentActivity.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-[11px]">
              <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedLogIds.length === recentActivity.length && recentActivity.length > 0}
                  onChange={toggleSelectAllLogs}
                  className="w-3.5 h-3.5 rounded text-indigo-600 cursor-pointer"
                />
                <span>Select All ({recentActivity.length})</span>
              </label>
              <div className="flex items-center gap-1.5">
                {selectedLogIds.length > 0 && (
                  <button
                    type="button"
                    disabled={activityBusy}
                    onClick={() => handleDeleteLogs(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-[10px] cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete ({selectedLogIds.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={activityBusy}
                  onClick={() => handleDeleteLogs(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-red-700 border border-red-200 font-bold text-[10px] cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete All</span>
                </button>
              </div>
            </div>
          )}

          {activityMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 text-[11px] font-bold flex items-center justify-between">
              <span>{activityMsg}</span>
              <button type="button" onClick={() => setActivityMsg(null)} className="cursor-pointer">✕</button>
            </div>
          )}

          {recentActivity.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No recent work activity logged yet.</p>
          ) : (
            <div className="space-y-3">
              {recentActivity.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5 text-xs">
                  {isManager ? (
                    <input
                      type="checkbox"
                      checked={selectedLogIds.includes(log.id)}
                      onChange={() => toggleSelectLog(log.id)}
                      className="w-3.5 h-3.5 rounded text-indigo-600 mt-0.5 shrink-0 cursor-pointer"
                    />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-slate-800 font-medium leading-snug">{log.description}</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {new Date(log.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {threeSixtyTarget && (
        <Employee360Modal
          employeeId={threeSixtyTarget.id}
          initialDate={threeSixtyTarget.date}
          onClose={() => setThreeSixtyTarget(null)}
          onDataUpdated={() => void loadData({ silent: true })}
        />
      )}
    </div>
  );
}
