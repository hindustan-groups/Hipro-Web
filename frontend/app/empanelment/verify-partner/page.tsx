"use client";

import React, { useEffect, useState, Suspense, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Search,
  Building2,
  Award,
  Calendar,
  MapPin,
  ExternalLink,
  RefreshCw,
  FileCheck2,
  User,
  Sparkles,
  Check,
} from "lucide-react";

interface VerifiedVendor {
  trackingId: string;
  companyName: string;
  contactName?: string | null;
  passportPhotoUrl?: string | null;
  status: string;
  category: string;
  tier: string;
  approvedAt?: string | null;
  issueDate?: string | null;
  validThru?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  digitalCertificateUrl?: string | null;
}

const KNOWN_PENDING_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_VERIFICATION",
  "TECHNICAL_AUDIT",
  "FINANCIAL_REVIEW",
  "DOCS_REQUESTED",
];

const KNOWN_VOID_STATUSES = ["REJECTED", "BLACKLISTED"];

/**
 * Validate that a certificate URL uses a safe protocol (https, http, or data:application/pdf).
 * Blocks javascript:, vbscript:, data:text/html, and arbitrary unsafe schemes.
 */
function isSafeCertificateUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("data:text/html")
  ) {
    return false;
  }
  if (lower.startsWith("https://") || lower.startsWith("http://")) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }
  if (lower.startsWith("data:application/pdf") || lower.startsWith("data:image/")) {
    return true;
  }
  return false;
}

const TIER_LABELS: Record<string, { label: string; badgeClass: string }> = {
  CLASS_A: {
    label: "CLASS A • MEGA CONTRACTOR",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
  },
  CLASS_B: {
    label: "CLASS B • CORE CIVIL & MEP",
    badgeClass: "bg-blue-100 text-blue-900 border-blue-300",
  },
  CLASS_C: {
    label: "CLASS C • SPECIALIZED TRADE",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  CLASS_D: {
    label: "CLASS D • LOCAL SUPPLIER",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
  },
  TIER_A: {
    label: "CLASS A • MEGA CONTRACTOR",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
  },
  TIER_B: {
    label: "CLASS B • CORE CIVIL & MEP",
    badgeClass: "bg-blue-100 text-blue-900 border-blue-300",
  },
  TIER_C: {
    label: "CLASS C • SPECIALIZED TRADE",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
  },
  TIER_D: {
    label: "CLASS D • LOCAL SUPPLIER",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
  },
  PROVISIONAL: {
    label: "PROVISIONAL • UNDER EVALUATION",
    badgeClass: "bg-purple-100 text-purple-900 border-purple-300",
  },
};

function VerifyPartnerContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams?.get("id") || searchParams?.get("trackingId") || "";

  const [inputCode, setInputCode] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [vendor, setVendor] = useState<VerifiedVendor | null>(null);
  const [searchedId, setSearchedId] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [networkError, setNetworkError] = useState("");

  const handleVerify = useCallback(
    async (codeToVerify?: string) => {
      const raw = (codeToVerify || inputCode).trim().toUpperCase();
      if (!raw) {
        setVendor(null);
        setNotFound(false);
        setNetworkError("Please enter a valid Empanelment ID (e.g. HP-EMP-849201).");
        return;
      }

      setLoading(true);
      setNetworkError("");
      setNotFound(false);
      setSearchedId(raw);

      try {
        const res = await fetch(`/api/empanelment/verify/${encodeURIComponent(raw)}`, {
          cache: "no-store",
        });

        if (res.status === 404) {
          setVendor(null);
          setNotFound(true);
          return;
        }

        const json = await res.json();
        if (!res.ok || !json.success || !json.application) {
          setVendor(null);
          setNotFound(true);
          return;
        }

        setVendor(json.application);
      } catch (err: any) {
        setVendor(null);
        setNotFound(false);
        setNetworkError("Unable to connect to the central procurement registry. Please check your network.");
      } finally {
        setLoading(false);
      }
    },
    [inputCode]
  );

  useEffect(() => {
    if (initialId) {
      handleVerify(initialId);
    }
  }, [initialId, handleVerify]);

  const tierInfo = vendor?.tier ? TIER_LABELS[vendor.tier] || { label: vendor.tier, badgeClass: "bg-slate-100 text-slate-800 border-slate-200" } : null;

  const formattedApprovalDate = vendor?.approvedAt
    ? new Date(vendor.approvedAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const hasDistinctFirm = Boolean(
    vendor?.companyName &&
    vendor?.contactName &&
    vendor.companyName.trim().toLowerCase() !== vendor.contactName.trim().toLowerCase() &&
    vendor.companyName.trim().toUpperCase() !== "NOT_PROVIDED" &&
    vendor.companyName.trim().toUpperCase() !== "N/A"
  );

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 md:py-16 space-y-8 text-xs">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white font-mono text-[10px] font-bold">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          <span>HINDUSTAN PROJECTS PROCUREMENT REGISTRY</span>
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight font-display">
          Partner Credential Verification
        </h1>
        <p className="text-xs md:text-sm text-slate-500 max-w-lg mx-auto">
          आधिकारिक संविदाकार / आपूर्तिकर्ता प्रमाणीकरण: PVC स्मार्ट कार्ड या डिजिटल क्रेडेंशियल की प्रामाणिकता जांचें
        </p>
      </div>

      {/* Manual Search Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-2">
        <label className="block text-[10px] uppercase font-bold text-slate-500">
          Enter Empanelment Tracking ID to Verify
        </label>
        <div className="flex gap-2">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="e.g. HP-EMP-849201"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && handleVerify()}
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-base sm:text-xs text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
          <button
            onClick={() => handleVerify()}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white font-bold transition-colors shadow-xs flex items-center gap-1.5 shrink-0"
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />}
            <span>{loading ? "Verifying..." : "Verify Credential"}</span>
          </button>
        </div>
        {networkError && (
          <p className="text-red-600 text-[11px] font-medium pt-1 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{networkError}</span>
          </p>
        )}
      </div>

      {/* RESULT STATE 1: OFFICIALLY APPROVED PARTNER */}
      {vendor && vendor.status === "APPROVED" && (
        <div className="bg-white rounded-3xl border-2 border-emerald-500/60 p-5 sm:p-7 shadow-xl space-y-6 animate-in fade-in duration-300">
          {/* Top Verification Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-mono text-[10px] font-black uppercase tracking-wider">
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>OFFICIALLY AUTHENTICATED &amp; ACTIVE</span>
                </span>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight mt-1">
                  {vendor.companyName}
                </h2>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono">
              <p className="text-[10px] text-slate-400 uppercase font-bold">EMPANELMENT ID</p>
              <p className="text-sm font-black text-slate-900 tracking-wider text-[#0A234E]">
                {vendor.trackingId}
              </p>
            </div>
          </div>

          {/* ======================================================== */}
          {/* DIGITAL SMART CARD IDENTITY MIRROR (MATCHES PHYSICAL CARD) */}
          {/* ======================================================== */}
          <div className="rounded-2xl border border-slate-300 overflow-hidden shadow-md bg-white select-none">
            {/* Navy Card Header */}
            <div
              className="flex items-center justify-between text-white shrink-0 relative z-10 px-3 sm:px-4 py-2 sm:py-2.5 border-b border-[#D9232A]"
              style={{
                background: "linear-gradient(135deg, #0A234E 0%, #0F2C59 70%, #081C3E 100%)",
              }}
            >
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-white rounded-lg p-1 flex items-center justify-center shrink-0 border border-slate-200 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/hipro-logo.jpg" alt="HiPRO Official Logo" className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0">
                  <div className="font-black text-xs sm:text-sm tracking-wide leading-none whitespace-nowrap">
                    HINDUSTAN<span className="text-[#D9232A]">PROJECTS</span>
                  </div>
                  <p className="tracking-wider text-sky-200 uppercase font-semibold text-[9px] sm:text-[10px] leading-none mt-1 whitespace-nowrap">
                    EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL
                  </p>
                </div>
              </div>

              {/* Gold Chip & NFC Vector Icons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <svg viewBox="0 0 16 16" className="w-4 h-4 text-amber-400 shrink-0" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M4 11.5C5.5 10 5.5 6 4 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M7 13.5C9.5 11 9.5 5 7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M10 15C13.5 12 13.5 4 10 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <div className="w-7 h-5 sm:w-8 sm:h-6 rounded bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border border-amber-200 relative overflow-hidden shadow-2xs shrink-0 flex items-center justify-center">
                  <div className="w-3.5 h-3 rounded-xs border border-amber-900/60 bg-amber-300" />
                </div>
              </div>
            </div>

            {/* Card Body */}
            <div className="p-3 sm:p-4 bg-gradient-to-br from-white via-slate-50 to-blue-50/30 flex flex-col sm:flex-row items-center sm:items-start gap-4">
              {/* Photo & Holder Strip */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="w-24 h-32 sm:w-28 sm:h-36 rounded-xl border-2 border-[#0A234E] overflow-hidden bg-slate-100 shadow-sm relative">
                  {vendor.passportPhotoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={vendor.passportPhotoUrl}
                      alt={vendor.contactName || vendor.companyName}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 gap-1">
                      <User className="w-8 h-8" />
                      <span className="text-[9px] font-bold tracking-wider">PHOTO</span>
                    </div>
                  )}
                </div>
                <div className="w-24 sm:w-28 mt-1.5 py-1 px-1.5 bg-[#EEF4FB] rounded-lg border border-slate-300 text-center shadow-2xs">
                  <span className="block font-serif italic font-bold text-[#0A234E] text-xs truncate">
                    {vendor.contactName || vendor.companyName}
                  </span>
                  <span className="block font-mono text-[9px] text-slate-500 font-extrabold uppercase tracking-wider">
                    VERIFIED HOLDER
                  </span>
                </div>
              </div>

              {/* Main Credential Rows */}
              <div className="flex-1 min-w-0 space-y-2.5 text-left w-full">
                {/* Empanelment No Pill */}
                <div className="inline-flex items-center justify-between gap-3 bg-[#0A234E] text-white px-3 py-1.5 rounded-xl border border-[#071A3C] shadow-2xs">
                  <span className="text-slate-300 font-mono text-[10px] font-bold tracking-wider uppercase">
                    EMPANELMENT NO:
                  </span>
                  <span className="font-mono text-xs sm:text-sm font-black text-[#FACC15] tracking-wider">
                    {vendor.trackingId}
                  </span>
                </div>

                {hasDistinctFirm ? (
                  <>
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        FIRM / COMPANY NAME
                      </span>
                      <h3 className="font-black text-[#0A234E] text-sm sm:text-base leading-tight truncate">
                        {vendor.companyName}
                      </h3>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        AUTHORIZED PERSON / धारक
                      </span>
                      <p className="font-extrabold text-[#0A234E] text-xs sm:text-sm leading-tight truncate">
                        {vendor.contactName || vendor.companyName}
                      </p>
                    </div>
                  </>
                ) : (
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      CONTRACTOR / धारक
                    </span>
                    <h3 className="font-black text-[#0A234E] text-sm sm:text-base leading-tight truncate">
                      {vendor.contactName || vendor.companyName}
                    </h3>
                  </div>
                )}

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    TRADE CATEGORY &amp; TIER
                  </span>
                  <p className="font-black leading-tight truncate flex items-center gap-1 mt-0.5">
                    <span className="text-[#0A234E] font-extrabold text-xs sm:text-sm">{vendor.category || "Civil Construction"}</span>
                    <span className="text-slate-400">•</span>
                    <span className="text-[#D9232A] font-black text-xs sm:text-sm">[{vendor.tier ? vendor.tier.replace("TIER_", "CLASS-") : "CLASS-C"}]</span>
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                    VALIDITY &amp; REGISTERED LOCATION
                  </span>
                  <p className="font-bold text-slate-900 text-xs leading-tight flex items-center gap-1.5 truncate mt-0.5">
                    <span className="font-mono text-slate-700 font-extrabold shrink-0">
                      VALID: {vendor.issueDate || (formattedApprovalDate ? formattedApprovalDate.split(" ").slice(1).join(" ") : "NOV 2026")} - {vendor.validThru || "NOV 2028"}
                    </span>
                    <span className="text-slate-400 shrink-0">•</span>
                    <MapPin className="w-3.5 h-3.5 text-[#D9232A] shrink-0" />
                    <span className="truncate">
                      {[vendor.city, vendor.state].filter(Boolean).join(", ") || "Bhilwara, Rajasthan"}
                      {vendor.pincode ? ` - ${vendor.pincode}` : ""}
                    </span>
                  </p>
                </div>
              </div>

              {/* Security Seal & Shield */}
              <div className="shrink-0 flex sm:flex-col items-center justify-between gap-3">
                <div
                  className="rounded-full shadow-xs flex items-center justify-center shrink-0 p-1"
                  style={{
                    width: "56px",
                    height: "56px",
                    background: "conic-gradient(from 40deg, #FACC15, #EF4444, #9333EA, #1D4ED8, #06B6D4, #22C55E, #FACC15)",
                  }}
                >
                  <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center p-0.5 leading-none text-center shadow-inner">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/hipro-logo.jpg" alt="HiPRO Seal" className="w-6 h-auto object-contain" />
                    <span className="font-black text-[#D9232A] text-[7px] tracking-wider uppercase font-sans mt-0.5">
                      VERIFIED
                    </span>
                  </div>
                </div>

                <div className="text-center font-mono text-[9px] text-[#0A234E] font-bold">
                  <div className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold uppercase">
                    ISO 7810
                  </div>
                  <span className="block text-[8px] text-slate-500 mt-0.5">CR-80 ID-1 COMPLIANT</span>
                </div>
              </div>
            </div>

            {/* Official Empanelment Validity Strip */}
            <div className="bg-[#FEF9C3] border-t border-amber-300 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-900">
              <div className="flex items-center gap-1.5">
                <strong className="text-[#0A234E]">ISSUED:</strong>
                <span className="font-bold">{vendor.issueDate || (formattedApprovalDate ? formattedApprovalDate.split(" ").slice(1).join(" ") : "NOV 2026")}</span>
              </div>
              <div className="hidden sm:block w-px h-3.5 bg-amber-400" />
              <div className="flex items-center gap-1.5">
                <strong className="text-[#D9232A]">VALID THRU:</strong>
                <strong className="text-[#D9232A] font-black">{vendor.validThru || "NOV 2028"}</strong>
              </div>
              <div className="hidden sm:block w-px h-3.5 bg-amber-400" />
              <div className="flex items-center gap-1 text-emerald-700 font-black">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>ACTIVE IN CENTRAL REGISTRY</span>
              </div>
            </div>
          </div>

          {/* Core Verified Attributes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                <span>Approved Contractor Tier</span>
              </p>
              <p className="text-xs font-bold text-slate-900">
                {tierInfo?.label || vendor.tier || "CLASS A • MEGA CONTRACTOR"}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-blue-500" />
                <span>Authorized Category</span>
              </p>
              <p className="text-xs font-bold text-slate-900">
                {vendor.category || "General Contracting & Civil"}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                <span>Empanelled Since</span>
              </p>
              <p className="text-xs font-bold text-slate-900">
                {formattedApprovalDate || "Active Term"}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-rose-500" />
                <span>Registered Location</span>
              </p>
              <p className="text-xs font-bold text-slate-900">
                {[vendor.city, vendor.state].filter(Boolean).join(", ") || "Rajasthan, India"}
                {vendor.pincode ? ` - ${vendor.pincode}` : ""}
              </p>
            </div>
          </div>

          {/* Official Registry Declaration */}
          <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200/90 text-emerald-950 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold">Official Credential Authenticated by Central Registry</p>
              <p className="text-[11px] text-emerald-900 leading-relaxed">
                This contractor credential is valid and active in the Hindustan Projects Central Procurement Registry. Cleared for project tender bidding, commercial execution, and biometric site gate pass issuance.
              </p>
            </div>
          </div>

          {/* Action Links & Digital Certificate */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/empanelment/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors shadow-2xs"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>Vendor Portal Login</span>
            </Link>

            {vendor.digitalCertificateUrl && isSafeCertificateUrl(vendor.digitalCertificateUrl) && (
              <a
                href={vendor.digitalCertificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A234E] hover:bg-black text-white font-bold transition-colors shadow-xs"
              >
                <FileCheck2 className="w-3.5 h-3.5 text-amber-400" />
                <span>View Digital Empanelment Certificate</span>
                <ExternalLink className="w-3 h-3 text-slate-300" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* RESULT STATE 2: APPLICATION IN REVIEW (NOT APPROVED) */}
      {vendor && KNOWN_PENDING_STATUSES.includes(vendor.status) && (
        <div className="bg-white rounded-3xl border-2 border-amber-400 p-4 sm:p-6 md:p-8 shadow-xl space-y-5 animate-in fade-in duration-300">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-mono text-[10px] font-black uppercase tracking-wider">
                APPLICATION IN REVIEW • NOT YET APPROVED
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-1">
                {vendor.companyName}
              </h2>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
            <p className="font-bold text-xs">Partner Credentials Not Yet Active</p>
            <p className="text-[11px] leading-relaxed">
              This Tracking ID (<strong className="font-mono">{vendor.trackingId}</strong>) belongs to an application currently under evaluation (Status: <strong>{vendor.status}</strong>). Partner credentials have not been approved.
            </p>
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-2 text-[11px]">
            <span className="text-slate-500 font-medium">To check full application progress:</span>
            <Link
              href={`/empanelment/track?id=${encodeURIComponent(vendor.trackingId)}`}
              className="font-bold text-amber-800 hover:text-amber-950 underline"
            >
              Open Application Tracker →
            </Link>
          </div>
        </div>
      )}

      {/* RESULT STATE 3: REJECTED OR INACTIVE */}
      {vendor && KNOWN_VOID_STATUSES.includes(vendor.status) && (
        <div className="bg-white rounded-3xl border-2 border-red-500 p-4 sm:p-6 md:p-8 shadow-xl space-y-5 animate-in fade-in duration-300">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <XCircle className="w-7 h-7" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-red-50 text-red-900 border border-red-300 font-mono text-[10px] font-black uppercase tracking-wider">
                CREDENTIAL INACTIVE / NOT APPROVED
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-1 font-mono">
                {vendor.trackingId}
              </h2>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-950 space-y-1">
            <p className="font-bold text-xs">Credential Void</p>
            <p className="text-[11px] leading-relaxed">
              This empanelment record is marked as <strong>{vendor.status}</strong>. This entity does not hold active partner credentials with Hindustan Projects and is not authorized for commercial bidding or site access.
            </p>
          </div>
        </div>
      )}

      {/* RESULT STATE 4: UNKNOWN / UNEXPECTED STATUS (STATUS UNAVAILABLE) */}
      {vendor &&
        vendor.status !== "APPROVED" &&
        !KNOWN_PENDING_STATUSES.includes(vendor.status) &&
        !KNOWN_VOID_STATUSES.includes(vendor.status) && (
          <div className="bg-white rounded-3xl border-2 border-slate-300 p-4 sm:p-6 md:p-8 shadow-xl space-y-5 animate-in fade-in duration-300">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <HelpCircle className="w-7 h-7 text-slate-600" />
              </div>
              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 font-mono text-[10px] font-black uppercase tracking-wider">
                  STATUS VERIFICATION UNAVAILABLE
                </span>
                <h2 className="text-lg font-black text-slate-900 mt-1 font-mono">
                  {vendor.trackingId}
                </h2>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 space-y-1">
              <p className="font-bold text-xs">Credential Status Could Not Be Automatically Verified</p>
              <p className="text-[11px] leading-relaxed">
                The credential status for reference code <strong className="font-mono">{vendor.trackingId}</strong> is recorded as <strong>{vendor.status}</strong>, which cannot be verified automatically. Active partner credentials cannot be confirmed.
              </p>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-2 text-[11px]">
              <span className="text-slate-500 font-medium">For verification assistance, contact:</span>
              <a
                href="mailto:empanelment@hindustanprojects.in"
                className="font-bold text-slate-800 hover:text-black underline break-all"
              >
                empanelment@hindustanprojects.in
              </a>
            </div>
          </div>
        )}

      {/* RESULT STATE 4: INVALID / RECORD NOT FOUND */}
      {notFound && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-md space-y-4 text-center animate-in fade-in duration-300">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <XCircle className="w-6 h-6 text-red-500" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Credential Not Found in Registry</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No contractor record exists for reference code <strong className="font-mono text-slate-800">{searchedId}</strong>. Please ensure the QR code or tracking number was scanned accurately.
            </p>
          </div>
          <p className="text-[11px] text-slate-400">
            For support or queries, contact the procurement desk at{" "}
            <a href="mailto:empanelment@hindustanprojects.in" className="text-slate-700 font-semibold underline">
              empanelment@hindustanprojects.in
            </a>
          </p>
        </div>
      )}

      {/* Security Note */}
      <div className="text-center pt-4 border-t border-slate-200/80">
        <p className="text-[11px] text-slate-400">
          Official digital partner verification powered by Hindustan Projects (HiPRO) Central Registry.
        </p>
      </div>
    </div>
  );
}

export default function EmpanelmentVerifyPartnerPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-2xl mx-auto px-4 py-20 text-center text-xs text-slate-500 space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-amber-500" />
          <p>Connecting to procurement registry...</p>
        </div>
      }
    >
      <VerifyPartnerContent />
    </Suspense>
  );
}
