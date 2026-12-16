"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderKanban, Loader2, Calendar, ArrowRight } from "lucide-react";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/work/projects", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setProjects(j.projects || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex items-center gap-3 shadow-2xs">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <FolderKanban className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">My Projects</h1>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Projects where you are assigned or coordinating.</p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
      ) : projects.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-500">
          No projects assigned to you yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">{p.status}</span>
                <span className="uppercase text-slate-500 truncate min-w-0">{p.portal}</span>
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">{p.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Progress ({p.completedTasks}/{p.totalTasks})</span>
                  <span className="font-mono text-indigo-700">{p.progressPercentage}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-indigo-600" style={{ width: `${p.progressPercentage}%` }} />
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-mono text-slate-500 shrink-0">
                  <Calendar className="w-3.5 h-3.5 shrink-0" /> {new Date(p.deadline).toLocaleDateString("en-IN")}
                </span>
                <Link href="/staff/tasks" className="font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 px-2.5 py-1.5 -mr-2.5 rounded-lg hover:bg-indigo-50 shrink-0">
                  <span>Tasks</span> <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
