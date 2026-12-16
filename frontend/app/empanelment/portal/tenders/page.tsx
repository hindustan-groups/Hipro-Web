"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FileCheck2,
  Search,
  Filter,
  Calendar,
  MapPin,
  IndianRupee,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  X,
  Upload,
  FileText,
  Building2,
  Sparkles,
  ShieldCheck,
  Eye,
  Download,
  ExternalLink,
  ChevronRight,
  Trash2,
  Paperclip,
  Lock,
} from "lucide-react";
import { getPortalCache, setPortalCache, useVendorPortal, vendorFetch } from "../context";

async function compressFileToDataUrl(file: File): Promise<string> {
  if (file.type === "application/pdf") {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read PDF file."));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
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
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Invalid image file."));
      img.src = String(ev.target?.result || "");
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

function normalizeCategory(raw?: string | null): string {
  if (!raw) return "";
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s.includes("civil")) return "civil-construction";
  if (s.includes("electr") || s.includes("mep")) return "electrical-mep";
  if (s.includes("plumb") || s.includes("sanit")) return "plumbing-sanitation";
  if (s.includes("peb") || s.includes("fabric") || s.includes("steel")) return "fabrication-peb";
  if (s.includes("floor") || s.includes("finish")) return "flooring-finishing";
  if (s.includes("material") || s === "supply" || s.includes("materialsupply")) return "material-supply";
  return s;
}

function TendersPortalContent() {
  const { vendor, t } = useVendorPortal();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "bids" ? "bids" : "tenders";

  const [activeTab, setActiveTab] = useState<"tenders" | "bids">(initialTab);
  const [tenders, setTenders] = useState<any[]>(() => getPortalCache<any[]>("tenders") || []);
  const [myBids, setMyBids] = useState<any[]>(() => getPortalCache<any[]>("bids") || []);
  const [loading, setLoading] = useState(() => !getPortalCache("tenders"));
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [availableCategories, setAvailableCategories] = useState<string[]>([
    "Civil Construction",
    "Electrical & MEP",
    "Plumbing & Sanitation",
    "Fabrication & PEB",
    "Flooring & Finishing",
    "Material Supply",
  ]);

  // Tender Full Details Drawer State
  const [viewingTender, setViewingTender] = useState<any | null>(null);

  // Bid Modal State
  const [selectedTender, setSelectedTender] = useState<any | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [completionDays, setCompletionDays] = useState("");
  const [remarks, setRemarks] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submittingBid, setSubmittingBid] = useState(false);
  const [bidSuccess, setBidSuccess] = useState("");
  const [bidError, setBidError] = useState("");

  // Submitted Bid Proposal Viewer Modal State
  const [viewingBid, setViewingBid] = useState<any | null>(null);

  const fetchData = async () => {
    if (!getPortalCache("tenders")) setLoading(true);
    setError("");
    try {
      const [tendersRes, bidsRes, catsRes] = await Promise.all([
        vendorFetch("/api/vendor/portal/tenders", { cache: "no-store" }),
        vendorFetch("/api/vendor/portal/bids", { cache: "no-store" }),
        fetch("/api/empanelment/categories", { cache: "no-store" }).catch(() => null),
      ]);

      if (catsRes && catsRes.ok) {
        const json = await catsRes.json();
        const list = Array.isArray(json.categories)
          ? json.categories
          : Array.isArray(json.data)
          ? json.data
          : [];
        const names = list.map((c: any) => c.name).filter(Boolean);
        if (names.length > 0) setAvailableCategories(names);
      }

      if (tendersRes.ok) {
        const json = await tendersRes.json();
        const tendersList = json.data || json.tenders || [];
        setTenders(tendersList);
        setPortalCache("tenders", tendersList);
      }

      if (bidsRes.ok) {
        const json = await bidsRes.json();
        const bidsList = json.data || json.bids || [];
        setMyBids(bidsList);
        setPortalCache("bids", bidsList);
      }
    } catch (err: any) {
      if (!getPortalCache("tenders")) {
        setError(err.message || "Failed to load tenders and bidding data");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const app = vendor?.application;
  const isApprovedVendor = app?.status === "APPROVED";
  const vendorCategory = app?.category || "";
  const vendorCategoryKey = normalizeCategory(vendorCategory);

  const handleOpenBidModal = (tender: any) => {
    setSelectedTender(tender);
    setBidAmount("");
    setCompletionDays("");
    setRemarks("");
    setDocumentUrl("");
    setDocumentName("");
    setBidSuccess("");
    setBidError("");
  };

  const handleCloseBidModal = () => {
    setSelectedTender(null);
    setBidSuccess("");
    setBidError("");
    setDocumentName("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setBidError("Quotation file must be under 8 MB.");
      return;
    }
    setBidError("");
    setUploadingDoc(true);
    try {
      const dataUrl = await compressFileToDataUrl(file);
      setDocumentUrl(dataUrl);
      setDocumentName(file.name);
    } catch (err: any) {
      setBidError(err.message || "Failed to process quotation document.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTender) return;

    const amountNum = parseFloat(bidAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setBidError("Please enter a valid bid amount in INR.");
      return;
    }

    setSubmittingBid(true);
    setBidError("");
    setBidSuccess("");

    try {
      const res = await vendorFetch(`/api/vendor/portal/tenders/${selectedTender.id}/bid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountNum,
          completionDays: completionDays ? parseInt(completionDays, 10) : undefined,
          remarks: remarks.trim() || undefined,
          documentUrl: documentUrl.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to submit tender bid");
      }

      setBidSuccess("Your commercial bid proposal has been submitted successfully!");
      fetchData();
      setTimeout(() => {
        handleCloseBidModal();
        if (viewingTender?.id === selectedTender.id) {
          setViewingTender(null);
        }
        setActiveTab("bids");
      }, 1500);
    } catch (err: any) {
      setBidError(err.message || "An error occurred while submitting your bid.");
    } finally {
      setSubmittingBid(false);
    }
  };

  // Filter tenders
  const filteredTenders = tenders.filter((t) => {
    const matchesSearch =
      !search ||
      t.title?.toLowerCase().includes(search.toLowerCase()) ||
      t.tenderNo?.toLowerCase().includes(search.toLowerCase()) ||
      t.category?.toLowerCase().includes(search.toLowerCase()) ||
      t.location?.toLowerCase().includes(search.toLowerCase());

    const tenderCatKey = normalizeCategory(t.category);
    const matchesCategory =
      categoryFilter === "ALL" ||
      (categoryFilter === "MATCHED" && vendorCategoryKey && tenderCatKey === vendorCategoryKey) ||
      t.category === categoryFilter ||
      tenderCatKey === normalizeCategory(categoryFilter);

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
              {t("Procurement Tenders & Commercial Bidding", "टेंडर एवं बोली पोर्टल")}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-[#dc2626] text-[10px] font-black uppercase tracking-wider">
              Live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {t(
              "Browse published construction packages, inspect full BOQ specifications, and submit official bids.",
              "उपलब्ध निर्माण टेंडर देखें, पूरा विवरण व BOQ जांचें और अपनी आधिकारिक बोली लगाएं।"
            )}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="inline-flex p-1 bg-slate-100 rounded-2xl border border-slate-200 shrink-0">
          <button
            onClick={() => setActiveTab("tenders")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "tenders"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            {t("Available Tenders", "उपलब्ध टेंडर")} ({filteredTenders.length})
          </button>
          <button
            onClick={() => setActiveTab("bids")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "bids"
                ? "bg-white text-slate-950 shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            {t("My Submitted Bids", "मेरी बोलियां")} ({myBids.length})
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: AVAILABLE TENDERS */}
      {/* ============================================================== */}
      {activeTab === "tenders" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  "Search tenders by title, ref no (e.g. HP-TND), location...",
                  "टेंडर नंबर, काम या स्थान से खोजें..."
                )}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626] text-slate-900 bg-slate-50/50"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs font-medium text-slate-700 bg-slate-50/50 focus:outline-hidden focus:ring-2 focus:ring-[#dc2626]/20"
              >
                <option value="ALL">{t("All Categories", "सभी श्रेणियां")}</option>
                {vendorCategory && (
                  <option value="MATCHED">
                    ⭐ {t("My Trade Matches", "मेरे कार्य से मिलते टेंडर")} ({vendorCategory})
                  </option>
                )}
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Non-Approved Vendor Notice Banner */}
          {!isApprovedVendor && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 leading-relaxed">
                <p className="font-bold">
                  {t(
                    "Empanelment Verification Required for Commercial Bidding",
                    "व्यावसायिक बोली लगाने के लिए वेंडर अप्रूवल आवश्यक है"
                  )}
                </p>
                <p className="text-[11px] text-amber-800">
                  {t(
                    "You can inspect full tender specifications and BOQ packages below. Once your empanelment application is reviewed and Approved by Hindustan Projects, live commercial bidding will unlock immediately.",
                    "आप नीचे दिए गए सभी टेंडर विवरण और BOQ देख सकते हैं। हिन्दुस्तान प्रोजेक्ट्स द्वारा आपका वेंडर आवेदन स्वीकृत (Approved) होते ही बिडिंग विकल्प सक्रिय हो जाएगा।"
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Tenders Cards Grid */}
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400">Loading tenders radar...</div>
          ) : filteredTenders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center text-slate-500 space-y-2">
              <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-sm text-slate-950">No Tenders Found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No tender packages matched your active filters. Try clearing your search or selecting all categories.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTenders.map((tender) => {
                const isMatched =
                  vendorCategoryKey && normalizeCategory(tender.category) === vendorCategoryKey;
                const existingBid = myBids.find((b) => b.tenderId === tender.id);
                const isExpired = tender.dueDate && new Date(tender.dueDate) <= new Date();

                return (
                  <div
                    key={tender.id}
                    className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4 hover:border-slate-300 transition-all"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                              {tender.tenderNo || tender.tenderNumber || "TNDR"}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                              {tender.category || "General"}
                            </span>
                            {isMatched && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                                <Sparkles className="w-3 h-3 text-emerald-600" />
                                <span>Category Match</span>
                              </span>
                            )}
                            {isExpired && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700">
                                Closed
                              </span>
                            )}
                          </div>
                          <h3
                            onClick={() => setViewingTender(tender)}
                            className="font-black text-base text-slate-950 tracking-tight leading-snug cursor-pointer hover:text-[#dc2626] transition-colors"
                          >
                            {tender.title}
                          </h3>
                        </div>
                      </div>

                      {tender.scopeOfWork && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {tender.scopeOfWork}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block text-[10px] uppercase font-bold">
                            Estimated Value
                          </span>
                          <span className="font-mono font-bold text-slate-900 mt-0.5 block">
                            {tender.estimatedBudget || "Competitive"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block text-[10px] uppercase font-bold">
                            Submission Due
                          </span>
                          <span className="font-mono font-bold text-amber-700 mt-0.5 block">
                            {tender.dueDate || tender.deadline
                              ? new Date(tender.dueDate || tender.deadline).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "Open"}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{tender.location || "Jaipur, Rajasthan"}</span>
                        </span>
                        {tender.emdAmount && (
                          <span className="text-slate-500 font-mono text-[10px] shrink-0">
                            EMD: <strong className="text-slate-700">{tender.emdAmount}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingTender(tender)}
                        className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>{t("View Scope & BOQ", "पूरा विवरण देखें")}</span>
                      </button>

                      {existingBid ? (
                        <div className="py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="font-mono">
                            ₹{(existingBid.bidAmount ?? existingBid.amount)?.toLocaleString("en-IN")}
                          </span>
                        </div>
                      ) : isExpired ? (
                        <button
                          disabled
                          className="py-2.5 px-3.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-bold cursor-not-allowed shrink-0"
                        >
                          Closed
                        </button>
                      ) : !isApprovedVendor ? (
                        <button
                          type="button"
                          onClick={() => setViewingTender(tender)}
                          className="py-2.5 px-3.5 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold hover:bg-amber-200 transition-colors shrink-0 flex items-center gap-1.5"
                        >
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                          <span>Approval Needed</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenBidModal(tender)}
                          className="py-2.5 px-4 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0"
                        >
                          <span>Submit Bid</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: MY SUBMITTED BIDS */}
      {/* ============================================================== */}
      {activeTab === "bids" && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-sm sm:text-base text-slate-950">
                {t("My Submitted Commercial Bids", "मेरी सबमिट की गई बोलियां")}
              </h2>
              <p className="text-xs text-slate-500">
                {t(
                  "Track the official status and evaluation progress of your tender proposals",
                  "अपने टेंडर प्रस्तावों की स्थिति और समीक्षा प्रगति देखें"
                )}
              </p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-xl self-start sm:self-auto">
              Total Proposals: {myBids.length}
            </span>
          </div>

          {myBids.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs space-y-2">
              <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700">No Bids Submitted Yet</p>
              <p>Explore active tenders and submit your first competitive commercial bid.</p>
            </div>
          ) : (
            <>
              {/* Mobile Apple Card List (< 768px) */}
              <div className="md:hidden divide-y divide-slate-100">
                {myBids.map((bid) => {
                  const status = bid.status || "UNDER_REVIEW";
                  let badgeClass = "bg-amber-100 text-amber-800 border-amber-200";
                  let statusLabel = "Under Review";
                  if (status === "ACCEPTED" || status === "AWARDED") {
                    badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-200";
                    statusLabel = "Accepted / L1";
                  } else if (status === "SHORTLISTED") {
                    badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
                    statusLabel = "Shortlisted";
                  } else if (status === "REJECTED") {
                    badgeClass = "bg-rose-100 text-rose-800 border-rose-200";
                    statusLabel = "Not Awarded";
                  }
                  return (
                    <div key={bid.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200 inline-block">
                            {bid.tender?.tenderNo || bid.tenderId}
                          </span>
                          <p className="font-bold text-slate-950 text-sm mt-1 leading-snug">
                            {bid.tender?.title || "Tender Package"}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border shrink-0 ${badgeClass}`}
                        >
                          {statusLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-2xl p-2.5 border border-slate-100">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Quoted Bid</span>
                          <span className="font-mono font-black text-slate-950">
                            ₹{(bid.bidAmount ?? bid.amount)?.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase block">Timeline</span>
                          <span className="font-semibold text-slate-700">
                            {(bid.proposedDays ?? bid.completionDays)
                              ? `${bid.proposedDays ?? bid.completionDays} Days`
                              : "As per schedule"}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="font-mono text-[10px] text-slate-400">
                          {bid.submittedAt || bid.createdAt
                            ? new Date(bid.submittedAt || bid.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "Today"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setViewingBid(bid)}
                          className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                          <span>View Proposal</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (768px+) */}
              <div className="hidden md:block divide-y divide-slate-100 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-slate-50/70 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-5">Tender Package</th>
                    <th className="py-3.5 px-5">Quoted Amount</th>
                    <th className="py-3.5 px-5">Timeline</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5">Submitted Date</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {myBids.map((bid) => {
                    const status = bid.status || "UNDER_REVIEW";
                    let badgeClass = "bg-amber-100 text-amber-800 border-amber-200";
                    let statusLabel = "Under Review";

                    if (status === "ACCEPTED" || status === "AWARDED") {
                      badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-200";
                      statusLabel = "Accepted / L1 Awarded";
                    } else if (status === "SHORTLISTED") {
                      badgeClass = "bg-blue-100 text-blue-800 border-blue-200";
                      statusLabel = "Shortlisted";
                    } else if (status === "REJECTED") {
                      badgeClass = "bg-rose-100 text-rose-800 border-rose-200";
                      statusLabel = "Not Awarded";
                    }

                    return (
                      <tr key={bid.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-bold text-slate-950 text-xs sm:text-sm">
                            {bid.tender?.title || "Tender Package"}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="font-mono text-[10px] font-bold text-red-700 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                              {bid.tender?.tenderNo || bid.tenderId}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {bid.tender?.category}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-5 font-mono font-bold text-slate-950 text-xs sm:text-sm">
                          ₹{(bid.bidAmount ?? bid.amount)?.toLocaleString("en-IN")}
                        </td>
                        <td className="py-4 px-5 text-slate-600 font-semibold">
                          {(bid.proposedDays ?? bid.completionDays)
                            ? `${bid.proposedDays ?? bid.completionDays} Days`
                            : "As per schedule"}
                        </td>
                        <td className="py-4 px-5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${badgeClass}`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="py-4 px-5 font-mono text-slate-500 text-[11px]">
                          {bid.submittedAt || bid.createdAt
                            ? new Date(bid.submittedAt || bid.createdAt).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                            : "Today"}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingBid(bid)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3 h-3 text-slate-500" />
                            <span>View Proposal</span>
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
      )}

      {/* ============================================================== */}
      {/* TENDER DETAILS DRAWER / MODAL (iOS Bottom Sheet on Mobile) */}
      {/* ============================================================== */}
      {viewingTender && (
        <div className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setViewingTender(null)}
          />

          <div className="relative z-10 w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-8 shadow-2xl border border-slate-200 space-y-5 max-h-[92dvh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                    {viewingTender.tenderNo || viewingTender.tenderNumber || "TENDER"}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700">
                    {viewingTender.category || "General"}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800">
                    {viewingTender.status || "ACTIVE"}
                  </span>
                </div>
                <h2 className="font-black text-lg sm:text-xl text-slate-950 leading-tight">
                  {viewingTender.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingTender(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Key Commercial Metrics (4-Box Grid) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Estimated Budget
                </span>
                <span className="text-xs sm:text-sm font-black text-slate-900 mt-0.5 block font-mono">
                  {viewingTender.estimatedBudget || "Competitive"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  EMD Amount
                </span>
                <span className="text-xs sm:text-sm font-black text-amber-800 mt-0.5 block font-mono">
                  {viewingTender.emdAmount || "Exempted / Nil"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Submission Deadline
                </span>
                <span className="text-xs sm:text-sm font-black text-slate-900 mt-0.5 block font-mono">
                  {viewingTender.dueDate
                    ? new Date(viewingTender.dueDate).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "Open"}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Work Location
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 block truncate">
                  {viewingTender.location || "Rajasthan, India"}
                </span>
              </div>
            </div>

            {/* Eligibility Banner */}
            {isApprovedVendor ? (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Eligible to Bid:</strong> Your vendor empanelment is active. You can submit your commercial quotation below.
                </span>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold">Empanelment Approval in Progress</p>
                  <p className="text-[11px] text-amber-800">
                    Your vendor application is currently under verification. Commercial bidding will activate as soon as your empanelment is approved by Hindustan Projects administration.
                  </p>
                </div>
              </div>
            )}

            {/* Detailed Scope of Work */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-slate-500" />
                <span>Full Scope of Work &amp; Technical Parameters</span>
              </h4>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                {viewingTender.scopeOfWork || "Detailed scope of work will be provided in contract agreement."}
              </div>
            </div>

            {/* Technical BOQ / Drawings Attachment */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Paperclip className="w-4 h-4 text-slate-500" />
                <span>Tender Documents &amp; Drawings</span>
              </h4>
              {viewingTender.documentUrl ? (
                <a
                  href={viewingTender.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-between hover:bg-blue-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-blue-600" />
                    <span>Download Tender Package / Specification File</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                </a>
              ) : (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 text-xs">
                  Drawings and detailed Bill of Quantities (BOQ) will be issued to shortlisted bidders.
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setViewingTender(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>

              {(() => {
                const existingBid = myBids.find((b) => b.tenderId === viewingTender.id);
                if (existingBid) {
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setViewingTender(null);
                        setViewingBid(existingBid);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>View My Bid (₹{(existingBid.bidAmount ?? existingBid.amount)?.toLocaleString("en-IN")})</span>
                    </button>
                  );
                }
                if (isApprovedVendor) {
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenBidModal(viewingTender);
                      }}
                      className="px-6 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <span>Submit Official Bid</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  );
                }
                return null;
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* BID SUBMISSION MODAL WITH DIRECT QUOTATION FILE UPLOAD */}
      {/* ============================================================== */}
      {selectedTender && (
        <div className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={handleCloseBidModal}
          />

          <div className="relative z-10 w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7 shadow-2xl border border-slate-200 space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-[#dc2626]">
                  {selectedTender.tenderNo || "TENDER"}
                </span>
                <h3 className="font-black text-slate-950 text-base mt-0.5 line-clamp-1">
                  {selectedTender.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCloseBidModal}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bidError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">{bidError}</div>
              </div>
            )}

            {bidSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed font-semibold">{bidSuccess}</div>
              </div>
            )}

            <form onSubmit={handleSubmitBid} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Proposed Commercial Bid Amount (INR ₹) *
                  </label>
                  {bidAmount && !isNaN(parseFloat(bidAmount)) && (
                    <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      ₹ {parseFloat(bidAmount).toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    placeholder="e.g. 18500000"
                    className="w-full pl-9 pr-4 py-3 rounded-xl border border-slate-200 text-base sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626] text-slate-900 bg-slate-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Estimated Execution / Completion Days *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    required
                    value={completionDays}
                    onChange={(e) => setCompletionDays(e.target.value)}
                    placeholder="e.g. 60 (Days required to complete work)"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626] text-slate-900 bg-slate-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Technical Proposal &amp; Commercial Remarks
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Provide scope assumptions, machinery deployment, tax inclusions, or payment milestones..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626] text-slate-900 bg-slate-50/50"
                />
              </div>

              {/* Direct Quotation File Upload */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Upload Quotation / Rate Sheet (PDF or Image, max 8MB)
                </label>

                {documentUrl ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2 truncate">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate">{documentName || "Quotation File Uploaded"}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDocumentUrl("");
                        setDocumentName("");
                      }}
                      className="text-rose-600 hover:text-rose-700 p-1 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-24 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-500 bg-white cursor-pointer transition-colors p-3 text-center">
                    <Upload className="w-5 h-5 text-slate-400 mb-1" />
                    <span className="text-xs font-bold text-slate-700">
                      {uploadingDoc ? "Processing Document..." : "Tap to Select Quotation Document"}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5">PDF, JPG, PNG up to 8MB</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </label>
                )}

                <div className="pt-1">
                  <span className="text-[10px] text-slate-400 block mb-1">Or paste Drive / Cloud Document URL:</span>
                  <input
                    type="url"
                    value={documentUrl.startsWith("data:") ? "" : documentUrl}
                    onChange={(e) => {
                      setDocumentUrl(e.target.value);
                      setDocumentName("External Cloud Link");
                    }}
                    placeholder="https://drive.google.com/... or public document link"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-base sm:text-[11px] text-slate-800 bg-slate-50/50"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseBidModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingBid}
                  className="px-5 py-2.5 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {submittingBid ? "Submitting Bid..." : "Confirm & Submit Bid"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* SUBMITTED BID PROPOSAL VIEWER MODAL (iOS Bottom Sheet) */}
      {/* ============================================================== */}
      {viewingBid && (
        <div className="fixed inset-0 z-[105] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setViewingBid(null)}
          />

          <div className="relative z-10 w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-7 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7 shadow-2xl border border-slate-200 space-y-5 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-[#dc2626]">
                  {viewingBid.tender?.tenderNo || viewingBid.tenderId}
                </span>
                <h3 className="font-black text-slate-950 text-base mt-0.5 line-clamp-1">
                  {viewingBid.tender?.title || "Tender Proposal"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingBid(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Proposal Summary Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Your Quoted Bid
                </span>
                <span className="text-base font-black text-slate-950 font-mono mt-0.5 block">
                  ₹{(viewingBid.bidAmount ?? viewingBid.amount)?.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Completion Timeline
                </span>
                <span className="text-base font-black text-slate-950 mt-0.5 block">
                  {(viewingBid.proposedDays ?? viewingBid.completionDays)
                    ? `${viewingBid.proposedDays ?? viewingBid.completionDays} Days`
                    : "Standard"}
                </span>
              </div>
            </div>

            {/* Status Pill */}
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between">
              <span className="font-bold">Evaluation Status:</span>
              <span className="font-mono font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-200/80 text-amber-900">
                {viewingBid.status || "UNDER_REVIEW"}
              </span>
            </div>

            {/* Technical Remarks */}
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                Technical Notes &amp; Terms
              </span>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed font-medium">
                {viewingBid.remarks || "No commercial remarks provided with submission."}
              </div>
            </div>

            {/* Quotation Document */}
            {viewingBid.documentUrl && (
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Attached Quotation Document
                </span>
                <a
                  href={viewingBid.documentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center justify-between hover:bg-blue-100 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    <span>View Submitted Quotation Document</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-blue-500" />
                </a>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono text-[11px]">
                Submitted:{" "}
                {viewingBid.submittedAt || viewingBid.createdAt
                  ? new Date(viewingBid.submittedAt || viewingBid.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "Today"}
              </span>
              <button
                type="button"
                onClick={() => setViewingBid(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TendersPortalPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Loading procurement radar...</div>}>
      <TendersPortalContent />
    </Suspense>
  );
}
