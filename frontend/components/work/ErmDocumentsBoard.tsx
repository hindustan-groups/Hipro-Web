"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  FileCheck2,
  Plus,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Trash2,
  Upload,
  BadgeCheck,
  X,
  Eye,
} from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUploadHelper";
import Employee360Modal from "@/components/work/Employee360Modal";

const DOC_TYPES = [
  { key: "AADHAAR_FRONT", label: "Aadhaar Card (Front)" },
  { key: "AADHAAR_BACK", label: "Aadhaar Card (Back)" },
  { key: "PAN_CARD", label: "PAN Card" },
  { key: "BANK_PASSBOOK", label: "Bank Passbook / Cancelled Cheque" },
  { key: "PASSPORT_PHOTO", label: "Passport Photo" },
  { key: "EDUCATION_CERT", label: "Education / Degree Certificate" },
  { key: "EXPERIENCE_LETTER", label: "Experience / Relieving Letter" },
  { key: "OFFER_LETTER", label: "Offer / Joining Letter" },
  { key: "OTHER", label: "Other Document" },
];

export default function ErmDocumentsBoard({ portalMode, currentUser }: { portalMode: "admin" | "staff"; currentUser?: any }) {
  const headers: Record<string, string> = portalMode === "staff" ? { "x-work-portal": "staff" } : {};
  const backHref = portalMode === "admin" ? "/admin/work" : "/staff";

  const [documents, setDocuments] = useState<any[]>([]);
  const [staff, setStaff] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [threeSixtyEmpId, setThreeSixtyEmpId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    docType: "AADHAAR_FRONT",
    docNumber: "",
    fileName: "",
    fileUrl: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (portalMode === "admin" && employeeFilter !== "ALL") p.set("employeeId", employeeFilter);
      if (statusFilter !== "ALL") p.set("status", statusFilter);

      const reqs: Promise<Response>[] = [
        fetch(`/api/erm/documents?${p.toString()}`, { credentials: "include", cache: "no-store", headers }),
      ];
      if (portalMode === "admin") {
        reqs.push(fetch("/api/work/staff-options", { credentials: "include", cache: "no-store" }));
      }
      const [dRes, sRes] = await Promise.all(reqs);
      const dJson = await dRes.json();
      const sJson = sRes ? await sRes.json() : null;
      if (dJson?.success) setDocuments(dJson.documents || []);
      if (sJson?.success) setStaff(sJson.staff || []);
    } finally {
      setLoading(false);
    }
  }, [portalMode, employeeFilter, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setToast({ message: "File exceeds 10 MB limit. Please upload a smaller image or compressed PDF.", type: "error" });
      e.target.value = "";
      return;
    }
    if (file.type.startsWith("image/")) {
      const url = await compressImageToDataUrl(file, 1080);
      setForm((p) => ({ ...p, fileUrl: url, fileName: file.name }));
    } else {
      const reader = new FileReader();
      reader.onload = () => setForm((p) => ({ ...p, fileUrl: String(reader.result || ""), fileName: file.name }));
      reader.readAsDataURL(file);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fileUrl) {
      setToast({ message: "Please select a photo or PDF file", type: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/erm/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        setShowForm(false);
        setForm({ employeeId: "", docType: "AADHAAR_FRONT", docNumber: "", fileName: "", fileUrl: "" });
        loadData();
      } else {
        setToast({ message: json?.message || "Upload failed", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while uploading document", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id: string, status: "VERIFIED" | "REJECTED") => {
    let remarks = "";
    if (status === "REJECTED") {
      const input = prompt("Enter rejection reason for employee:");
      if (input === null) return;
      remarks = input.trim();
    }
    try {
      const res = await fetch(`/api/erm/documents/${id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        credentials: "include",
        body: JSON.stringify({ status, remarks }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast({ message: json.message, type: "success" });
        loadData();
      } else {
        setToast({ message: json?.message || "Failed to update verification status", type: "error" });
      }
    } catch {
      setToast({ message: "Network error updating document status", type: "error" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this document?")) return;
    const res = await fetch(`/api/erm/documents/${id}`, { method: "DELETE", credentials: "include", headers });
    if (res.ok) loadData();
  };

  const verifiedCount = documents.filter((d) => d.status === "VERIFIED").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-4 md:pb-8 px-0 sm:px-2">
      <div className="rounded-3xl bg-white/95 border border-slate-200/90 shadow-sm p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="min-w-0">
          {portalMode === "admin" && (
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 mb-2">
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" /> <span>Back</span>
            </Link>
          )}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-slate-900 leading-tight truncate">
                {portalMode === "staff" ? "My Digital ID & KYC Docs" : "Employee KYC Vault"}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Aadhaar, PAN, Bank Passbook &amp; verification status.
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="w-full sm:w-auto h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0 shadow-xs whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" /> <span>Upload Document</span>
        </button>
      </div>

      {/* Staff Digital ID Card Summary (Clean Light Apple Style) */}
      {portalMode === "staff" && currentUser && (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full ring-4 ring-indigo-50 bg-indigo-600 text-white border border-slate-200 flex items-center justify-center overflow-hidden font-black text-lg uppercase shrink-0">
              {currentUser.photoUrl ? (
                <img src={currentUser.photoUrl} alt={currentUser.name} className="w-full h-full object-cover" />
              ) : (
                currentUser.name?.charAt(0) || "S"
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">{currentUser.name}</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold whitespace-nowrap">
                  <BadgeCheck className="w-3 h-3 shrink-0" />
                  <span>{verifiedCount} Verified</span>
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-indigo-700 font-mono font-semibold mt-0.5 truncate">
                {currentUser.employeeCode || "STAFF"} · {currentUser.designation || "Staff Officer"} · {currentUser.department || "General"}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">{[currentUser.email, currentUser.phone].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div className="hidden sm:block text-right text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200/70 rounded-2xl px-3.5 py-2.5 shrink-0">
            <p className="font-bold text-slate-800">HINDUSTAN PROJECTS GROUP</p>
            <p className="text-[10px] text-slate-500">Bhilwara Head Office</p>
          </div>
        </div>
      )}

      {toast && (
        <div className={`p-3.5 rounded-2xl text-xs font-bold ${toast.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {toast.message}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleUpload} className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">Upload Employee Document</h3>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close modal" className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {portalMode === "admin" && (
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Employee *</label>
                <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                  <option value="">Select Employee...</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Document Type *</label>
              <select value={form.docType} onChange={(e) => setForm({ ...form, docType: e.target.value })} className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
                {DOC_TYPES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Document / ID Number</label>
              <input value={form.docNumber} onChange={(e) => setForm({ ...form, docNumber: e.target.value })} placeholder="e.g. Aadhaar / PAN / Account #" className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Select Photo or PDF *</label>
              <label className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer w-full justify-center">
                <Upload className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{form.fileName ? form.fileName.slice(0, 18) : "Choose File"}</span>
                <input type="file" accept="image/*,.pdf" onChange={handleFilePick} className="hidden" />
              </label>
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 sm:py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
            <button disabled={submitting} type="submit" className="px-5 py-2.5 sm:py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer whitespace-nowrap">
              {submitting ? "Uploading..." : "Upload Document"}
            </button>
          </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {portalMode === "admin" && (
          <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
            <option value="ALL">All Employees</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[42px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-base sm:text-xs">
          <option value="ALL">All Verification Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {/* Documents List */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" /></div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">No documents uploaded yet.</div>
        ) : (
          <>
          {/* Mobile App Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {documents.map((doc) => (
              <div key={doc.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-slate-900">{DOC_TYPES.find((t) => t.key === doc.docType)?.label || doc.docType}</p>
                    {portalMode === "admin" && (
                      <button
                        type="button"
                        onClick={() => doc.employee?.id && setThreeSixtyEmpId(doc.employee.id)}
                        className="text-[11px] font-semibold text-indigo-700 hover:underline text-left cursor-pointer"
                      >
                        {doc.employee?.name} · {doc.employee?.employeeCode || "Staff"} →
                      </button>
                    )}
                    {doc.docNumber && <p className="text-[11px] font-mono text-indigo-600">{doc.docNumber}</p>}
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${
                    doc.status === "VERIFIED" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : doc.status === "REJECTED" ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}>
                    {doc.status}
                  </span>
                </div>
                {doc.remarks && <p className="text-[11px] text-red-600">Remark: {doc.remarks}</p>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button type="button" onClick={() => setPreviewDoc(doc)} className="h-10 inline-flex items-center gap-1 px-3.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-[11px] cursor-pointer whitespace-nowrap">
                    <Eye className="w-3.5 h-3.5 shrink-0" /> <span>View</span>
                  </button>
                  {portalMode === "admin" && doc.status !== "VERIFIED" && (
                    <button type="button" onClick={() => handleVerify(doc.id, "VERIFIED")} className="h-10 inline-flex items-center gap-1 px-3.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-[11px] cursor-pointer whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> <span>Verify</span>
                    </button>
                  )}
                  {portalMode === "admin" && doc.status !== "REJECTED" && (
                    <button type="button" onClick={() => handleVerify(doc.id, "REJECTED")} className="h-10 inline-flex items-center gap-1 px-3.5 rounded-xl bg-red-50 text-red-600 font-bold text-[11px] cursor-pointer whitespace-nowrap">
                      <XCircle className="w-3.5 h-3.5 shrink-0" /> <span>Reject</span>
                    </button>
                  )}
                  {(portalMode === "admin" || doc.status !== "VERIFIED") && (
                    <button type="button" onClick={() => handleDelete(doc.id)} aria-label="Delete document" className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-red-50 text-red-600 cursor-pointer ml-auto shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase font-mono">
                  {portalMode === "admin" && <th className="px-5 py-3.5 font-bold">Employee</th>}
                  <th className="px-5 py-3.5 font-bold">Document Type &amp; #</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    {portalMode === "admin" && (
                      <td className="px-5 py-4">
                        <p className="font-bold text-slate-900">{doc.employee?.name}</p>
                        <p className="text-[10px] font-mono text-slate-500">{doc.employee?.employeeCode || "Staff"} · {doc.employee?.department}</p>
                      </td>
                    )}
                    <td className="px-5 py-4">
                      <p className="font-bold text-slate-900">{DOC_TYPES.find((t) => t.key === doc.docType)?.label || doc.docType}</p>
                      {doc.docNumber && <p className="text-[11px] font-mono text-indigo-600">{doc.docNumber}</p>}
                      {doc.remarks && <p className="text-[11px] text-red-600 mt-0.5">Remark: {doc.remarks}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        doc.status === "VERIFIED" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : doc.status === "REJECTED" ? "bg-red-50 text-red-700 border-red-200" : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-1">
                      <button type="button" onClick={() => setPreviewDoc(doc)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-[10px] cursor-pointer">
                        <Eye className="w-3 h-3" /> View
                      </button>
                      {portalMode === "admin" && doc.status !== "VERIFIED" && (
                        <button type="button" onClick={() => handleVerify(doc.id, "VERIFIED")} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer" title="Verify">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {portalMode === "admin" && doc.status !== "REJECTED" && (
                        <button type="button" onClick={() => handleVerify(doc.id, "REJECTED")} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer" title="Reject">
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(portalMode === "admin" || doc.status !== "VERIFIED") && (
                        <button type="button" onClick={() => handleDelete(doc.id)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setPreviewDoc(null)}>
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <p className="text-sm font-black text-slate-900 truncate min-w-0 flex-1">{previewDoc.docType} {previewDoc.docNumber ? `(${previewDoc.docNumber})` : ""}</p>
              <div className="flex items-center gap-1.5 shrink-0">
                {previewDoc.fileUrl && (
                  <a
                    href={previewDoc.fileUrl}
                    download={`${previewDoc.docType || "document"}.${previewDoc.fileUrl.startsWith("data:application/pdf") ? "pdf" : "jpg"}`}
                    className="h-10 inline-flex items-center px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold whitespace-nowrap"
                  >
                    Download
                  </a>
                )}
                <button type="button" onClick={() => setPreviewDoc(null)} aria-label="Close document preview" className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            {previewDoc.fileUrl?.startsWith("data:application/pdf") ? (
              <div className="space-y-2.5">
                <a
                  href={previewDoc.fileUrl}
                  download={`${previewDoc.docType || "document"}.pdf`}
                  className="sm:hidden w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  Open / Download PDF Document
                </a>
                <iframe src={previewDoc.fileUrl} className="w-full h-[55dvh] sm:h-[70vh] rounded-xl border border-slate-200" title="PDF Preview" />
              </div>
            ) : (
              <img src={previewDoc.fileUrl} alt={previewDoc.docType} className="w-full max-h-[70dvh] object-contain rounded-xl bg-slate-50" />
            )}
          </div>
        </div>
      )}

      {threeSixtyEmpId && portalMode === "admin" && (
        <Employee360Modal
          employeeId={threeSixtyEmpId}
          onClose={() => setThreeSixtyEmpId(null)}
          onDataUpdated={loadData}
        />
      )}
    </div>
  );
}
