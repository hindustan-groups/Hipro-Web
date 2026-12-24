"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderKanban, Loader2, Calendar, ArrowRight, Eye, X, AlertTriangle } from "lucide-react";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<any | null>(null);

  useEffect(() => {
    fetch("/api/work/projects", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) setProjects(j.projects || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const syncHighlight = (href?: string) => {
      const pId = getSearchParamsFromHrefOrWindow(href).get("projectId");
      if (pId) setHighlightedId(pId);
    };
    syncHighlight();
    const onNotifNav = (e: Event) => {
      syncHighlight((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, []);

  useEffect(() => {
    if (!loading && highlightedId) {
      document.getElementById(`project-${highlightedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, highlightedId, projects.length]);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex items-center gap-3 shadow-2xs">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <FolderKanban className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">My Projects</h1>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Tap any project to read full scope &amp; check tasks.</p>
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
            <div
              key={p.id}
              id={`project-${p.id}`}
              className={`rounded-3xl bg-white border border-t-4 border-t-indigo-600 p-4 sm:p-6 space-y-4 shadow-2xs hover:shadow-md transition-all ${
                highlightedId === p.id ? "border-indigo-500 ring-2 ring-indigo-300 shadow-md" : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">{p.status}</span>
                <span className="uppercase text-slate-500 truncate min-w-0">{p.portal}</span>
              </div>
              <button type="button" onClick={() => setSelectedProject(p)} className="text-left block w-full cursor-pointer group">
                <h3 className="text-sm font-black text-slate-900 group-hover:text-indigo-700 break-words">{p.title}</h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed whitespace-pre-wrap break-words line-clamp-4">{p.description}</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 mt-1.5">
                  <Eye className="w-3 h-3" /> Read full details
                </span>
              </button>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Progress ({p.completedTasks}/{p.totalTasks})</span>
                  <span className="font-mono text-indigo-700">{p.progressPercentage}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500" style={{ width: `${p.progressPercentage}%` }} />
                </div>
                {p.overdueTasks > 0 && (
                  <p className="text-[10px] font-bold text-red-600 inline-flex items-center gap-1 pt-0.5">
                    <AlertTriangle className="w-3 h-3" /> {p.overdueTasks} overdue task(s)
                  </p>
                )}
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 font-mono text-slate-500 shrink-0">
                  <Calendar className="w-3.5 h-3.5 shrink-0" /> {new Date(p.deadline).toLocaleDateString("en-IN")}
                </span>
                <Link href={`/staff/tasks?projectId=${p.id}`} className="font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 px-2.5 py-1.5 -mr-2.5 rounded-lg hover:bg-indigo-50 shrink-0">
                  <span>Tasks</span> <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProject && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedProject(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[88dvh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200 text-xs"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold font-mono">{selectedProject.status}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold uppercase font-mono">{selectedProject.portal}</span>
                </div>
                <h2 className="text-lg font-black text-slate-900 break-words">{selectedProject.title}</h2>
              </div>
              <button type="button" onClick={() => setSelectedProject(null)} aria-label="Close" className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <p className="text-[10px] font-black uppercase text-slate-400 mb-1">Full Scope &amp; Details</p>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">{selectedProject.description}</p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="font-mono text-slate-500">Deadline: {new Date(selectedProject.deadline).toLocaleDateString("en-IN")}</span>
              <Link href={`/staff/tasks?projectId=${selectedProject.id}`} className="h-10 px-4 rounded-xl bg-indigo-600 text-white font-bold inline-flex items-center gap-1.5">
                Open Tasks <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
