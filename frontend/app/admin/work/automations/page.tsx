"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, Play, Loader2, CheckCircle2, Clock, RefreshCw } from "lucide-react";

interface AutomationConfig {
  enabled: boolean;
  autoCaptureLeads: boolean;
  morningAttendanceAlert: boolean;
  eveningSopAlert: boolean;
  crmFollowUpDigest: boolean;
  erpOverdueAndLowStock: boolean;
  monthlyDraftPayroll: boolean;
  lastRunAt?: string | null;
  lastSummary?: string | null;
}

const RULES: Array<{ key: keyof AutomationConfig; title: string; desc: string }> = [
  {
    key: "autoCaptureLeads",
    title: "Auto-Capture Website & HBS Leads",
    desc: "Automatically pulls new Quote Requests, Contact Forms, and HBS inquiries into CRM Leads (no duplicates).",
  },
  {
    key: "erpOverdueAndLowStock",
    title: "Overdue Invoice & Low-Stock Checks",
    desc: "Auto-flags past-due unpaid invoices as OVERDUE and checks inventory SKUs below threshold.",
  },
  {
    key: "crmFollowUpDigest",
    title: "Daily CRM Follow-Up Digest",
    desc: "Sends a daily 10 AM IST reminder notification to sales staff with due/overdue follow-ups.",
  },
  {
    key: "morningAttendanceAlert",
    title: "Morning Attendance Check",
    desc: "Checks active staff who have not checked in yet (excluding approved leaves).",
  },
  {
    key: "eveningSopAlert",
    title: "Evening Daily SOP Reminder",
    desc: "Tracks checked-in employees who still have pending daily work reports at 7 PM IST.",
  },
  {
    key: "monthlyDraftPayroll",
    title: "Monthly Draft Payroll Preview",
    desc: "Optional 1st-of-month draft preview (never overwrites APPROVED or PAID slips).",
  },
];

export default function AutomationsPage() {
  const [cfg, setCfg] = useState<AutomationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/work/automations/config", { credentials: "include", cache: "no-store" });
      const json = await res.json();
      if (json?.success && json.config) setCfg(json.config);
      else setToast({ message: json?.message || "Failed to load automations", type: "error" });
    } catch {
      setToast({ message: "Network error loading automations", type: "error" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const toggleKey = async (key: keyof AutomationConfig) => {
    if (!cfg) return;
    setToast(null);
    const next = { ...cfg, [key]: !cfg[key] };
    setCfg(next);
    setSaving(true);
    try {
      const res = await fetch("/api/work/automations/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ [key]: next[key] }),
      });
      const json = await res.json();
      if (json?.success && json.config) {
        setCfg(json.config);
        setToast({ message: "Automation rule saved.", type: "success" });
      } else {
        setCfg(cfg);
        setToast({ message: json?.message || "Failed to save rule", type: "error" });
      }
    } catch {
      setCfg(cfg);
      setToast({ message: "Network error saving rule", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    setRunning(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/automations/run", {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.summary || "Automations completed!", type: "success" });
        void loadConfig();
      } else {
        setToast({ message: json?.message || "Automation run failed", type: "error" });
      }
    } catch {
      setToast({ message: "Network error running automations", type: "error" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link href="/admin/work" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to WorkSphere
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900">Business Automations</h1>
              <p className="text-xs text-slate-500">One-click switches for lead capture, overdue bills, follow-ups &amp; daily checks.</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadConfig()}
            aria-label="Refresh automations"
            className="h-10 w-10 rounded-xl border border-slate-200 bg-white inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            disabled={running || loading}
            onClick={handleRunNow}
            className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{running ? "Running..." : "Run Now"}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message" className="cursor-pointer shrink-0 px-1">
            ✕
          </button>
        </div>
      )}

      {cfg && (
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {cfg.lastRunAt ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            )}
            <div className="text-xs">
              <p className="font-bold text-slate-900">
                {cfg.lastRunAt ? `Last Run: ${new Date(cfg.lastRunAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}` : "Not run yet"}
              </p>
              <p className="text-slate-500 mt-0.5">{cfg.lastSummary || "Click Run Now to execute all enabled automation rules immediately."}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void toggleKey("enabled")}
            className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer shrink-0 transition ${
              cfg.enabled ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"
            }`}
          >
            {cfg.enabled ? "Scheduler: ON" : "Scheduler: PAUSED"}
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
        </div>
      ) : !cfg ? (
        <div className="rounded-3xl bg-white border border-red-200 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-slate-900">Could not load automation settings.</p>
          <p className="text-xs text-slate-500">Make sure you are signed in as Admin or Work Manager and click Retry.</p>
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="h-9 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {RULES.map((rule) => {
            const on = Boolean(cfg[rule.key]);
            return (
              <div key={rule.key} className="p-4 sm:p-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">{rule.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{rule.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label={rule.title}
                  aria-checked={on}
                  disabled={saving}
                  onClick={() => void toggleKey(rule.key)}
                  className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                    on ? "bg-indigo-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      on ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
