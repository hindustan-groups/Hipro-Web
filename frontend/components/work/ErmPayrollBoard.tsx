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
} from "lucide-react";

export default function ErmPayrollBoard({ portalMode }: { portalMode: "admin" | "staff" }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";

  const [tab, setTab] = useState<"payroll" | "profiles">("payroll");
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [slips, setSlips] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [printSlip, setPrintSlip] = useState<any | null>(null);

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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (month && portalMode === "admin") p.set("month", month);
      const reqs: Promise<Response>[] = [
        fetch(`/api/erm/payslips?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
      ];
      if (portalMode === "admin") {
        reqs.push(fetch("/api/erm/profiles", { credentials: "include", cache: "no-store", headers }));
      }
      const [sRes, pRes] = await Promise.all(reqs);
      const sJson = await sRes.json();
      const pJson = pRes ? await pRes.json() : null;
      if (sJson?.success) setSlips(sJson.slips || []);
      if (pJson?.success) setProfiles(pJson.staff || []);
    } finally {
      setLoading(false);
    }
  }, [month, portalMode]);

  useEffect(() => {
    loadData();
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
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to generate", type: "error" });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleSlipStatus = async (id: string, status: "APPROVED" | "PAID") => {
    const res = await fetch(`/api/erm/payslips/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...headers },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (json?.success) {
      setToast({ message: json.message, type: "success" });
      loadData();
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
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
      loadData();
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const cols = ["Slip #", "Month", "Staff", "Present Days", "Paid Leave", "Unpaid Leave", "Gross", "Reimbursements", "Deductions", "Net Pay", "Status"];
    const rows = slips.map((s) =>
      [esc(s.slipNumber), esc(s.month), esc(s.employee?.name), esc(s.presentDays), esc(s.paidLeaveDays), esc(s.unpaidLeaveDays), esc(s.grossSalary), esc(s.reimbursements), esc(s.deductions), esc(s.netPay), esc(s.status)].join(",")
    );
    const blob = new Blob([[cols.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `erm-payroll-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalNetPay = slips.reduce((s, x) => s + (x.netPay || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-4 sm:px-6">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" /> <span>Back</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">
                {portalMode === "staff" ? "My Monthly Payslips" : "ERM Payroll, Salary Structures & Payslips"}
              </h1>
              <p className="text-xs text-slate-500">
                {portalMode === "staff" ? "View and download your approved monthly payslips." : "Auto-calculate payroll from Attendance, Leaves & Approved Expenses."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {portalMode === "admin" && (
            <>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold" />
              <button type="button" disabled={generating} onClick={handleGenerate} className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50">
                <Sparkles className="w-3.5 h-3.5" /> <span>{generating ? "Generating..." : "Generate Payroll"}</span>
              </button>
              <button type="button" onClick={handleExportCsv} disabled={slips.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer disabled:opacity-50">
                <Download className="w-3.5 h-3.5" /> <span>Export CSV</span>
              </button>
            </>
          )}
          <button type="button" onClick={loadData} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold print:hidden ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {portalMode === "admin" && (
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex gap-2 text-xs">
            <button type="button" onClick={() => setTab("payroll")} className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${tab === "payroll" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"}`}>
              Monthly Payroll ({slips.length})
            </button>
            <button type="button" onClick={() => setTab("profiles")} className={`px-4 py-2 rounded-xl font-bold cursor-pointer ${tab === "profiles" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"}`}>
              Salary Structures ({profiles.length})
            </button>
          </div>
          <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-black">
            Total Net Payroll ({month}): ₹{totalNetPay.toLocaleString("en-IN")}
          </div>
        </div>
      )}

      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm print:hidden">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : tab === "payroll" ? (
          slips.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              {portalMode === "admin" ? `No payroll generated for ${month} yet. Click "Generate Payroll" above.` : "No approved payslips available yet."}
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                        <p className="font-bold text-slate-900">{s.employee?.name}</p>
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
                        <button type="button" onClick={() => setPrintSlip(s)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px] cursor-pointer">
                          <Printer className="w-3 h-3" /> Payslip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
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
        )}
      </div>

      {/* Edit Salary Structure Modal */}
      {editEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 text-xs shadow-2xl">
            <h3 className="text-sm font-black text-slate-900">Salary Structure: {editEmp.name}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Base Salary (₹)</label><input type="number" value={profForm.baseSalary} onChange={(e) => setProfForm({ ...profForm, baseSalary: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">HRA (₹)</label><input type="number" value={profForm.hra} onChange={(e) => setProfForm({ ...profForm, hra: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Allowances (₹)</label><input type="number" value={profForm.allowances} onChange={(e) => setProfForm({ ...profForm, allowances: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">PF Deduction (₹)</label><input type="number" value={profForm.pfDeduction} onChange={(e) => setProfForm({ ...profForm, pfDeduction: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">TDS Deduction (₹)</label><input type="number" value={profForm.tdsDeduction} onChange={(e) => setProfForm({ ...profForm, tdsDeduction: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">UPI ID</label><input value={profForm.upiId} onChange={(e) => setProfForm({ ...profForm, upiId: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">Bank Account</label><input value={profForm.bankAccount} onChange={(e) => setProfForm({ ...profForm, bankAccount: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" /></div>
              <div><label className="text-[10px] font-bold uppercase text-slate-500">IFSC Code</label><input value={profForm.ifscCode} onChange={(e) => setProfForm({ ...profForm, ifscCode: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditEmp(null)} className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">Save Structure</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payslip */}
      {printSlip && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-3xl max-w-xl w-full p-8 space-y-5 text-xs print:shadow-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-[10px] font-mono font-bold text-indigo-600 uppercase">HINDUSTAN PROJECTS · PAYSLIP</p>
                <h2 className="text-xl font-black text-slate-900">{printSlip.employee?.name}</h2>
                <p className="text-slate-500 font-mono">{printSlip.slipNumber} · Month: {printSlip.month}</p>
              </div>
              <div className="flex gap-2 print:hidden">
                <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer inline-flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
                <button type="button" onClick={() => setPrintSlip(null)} className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl font-mono">
              <p>Present Days: <strong>{printSlip.presentDays}</strong></p>
              <p>Paid Leaves: <strong>{printSlip.paidLeaveDays}</strong></p>
              <p>Unpaid Leaves: <strong>{printSlip.unpaidLeaveDays}</strong></p>
              <p>Status: <strong>{printSlip.status}</strong></p>
            </div>
            <div className="space-y-2 font-mono">
              <div className="flex justify-between"><span>Gross Salary</span><strong>₹{Number(printSlip.grossSalary).toLocaleString("en-IN")}</strong></div>
              <div className="flex justify-between text-emerald-700"><span>Approved Expense Reimbursements</span><strong>+₹{Number(printSlip.reimbursements).toLocaleString("en-IN")}</strong></div>
              <div className="flex justify-between text-red-600"><span>Deductions (PF / TDS / Unpaid Leave)</span><strong>-₹{Number(printSlip.deductions).toLocaleString("en-IN")}</strong></div>
              <div className="flex justify-between text-base font-black text-indigo-700 border-t pt-2"><span>Net Payable</span><span>₹{Number(printSlip.netPay).toLocaleString("en-IN")}</span></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
