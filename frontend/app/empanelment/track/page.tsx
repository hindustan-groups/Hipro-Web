"use client";

import React, { useState, useEffect, Suspense, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Clock,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Building2,
  Printer,
  QrCode,
  ArrowRight,
  Award,
  RefreshCw,
  Phone,
} from "lucide-react";
import SmartCardPreviewModal from "@/components/admin/empanelment/SmartCardPreviewModal";
import {
  EmpanelmentContent,
  DEFAULT_EMPANELMENT_CONTENT,
} from "@/lib/empanelmentContent";
import { useVendorHrefResolver } from "@/lib/vendorRoutes";

function TrackingContent() {
  const { toHref } = useVendorHrefResolver();
  const searchParams = useSearchParams();
  const initialId = searchParams?.get("id") || searchParams?.get("trackingId") || "";

  const [content, setContent] = useState<EmpanelmentContent>(DEFAULT_EMPANELMENT_CONTENT);
  const [trackingQuery, setTrackingQuery] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState("");
  const [isSmartCardOpen, setIsSmartCardOpen] = useState(false);

  useEffect(() => {
    async function loadCms() {
      try {
        const res = await fetch("/api/empanelment/content", { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.content) {
            setContent({ ...DEFAULT_EMPANELMENT_CONTENT, ...json.content });
          }
        }
      } catch (_e) {}
    }
    loadCms();
  }, []);

  const handleTrack = useCallback(async (queryToUse?: string) => {
    const q = (queryToUse || trackingQuery).trim();
    if (!q) {
      setError("Please enter your Tracking ID or registered Phone Number.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/empanelment/track/${encodeURIComponent(q)}`, {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "No empanelment application found for this reference.");
      }

      setResult(json.application);
    } catch (err: any) {
      setError(err.message || "Could not track application");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [trackingQuery]);

  useEffect(() => {
    if (initialId) {
      handleTrack(initialId);
    }
  }, [initialId, handleTrack]);

  const stages = [
    { title: "Application Submitted", sub: "पंजीकरण प्राप्त हुआ" },
    { title: "Document KYC Verification", sub: "दस्तावेज़ सत्यापन" },
    { title: "Capacity Tier Assessment", sub: "श्रेणी निर्धारण" },
    { title: "Empanelled Partner Active", sub: "आधिकारिक अनुबंध भागीदार" },
  ];

  const hasDistinctFirm = Boolean(
    result?.companyName &&
    result?.contactName &&
    result.companyName.trim().toLowerCase() !== result.contactName.trim().toLowerCase() &&
    result.companyName.trim().toUpperCase() !== "NOT_PROVIDED" &&
    result.companyName.trim().toUpperCase() !== "N/A"
  );

  const getStageIndex = (status: string) => {
    if (status === "SUBMITTED") return 0;
    if (status === "UNDER_REVIEW" || status === "DOCS_REQUESTED") return 1;
    if (status === "APPROVED") return 3;
    return 1;
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 md:py-16 space-y-8 text-xs">
      {/* Header */}
      <div className="text-center space-y-2">
        <span className="text-xs font-mono font-bold uppercase tracking-widest text-red-700 bg-red-50 px-3 py-1 rounded-full border border-red-200">
          REAL-TIME CONTRACTOR STATUS
        </span>
        <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight font-display">
          Track Empanelment & Download Smart ID Card
        </h1>
        <p className="text-xs md:text-sm text-slate-500">
          आवेदन की लाइव स्थिति जांचें एवं स्वीकृत होने पर अपना डिजिटल स्मार्ट कार्ड डाउनलोड करें
        </p>
      </div>

      {/* Search Box */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-3">
        <label className="block text-[10px] uppercase font-bold text-slate-500">
          Enter Tracking ID (e.g. HP-EMP-849201) or Registered Phone Number
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="HP-EMP-XXXXXX or 98290XXXXX"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleTrack()}
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/20"
            />
          </div>
          <button
            onClick={() => handleTrack()}
            disabled={loading}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold shrink-0 transition-colors shadow-xs w-full sm:w-auto"
          >
            {loading ? "Checking..." : "Track Status"}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Result Card */}
      {result && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 md:p-8 shadow-sm space-y-6 animate-in fade-in duration-300">
          {/* Top Bar: Company Name & Status */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 shrink-0">
                  {result.trackingId}
                </span>
                <span className="text-[10px] font-mono text-slate-400 truncate">
                  {result.category}
                </span>
              </div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight mt-1">
                {hasDistinctFirm ? result.companyName : (result.contactName || result.companyName)}
              </h2>
              <p className="text-slate-500 text-[11px]">
                {hasDistinctFirm ? `Authorized Person: ${result.contactName} • ` : ""}
                Location: {[result.city, result.state].filter(Boolean).join(", ") || "Registered Location"}
                {result.pincode ? ` - ${result.pincode}` : ""}
              </p>
            </div>

            <div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  result.status === "APPROVED"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                    : result.status === "REJECTED"
                    ? "bg-red-100 text-red-800 border border-red-200"
                    : result.status === "DOCS_REQUESTED"
                    ? "bg-purple-100 text-purple-800 border border-purple-200"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {result.status}
              </span>
            </div>
          </div>

          {/* 4-Stage Stepper Bar */}
          <div className="space-y-3">
            <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
              Onboarding Workflow Progress
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {stages.map((st, i) => {
                const currentIdx = getStageIndex(result.status);
                const isPassed = i <= currentIdx;

                return (
                  <div
                    key={i}
                    className={`p-3 rounded-2xl border flex flex-col justify-between space-y-2 ${
                      isPassed
                        ? "bg-emerald-50/50 border-emerald-300 text-emerald-900"
                        : "bg-slate-50 border-slate-200 text-slate-400"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[10px]">STAGE 0{i + 1}</span>
                      {isPassed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                    </div>
                    <div>
                      <p className="font-bold text-xs">{st.title}</p>
                      <p className="text-[10px] text-slate-500 font-medium">{st.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Workflow Stage Note */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 text-slate-700 space-y-1">
            <p className="text-[10px] uppercase font-bold text-slate-400">Current Remarks / स्थिति विवरण</p>
            <p className="text-xs font-semibold text-slate-900">{result.currentStage || result.status}</p>
          </div>

          {/* When DOCS_REQUESTED: Action Prompt */}
          {result.status === "DOCS_REQUESTED" && (
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-purple-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs">
                <AlertCircle className="w-4 h-4 text-purple-600" />
                <span>Action Required: Document Revision Requested</span>
              </div>
              <p className="text-[11px] text-purple-800 leading-relaxed">
                The verification committee has requested updated documents or clarifications for your empanelment. Please sign in to the Vendor Portal to review remarks and submit revised files.
              </p>
              <Link
                href={toHref("/empanelment/login?redirect=/empanelment/portal/documents")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-700 text-white font-bold text-xs hover:bg-purple-800 transition-colors"
              >
                <span>Log In to Document Vault</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* When APPROVED: Show PVC Smart Card Action & Gate Pass Launch */}
          {result.status === "APPROVED" && (
            <div className="p-5 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-900 to-slate-950 text-white space-y-4 shadow-xl">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm tracking-wide text-amber-300">
                  Partner Credentials Active • {result.tier?.replace("_", " ")}
                </h3>
              </div>
              <p className="text-slate-300 text-[11px] leading-relaxed">
                Congratulations! Your empanelment dossier has been verified and approved by Hindustan Projects. You can now generate your official PVC Smart Card and daily 24-hr site gate passes.
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 pt-1 w-full">
                <Link
                  href={toHref("/empanelment/login")}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Log in to Vendor Portal</span>
                </Link>

                <button
                  onClick={() => setIsSmartCardOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>View & Print PVC Smart Card</span>
                </button>

                <Link
                  href={toHref(`/empanelment/verify-partner?id=${encodeURIComponent(result.trackingId)}`)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Public Partner Verification</span>
                </Link>

                <Link
                  href={toHref("/empanelment/portal/gate-pass")}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <QrCode className="w-3.5 h-3.5 text-amber-300" />
                  <span>Generate Daily Site Gate Pass</span>
                </Link>
              </div>
            </div>
          )}

          {/* Smart Card Modal */}
          <SmartCardPreviewModal
            vendor={result}
            isOpen={isSmartCardOpen}
            onClose={() => setIsSmartCardOpen(false)}
          />
        </div>
      )}

      {/* Procurement Helpline Support Box */}
      <div className="max-w-xl mx-auto p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center space-y-2">
        <p className="text-xs text-slate-500">
          Need help with your empanelment application status? Contact the procurement helpdesk:
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-700">
          {content.phone && (
            <a href={`tel:${content.phone.replace(/\s+/g, "")}`} className="hover:text-amber-600 transition-colors">
              📞 {content.phone}
            </a>
          )}
          {content.email && (
            <a href={`mailto:${content.email}`} className="hover:text-amber-600 transition-colors">
              ✉️ {content.email}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default function EmpanelmentTrackingPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-xs text-slate-400">Loading tracker...</div>}>
      <TrackingContent />
    </Suspense>
  );
}
