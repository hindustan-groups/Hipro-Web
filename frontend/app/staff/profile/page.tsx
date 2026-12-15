"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { fetchCachedJson } from "@/lib/fastCache";
import {
  UserCircle2,
  Loader2,
  Upload,
  Save,
  BadgeCheck,
  FileCheck2,
  IndianRupee,
  Wallet,
  Building2,
  Pencil,
  Phone,
  MapPin,
  ChevronRight,
  CalendarDays,
  LogOut,
} from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUploadHelper";
import PwaInstallButton from "@/components/pwa/PwaInstallButton";

const STAFF_HEADERS = { "x-work-portal": "staff" };

export default function StaffProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [verifiedDocs, setVerifiedDocs] = useState(0);
  const [salaryProfile, setSalaryProfile] = useState<any>(null);
  const [orgInfo, setOrgInfo] = useState<any>(null);
  const [phone, setPhone] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [homeAddress, setHomeAddress] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [showEditModal, setShowEditModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pJson, oJson] = await Promise.all([
        fetch("/api/work/my-profile", { credentials: "include", cache: "no-store", headers: STAFF_HEADERS }).then((r) => r.json()),
        fetchCachedJson("/api/work/org-config", { headers: STAFF_HEADERS, ttlMs: 60000 }),
      ]);
      if (pJson?.success) {
        setProfile(pJson.profile);
        setPhone(pJson.profile?.phone || "");
        setEmergencyContact(pJson.profile?.emergencyContact || "");
        setHomeAddress(pJson.profile?.homeAddress || "");
        setDateOfBirth(pJson.profile?.dateOfBirth ? new Date(pJson.profile.dateOfBirth).toISOString().split("T")[0] : "");
        setPhotoUrl(pJson.profile?.photoUrl || "");
        setVerifiedDocs(pJson.verifiedDocsCount || 0);
        setSalaryProfile(pJson.salaryProfile || null);
      }
      if (oJson?.success) setOrgInfo(oJson);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/work/my-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...STAFF_HEADERS },
        credentials: "include",
        body: JSON.stringify({ phone, emergencyContact, homeAddress, dateOfBirth, photoUrl }),
      });
      const json = await res.json();
      if (json?.success) {
        setToast("Profile updated! Refresh page to see sidebar photo.");
        setShowEditModal(false);
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden font-black text-xl shrink-0">
            {photoUrl ? <img src={photoUrl} alt={profile?.name} className="w-full h-full object-cover" /> : profile?.name?.charAt(0) || "S"}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-black">{profile?.name}</h1>
              {profile?.employeeCode && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/40 text-[10px] font-mono font-bold">
                  {profile.employeeCode}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold">
                <BadgeCheck className="w-3 h-3" /> {verifiedDocs} Docs Verified
              </span>
            </div>
            <p className="text-xs text-indigo-200 font-mono mt-0.5">
              {profile?.designation || "Staff Officer"} · {profile?.department || "General"}
            </p>
            <p className="text-[11px] text-slate-300 mt-1">{profile?.email}</p>
          </div>
        </div>
        <div className="flex flex-col sm:items-end gap-2 text-left sm:text-right text-[11px] font-mono text-indigo-200">
          <p>Joined: {profile?.joiningDate ? new Date(profile.joiningDate).toLocaleDateString("en-IN") : "-"}</p>
          <p>Status: {profile?.status || "ACTIVE"}</p>
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-sans font-bold text-xs border border-white/20 cursor-pointer w-fit"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit Contact &amp; Photo
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Native App Grouped Menu */}
      <div className="rounded-3xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-2xs text-xs">
        <Link href="/staff/documents" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><FileCheck2 className="w-5 h-5" /></div>
            <div className="min-w-0"><p className="font-black text-slate-900">My ID &amp; Documents</p><p className="text-[11px] text-slate-500">Upload Aadhaar, PAN, Bank</p></div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
        <Link href="/staff/payslips" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><IndianRupee className="w-5 h-5" /></div>
            <div className="min-w-0"><p className="font-black text-slate-900">My Payslips</p><p className="text-[11px] text-slate-500">Monthly Salary &amp; PDF</p></div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
        <Link href="/staff/expenses" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Wallet className="w-5 h-5" /></div>
            <div className="min-w-0"><p className="font-black text-slate-900">My Expenses</p><p className="text-[11px] text-slate-500">Submit bills &amp; claims</p></div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
        <Link href="/staff/attendance" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0"><CalendarDays className="w-5 h-5" /></div>
            <div className="min-w-0"><p className="font-black text-slate-900">Attendance &amp; Calendar</p><p className="text-[11px] text-slate-500">Shift timings, leaves &amp; logs</p></div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
        </Link>
      </div>

      {/* Assigned Office & Ventures */}
      {orgInfo?.myAssignment && (
        <div className="rounded-3xl bg-white border border-slate-200 p-5 text-xs space-y-2">
          <p className="font-black text-slate-900 flex items-center gap-1.5"><Building2 className="w-4 h-4 text-indigo-600" /> Assigned Office &amp; Companies</p>
          <p className="text-slate-600">
            <strong>Office:</strong> {orgInfo.myAssignment.officeId || "Bhilwara Head Office"} ·{" "}
            <strong>Companies:</strong> {(orgInfo.myAssignment.ventureIds || []).join(", ") || "All"}
          </p>
        </div>
      )}

      {/* Salary Info Summary (Read-Only) */}
      {salaryProfile && (
        <div className="rounded-3xl bg-white border border-slate-200 p-5 text-xs space-y-2">
          <p className="font-black text-slate-900">Configured Salary &amp; Bank Info</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div><span className="text-slate-400 block text-[10px]">Gross Monthly</span><strong>₹{(salaryProfile.baseSalary + salaryProfile.hra + salaryProfile.allowances).toLocaleString("en-IN")}</strong></div>
            <div><span className="text-slate-400 block text-[10px]">Bank Account</span><strong>{salaryProfile.bankAccount || "-"}</strong></div>
            <div><span className="text-slate-400 block text-[10px]">IFSC</span><strong>{salaryProfile.ifscCode || "-"}</strong></div>
            <div><span className="text-slate-400 block text-[10px]">UPI ID</span><strong>{salaryProfile.upiId || "-"}</strong></div>
          </div>
        </div>
      )}

      {/* Contact Summary Card */}
      <div className="rounded-3xl bg-white border border-slate-200 p-5 text-xs space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-black text-slate-900 flex items-center gap-1.5"><UserCircle2 className="w-4 h-4 text-indigo-600" /> Contact &amp; Personal Details</p>
          <button type="button" onClick={() => setShowEditModal(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
            <Pencil className="w-3 h-3" /> Edit
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
          <div className="rounded-2xl bg-slate-50 p-3">
            <span className="text-slate-400 font-bold uppercase text-[9px] block">Phone</span>
            <span className="font-bold text-slate-900 flex items-center gap-1 mt-0.5"><Phone className="w-3 h-3 text-indigo-500" /> {phone || "Not set"}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <span className="text-slate-400 font-bold uppercase text-[9px] block">Emergency Contact</span>
            <span className="font-bold text-slate-900 block mt-0.5">{emergencyContact || "Not set"}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <span className="text-slate-400 font-bold uppercase text-[9px] block">Date of Birth</span>
            <span className="font-bold text-slate-900 block mt-0.5">{dateOfBirth || "Not set"}</span>
          </div>
        </div>
        {homeAddress && (
          <p className="text-[11px] text-slate-600 flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>{homeAddress}</span>
          </p>
        )}
      </div>

      {/* App & Account Controls */}
      <div className="rounded-3xl bg-white border border-slate-200 p-4 space-y-2.5 text-xs shadow-2xs">
        <PwaInstallButton label="Install Staff App" />
        <button
          type="button"
          onClick={async () => {
            try {
              await fetch("/api/auth/staff-logout", { method: "POST", credentials: "include" });
            } finally {
              window.location.href = "/staff-login";
            }
          }}
          className="w-full h-10 flex items-center justify-center gap-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Edit Phone & Photo Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2"><UserCircle2 className="w-4 h-4 text-indigo-600" /> Update My Contact &amp; Photo</h2>
              <button type="button" onClick={() => setShowEditModal(false)} className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer">✕</button>
            </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Phone Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Emergency Contact Number</label>
            <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Family / Guardian +91..." className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Date of Birth (DOB)</label>
            <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Home Address</label>
            <input value={homeAddress} onChange={(e) => setHomeAddress(e.target.value)} placeholder="House No., Street, City, PIN Code" className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Profile Photo</label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setPhotoUrl(await compressImageToDataUrl(f, 512));
                  }}
                  className="hidden"
                />
              </label>
              {photoUrl && <img src={photoUrl} alt="Profile" className="w-10 h-10 rounded-xl object-cover border" />}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer">Cancel</button>
          <button disabled={saving} type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer">
            <Save className="w-3.5 h-3.5" /> <span>{saving ? "Saving..." : "Save My Profile"}</span>
          </button>
        </div>
          </form>
        </div>
      )}
    </div>
  );
}
