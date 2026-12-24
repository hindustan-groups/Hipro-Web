"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  ArrowLeft,
  Loader2,
  FolderKanban,
  ListTodo,
  Users,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Printer,
} from "lucide-react";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv } from "@/lib/exportUtils";

export default function WorkReportsPage() {
  const [tab, setTab] = useState<"projects" | "tasks" | "staff">("projects");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportData, setReportData] = useState<any>(null);
  const [threeSixtyEmpId, setThreeSixtyEmpId] = useState<string | null>(null);
  const [showPrintReport, setShowPrintReport] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/work/reports/overview", {
        credentials: "include",
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Manager or Admin permission required to view reports.");
        return;
      }
      setReportData(json);
    } catch {
      setError("Failed to load WorkSphere reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCurrentCsv = () => {
    if (!reportData) return;
    const today = new Date().toISOString().split("T")[0];

    if (tab === "projects") {
      downloadExcelCsv(
        `worksphere-projects-report-${today}.csv`,
        ["Title", "Division", "Status", "Manager", "Total Tasks", "Completed", "Pending", "In Progress", "Overdue", "Progress %", "Deadline"],
        (reportData.projects || []).map((p: any) => [
          p.title,
          p.portal,
          p.status,
          p.manager,
          p.totalTasks,
          p.completedTasks,
          p.pendingTasks,
          p.inProgressTasks,
          p.overdueTasks,
          `${p.progressPercentage}%`,
          new Date(p.deadline).toLocaleDateString("en-IN"),
        ])
      );
    } else if (tab === "tasks") {
      downloadExcelCsv(
        `worksphere-tasks-report-${today}.csv`,
        ["Task", "Project", "Assigned To", "Department", "Priority", "Status", "Overdue", "Deadline"],
        (reportData.tasks || []).map((t: any) => [
          t.title,
          t.projectTitle,
          t.assignedToName,
          t.department,
          t.priority,
          t.status,
          t.isOverdue ? "YES" : "NO",
          new Date(t.deadline).toLocaleDateString("en-IN"),
        ])
      );
    } else {
      downloadExcelCsv(
        `worksphere-staff-performance-${today}.csv`,
        ["Staff Name", "Email", "Department", "Designation", "Assigned Tasks", "Completed", "In Progress", "Pending", "Overdue", "Completion Rate", "Field Check-Ins", "Site Visits"],
        (reportData.employees || []).map((e: any) => [
          e.name,
          e.email,
          e.department,
          e.designation,
          e.assignedTasks,
          e.completedTasks,
          e.inProgressTasks,
          e.pendingTasks,
          e.overdueTasks,
          `${e.completionRate}%`,
          e.checkInsCount,
          e.siteVisitsCount,
        ])
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 pb-6 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/90 border border-slate-200/80 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to WorkSphere</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BarChart3 className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug">Reports &amp; CSV Export</h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Project progress, priority breakdown &amp; staff metrics.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={loadReports}
            aria-label="Refresh reports"
            className="w-10 h-10 sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            disabled={!reportData}
            onClick={handleExportCurrentCsv}
            className="flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={!reportData}
            onClick={() => setShowPrintReport(true)}
            className="flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-3xl bg-red-50 border border-red-200 p-8 text-center text-xs font-bold text-red-700">
          {error}
        </div>
      ) : loading || !reportData ? (
        <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>
      ) : (
        <>
          {/* Visual Analytics Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-3xl bg-white border border-slate-200/90 p-6 space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Task Status &amp; Priority Breakdown ({reportData.taskSummary.total} Tasks)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <p className="text-[10px] font-bold text-amber-700 font-mono">PENDING</p>
                  <p className="text-lg font-black text-amber-900">{reportData.taskSummary.pending}</p>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                  <p className="text-[10px] font-bold text-blue-700 font-mono">IN PROGRESS</p>
                  <p className="text-lg font-black text-blue-900">{reportData.taskSummary.inProgress}</p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <p className="text-[10px] font-bold text-emerald-700 font-mono">COMPLETED</p>
                  <p className="text-lg font-black text-emerald-900">{reportData.taskSummary.completed}</p>
                </div>
                <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
                  <p className="text-[10px] font-bold text-red-700 font-mono">OVERDUE</p>
                  <p className="text-lg font-black text-red-900">{reportData.taskSummary.overdue}</p>
                </div>
              </div>
              <div className="space-y-2 pt-2 text-xs">
                {[
                  { label: "URGENT", count: reportData.taskSummary.priority.urgent, color: "bg-red-600" },
                  { label: "HIGH", count: reportData.taskSummary.priority.high, color: "bg-orange-500" },
                  { label: "MEDIUM", count: reportData.taskSummary.priority.medium, color: "bg-blue-600" },
                  { label: "LOW", count: reportData.taskSummary.priority.low, color: "bg-slate-400" },
                ].map((item) => {
                  const pct = reportData.taskSummary.total > 0 ? Math.round((item.count / reportData.taskSummary.total) * 100) : 0;
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between font-mono text-[11px] font-bold">
                        <span>{item.label}</span>
                        <span>{item.count} ({pct}%)</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200/90 p-6 space-y-4">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                Project Progress Overview ({reportData.projectSummary.total} Projects)
              </h2>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {(reportData.projects || []).slice(0, 6).map((p: any) => (
                  <div key={p.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 truncate">{p.title}</span>
                      <span className="font-mono text-[11px] font-bold text-indigo-700 shrink-0">
                        {p.progressPercentage}% ({p.completedTasks}/{p.totalTasks})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500" style={{ width: `${p.progressPercentage}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Report Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("projects")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === "projects" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" /> Project Report ({reportData.projects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("tasks")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === "tasks" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" /> Task Report ({reportData.tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("staff")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === "staff" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Staff Performance ({reportData.employees.length})
            </button>
          </div>

          {/* Report Cards (Mobile) + Table (Desktop) */}
          <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
            {/* Mobile App Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {tab === "projects" && reportData.projects.map((p: any) => (
                <div key={p.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-black text-slate-900">{p.title}</p>
                    <span className="font-mono font-bold text-indigo-700 shrink-0">{p.progressPercentage}%</span>
                  </div>
                  <p className="text-[11px] text-slate-500">{p.manager} · {p.status}</p>
                  <p className="font-mono text-[11px] text-slate-600">Tasks: {p.completedTasks}/{p.totalTasks} · Overdue: <strong className="text-red-600">{p.overdueTasks}</strong></p>
                </div>
              ))}
              {tab === "tasks" && reportData.tasks.map((t: any) => (
                <div key={t.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-black text-slate-900">{t.title}</p>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 shrink-0">{t.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">{t.projectTitle} · {t.assignedToName} · {t.priority}</p>
                  <p className="font-mono text-[11px] text-slate-600">Due: {new Date(t.deadline).toLocaleDateString("en-IN")} {t.isOverdue ? "· OVERDUE" : ""}</p>
                </div>
              ))}
              {tab === "staff" && reportData.employees.map((e: any) => (
                <div
                  key={e.id}
                  onClick={() => setThreeSixtyEmpId(e.id)}
                  className="p-4 space-y-1.5 text-xs hover:bg-indigo-50/40 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-black text-indigo-700">{e.name} →</p>
                      <p className="text-[11px] text-slate-500">{e.designation} · {e.department}</p>
                    </div>
                    <span className="font-mono font-bold text-indigo-700 shrink-0">{e.completionRate}%</span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-600">
                    Assigned: {e.assignedTasks} · Done: {e.completedTasks} · Overdue: {e.overdueTasks} · GPS: {e.checkInsCount}
                  </p>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
            {tab === "projects" && (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Project</th>
                    <th className="px-5 py-3.5 font-bold">Manager</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 font-bold">Tasks (Done/Total)</th>
                    <th className="px-5 py-3.5 font-bold">Overdue</th>
                    <th className="px-5 py-3.5 font-bold">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.projects.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-slate-900">{p.title}</td>
                      <td className="px-5 py-3.5">{p.manager}</td>
                      <td className="px-5 py-3.5 font-mono text-[10px] font-bold">{p.status}</td>
                      <td className="px-5 py-3.5 font-mono">{p.completedTasks} / {p.totalTasks}</td>
                      <td className="px-5 py-3.5 font-mono text-red-600 font-bold">{p.overdueTasks}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-indigo-700">{p.progressPercentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "tasks" && (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Task</th>
                    <th className="px-5 py-3.5 font-bold">Project</th>
                    <th className="px-5 py-3.5 font-bold">Assigned To</th>
                    <th className="px-5 py-3.5 font-bold">Priority</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 font-bold">Deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.tasks.map((t: any) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-bold text-slate-900">{t.title}</td>
                      <td className="px-5 py-3.5">{t.projectTitle}</td>
                      <td className="px-5 py-3.5">{t.assignedToName}</td>
                      <td className="px-5 py-3.5 font-mono text-[10px] font-bold">{t.priority}</td>
                      <td className="px-5 py-3.5 font-mono text-[10px] font-bold">{t.status}</td>
                      <td className="px-5 py-3.5 font-mono">
                        {new Date(t.deadline).toLocaleDateString("en-IN")}
                        {t.isOverdue && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-red-600 font-bold">
                            <AlertTriangle className="w-3 h-3" /> OVERDUE
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === "staff" && (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Staff Member</th>
                    <th className="px-5 py-3.5 font-bold">Department</th>
                    <th className="px-5 py-3.5 font-bold">Assigned</th>
                    <th className="px-5 py-3.5 font-bold">Completed</th>
                    <th className="px-5 py-3.5 font-bold">Overdue</th>
                    <th className="px-5 py-3.5 font-bold">Completion %</th>
                    <th className="px-5 py-3.5 font-bold">Field GPS / Visits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportData.employees.map((e: any) => (
                    <tr
                      key={e.id}
                      onClick={() => setThreeSixtyEmpId(e.id)}
                      className="hover:bg-indigo-50/40 cursor-pointer"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-indigo-700 hover:underline">{e.name} →</p>
                        <p className="text-[10px] text-slate-400 font-mono">{e.designation}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[11px]">{e.department}</td>
                      <td className="px-5 py-3.5 font-mono font-bold">{e.assignedTasks}</td>
                      <td className="px-5 py-3.5 font-mono text-emerald-700 font-bold">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {e.completedTasks}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-red-600 font-bold">{e.overdueTasks}</td>
                      <td className="px-5 py-3.5 font-mono font-bold text-indigo-700">{e.completionRate}%</td>
                      <td className="px-5 py-3.5 font-mono text-[11px]">
                        {e.checkInsCount} Check-Ins · {e.siteVisitsCount} Visits
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            </div>
          </div>
        </>
      )}

      {threeSixtyEmpId && (
        <Employee360Modal
          employeeId={threeSixtyEmpId}
          onClose={() => setThreeSixtyEmpId(null)}
          onDataUpdated={loadReports}
        />
      )}

      {reportData && showPrintReport && (
        <PrintableReportSheet
          isOpen={showPrintReport}
          onClose={() => setShowPrintReport(false)}
          title={`WorkSphere ${tab === "projects" ? "Projects" : tab === "tasks" ? "Tasks" : "Staff Performance"} Report`}
          subtitle="Comprehensive Operations Summary & Accountability Metrics"
          ventureName="WorkSphere Analytics"
          kpis={[
            { label: "Projects", value: reportData.projectSummary?.total ?? 0, tone: "indigo" },
            { label: "Total Tasks", value: reportData.taskSummary?.total ?? 0, tone: "slate" },
            { label: "Completed", value: reportData.taskSummary?.completed ?? 0, tone: "emerald" },
            { label: "Overdue", value: reportData.taskSummary?.overdue ?? 0, tone: "rose" },
          ]}
          columns={
            tab === "projects"
              ? [
                  { key: "title", label: "Project" },
                  { key: "portal", label: "Division" },
                  { key: "manager", label: "Manager" },
                  { key: "status", label: "Status" },
                  { key: "progress", label: "Progress", align: "right" },
                ]
              : tab === "tasks"
              ? [
                  { key: "title", label: "Task" },
                  { key: "project", label: "Project" },
                  { key: "assignee", label: "Assigned To" },
                  { key: "priority", label: "Priority" },
                  { key: "status", label: "Status" },
                ]
              : [
                  { key: "name", label: "Staff" },
                  { key: "dept", label: "Department" },
                  { key: "assigned", label: "Assigned", align: "right" },
                  { key: "completed", label: "Done", align: "right" },
                  { key: "rate", label: "Rate", align: "right" },
                ]
          }
          rows={
            tab === "projects"
              ? (reportData.projects || []).map((p: any) => ({
                  title: p.title,
                  portal: p.portal,
                  manager: p.manager,
                  status: p.status,
                  progress: `${p.progressPercentage}% (${p.completedTasks}/${p.totalTasks})`,
                }))
              : tab === "tasks"
              ? (reportData.tasks || []).map((t: any) => ({
                  title: t.title,
                  project: t.projectTitle,
                  assignee: t.assignedToName,
                  priority: t.priority,
                  status: `${t.status}${t.isOverdue ? " (OVERDUE)" : ""}`,
                }))
              : (reportData.employees || []).map((e: any) => ({
                  name: `${e.name} (${e.designation})`,
                  dept: e.department,
                  assigned: e.assignedTasks,
                  completed: e.completedTasks,
                  rate: `${e.completionRate}%`,
                }))
          }
          onDownloadCsv={handleExportCurrentCsv}
        />
      )}
    </div>
  );
}
