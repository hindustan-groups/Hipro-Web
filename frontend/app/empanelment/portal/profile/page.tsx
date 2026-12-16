"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Phone,
  Landmark,
  Save,
  CheckCircle2,
  AlertCircle,
  Lock,
  Camera,
  Loader2,
  User,
  FolderOpen,
  Clock,
  LifeBuoy,
  LogOut,
} from "lucide-react";
import { getPortalCache, setPortalCache, useVendorPortal, vendorFetch } from "../context";
import { useVendorHrefResolver } from "@/lib/vendorRoutes";

async function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(ev.target?.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Invalid image file."));
      img.src = String(ev.target?.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read image."));
    reader.readAsDataURL(file);
  });
}

export default function VendorProfilePage() {
  const { vendor, refreshVendor, logout, t } = useVendorPortal();
  const { toHref } = useVendorHrefResolver();
  const cachedProfile = getPortalCache<any>("profile");
  const [loading, setLoading] = useState(() => !cachedProfile);
  const [saving, setSaving] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const [formData, setFormData] = useState(() => ({
    contactName: cachedProfile?.contactName || "",
    companyName: cachedProfile?.companyName || "",
    phone: cachedProfile?.phone || "",
    address: cachedProfile?.address || "",
    city: cachedProfile?.city || cachedProfile?.district || "",
    state: cachedProfile?.state || "",
    pincode: cachedProfile?.pincode || "",
    passportPhotoUrl: cachedProfile?.passportPhotoUrl || "",
    bankAccountNo: cachedProfile?.accountNumber || cachedProfile?.bankAccountNo || "",
    bankIfsc: cachedProfile?.ifscCode || cachedProfile?.bankIfsc || "",
    bankName: cachedProfile?.bankName || "",
    bankBranch: cachedProfile?.bankBranch || "",
  }));

  useEffect(() => {
    async function fetchProfile() {
      try {
        if (!getPortalCache("profile")) setLoading(true);
        const res = await vendorFetch("/api/vendor/portal/profile", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const app = data.application || data.data?.application || {};
          setPortalCache("profile", app);
          setFormData({
            contactName: app.contactName || "",
            companyName: app.companyName || "",
            phone: app.phone || "",
            address: app.address || "",
            city: app.city || app.district || "",
            state: app.state || "",
            pincode: app.pincode || "",
            passportPhotoUrl: app.passportPhotoUrl || "",
            bankAccountNo: app.accountNumber || app.bankAccountNo || "",
            bankIfsc: app.ifscCode || app.bankIfsc || "",
            bankName: app.bankName || "",
            bankBranch: app.bankBranch || "",
          });
        }
      } catch (_err) {
        if (!getPortalCache("profile")) {
          setError(t("Failed to load profile details.", "प्रोफ़ाइल लोड करने में समस्या आई।"));
        }
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, []);

  const [vendorTypeOptions, setVendorTypeOptions] = useState<
    Array<{ value: string; en: string; hi: string; isSupplierFlow?: boolean }>
  >([]);

  useEffect(() => {
    fetch("/api/empanelment/form-config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.config?.vendorTypes)) {
          setVendorTypeOptions(json.config.vendorTypes);
        }
      })
      .catch(() => null);
  }, []);

  const handlePhotoChange = async (file: File) => {
    setSavingPhoto(true);
    setError("");
    setSuccess("");
    try {
      const dataUrl = await compressPhoto(file);
      setFormData((prev) => ({ ...prev, passportPhotoUrl: dataUrl }));

      const res = await vendorFetch("/api/vendor/portal/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passportPhotoUrl: dataUrl }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || t("Failed to save photo.", "फोटो सेव नहीं हो सकी।"));
      }
      setSuccess(t("Passport photo saved! It will appear on your PVC Smart Card.", "पासपोर्ट फोटो सेव हो गई! अब यह आपके PVC स्मार्ट कार्ड पर दिखेगी।"));
      await refreshVendor();
    } catch (err: any) {
      setError(err.message || t("Invalid photo file.", "फोटो अपलोड नहीं हो सकी।"));
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess("");
    setError("");

    try {
      const res = await vendorFetch("/api/vendor/portal/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("Failed to update profile.", "प्रोफ़ाइल अपडेट नहीं हो सकी।"));
      }

      setSuccess(t("Profile details saved successfully.", "प्रोफ़ाइल जानकारी सफलतापूर्वक सेव हो गई।"));
      await refreshVendor();
    } catch (err: any) {
      setError(err.message || t("An error occurred while saving.", "सेव करते समय समस्या आई।"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-red-200 border-t-[#dc2626] rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500">
            {t("Loading your profile...", "प्रोफ़ाइल लोड हो रही है...")}
          </p>
        </div>
      </div>
    );
  }

  const app = vendor?.application;
  const entityType = (app as any)?.entityType;
  const supplierType = (app as any)?.supplierType;
  const skillsDetails = (app as any)?.skillsDetails;

  const matchedVendorType = vendorTypeOptions.find((v) => v.value === entityType);
  const vendorTypeLabel =
    entityType === "SUPPLIER" || matchedVendorType?.isSupplierFlow
      ? supplierType
        ? `${matchedVendorType ? t(matchedVendorType.en, matchedVendorType.hi) : t("Material Supplier", "सप्लायर / विक्रेता")} (${supplierType})`
        : matchedVendorType
        ? t(matchedVendorType.en, matchedVendorType.hi)
        : t("Material Supplier / Dealer", "सप्लायर / सामग्री विक्रेता")
      : matchedVendorType
      ? t(matchedVendorType.en, matchedVendorType.hi)
      : entityType === "INDIVIDUAL_WORKER"
      ? t("Individual / Worker", "व्यक्तिगत कारीगर / मिस्त्री")
      : entityType === "RUN_SMALL_TEAM"
      ? t("Contractor with Team", "ठेकेदार (टीम के साथ)")
      : entityType === "OWN_BUSINESS"
      ? t("Business / Firm", "व्यवसाय / कंपनी")
      : t("Vendor", "वेंडर");

  const displayTitle =
    formData.companyName && formData.companyName.trim().toLowerCase() !== formData.contactName.trim().toLowerCase()
      ? formData.companyName
      : formData.contactName || app?.companyName || t("My Profile", "मेरी प्रोफ़ाइल");

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Apple-Style Light Vendor Profile Hero Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs text-center space-y-4">
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="w-20 h-20 rounded-full ring-4 ring-red-50 border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shadow-xs">
              {formData.passportPhotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={formData.passportPhotoUrl}
                  alt="Passport Photo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <label
              title={formData.passportPhotoUrl ? t("Change Photo", "फोटो बदलें") : t("Upload Photo", "फोटो अपलोड करें")}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-white flex items-center justify-center shadow-md cursor-pointer transition-colors"
            >
              {savingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              <input
                type="file"
                accept="image/*"
                disabled={savingPhoto}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handlePhotoChange(file);
                }}
              />
            </label>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight mt-3">
            {displayTitle}
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1.5">
            {app?.trackingId && (
              <span className="font-mono text-[11px] font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
                {app.trackingId}
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                app?.status === "APPROVED"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : app?.status === "DOCS_REQUESTED"
                  ? "bg-purple-50 text-purple-700 border-purple-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {(app?.status || "SUBMITTED").replace(/_/g, " ")}
            </span>
          </div>

          <p className="text-xs text-slate-500 mt-1.5">
            {vendorTypeLabel}
            {app?.category ? ` · ${app.category}` : ""}
            {app?.tier ? ` · ${app.tier.replace("_", " ")}` : ""}
          </p>
        </div>

        {/* Grouped iOS Quick Shortcuts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
          <Link
            href={toHref("/empanelment/portal/documents")}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 font-bold text-slate-800 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>{t("Documents", "दस्तावेज़")}</span>
          </Link>
          <Link
            href={toHref("/empanelment/portal/activity")}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 font-bold text-slate-800 transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            <span>{t("Timeline", "गतिविधि")}</span>
          </Link>
          <Link
            href={toHref("/empanelment/portal/support")}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 font-bold text-slate-800 transition-colors"
          >
            <LifeBuoy className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t("Support", "सहायता")}</span>
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-red-50/70 hover:bg-red-100/70 border border-red-200/80 font-bold text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t("Sign Out", "लॉग आउट")}</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-900 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-800 text-xs sm:text-sm font-semibold">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* 2. Registration Summary (Read-only, Simple Language) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#dc2626]" />
              <h2 className="text-sm sm:text-base font-black text-slate-950">
                {t("Registration Details", "पंजीकरण विवरण")}
              </h2>
            </div>
            <Link
              href={toHref("/empanelment/portal/support")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 hover:text-slate-900"
            >
              <Lock className="w-3 h-3" />
              <span>{t("Need correction? Contact Support", "बदलाव के लिए सपोर्ट से संपर्क करें")}</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Name / Firm Name", "नाम / फर्म का नाम")}</p>
              <p className="text-sm font-bold text-slate-950 mt-1">
                {formData.companyName && formData.companyName.trim().toLowerCase() !== formData.contactName.trim().toLowerCase()
                  ? formData.companyName
                  : formData.contactName || app?.companyName || "—"}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Vendor ID", "वेंडर ID")}</p>
              <p className="text-sm font-mono font-bold text-slate-950 mt-1">{app?.trackingId || "—"}</p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Work Category", "काम की श्रेणी")}</p>
              <p className="text-sm font-bold text-[#dc2626] mt-1">
                {app?.category || (app as any)?.primaryRole || t("General", "सामान्य")}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Vendor Type", "वेंडर प्रकार")}</p>
              <p className="text-sm font-bold text-slate-950 mt-1">
                {vendorTypeLabel}
                {(app as any)?.experienceYears ? ` • ${(app as any).experienceYears}` : ""}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Account Status", "खाता स्थिति")}</p>
              <p className="text-sm font-bold text-slate-950 mt-1">
                {app?.status || "SUBMITTED"} • {app?.tier?.replace("_", " ") || "CLASS C"}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
              <p className="text-[11px] text-slate-500 font-semibold">{t("Registered Mobile", "पंजीकृत मोबाइल")}</p>
              <p className="text-sm font-mono font-bold text-slate-950 mt-1">{app?.phone || "—"}</p>
            </div>
            {entityType === "SUPPLIER" && (
              <div className="p-3.5 bg-indigo-50/70 rounded-2xl border border-indigo-200/70 sm:col-span-2">
                <p className="text-[11px] text-indigo-700 font-semibold">
                  {t("Supplier Profile & Materials Supplied", "सप्लायर प्रकार और सामग्री विवरण")}
                </p>
                <p className="text-sm font-bold text-slate-950 mt-1">
                  {supplierType || t("Material Supplier", "सामग्री सप्लायर")}
                  {skillsDetails ? ` • ${skillsDetails}` : ""}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 3. Contact & Address (Editable) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Phone className="w-5 h-5 text-[#dc2626]" />
            <h2 className="text-sm sm:text-base font-black text-slate-950">
              {t("Contact & Address", "संपर्क और पता")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Contact Person / Vendor Name", "संपर्क व्यक्ति / वेंडर का नाम")} *
              </label>
              <input
                type="text"
                required
                value={formData.contactName}
                onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {entityType === "SUPPLIER"
                  ? t("Firm / Shop Name", "फर्म / दुकान का नाम")
                  : t("Firm / Company Name (Optional)", "फर्म / कंपनी का नाम (वैकल्पिक)")}
              </label>
              <input
                type="text"
                placeholder={t("Leave blank if individual contractor", "व्यक्तिगत होने पर खाली छोड़ें")}
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                {t(
                  "Smart Card: If empty or same as your name, only your personal name appears.",
                  "स्मार्ट कार्ड: खाली होने पर कार्ड पर केवल आपका नाम ही आएगा (दोहराया नहीं जाएगा)।"
                )}
              </p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Phone Number", "मोबाइल नंबर")} *
              </label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Full Address", "पूरा पता")}
              </label>
              <input
                type="text"
                placeholder={t("House/Shop No., Street, Area", "मकान/दुकान नंबर, मोहल्ला, क्षेत्र")}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("City / District", "शहर / जिला")}
              </label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("State", "राज्य")}
                </label>
                <input
                  type="text"
                  placeholder={t("State", "राज्य")}
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {t("PIN Code", "पिन कोड")}
                </label>
                <input
                  type="text"
                  placeholder="311001"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4. Bank Details (Optional, For Payments) */}
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-[#dc2626]" />
              <h2 className="text-sm sm:text-base font-black text-slate-950">
                {t("Bank Account Details", "बैंक खाता विवरण")}
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              {t("For payment transfers (Optional)", "पेमेंट के लिए (वैकल्पिक)")}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Bank Name", "बैंक का नाम")}
              </label>
              <input
                type="text"
                placeholder={t("e.g., State Bank of India", "जैसे: स्टेट बैंक ऑफ इंडिया")}
                value={formData.bankName}
                onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Branch Name", "ब्रांच का नाम")}
              </label>
              <input
                type="text"
                placeholder={t("e.g., Bhilwara Main Branch", "जैसे: भीलवाड़ा मुख्य शाखा")}
                value={formData.bankBranch}
                onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Account Number", "खाता संख्या")}
              </label>
              <input
                type="text"
                placeholder={t("Enter bank account number", "बैंक खाता नंबर लिखें")}
                value={formData.bankAccountNo}
                onChange={(e) => setFormData({ ...formData, bankAccountNo: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("IFSC Code", "IFSC कोड")}
              </label>
              <input
                type="text"
                placeholder="SBIN0001234"
                value={formData.bankIfsc}
                onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-sm uppercase font-mono text-slate-950 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold text-sm transition-colors shadow-xs disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? t("Saving...", "सेव हो रहा है...") : t("Save Changes", "बदलाव सेव करें")}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
