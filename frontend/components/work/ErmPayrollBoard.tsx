"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  IndianRupee,
  Loader2,
  ArrowLeft,
  Printer,
  Download,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  X,
  CalendarPlus,
  Pencil,
} from "lucide-react";
import PrintableDocumentModal from "./PrintableDocumentModal";
import PrintableReportSheet from "./PrintableReportSheet";
import Employee360Modal from "./Employee360Modal";
import ExcelToolbar from "./ExcelToolbar";
import { downloadExcelCsv } from "@/lib/exportUtils";

export default function ErmPayrollBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";
  const istMonth = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 7);

  const [tab, setTab] = useState<"payroll" | "pending" | "profiles">("payroll");
  const [month, setMonth] = useState(istMonth);
  const [slips, setSlips] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [summary, setSummary] = useState({ pendingTotal: 0, pendingCount: 0, paidTotal: 0, paidCount: 0 });
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [printSlip, setPrintSlip] = useState<any | null>(null);
  const [threeSixtyEmpId, setThreeSixtyEmpId] = useState<string | null>(null);

  // Manual / Historical Month Entry Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: "",
    month: istMonth,
    presentDays: "26",
    paidLeaveDays: "0",
    unpaidLeaveDays: "0",
    grossSalary: "0",
    reimbursements: "0",
    deductions: "0",
    status: "APPROVED",
    paidAt: "",
  });

  // Edit salary profile modal
  const [editEmp, setEditEmp] = useState<any | null>(null);
  const [profForm, setProfForm] = useState({
    baseSalary: "0",
    hra: "0",
    allowances: "0",
    pfDeduction: "0",
    tdsDeduction: "0",
    bankAccount: "",
    ifscCode: "",
    upiId: "",
  });

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const p = new URLSearchParams();
      if (portalMode === "admin") {
        if (tab === "pending") {
          p.set("month", "ALL");
          p.set("status", "PENDING");
        } else if (month) {
          p.set("month", month);
        }
      }
      const reqs: Promise<Response>[] = [
        fetch(`/api/erm/payslips?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
      ];
      if (portalMode === "admin") {
        reqs.push(fetch("/api/erm/profiles", { credentials: "include", cache: "no-store", headers }));
      }
      const [sRes, pRes] = await Promise.all(reqs);
      const sJson = await sRes.json();
      const pJson = pRes ? await pRes.json() : null;
      if (sJson?.success) {
        setSlips(sJson.slips || []);
        if (sJson.summary) setSummary(sJson.summary);
      }
      if (pJson?.success) setProfiles(pJson.staff || []);
    } catch {
      setToast({ message: "Failed to load payroll data", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [month, portalMode, tab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    setToast(null);
    try {
      const res = await fetch("/api/erm/payroll/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ month }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        void loadData(true);
      } else {
        setToast({ message: json?.message || "Failed to generate", type: "error" });
      }
    } catch {
      setToast({ message: "Network error generating payroll", type: "error" });
    } finally {
      setGenerating(false);
    }
  };

  const handleSlipStatus = async (id: string, status: "APPROVED" | "PAID") => {
    try {
      const res = await fetch(`/api/erm/payslips/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        void loadData(true);
      } else {
        setToast({ message: json?.message || "Failed to update payslip", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating payslip", type: "error" });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
    try {
      const res = await fetch(`/api/erm/profiles/${editEmp.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify(profForm),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: `Saved salary structure for ${editEmp.name}`, type: "success" });
        setEditEmp(null);
        void loadData(true);
      } else {
        setToast({ message: json?.message || "Failed to save salary structure", type: "error" });
      }
    } catch {
      setToast({ message: "Network error saving salary structure", type: "error" });
    }
  };

  const openManualModal = (existingSlip?: any) => {
    if (existingSlip) {
      const gross = Number(existingSlip.grossSalary ?? 0);
      const ulDays = Number(existingSlip.unpaidLeaveDays ?? 0);
      const slipMonth = existingSlip.month || month;
      const [sy, sm] = slipMonth.split("-").map(Number);
      const daysInSlipMonth = sy && sm ? new Date(sy, sm, 0).getDate() : 30;
      const estUnpaidCut = ulDays * (gross / daysInSlipMonth);
      const baseDeductions = Math.max(0, Math.round(Number(existingSlip.deductions ?? 0) - estUnpaidCut));
      setManualForm({
        employeeId: existingSlip.employeeId,
        month: slipMonth,
        presentDays: String(existingSlip.presentDays ?? 26),
        paidLeaveDays: String(existingSlip.paidLeaveDays ?? 0),
        unpaidLeaveDays: String(ulDays),
        grossSalary: String(gross),
        reimbursements: String(existingSlip.reimbursements ?? 0),
        deductions: String(baseDeductions),
        status: existingSlip.status || "APPROVED",
        paidAt: existingSlip.paidAt ? new Date(existingSlip.paidAt).toISOString().slice(0, 10) : "",
      });
    } else {
      const firstEmp = profiles[0];
      const prof = firstEmp?.salaryProfile;
      setManualForm({
        employeeId: firstEmp?.id || "",
        month,
        presentDays: "26",
        paidLeaveDays: "0",
        unpaidLeaveDays: "0",
        grossSalary: String(prof ? prof.baseSalary + prof.hra + prof.allowances : 0),
        reimbursements: "0",
        deductions: String(prof ? prof.pfDeduction + prof.tdsDeduction : 0),
        status: "APPROVED",
        paidAt: "",
      });
    }
    setShowManualModal(true);
  };

  const handleManualEmployeeChange = (empId: string) => {
    const emp = profiles.find((p) => p.id === empId);
    const prof = emp?.salaryProfile;
    setManualForm((prev) => ({
      ...prev,
      employeeId: empId,
      grossSalary: String(prof ? prof.baseSalary + prof.hra + prof.allowances : 0),
      deductions: String(prof ? prof.pfDeduction + prof.tdsDeduction : 0),
    }));
  };

  const handleSaveManualPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    setToast(null);
    try {
      const res = await fetch("/api/erm/payroll/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify(manualForm),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        setShowManualModal(false);
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to save payroll entry", type: "error" });
      }
    } finally {
      setSavingManual(false);
    }
  };

  const handleExportCsv = () => {
    const cols = ["Slip #", "Month", "Staff", "Present Days", "Paid Leave", "Unpaid Leave", "Gross", "Reimbursements", "Deductions", "Net Pay", "Status"];
    const rows = slips.map((s) => [
      s.slipNumber,
      s.month,
      s.employee?.name,
      s.presentDays,
      s.paidLeaveDays,
      s.unpaidLeaveDays,
      s.grossSalary,
      s.reimbursements,
      s.deductions,
      s.netPay,
      s.status,
    ]);
    downloadExcelCsv(`erm-payroll-${month}.csv`, cols, rows);
  };

  const [showPrintRegister, setShowPrintRegister] = useState(false);

  const totalNetPay = slips.reduce((s, x) => s + (x.netPay || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-2">
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back</span>
            </Link>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-slate-900 leading-tight truncate">
                  {portalMode === "staff" ? "My Monthly Payslips" : "Payroll & Salary"}
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {portalMode === "staff" ? "View and download your approved monthly payslips." : "Attendance, Leaves & Expense Payouts"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            {portalMode === "admin" && (
              <>
                <ExcelToolbar
                  module="payslips"
                  portalMode={portalMode}
                  onNotify={(message, type) => setToast({ message, type })}
                />
                <button type="button" onClick={handleExportCsv} disabled={slips.length === 0} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap">
                  <Download className="w-3.5 h-3.5 shrink-0" /> <span>CSV</span>
                </button>
                <button type="button" onClick={() => setShowPrintRegister(true)} disabled={slips.length === 0} className="h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer disabled:opacity-50 whitespace-nowrap">
                  <Printer className="w-3.5 h-3.5 shrink-0" /> <span>PDF</span>
                </button>
              </>
            )}
            <button type="button" onClick={() => void loadData()} aria-label="Refresh payroll" className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer shrink-0">
              <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {portalMode === "admin" && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="col-span-2 sm:col-span-1 w-full sm:w-44 h-11 sm:h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 text-base sm:text-xs font-bold min-w-0"
            />
            <button type="button" disabled={generating} onClick={handleGenerate} className="h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> <span>{generating ? "Running..." : "Generate Payroll"}</span>
            </button>
            <button type="button" onClick={() => openManualModal()} className="h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap">
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" /> <span>+ Manual Entry</span>
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold print:hidden ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {portalMode === "admin" && (
        <div className="space-y-3 print:hidden">
          <div className="grid grid-cols-3 lg:inline-grid lg:grid-cols-3 p-1 rounded-2xl bg-slate-200/75 border border-slate-200/80 gap-1 text-[11px] sm:text-xs font-bold">
            <button type="button" onClick={() => setTab("payroll")} className={`py-2 px-2.5 sm:px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap truncate ${tab === "payroll" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>
              Payroll ({tab === "payroll" ? slips.length : month.slice(5)})
            </button>
            <button type="button" onClick={() => setTab("pending")} className={`py-2 px-2.5 sm:px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap truncate ${tab === "pending" ? "bg-amber-600 text-white shadow-xs" : "text-amber-900/80 hover:text-amber-950"}`}>
              Pending ({summary.pendingCount})
            </button>
            <button type="button" onClick={() => setTab("profiles")} className={`py-2 px-2.5 sm:px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap truncate ${tab === "profiles" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`}>
              Structures ({profiles.length})
            </button>
          </div>
          <div className="grid grid-cols-2 lg:w-auto lg:inline-grid lg:grid-cols-2 gap-2.5 text-xs font-black">
            <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 min-w-0">
              <p className="text-[10px] font-bold uppercase opacity-75">All Pending</p>
              <p className="text-sm sm:text-base font-black truncate mt-0.5">₹{summary.pendingTotal.toLocaleString("en-IN")}</p>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 min-w-0">
              <p className="text-[10px] font-bold uppercase opacity-75">{tab === "pending" ? "Total Paid" : `Net (${month})`}</p>
              <p className="text-sm sm:text-base font-black truncate mt-0.5">₹{(tab === "pending" ? summary.paidTotal : totalNetPay).toLocaleString("en-IN")}</p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm print:hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "payroll" || tab === "pending" ? (
          slips.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              {tab === "pending"
                ? "Great! No pending salaries across any month."
                : portalMode === "admin"
                ? `No payroll generated for ${month} yet. Click "Generate Payroll" or "+ Past / Manual Entry" above.`
                : "No approved payslips available yet."}
            </div>
          ) : (
            <>
            {/* Mobile App Cards — Payslips */}
            <div className="md:hidden divide-y divide-slate-100">
              {slips.map((s) => (
                <div key={s.id} className="p-4 space-y-2.5 text-xs bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-indigo-600 text-[10px]">{s.slipNumber} · {s.month}</p>
                      {portalMode === "admin" ? (
                        <button
                          type="button"
                          onClick={() => setThreeSixtyEmpId(s.employeeId)}
                          className="font-black text-indigo-700 hover:underline text-sm truncate text-left cursor-pointer"
                        >
                          {s.employee?.name} →
                        </button>
                      ) : (
                        <p className="font-black text-slate-900 text-sm truncate">{s.employee?.name}</p>
                      )}
                      <p className="text-[11px] text-slate-500">Present: {s.presentDays}d · {s.status}</p>
                    </div>
                    <p className="font-black text-emerald-700 text-sm shrink-0">₹{Number(s.netPay).toLocaleString("en-IN")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {portalMode === "admin" && s.status === "DRAFT" && (
                      <button type="button" onClick={() => handleSlipStatus(s.id, "APPROVED")} className="h-10 px-3.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Approve
                      </button>
                    )}
                    {portalMode === "admin" && s.status === "APPROVED" && (
                      <button type="button" onClick={() => handleSlipStatus(s.id, "PAID")} className="h-10 px-3.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer whitespace-nowrap">
                        Mark Paid
                      </button>
                    )}
                    {portalMode === "admin" && (
                      <button type="button" onClick={() => openManualModal(s)} className="h-10 px-3.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                        <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
                      </button>
                    )}
                    <button type="button" onClick={() => setPrintSlip(s)} className="h-10 px-3.5 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer ml-auto whitespace-nowrap">
                      <Printer className="w-3.5 h-3.5 shrink-0" /> Payslip
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                    <th className="px-5 py-3.5 font-bold">Slip &amp; Staff</th>
                    <th className="px-5 py-3.5 font-bold">Attendance / Leave</th>
                    <th className="px-5 py-3.5 font-bold">Gross + Reimb.</th>
                    <th className="px-5 py-3.5 font-bold">Deductions</th>
                    <th className="px-5 py-3.5 font-bold">Net Pay</th>
                    <th className="px-5 py-3.5 font-bold">Status</th>
                    <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slips.map((s) => (
                    <tr key={s.id}>
                      <td className="px-5 py-4">
                        <p className="font-mono font-bold text-indigo-600 text-[10px]">{s.slipNumber} · {s.month}</p>
                        {portalMode === "admin" ? (
                          <button
                            type="button"
                            onClick={() => setThreeSixtyEmpId(s.employeeId)}
                            className="font-bold text-indigo-700 hover:underline text-left cursor-pointer"
                          >
                            {s.employee?.name} →
                          </button>
                        ) : (
                          <p className="font-bold text-slate-900">{s.employee?.name}</p>
                        )}
                        <p className="text-[11px] text-slate-500">{s.employee?.designation}</p>
                      </td>
                      <td className="px-5 py-4 font-mono text-[11px]">
                        <span>Present: <strong>{s.presentDays}d</strong></span>
                        <span className="block text-[10px] text-slate-500">Paid Lv: {s.paidLeaveDays}d · Unpaid: {s.unpaidLeaveDays}d</span>
                      </td>
                      <td className="px-5 py-4 font-mono">
                        <span>₹{Number(s.grossSalary).toLocaleString("en-IN")}</span>
                        {s.reimbursements > 0 && <span className="block text-[10px] text-emerald-700">+₹{s.reimbursements.toLocaleString("en-IN")} Exp</span>}
                      </td>
                      <td className="px-5 py-4 font-mono text-red-600">-₹{Number(s.deductions).toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4 font-black text-emerald-700">₹{Number(s.netPay).toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4 font-mono text-[10px] font-bold">{s.status}</td>
                      <td className="px-5 py-4 text-right space-x-1">
                        {portalMode === "admin" && s.status === "DRAFT" && (
                          <button type="button" onClick={() => handleSlipStatus(s.id, "APPROVED")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[10px] cursor-pointer">
                            <CheckCircle2 className="w-3 h-3" /> Approve
                          </button>
                        )}
                        {portalMode === "admin" && s.status === "APPROVED" && (
                          <button type="button" onClick={() => handleSlipStatus(s.id, "PAID")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">
                            Mark Paid
                          </button>
                        )}
                        {portalMode === "admin" && (
                          <button type="button" onClick={() => openManualModal(s)} title="Edit attendance / salary" className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer">
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        )}
                        <button type="button" onClick={() => setPrintSlip(s)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px] cursor-pointer">
                          <Printer className="w-3 h-3" /> Payslip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )
        ) : (
          <>
          {/* Mobile App Cards — Salary Structures */}
          <div className="md:hidden divide-y divide-slate-100">
            {profiles.map((emp) => {
              const p = emp.salaryProfile;
              const gross = p ? p.baseSalary + p.hra + p.allowances : 0;
              return (
                <div key={emp.id} className="p-4 flex items-center justify-between gap-3 text-xs bg-white">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 text-sm truncate">{emp.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{emp.designation} · Gross ₹{gross.toLocaleString("en-IN")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditEmp(emp);
                      setProfForm({
                        baseSalary: String(p?.baseSalary || 0),
                        hra: String(p?.hra || 0),
                        allowances: String(p?.allowances || 0),
                        pfDeduction: String(p?.pfDeduction || 0),
                        tdsDeduction: String(p?.tdsDeduction || 0),
                        bankAccount: p?.bankAccount || "",
                        ifscCode: p?.ifscCode || "",
                        upiId: p?.upiId || "",
                      });
                    }}
                    className="h-10 px-3.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    Configure
                  </button>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  <th className="px-5 py-3.5 font-bold">Employee</th>
                  <th className="px-5 py-3.5 font-bold">Base + HRA + Allow.</th>
                  <th className="px-5 py-3.5 font-bold">PF + TDS</th>
                  <th className="px-5 py-3.5 font-bold">Bank / UPI</th>
                  <th className="px-5 py-3.5 font-bold text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profiles.map((emp) => {
                  const p = emp.salaryProfile;
                  const gross = p ? p.baseSalary + p.hra + p.allowances : 0;
                  return (
                    <tr key={emp.id}>
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">{emp.name}</p>
                        <p className="text-[11px] text-slate-500">{emp.designation} · {emp.department}</p>
                      </td>
                      <td className="px-5 py-4 font-mono font-bold text-emerald-700">₹{gross.toLocaleString("en-IN")}</td>
                      <td className="px-5 py-4 font-mono text-red-600">₹{p ? (p.pfDeduction + p.tdsDeduction).toLocaleString("en-IN") : 0}</td>
                      <td className="px-5 py-4 text-slate-600">{p?.upiId || p?.bankAccount || "Not set"}</td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditEmp(emp);
                            setProfForm({
                              baseSalary: String(p?.baseSalary || 0),
                              hra: String(p?.hra || 0),
                              allowances: String(p?.allowances || 0),
                              pfDeduction: String(p?.pfDeduction || 0),
                              tdsDeduction: String(p?.tdsDeduction || 0),
                              bankAccount: p?.bankAccount || "",
                              ifscCode: p?.ifscCode || "",
                              upiId: p?.upiId || "",
                            });
                          }}
                          className="px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] cursor-pointer"
                        >
                          Configure Salary
                        </button>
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

      {/* Edit Salary Structure Modal */}
      {editEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveProfile} className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 min-w-0 truncate">Salary Structure: {editEmp.name}</h3>
              <button type="button" onClick={() => setEditEmp(null)} aria-label="Close modal" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Base Salary (₹)</label><input type="number" value={profForm.baseSalary} onChange={(e) => setProfForm({ ...profForm, baseSalary: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">HRA (₹)</label><input type="number" value={profForm.hra} onChange={(e) => setProfForm({ ...profForm, hra: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Allowances (₹)</label><input type="number" value={profForm.allowances} onChange={(e) => setProfForm({ ...profForm, allowances: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">PF Deduction (₹)</label><input type="number" value={profForm.pfDeduction} onChange={(e) => setProfForm({ ...profForm, pfDeduction: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">TDS Deduction (₹)</label><input type="number" value={profForm.tdsDeduction} onChange={(e) => setProfForm({ ...profForm, tdsDeduction: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">UPI ID</label><input value={profForm.upiId} onChange={(e) => setProfForm({ ...profForm, upiId: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Bank Account</label><input value={profForm.bankAccount} onChange={(e) => setProfForm({ ...profForm, bankAccount: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">IFSC Code</label><input value={profForm.ifscCode} onChange={(e) => setProfForm({ ...profForm, ifscCode: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-base sm:text-xs" /></div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditEmp(null)} className="px-4 py-2.5 sm:py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2.5 sm:py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Save Structure</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payslip */}
      {printSlip && (
        <PrintableDocumentModal
          docType="PAYSLIP"
          docNumber={printSlip.slipNumber}
          date={printSlip.createdAt || new Date().toISOString()}
          ventureName={`PAYROLL ${printSlip.month}`}
          partyTitle="Employee"
          partyName={printSlip.employee?.name || "Staff"}
          partyCompany={[printSlip.employee?.designation, printSlip.employee?.department].filter(Boolean).join(" · ")}
          subject={`Salary Slip for ${printSlip.month}`}
          extraRows={[
            { label: "Present Days", value: `${printSlip.presentDays} Days` },
            { label: "Paid Leaves / Unpaid Leaves", value: `${printSlip.paidLeaveDays} Paid / ${printSlip.unpaidLeaveDays} Unpaid` },
            { label: "Gross Salary", value: `₹${Number(printSlip.grossSalary).toLocaleString("en-IN")}` },
            { label: "Approved Expense Reimbursements", value: `+₹${Number(printSlip.reimbursements).toLocaleString("en-IN")}`, highlight: "green" },
            { label: "Deductions (PF / TDS / Unpaid Leave)", value: `-₹${Number(printSlip.deductions).toLocaleString("en-IN")}`, highlight: "red" },
            { label: "Payout Status", value: printSlip.status },
          ]}
          grandTotal={Number(printSlip.netPay || 0)}
          terms="Computer-generated salary slip."
          onClose={() => setPrintSlip(null)}
        />
      )}

      <PrintableReportSheet
        isOpen={showPrintRegister}
        onClose={() => setShowPrintRegister(false)}
        title={`Monthly Payroll Register — ${month}`}
        subtitle="Verified Staff Salary Payouts, Reimbursements & Deductions"
        ventureName="ERM Payroll & Finance"
        kpis={[
          { label: "Total Slips", value: slips.length, tone: "slate" },
          { label: "Paid Slips", value: slips.filter((s) => s.status === "PAID").length, tone: "emerald" },
          { label: "Total Net Pay", value: `₹${Number(totalNetPay || 0).toLocaleString("en-IN")}`, tone: "indigo" },
        ]}
        columns={[
          { key: "slip", label: "Slip #" },
          { key: "emp", label: "Staff" },
          { key: "days", label: "Present", align: "right" },
          { key: "gross", label: "Gross", align: "right" },
          { key: "net", label: "Net Pay", align: "right" },
          { key: "status", label: "Status" },
        ]}
        rows={slips.map((s) => ({
          slip: s.slipNumber,
          emp: s.employee?.name || "-",
          days: `${s.presentDays}d`,
          gross: `₹${Number(s.grossSalary || 0).toLocaleString("en-IN")}`,
          net: `₹${Number(s.netPay || 0).toLocaleString("en-IN")}`,
          status: s.status,
        }))}
        onDownloadCsv={handleExportCsv}
      />

      {/* Past / Manual Month Attendance & Salary Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveManualPayroll} className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-xs shadow-2xl border border-slate-200">
            <div className="flex items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900">Past / Manual Month Attendance &amp; Salary</h3>
                <p className="text-[11px] text-slate-500">Enter 4–7 months old attendance, paid/pending salary or adjust deductions.</p>
              </div>
              <button type="button" onClick={() => setShowManualModal(false)} aria-label="Close modal" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Employee *</label>
                <select
                  required
                  value={manualForm.employeeId}
                  onChange={(e) => handleManualEmployeeChange(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                >
                  <option value="">Select Employee...</option>
                  {profiles.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employeeCode || emp.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Salary Month *</label>
                <input
                  type="month"
                  required
                  value={manualForm.month}
                  onChange={(e) => setManualForm({ ...manualForm, month: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Present Days</label>
                <input type="number" min="0" max="31" value={manualForm.presentDays} onChange={(e) => setManualForm({ ...manualForm, presentDays: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Absent (Unpaid) Days</label>
                <input type="number" min="0" max="31" value={manualForm.unpaidLeaveDays} onChange={(e) => setManualForm({ ...manualForm, unpaidLeaveDays: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Paid Leave Days</label>
                <input type="number" min="0" max="31" value={manualForm.paidLeaveDays} onChange={(e) => setManualForm({ ...manualForm, paidLeaveDays: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Monthly Gross (₹)</label>
                <input type="number" min="0" value={manualForm.grossSalary} onChange={(e) => setManualForm({ ...manualForm, grossSalary: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Bonus / Reimb. (₹)</label>
                <input type="number" min="0" value={manualForm.reimbursements} onChange={(e) => setManualForm({ ...manualForm, reimbursements: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Advance / Deductions (₹)</label>
                <input type="number" min="0" value={manualForm.deductions} onChange={(e) => setManualForm({ ...manualForm, deductions: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Payment Status *</label>
                <select value={manualForm.status} onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs">
                  <option value="PAID">PAID (Already Paid)</option>
                  <option value="APPROVED">APPROVED (Pending Payment)</option>
                  <option value="DRAFT">DRAFT (Under Review)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Paid Date (If Paid)</label>
                <input type="date" value={manualForm.paidAt} onChange={(e) => setManualForm({ ...manualForm, paidAt: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-base sm:text-xs" />
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-emerald-900 font-black">
              <span className="min-w-0">Estimated Net Pay:</span>
              <span className="shrink-0">
                ₹{Math.max(
                  0,
                  Math.round(
                    (Number(manualForm.grossSalary) || 0) +
                      (Number(manualForm.reimbursements) || 0) -
                      (Number(manualForm.deductions) || 0) -
                      ((Number(manualForm.unpaidLeaveDays) || 0) * ((Number(manualForm.grossSalary) || 0) / 30))
                  )
                ).toLocaleString("en-IN")}
              </span>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowManualModal(false)} className="px-4 py-2.5 sm:py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={savingManual} className="px-5 py-2.5 sm:py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50">
                {savingManual ? "Saving..." : "Save Month Entry"}
              </button>
            </div>
          </form>
        </div>
      )}

      {threeSixtyEmpId && portalMode === "admin" && (
        <Employee360Modal
          employeeId={threeSixtyEmpId}
          initialMonth={month}
          onClose={() => setThreeSixtyEmpId(null)}
          onDataUpdated={() => void loadData(true)}
        />
      )}
    </div>
  );
}
