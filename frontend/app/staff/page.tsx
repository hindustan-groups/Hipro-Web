"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAutoRefresh } from "@/lib/useAutoRefresh";
import GPSMapCameraModal from "@/components/work/GPSMapCameraModal";
import { preloadFaceDetector } from "@/lib/faceDetector";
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
  Megaphone,
  Building2,
  ClipboardCheck,
  ShieldCheck,
  LogIn,
  LogOut,
  Camera,
  CheckCircle2,
  Users,
} from "lucide-react";
import {
  getGrantedModulesForStaff,
  parseUserPermissions,
  type GrantedModuleItem,
} from "@/lib/grantedModules";
import {
  getSearchParamsFromHrefOrWindow,
  WORK_NOTIF_NAV_EVENT,
} from "@/lib/workNotifications";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [stats, setStats] = useState<any>(null);
  const [myTasks, setMyTasks] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [orgInfo, setOrgInfo] = useState<any>(null);
  const [grantedModules, setGrantedModules] = useState<GrantedModuleItem[]>([]);
  const [openingHref, setOpeningHref] = useState<string | null>(null);
  const [todayStatus, setTodayStatus] = useState<any>(null);
  const [punchModalOpen, setPunchModalOpen] = useState(false);
  const [punchModalMode, setPunchModalMode] = useState<"ATTENDANCE" | "DESTINATION">("ATTENDANCE");
  const [punchInitialType, setPunchInitialType] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");

  const loadData = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent && !hasLoadedRef.current) setLoading(true);
    try {
      const [dRes, tRes, nRes, oRes, meRes, stRes] = await Promise.all([
        fetch("/api/work/dashboard", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/tasks?scope=mine", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/notices", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/work/org-config", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
        fetch("/api/auth/staff-me", { credentials: "include", cache: "no-store" }),
        fetch("/api/work/attendance/today-status", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }),
      ]);
      const dJson = await dRes.json();
      const tJson = await tRes.json();
      const nJson = await nRes.json();
      const oJson = await oRes.json();
      const meJson = await meRes.json().catch(() => null);
      const stJson = await stRes.json().catch(() => null);
      if (dJson?.success) setStats(dJson.stats);
      if (tJson?.success) setMyTasks((tJson.tasks || []).slice(0, 6));
      if (nJson?.success) setNotices(nJson.notices || []);
      if (oJson?.success) setOrgInfo(oJson);
      if (stJson?.success) setTodayStatus(stJson);
      if (meJson?.success && meJson?.data) {
        const perms = parseUserPermissions(meJson.data.permissions);
        setGrantedModules(getGrantedModulesForStaff(perms));
      }
      hasLoadedRef.current = true;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOpenGrantedModule = async (mod: GrantedModuleItem) => {
    if (mod.portalTarget === "staff") {
      router.push(mod.href);
      return;
    }
    setOpeningHref(mod.href);
    try {
      const res = await fetch("/api/auth/staff-console-session", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        window.alert(json?.message || "Could not open this module. Please sign in again.");
        return;
      }
      router.push(mod.href);
    } catch {
      window.alert("Network error opening module. Please try again.");
    } finally {
      setOpeningHref(null);
    }
  };

  useEffect(() => {
    void loadData();
    preloadFaceDetector().catch(() => {});
  }, [loadData]);

  useEffect(() => {
    const scrollToNotices = (href?: string) => {
      if (getSearchParamsFromHrefOrWindow(href).get("section") === "notices") {
        setTimeout(() => {
          document.getElementById("notices-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 120);
      }
    };
    if (!loading && notices.length > 0) scrollToNotices();
    const onNotifNav = (e: Event) => {
      scrollToNotices((e as CustomEvent<{ href?: string }>).detail?.href);
    };
    window.addEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
    return () => window.removeEventListener(WORK_NOTIF_NAV_EVENT, onNotifNav);
  }, [loading, notices.length]);

  const silentRefresh = useCallback(() => loadData({ silent: true }), [loadData]);
  useAutoRefresh(silentRefresh, 30000);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-slate-900 leading-snug truncate">My Staff Workspace</h1>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">Assigned tasks, deadlines &amp; field GPS check-ins.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Refresh dashboard"
            className="w-10 h-10 sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {orgInfo?.workFeatureControls?.fieldGpsEnabled !== false && (
            <button
              type="button"
              onClick={() => {
                setPunchModalMode("ATTENDANCE");
                setPunchInitialType(todayStatus?.isCheckedInNow ? "CHECK_OUT" : "CHECK_IN");
                setPunchModalOpen(true);
              }}
              className={`flex-1 sm:flex-none h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-white text-xs font-bold whitespace-nowrap shadow-2xs cursor-pointer ${
                todayStatus?.isCheckedInNow
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              {todayStatus?.isCheckedInNow ? (
                <>
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>1-Tap Check-Out</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>1-Tap Check-In</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Today's Live 1-Tap Attendance & Shift Status Hero */}
      {orgInfo?.workFeatureControls?.fieldGpsEnabled !== false && (
        <div
          className={`rounded-3xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 shadow-2xs ${
            todayStatus?.isCheckedInNow
              ? "bg-emerald-50/75 border-emerald-200"
              : todayStatus?.hasCheckedOut
              ? "bg-indigo-50/70 border-indigo-200"
              : "bg-white border-slate-200"
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                todayStatus?.isCheckedInNow
                  ? "bg-emerald-600 text-white"
                  : todayStatus?.hasCheckedOut
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-900 text-white"
              }`}
            >
              {todayStatus?.hasCheckedOut && !todayStatus?.isCheckedInNow ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-black text-slate-900">
                {!todayStatus?.hasCheckedIn
                  ? "Ready for Morning Check-In"
                  : todayStatus?.isCheckedInNow
                  ? `Active On Duty · Checked In at ${todayStatus.firstCheckIn?.timeLabel || "Today"}`
                  : `Shift Completed · Out at ${todayStatus.lastCheckOut?.timeLabel || "Today"} (${todayStatus.workedHoursToday || 0}h)`}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {!todayStatus?.hasCheckedIn
                  ? "Tap Check-In to mark today's GPS + face attendance (Check-Out unlocks after Check-In)."
                  : todayStatus?.isCheckedInNow
                  ? `Logged ${todayStatus.workedHoursToday || 0}h so far · Check-Out karne ke baad Daily SOP & Work Report unlock hoga.`
                  : "Aapka Check-Out ho gaya hai — ab Daily SOP & Work Report submit kar sakte hain."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {!todayStatus?.isCheckedInNow && (
              <button
                type="button"
                onClick={() => {
                  setPunchModalMode("ATTENDANCE");
                  setPunchInitialType("CHECK_IN");
                  setPunchModalOpen(true);
                }}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{todayStatus?.hasCheckedIn ? "New Check-In" : "Check-In"}</span>
              </button>
            )}
            {todayStatus?.isCheckedInNow && (
              <button
                type="button"
                onClick={() => {
                  setPunchModalMode("ATTENDANCE");
                  setPunchInitialType("CHECK_OUT");
                  setPunchModalOpen(true);
                }}
                className="h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Check-Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPunchModalMode("DESTINATION");
                setPunchModalOpen(true);
              }}
              className="h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Site Visit</span>
            </button>
            {todayStatus?.hasCheckedOut && !todayStatus?.isCheckedInNow && (
              <Link
                href="/staff/sop"
                className="col-span-2 sm:col-span-1 h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap"
              >
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Fill Daily SOP →</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* My Office, Assigned Companies & Marketing Responsibility */}
      {orgInfo?.myAssignment && (
        <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center gap-2 text-xs shadow-2xs">
          <span className="inline-flex items-center gap-1.5 font-black text-slate-800 uppercase text-[10px] font-mono mr-1">
            <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" /> <span>My Workspace:</span>
          </span>
          {orgInfo.myAssignment.officeId && (
            <span className="px-2.5 py-1 rounded-xl bg-slate-900 text-white font-bold text-[11px]">
              Office: {(orgInfo.officeBranches || []).find((b: any) => b.id === orgInfo.myAssignment.officeId)?.name || orgInfo.myAssignment.officeId}
            </span>
          )}
          {(orgInfo.myAssignment.ventureIds || []).map((vid: string) => (
            <span key={vid} className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[11px]">
              {(orgInfo.ventures || []).find((v: any) => v.id === vid)?.name || vid}
            </span>
          ))}
          {(orgInfo.myAssignment.marketingVentures || []).map((mid: string) => (
            <span key={`mk-${mid}`} className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
              Marketing: {(orgInfo.ventures || []).find((v: any) => v.id === mid)?.name || mid}
            </span>
          ))}
        </div>
      )}

      {/* My Granted Portals & Role Access (Live from RBAC Permissions) */}
      {grantedModules.length > 0 && (
        <div className="rounded-3xl bg-white border border-indigo-200/80 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                  My Assigned Portals &amp; Access ({grantedModules.length})
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  Modules &amp; consoles granted by Master HQ for your role
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {grantedModules.map((mod) => {
              const badgeColor =
                mod.tone === "emerald"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : mod.tone === "blue"
                  ? "bg-blue-50 text-blue-700 border-blue-200"
                  : mod.tone === "orange"
                  ? "bg-orange-50 text-orange-700 border-orange-200"
                  : mod.tone === "amber"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : mod.tone === "violet"
                  ? "bg-violet-50 text-violet-700 border-violet-200"
                  : mod.tone === "indigo"
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-slate-100 text-slate-700 border-slate-200";
              return (
                <button
                  key={mod.id}
                  type="button"
                  disabled={openingHref === mod.href}
                  onClick={() => void handleOpenGrantedModule(mod)}
                  className="text-left p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-slate-50/70 hover:bg-white transition-all active:scale-[0.98] flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-black font-mono border shrink-0 ${badgeColor}`}>
                        {mod.badge}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 truncate">
                        {mod.category}
                      </span>
                    </div>
                    <p className="text-xs font-black text-slate-900 truncate">
                      {openingHref === mod.href ? "Opening..." : mod.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{mod.subtitle}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Official Company Notice Board */}
      {notices.length > 0 && (
        <div id="notices-section" className="rounded-3xl bg-amber-50/70 border border-amber-200 p-4 sm:p-5 space-y-3 scroll-mt-20">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="w-4 h-4 text-amber-600 shrink-0" />
            <h2 className="text-xs font-black uppercase tracking-wider text-amber-950 font-mono truncate">
              Official Notice Board ({notices.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notices.slice(0, 4).map((n) => (
              <div key={n.id} className="rounded-2xl bg-white border border-amber-200/80 p-3.5 space-y-1 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-black text-slate-900 min-w-0 flex-1 break-words">{n.title}</span>
                  <span className={`px-2 py-0.5 rounded font-mono text-[9px] font-black shrink-0 ${
                    n.priority === "URGENT"
                      ? "bg-red-100 text-red-800"
                      : n.priority === "IMPORTANT"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                    {n.priority}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {orgInfo?.workFeatureControls?.fieldGpsEnabled !== false && (
          <Link
            href="/staff/field"
            className="rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 p-4 shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="mt-3 min-w-0">
              <p className="text-xs font-black text-slate-900 truncate">Live GPS Check-In</p>
              <p className="text-[10px] text-slate-500 mt-0.5 truncate">Attendance &amp; Site Visits</p>
            </div>
          </Link>
        )}
        <Link
          href="/staff/tasks"
          className="rounded-2xl bg-white border border-slate-200/90 hover:border-indigo-300 p-4 shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
            <ListTodo className="w-4 h-4" />
          </div>
          <div className="mt-3 min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">My Tasks ({(stats?.pendingTasks ?? 0) + (stats?.inProgressTasks ?? 0)})</p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">Update status &amp; subtasks</p>
          </div>
        </Link>
        <Link
          href="/staff/attendance"
          className="rounded-2xl bg-white border border-slate-200/90 hover:border-blue-300 p-4 shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/70 flex items-center justify-center shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <div className="mt-3 min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">My Attendance</p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">Calendar, Shift &amp; Leave</p>
          </div>
        </Link>
        <Link
          href="/staff/sop"
          className="rounded-2xl bg-white border border-slate-200/90 hover:border-violet-300 p-4 shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between"
        >
          <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 border border-violet-200/70 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-4 h-4" />
          </div>
          <div className="mt-3 min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">Daily SOP</p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">Checklist &amp; Cutoff</p>
          </div>
        </Link>
        <Link
          href="/staff/team"
          className="rounded-2xl bg-white border border-slate-200/90 hover:border-sky-300 p-4 shadow-2xs active:scale-[0.98] transition-all flex flex-col justify-between"
        >
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 border border-sky-200/70 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="mt-3 min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">Team &amp; Chat</p>
            <p className="text-[10px] text-slate-500 mt-0.5 truncate">Call, WhatsApp &amp; DM</p>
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

      <div className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <ListTodo className="w-4 h-4 text-indigo-600 shrink-0" />
            <h2 className="text-xs sm:text-sm font-black uppercase text-slate-900 font-mono truncate">My Assigned Tasks</h2>
          </div>
          <Link href="/staff/tasks" className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 shrink-0">
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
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
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 min-w-0 flex-1 break-words">{t.title}</p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {t.isOverdue && (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold font-mono">
                        <AlertTriangle className="w-3 h-3 shrink-0" /> OVERDUE
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-slate-100 text-slate-700">
                      {t.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] text-slate-500">
                  <span className="truncate min-w-0">{t.project?.title}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] shrink-0 whitespace-nowrap">
                    <Clock className="w-3 h-3 shrink-0" /> {new Date(t.deadline).toLocaleDateString("en-IN")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <GPSMapCameraModal
        isOpen={punchModalOpen}
        onClose={() => setPunchModalOpen(false)}
        onSuccess={() => void loadData({ silent: true })}
        mode={punchModalMode}
        initialType={punchInitialType}
        todayStatus={todayStatus}
        portal="staff"
      />
    </div>
  );
}
