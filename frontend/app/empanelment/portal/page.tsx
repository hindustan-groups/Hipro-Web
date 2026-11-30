"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Award,
  FileCheck2,
  QrCode,
  FolderOpen,
  ArrowRight,
  TrendingUp,
  Clock,
  Printer,
  CheckCircle2,
  AlertCircle,
  Building2,
  ExternalLink,
  ChevronRight,
  Sparkles,
  X,
} from "lucide-react";
import { getPortalCache, setPortalCache, useVendorPortal, vendorFetch } from "./context";
import SmartCardPreviewModal from "@/components/admin/empanelment/SmartCardPreviewModal";
import VendorPwaInstallBanner from "@/components/empanelment/VendorPwaInstallBanner";
import VendorNotificationPopup from "@/components/empanelment/VendorNotificationPopup";

export default function VendorDashboardPage() {
  const { vendor, t } = useVendorPortal();
  const [dashboardData, setDashboardData] = useState<any>(() => getPortalCache("dashboard"));
  const [loading, setLoading] = useState(() => !getPortalCache("dashboard"));
  const [error, setError] = useState("");
  const [smartCardOpen, setSmartCardOpen] = useState(false);
  const [docPromptOpen, setDocPromptOpen] = useState(false);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await vendorFetch("/api/vendor/portal/dashboard", {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("Failed to load dashboard data");
        }
        const json = await res.json();
        if (json.success && json.data) {
          setDashboardData(json.data);
          setPortalCache("dashboard", json.data);
        }
      } catch (err: any) {
        if (!getPortalCache("dashboard")) {
          setError(err.message || "Failed to load dashboard metrics");
        }
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const app = dashboardData?.application || vendor?.application;
  const metrics = dashboardData?.metrics || {
    tendersCount: 0,
    bidsCount: 0,
    gatePassesCount: 0,
    activeGatePassesCount: 0,
  };
  const recentBids = dashboardData?.recentBids || [];
  const recentGatePasses = dashboardData?.recentGatePasses || [];
  const recentActivity = dashboardData?.recentActivity || [];

  const isApproved = app?.status === "APPROVED";
  const isDocsRequested = app?.status === "DOCS_REQUESTED";
  const gatePassEnabled = Boolean(dashboardData?.gatePassEnabled);

  const hasDistinctFirm = Boolean(
    app?.companyName &&
    app?.contactName &&
    app.companyName.trim().toLowerCase() !== app.contactName.trim().toLowerCase() &&
    app.companyName.trim().toUpperCase() !== "NOT_PROVIDED" &&
    app.companyName.trim().toUpperCase() !== "N/A"
  );

  const documentsPending = Boolean(
    app?.documentsPending ||
    (app && (app.hasAadhar === false || (!app.hasAadhar && !app.aadharFrontUrl && !app.aadharBackUrl && app.documentsPending !== false)))
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!loading && documentsPending) {
      try {
        const dismissed = sessionStorage.getItem("hipro_doc_prompt_dismissed");
        if (!dismissed) {
          setDocPromptOpen(true);
        }
      } catch (_e) {}
    }
  }, [loading, documentsPending]);

  const handleDismissDocPrompt = () => {
    setDocPromptOpen(false);
    try {
      sessionStorage.setItem("hipro_doc_prompt_dismissed", "true");
    } catch (_e) {}
  };

  return (
    <div className="space-y-6">
      {/* PWA Install Prompt (shown only in web browser, hidden when already installed) */}
      <VendorPwaInstallBanner />

      {/* Admin-to-Vendor In-Portal Notification Popup */}
      <VendorNotificationPopup />

      {/* Complete KYC Documents / Upload Later Reminder Banner */}
      {!loading && documentsPending && (
        <div className="bg-amber-50/95 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <h2 className="text-xs sm:text-sm font-black text-amber-950">
                {t(
                  "Action Required: Upload Pending KYC Documents",
                  "आवश्यक सूचना: अधूरे KYC दस्तावेज़ अपलोड करें"
                )}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-800">
              {t(
                "You selected 'Upload documents later' during registration. Upload your Aadhaar Card (Front/Back) and PAN in Document Vault to complete empanelment verification.",
                "आपने रजिस्ट्रेशन के समय दस्तावेज़ बाद में अपलोड करने का विकल्प चुना था। वेंडर वेरिफिकेशन और स्मार्ट कार्ड के लिए आधार व पैन कार्ड अपलोड करें।"
              )}
            </p>
          </div>
          <Link
            href="/empanelment/portal/documents"
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-colors shadow-sm"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t("Upload in Document Vault", "दस्तावेज़ वॉल्ट में अपलोड करें")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Complete Your Profile / Passport Photo Prompt */}
      {!loading && !app?.passportPhotoUrl && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-xs sm:text-sm font-black text-amber-950">
              {t(
                "Complete Your Profile — Upload Passport-Size Photo",
                "प्रोफ़ाइल पूरा करें — पासपोर्ट साइज फोटो अपलोड करें"
              )}
            </h2>
            <p className="text-[11px] sm:text-xs text-amber-800">
              {t(
                "Your passport-size photo is required for your official Hindustan Projects PVC Smart ID Card.",
                "आपके आधिकारिक हिंदुस्तान प्रोजेक्ट्स PVC स्मार्ट ID कार्ड के लिए पासपोर्ट साइज फोटो जरूरी है।"
              )}
            </p>
          </div>
          <Link
            href="/empanelment/portal/profile"
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <span>{t("Upload Photo Now", "फोटो अपलोड करें")}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Clear Status & Next-Step Card for Pending / Docs Requested / Rejected */}
      {!loading && !isApproved && app?.status && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDocsRequested
              ? "bg-purple-50 border-purple-200 text-purple-950"
              : app.status === "REJECTED"
              ? "bg-red-50 border-red-200 text-red-950"
              : "bg-blue-50/80 border-blue-200 text-slate-900"
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <AlertCircle
                className={`w-4 h-4 shrink-0 ${
                  isDocsRequested
                    ? "text-purple-700"
                    : app.status === "REJECTED"
                    ? "text-red-600"
                    : "text-blue-600"
                }`}
              />
              <h2 className="text-xs sm:text-sm font-black">
                {isDocsRequested
                  ? t("Document Revision Requested", "दस्तावेज़ दोबारा अपलोड करने का अनुरोध")
                  : app.status === "REJECTED"
                  ? t("Application Not Approved", "आवेदन अस्वीकृत हुआ")
                  : t("Verification in Progress — What Happens Next?", "वेरिफिकेशन चल रहा है — आगे क्या होगा?")}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs opacity-90">
              {isDocsRequested
                ? app.adminRemarks ||
                  t(
                    "Please upload clear copies of your requested KYC documents in Document Vault.",
                    "कृपया डॉक्यूमेंट वॉल्ट में मांगे गए KYC दस्तावेज़ की साफ कॉपी अपलोड करें।"
                  )
                : app.status === "REJECTED"
                ? app.adminRemarks ||
                  t(
                    "Please contact our procurement helpdesk for clarification.",
                    "अधिक जानकारी के लिए कृपया हमारी सपोर्ट टीम से संपर्क करें।"
                  )
                : t(
                    "Our procurement team is verifying your details & KYC documents. Once approved, your PVC Smart Card and tender bidding access will unlock here.",
                    "हमारी टीम आपके विवरण और दस्तावेज़ों की जांच कर रही है। अप्रूव होते ही आपका PVC स्मार्ट कार्ड और टेंडर बोली सुविधा यहीं चालू हो जाएगी।"
                  )}
            </p>
          </div>
          <Link
            href={isDocsRequested ? "/empanelment/portal/documents" : "/empanelment/portal/support"}
            className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 text-center transition-colors ${
              isDocsRequested
                ? "bg-purple-700 hover:bg-purple-800 text-white"
                : "bg-slate-900 hover:bg-black text-white"
            }`}
          >
            {isDocsRequested
              ? t("Open Document Vault", "दस्तावेज़ वॉल्ट खोलें")
              : t("Need Help?", "सहायता चाहिए?")}
          </Link>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. WELCOME BANNER & STATUS */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#dc2626] bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-lg">
                {app?.trackingId || "VENDOR"}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider ${
                  isApproved
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : isDocsRequested
                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {app?.status || "ACTIVE"}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              {hasDistinctFirm
                ? app.companyName
                : (app?.contactName || app?.companyName || t("Vendor Dashboard", "वेंडर डैशबोर्ड"))}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {t(
                "Welcome to the official HiPRO vendor portal. Manage tender bids, documents, and credentials.",
                "HiPRO वेंडर पोर्टल में आपका स्वागत है। यहाँ से टेंडर, दस्तावेज़ और प्रोफ़ाइल मैनेज करें।"
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 lg:pt-0">
            {isApproved && (
              <button
                onClick={() => setSmartCardOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-2 transition-all shadow-xs"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>{t("PVC Smart Card", "PVC स्मार्ट कार्ड")}</span>
              </button>
            )}

            {isApproved && app?.trackingId && (
              <Link
                href={`/empanelment/verify-partner?id=${encodeURIComponent(app.trackingId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold flex items-center gap-2 transition-all shadow-2xs"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{t("Public QR Mirror", "पब्लिक QR मिरर")}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </Link>
            )}

            {gatePassEnabled && (
              <Link
                href="/empanelment/portal/gate-pass"
                className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-2 transition-all shadow-xs shadow-red-600/20"
              >
                <QrCode className="w-4 h-4" />
                <span>{t("Generate Gate Pass", "गेट पास बनाएं")}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. KPI METRICS GRID */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Empanelment Status & Tier */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("Capacity Tier", "क्षमता श्रेणी")}
            </span>
            <Award className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">
              {app?.tier?.replace("_", " ") || "CLASS C"}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {app?.category || t("Registered Category", "पंजीकृत कार्य श्रेणी")}
            </p>
          </div>
          <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t("Score", "स्कोर")}: {app?.eligibilityScore || 85}/100</span>
          </div>
        </div>

        {/* Metric 2: Live Matched Tenders */}
        <Link
          href="/empanelment/portal/tenders"
          className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("Matched Tenders", "उपयुक्त टेंडर")}
            </span>
            <FileCheck2 className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">
              {metrics.tendersCount}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{t("Active for your trade", "आपके कार्य के लिए सक्रिय")}</p>
          </div>
          <div className="text-[10px] font-bold text-blue-600 flex items-center gap-1">
            <span>{t("Browse Opportunities", "टेंडर देखें")}</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Metric 3: Submitted Bids */}
        <Link
          href="/empanelment/portal/tenders?tab=bids"
          className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {t("Submitted Bids", "भेजी गई बोलियां")}
            </span>
            <TrendingUp className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-black text-slate-950">
              {metrics.bidsCount}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{t("Formal proposals", "कुल प्रस्ताव")}</p>
          </div>
          <div className="text-[10px] font-bold text-purple-600 flex items-center gap-1">
            <span>{t("View Submissions", "बोलियां देखें")}</span>
            <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Metric 4: Active Gate Passes */}
        {gatePassEnabled && (
          <Link
            href="/empanelment/portal/gate-pass"
            className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between space-y-3 hover:border-red-300 transition-colors group"
          >
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t("Active Passes", "सक्रिय गेट पास")}
              </span>
              <QrCode className="w-5 h-5 text-emerald-500 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black text-slate-950">
                {metrics.activeGatePassesCount}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{t("24-hr site entries", "24 घंटे की साइट एंट्री")}</p>
            </div>
            <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <span>{t("Pass Management", "पास मैनेजमेंट")}</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </Link>
        )}
      </div>

      {/* ============================================================== */}
      {/* 3. DUAL COLUMN: SMART CARD & QUICK ACTIONS + RECENT ACTIVITY */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols): Quick Actions & Recent Bids */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Action Tiles */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              {t("Vendor Portal Workflows", "त्वरित कार्य (Quick Actions)")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link
                href="/empanelment/portal/tenders"
                className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                    {t("Bid on Tenders", "टेंडर पर बोली लगाएं")}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t("Review published packages and submit quotes.", "नए टेंडर देखें और अपना कोटेशन भेजें।")}
                  </p>
                </div>
              </Link>

              {gatePassEnabled && (
                <Link
                  href="/empanelment/portal/gate-pass"
                  className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                      {t("Site Gate Pass", "साइट गेट पास")}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {t("Generate instant 24-hr worker entry authorization.", "तुरंत 24 घंटे का साइट एंट्री पास बनाएं।")}
                    </p>
                  </div>
                </Link>
              )}

              <Link
                href="/empanelment/portal/documents"
                className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300 transition-all flex flex-col justify-between space-y-3 group"
              >
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900 group-hover:text-[#dc2626] transition-colors">
                    {t("Document Vault", "दस्तावेज़ वॉल्ट")}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t("Manage KYC, GSTIN, and compliance proofs.", "आधार, पैन, GST और अन्य दस्तावेज़ अपडेट करें।")}
                  </p>
                </div>
              </Link>
            </div>
          </div>

          {/* Recent Submitted Bids Table */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black text-sm text-slate-950 tracking-tight">
                  {t("Recent Tender Bids", "हाल की टेंडर बोलियां")}
                </h2>
                <p className="text-xs text-slate-500">{t("Your latest competitive quotes", "आपके भेजे गए कोटेशन")}</p>
              </div>
              <Link
                href="/empanelment/portal/tenders?tab=bids"
                className="text-xs font-bold text-[#dc2626] hover:underline flex items-center gap-1"
              >
                <span>{t("View All", "सभी देखें")}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentBids.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                {t("No tender bids submitted yet. Check", "अभी कोई बोली नहीं लगाई गई है।")}{" "}
                <Link href="/empanelment/portal/tenders" className="text-[#dc2626] font-bold underline">
                  {t("Live Tenders", "लाइव टेंडर")}
                </Link>{" "}
                {t("to participate.", "देखें।")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentBids.map((bid: any) => (
                  <div
                    key={bid.id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 line-clamp-1">
                        {bid.tender?.title || "Tender Bid"}
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                        Ref: {bid.tender?.tenderNo || bid.tenderId} • Submitted:{" "}
                        {new Date(bid.submittedAt || bid.createdAt || Date.now()).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-slate-900">
                        {typeof bid.amount === "number" ? `₹${bid.amount.toLocaleString("en-IN")}` : bid.amount}
                      </p>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                        {bid.status || "SUBMITTED"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: PVC Smart Card & Activity Stream */}
        <div className="space-y-6">
          {/* Official PVC Smart Card Widget (Official Hindustan Projects Colors) */}
          {isApproved ? (
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-md space-y-4 border border-slate-200 relative overflow-hidden">
              {/* Top Accent Strip */}
              <div className="absolute top-0 left-0 right-0 h-1.5 flex">
                <div className="bg-[#0F2C59] flex-1" />
                <div className="bg-[#D9232A] w-1/3" />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/hipro-logo.jpg" alt="HiPRO" className="h-6 w-auto object-contain rounded bg-white p-0.5 border border-slate-200" />
                  <span className="font-mono text-xs font-black text-[#0F2C59]">
                    PVC SMART CARD
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black uppercase">
                  Active
                </span>
              </div>

              <div>
                <p className="text-[10px] text-slate-500 uppercase font-mono font-semibold">Empanelled Partner</p>
                <h3 className="font-black text-sm text-[#0F2C59] mt-0.5">{app?.companyName}</h3>
                <p className="text-xs text-[#D9232A] font-bold mt-1">
                  {app?.tier?.replace("_", " ")} • {app?.category}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span className="font-bold text-slate-800">ID: {app?.trackingId}</span>
                <span>ISO 7810 ID-1 CR-80</span>
              </div>

              <button
                onClick={() => setSmartCardOpen(true)}
                className="w-full py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#0B2545] text-white text-xs font-black flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer active:scale-98"
              >
                <Printer className="w-3.5 h-3.5 text-amber-400" />
                <span>{t("View & Print PVC Card", "PVC कार्ड देखें और प्रिंट करें")}</span>
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-amber-600">
                <Clock className="w-4 h-4" />
                <h3 className="font-bold text-xs">{t("Empanelment in Review", "आवेदन समीक्षाधीन है")}</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  "Your application is being reviewed by the HiPRO Procurement Committee. Once approved, your official PVC Smart Card credentials will unlock here.",
                  "आपके आवेदन की समीक्षा HiPRO टीम द्वारा की जा रही है। अप्रूव होने के बाद आपका आधिकारिक PVC स्मार्ट कार्ड यहीं उपलब्ध हो जाएगा।"
                )}
              </p>
            </div>
          )}

          {/* Activity Log Feed */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm text-slate-950 tracking-tight">{t("Recent Activity", "हाल की गतिविधि")}</h2>
              <Link
                href="/empanelment/portal/activity"
                className="text-xs font-bold text-[#dc2626] hover:underline"
              >
                {t("All →", "सभी →")}
              </Link>
            </div>

            {recentActivity.length === 0 ? (
              <p className="text-xs text-slate-400">{t("No activity logged yet.", "अभी कोई गतिविधि दर्ज नहीं है।")}</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((log: any) => (
                  <div key={log.id} className="flex items-start gap-2.5 text-xs">
                    <div className="w-2 h-2 rounded-full bg-red-500 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-slate-800">{log.action.replace(/_/g, " ")}</p>
                      {log.details && (
                        <p className="text-[10px] text-slate-500 line-clamp-1">{log.details}</p>
                      )}
                      <p className="text-[9px] text-slate-400 font-mono">
                        {new Date(log.createdAt).toLocaleDateString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PVC Smart Card Modal */}
      {app && (
        <SmartCardPreviewModal
          isOpen={smartCardOpen}
          onClose={() => setSmartCardOpen(false)}
          vendor={{
            companyName: app.companyName,
            contactName: app.contactName,
            trackingId: app.trackingId,
            tier: app.tier,
            category: app.category || "General",
            phone: app.phone,
            city: app.city,
            state: app.state,
            pincode: app.pincode || app.pinCode || app.postalCode || "",
            pan: app.pan,
            gstin: app.gstin,
            passportPhotoUrl: app.passportPhotoUrl,
            approvedAt: app.approvedAt || app.createdAt,
          }}
        />
      )}

      {/* Missing Document Prompt Modal Popup */}
      {docPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <FolderOpen className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={handleDismissDocPrompt}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                {t(
                  "Complete Your Document Upload",
                  "अपने आवश्यक दस्तावेज़ अपलोड करें"
                )}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {t(
                  "You chose to upload documents later during registration. To get your Hindustan Projects Empanelment verified and receive your PVC Smart ID Card, please upload your Aadhaar Card (Front/Back) and PAN Card in Document Vault.",
                  "आपने रजिस्ट्रेशन के समय दस्तावेज़ बाद में अपलोड करने का विकल्प चुना था। हिन्दुस्तान प्रोजेक्ट्स वेंडर वेरिफिकेशन पूरा करने और PVC स्मार्ट ID कार्ड पाने के लिए कृपया अपने आधार कार्ड और पैन कार्ड दस्तावेज़ वॉल्ट में अपलोड करें।"
                )}
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <Link
                href="/empanelment/portal/documents"
                onClick={() => setDocPromptOpen(false)}
                className="flex-1 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <FolderOpen className="w-4 h-4" />
                <span>{t("Upload Documents Now", "अभी दस्तावेज़ अपलोड करें")}</span>
              </Link>
              <button
                type="button"
                onClick={handleDismissDocPrompt}
                className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                {t("Remind Me Later", "बाद में याद दिलाएं")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
