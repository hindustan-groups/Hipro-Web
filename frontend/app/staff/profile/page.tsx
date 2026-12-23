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
  X,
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
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("staff-profile-updated", { detail: { photoUrl } }));
        }
        setToast("Profile updated successfully!");
        setShowEditModal(false);
        loadData();
      } else {
        setToast(json?.message || json?.error || "Failed to update profile");
      }
    } catch {
      setToast("Network error while updating profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center"><Loader2 className="w-7 h-7 animate-spin text-indigo-600 mx-auto" /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-4 md:pb-8">
      {/* Clean Light Apple Profile Hero Card */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xs p-5 sm:p-7 text-center relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-indigo-50/80 via-indigo-50/30 to-transparent pointer-events-none" />

        <div className="relative flex flex-col items-center">
          <div className="w-20 h-20 rounded-full ring-4 ring-indigo-50 border border-slate-200 bg-indigo-600 text-white flex items-center justify-center overflow-hidden font-black text-2xl uppercase shrink-0 shadow-xs">
            {photoUrl ? (
              <img src={photoUrl} alt={profile?.name || "Staff"} className="w-full h-full object-cover" />
            ) : (
              profile?.name?.charAt(0) || "S"
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-3">
            {profile?.name}
          </h1>

          <p className="text-xs font-semibold text-slate-600 mt-0.5">
            {profile?.designation || "Staff Officer"} · {profile?.department || "General"}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2.5">
            {profile?.employeeCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-mono font-bold">
                {profile.employeeCode}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
              <BadgeCheck className="w-3 h-3 shrink-0" />
              <span>{verifiedDocs} Docs Verified</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-mono font-bold uppercase">
              {profile?.status || "ACTIVE"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400 font-mono mt-2.5">
            {profile?.email && <span className="truncate max-w-full">{profile.email}</span>}
            {profile?.email && <span className="hidden sm:inline">·</span>}
            <span>Joined: {profile?.joiningDate ? new Date(profile.joiningDate).toLocaleDateString("en-IN") : "-"}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-indigo-600 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" />
            <span>Edit Contact &amp; Photo</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-emerald-700 hover:text-emerald-950 shrink-0 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* iOS Grouped Settings: Workspace & Documents */}
      <div className="space-y-1.5">
        <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
          Workspace &amp; Documents
        </p>
        <div className="rounded-3xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden shadow-2xs text-xs">
          <Link href="/staff/documents" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><FileCheck2 className="w-5 h-5" /></div>
              <div className="min-w-0"><p className="font-black text-slate-900 truncate">My ID &amp; Documents</p><p className="text-[11px] text-slate-500 truncate">Upload Aadhaar, PAN, Bank</p></div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </Link>
          <Link href="/staff/payslips" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0"><IndianRupee className="w-5 h-5" /></div>
              <div className="min-w-0"><p className="font-black text-slate-900 truncate">My Payslips</p><p className="text-[11px] text-slate-500 truncate">Monthly Salary &amp; PDF</p></div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </Link>
          <Link href="/staff/expenses" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0"><Wallet className="w-5 h-5" /></div>
              <div className="min-w-0"><p className="font-black text-slate-900 truncate">My Expenses</p><p className="text-[11px] text-slate-500 truncate">Submit bills &amp; claims</p></div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </Link>
          <Link href="/staff/attendance" className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 active:bg-slate-100 transition">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0"><CalendarDays className="w-5 h-5" /></div>
              <div className="min-w-0"><p className="font-black text-slate-900 truncate">Attendance &amp; Calendar</p><p className="text-[11px] text-slate-500 truncate">Shift timings, leaves &amp; logs</p></div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          </Link>
        </div>
      </div>

      {/* iOS Grouped Settings: Personal Info */}
      <div className="space-y-1.5">
        <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
          Personal Info
        </p>
        <div className="rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-5 text-xs space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black text-slate-900 flex items-center gap-2 min-w-0">
              <UserCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">Contact &amp; Personal Details</span>
            </p>
            <button type="button" onClick={() => setShowEditModal(true)} className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold cursor-pointer shrink-0 transition-colors whitespace-nowrap">
              <Pencil className="w-3 h-3 shrink-0" />
              <span>Edit</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <span className="text-slate-400 font-bold uppercase text-[9px] block">Phone</span>
              <span className="font-bold text-slate-900 inline-flex items-center gap-1.5 mt-0.5"><Phone className="w-3 h-3 text-indigo-500 shrink-0" /><span>{phone || "Not set"}</span></span>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <span className="text-slate-400 font-bold uppercase text-[9px] block">Emergency Contact</span>
              <span className="font-bold text-slate-900 block mt-0.5 truncate">{emergencyContact || "Not set"}</span>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <span className="text-slate-400 font-bold uppercase text-[9px] block">Date of Birth</span>
              <span className="font-bold text-slate-900 block mt-0.5">{dateOfBirth || "Not set"}</span>
            </div>
          </div>
          {homeAddress && (
            <p className="text-[11px] text-slate-600 flex items-start gap-1.5 pt-0.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>{homeAddress}</span>
            </p>
          )}
        </div>
      </div>

      {/* iOS Grouped Settings: Office & Salary */}
      {(orgInfo?.myAssignment || salaryProfile) && (
        <div className="space-y-1.5">
          <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
            Office &amp; Salary
          </p>
          <div className="rounded-3xl bg-white border border-slate-200/90 divide-y divide-slate-100 overflow-hidden shadow-2xs text-xs">
            {orgInfo?.myAssignment && (
              <div className="p-4 sm:p-5 space-y-1.5">
                <p className="font-black text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Assigned Office &amp; Companies</span>
                </p>
                <p className="text-slate-600 leading-relaxed">
                  <strong>Office:</strong>{" "}
                  {(orgInfo.officeBranches || []).find((b: any) => b.id === orgInfo.myAssignment.officeId)?.name ||
                    orgInfo.myAssignment.officeId ||
                    "Bhilwara Head Office"}{" "}
                  · <strong>Companies:</strong>{" "}
                  {(orgInfo.myAssignment.ventureIds || [])
                    .map((vid: string) => (orgInfo.ventures || []).find((v: any) => v.id === vid || v.code === vid)?.name || vid)
                    .join(", ") || "All"}
                </p>
              </div>
            )}

            {salaryProfile && (
              <div className="p-4 sm:p-5 space-y-2.5">
                <p className="font-black text-slate-900 flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Configured Salary &amp; Bank Info</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-2.5 min-w-0">
                    <span className="text-slate-400 block text-[10px]">Gross Monthly</span>
                    <strong className="text-slate-900 block truncate">₹{(salaryProfile.baseSalary + salaryProfile.hra + salaryProfile.allowances).toLocaleString("en-IN")}</strong>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-2.5 min-w-0">
                    <span className="text-slate-400 block text-[10px]">Bank Account</span>
                    <strong className="text-slate-900 block truncate">{salaryProfile.bankAccount || "-"}</strong>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-2.5 min-w-0">
                    <span className="text-slate-400 block text-[10px]">IFSC</span>
                    <strong className="text-slate-900 block truncate">{salaryProfile.ifscCode || "-"}</strong>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-100 p-2.5 min-w-0">
                    <span className="text-slate-400 block text-[10px]">UPI ID</span>
                    <strong className="text-slate-900 block truncate">{salaryProfile.upiId || "-"}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* iOS Grouped Settings: App & Account */}
      <div className="space-y-1.5">
        <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
          Install App &amp; Sign Out
        </p>
        <div className="rounded-3xl bg-white border border-slate-200/90 p-4 space-y-2.5 text-xs shadow-2xs">
          <PwaInstallButton label="Install Staff App" />
          <button
            type="button"
            onClick={async () => {
              try {
                await fetch("/api/auth/staff-logout", { method: "POST", credentials: "include" });
              } finally {
                try {
                  Object.keys(sessionStorage).forEach((k) => {
                    if (k.startsWith("hp_fc_") || k === "hp_staff_features_v1" || k === "hp_portal_controls_v1") {
                      sessionStorage.removeItem(k);
                    }
                  });
                } catch {}
                window.location.href = "/staff-login";
              }
            }}
            className="w-full h-10 flex items-center justify-center gap-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Edit Phone & Photo Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSave} className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2 min-w-0">
                <UserCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">Update My Contact &amp; Photo</span>
              </h2>
              <button type="button" onClick={() => setShowEditModal(false)} aria-label="Close modal" className="h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-bold cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Phone Number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98..." className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-base sm:text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Emergency Contact Number</label>
            <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Family / Guardian +91..." className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-base sm:text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Date of Birth (DOB)</label>
            <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-base sm:text-xs" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Home Address</label>
            <input value={homeAddress} onChange={(e) => setHomeAddress(e.target.value)} placeholder="House No., Street, City, PIN Code" className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-semibold text-base sm:text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Profile Photo</label>
            <div className="flex items-center gap-3">
              <label className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5 shrink-0" /> <span>Upload Photo</span>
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
              {photoUrl && <img src={photoUrl} alt="Profile" className="w-10 h-10 rounded-full object-cover border shrink-0" />}
            </div>
          </div>
        </div>
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <button type="button" onClick={() => setShowEditModal(false)} className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer whitespace-nowrap">Cancel</button>
          <button disabled={saving} type="submit" className="h-10 inline-flex items-center justify-center gap-1.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer whitespace-nowrap">
            <Save className="w-3.5 h-3.5 shrink-0" /> <span>{saving ? "Saving..." : "Save My Profile"}</span>
          </button>
        </div>
          </form>
        </div>
      )}
    </div>
  );
}
