"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Briefcase,
  ListTodo,
  MapPin,
  Clock,
  AlertTriangle,
  ArrowRight,
  Loader2,
  RefreshCw,
  CalendarDays,
} from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [myTasks, setMyTasks] = useState<any[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, tRes] = await Promise.all([
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/tasks?scope=mine", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
      ]);
      const dJson = await dRes.json();
      const tJson = await tRes.json();
      if (dJson?.success) setStats(dJson.stats);
      if (tJson?.success) setMyTasks((tJson.tasks || []).slice(0, 6));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900">My Staff Dashboard</h1>
            <p className="text-xs text-slate-500">View your assigned tasks, project deadlines &amp; field GPS check-ins.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/staff/field"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Field Check-In</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Link
          href="/staff/field"
          className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-4 shadow-sm active:scale-[0.98] transition-transform flex flex-col justify-between"
        >
          <MapPin className="w-5 h-5 text-emerald-200" />
          <div className="mt-3">
            <p className="text-xs font-black">Live GPS Check-In</p>
            <p className="text-[10px] text-emerald-100 mt-0.5">Attendance &amp; Site Visits</p>
          </div>
        </Link>
        <Link
          href="/staff/tasks"
          className="rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white p-4 shadow-sm active:scale-[0.98] transition-transform flex flex-col justify-between"
        >
          <ListTodo className="w-5 h-5 text-indigo-200" />
          <div className="mt-3">
            <p className="text-xs font-black">My Tasks ({(stats?.pendingTasks ?? 0) + (stats?.inProgressTasks ?? 0)})</p>
            <p className="text-[10px] text-indigo-100 mt-0.5">Update status &amp; subtasks</p>
          </div>
        </Link>
        <Link
          href="/staff/attendance"
          className="col-span-2 sm:col-span-1 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 text-white p-4 shadow-sm active:scale-[0.98] transition-transform flex flex-col justify-between"
        >
          <CalendarDays className="w-5 h-5 text-blue-300" />
          <div className="mt-3">
            <p className="text-xs font-black">My Attendance</p>
            <p className="text-[10px] text-slate-300 mt-0.5">Monthly Calendar &amp; Shift</p>
          </div>
        </Link>
        <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-4">
          <p className="text-[10px] font-bold uppercase text-amber-700 font-mono">Pending</p>
          <p className="text-2xl font-black text-amber-800 mt-1">{stats?.pendingTasks ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4">
          <p className="text-[10px] font-bold uppercase text-emerald-700 font-mono">Completed</p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{stats?.completedTasks ?? 0}</p>
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-black uppercase text-slate-900 font-mono">My Assigned Tasks</h2>
          </div>
          <Link href="/staff/tasks" className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1">
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : myTasks.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">No tasks assigned to you yet.</p>
        ) : (
          <div className="space-y-2.5">
            {myTasks.map((t) => (
              <Link
                key={t.id}
                href={`/staff/tasks?taskId=${t.id}`}
                className="block p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">{t.title}</p>
                  <div className="flex items-center gap-1.5">
                    {t.isOverdue && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold font-mono">
                        <AlertTriangle className="w-3 h-3" /> OVERDUE
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-100 text-slate-700">
                      {t.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
                  <span>{t.project?.title}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                    <Clock className="w-3 h-3" /> {new Date(t.deadline).toLocaleDateString("en-IN")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
