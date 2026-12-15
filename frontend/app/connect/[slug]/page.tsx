"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  MessageCircle,
  Globe,
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Twitter,
  FileText,
  ChevronRight,
  Smartphone,
  Star,
  Copy,
  Check,
  MapPin,
  Clock,
  UserPlus,
  Share2,
  Loader2,
  X,
} from "lucide-react";
import { getCachedFirm, setCachedFirm } from "@/lib/qrHubCache";

interface ContactItem {
  id: string;
  category: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  whatsapp: string;
}

interface LinkItem {
  id: string;
  platform: string;
  label: string;
  url: string;
  category: string;
}

interface LocationItem {
  id: string;
  label: string;
  address: string;
  timings: string;
  mapUrl: string;
  mapEmbedUrl: string;
  officeImages: string[];
}

interface FirmDetail {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  about: string;
  logo: string;
  coverImage: string;
  accentColor: string;
  androidAppUrl: string;
  iosAppUrl: string;
  appName: string;
  googleReviewUrl: string;
  reviewTemplates: string[];
  showSaveContact: boolean;
  contacts: ContactItem[];
  links: LinkItem[];
  locations: LocationItem[];
}

function getPlatformMeta(platform: string) {
  switch (platform) {
    case "instagram":
      return { Icon: Instagram, bg: "bg-pink-50", color: "text-pink-600" };
    case "facebook":
      return { Icon: Facebook, bg: "bg-blue-50", color: "text-blue-600" };
    case "linkedin":
      return { Icon: Linkedin, bg: "bg-sky-50", color: "text-sky-700" };
    case "youtube":
      return { Icon: Youtube, bg: "bg-red-50", color: "text-red-600" };
    case "twitter":
      return { Icon: Twitter, bg: "bg-slate-100", color: "text-slate-900" };
    case "catalog":
      return { Icon: FileText, bg: "bg-amber-50", color: "text-amber-600" };
    default:
      return { Icon: Globe, bg: "bg-[#F5F5F7]", color: "text-[#007AFF]" };
  }
}

export default function ConnectFirmPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const initialFirm = slug ? getCachedFirm(slug) : null;

  const [loading, setLoading] = useState(!initialFirm);
  const [notFound, setNotFound] = useState(false);
  const [firm, setFirm] = useState<FirmDetail | null>(initialFirm);
  const [selectedReviewIdx, setSelectedReviewIdx] = useState(0);
  const [reviewToast, setReviewToast] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [showSaveSheet, setShowSaveSheet] = useState(false);
  const [copiedNum, setCopiedNum] = useState<string>("");
  const [aboutExpanded, setAboutExpanded] = useState(false);

  useEffect(() => {
    if (!slug) return;
    const refParam =
      typeof window !== "undefined" && new URLSearchParams(window.location.search).get("ref") === "share"
        ? "?ref=share"
        : "";
    fetch(`/api/qr-hub/public/firms/${encodeURIComponent(slug)}${refParam}`)
      .then((r) => r.json())
      .then((json) => {
        if (!json.success || !json.data?.firm) {
          if (!initialFirm) setNotFound(true);
        } else {
          setFirm(json.data.firm);
          setCachedFirm(slug, json.data.firm);
        }
      })
      .catch(() => {
        if (!initialFirm) setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const track = (type: "link" | "review" | "app", linkId?: string) => {
    if (!firm) return;
    fetch("/api/qr-hub/public/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, firmId: firm.id, linkId }),
    }).catch(() => {});
  };

  const handleUniversalAppClick = () => {
    if (!firm) return;
    track("app");
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    const isAndroid = /Android/.test(ua);
    if (isIOS && firm.iosAppUrl) {
      window.open(firm.iosAppUrl, "_blank", "noopener,noreferrer");
    } else if (isAndroid && firm.androidAppUrl) {
      window.open(firm.androidAppUrl, "_blank", "noopener,noreferrer");
    } else if (firm.androidAppUrl) {
      window.open(firm.androidAppUrl, "_blank", "noopener,noreferrer");
    } else if (firm.iosAppUrl) {
      window.open(firm.iosAppUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleGoogleReview = async () => {
    if (!firm?.googleReviewUrl) return;
    track("review");
    const templates = Array.isArray(firm.reviewTemplates) ? firm.reviewTemplates : [];
    const textToCopy = templates[selectedReviewIdx] || templates[0] || "";
    if (textToCopy) {
      try {
        await navigator.clipboard.writeText(textToCopy);
        setReviewToast(true);
        setTimeout(() => setReviewToast(false), 3500);
      } catch {}
    }
    window.open(firm.googleReviewUrl, "_blank", "noopener,noreferrer");
  };

  const handleShare = async () => {
    const u = new URL(window.location.href);
    u.searchParams.set("ref", "share");
    const url = u.toString();

    if (firm) {
      fetch("/api/qr-hub/public/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "share", firmId: firm.id }),
      }).catch(() => {});
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: firm?.name || "Company Profile", url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#1D1D1F]" />
      </div>
    );
  }

  if (notFound || !firm) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-lg font-bold tracking-tight">Company profile not found</p>
        <Link href="/connect" className="px-5 py-2.5 rounded-full bg-[#1D1D1F] text-white text-sm font-semibold">
          Back to Group Hub
        </Link>
      </div>
    );
  }

  const accent = firm.accentColor || "#1B365D";
  const hasApp = Boolean(firm.androidAppUrl || firm.iosAppUrl);
  const templates = Array.isArray(firm.reviewTemplates) ? firm.reviewTemplates : [];

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] antialiased pb-16 selection:bg-[#007AFF]/15">
      {/* Ambient Accent Glow */}
      <div
        className="fixed inset-x-0 top-0 h-80 pointer-events-none opacity-20 blur-3xl"
        style={{ background: `radial-gradient(circle at 50% 0%, ${accent}, transparent 70%)` }}
      />

      {/* Dynamic Island Style Toast */}
      {reviewToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.25)] flex items-center gap-2">
          <Check className="w-4 h-4 text-[#34C759]" /> Review copied! Paste on Google
        </div>
      )}

      {/* Sticky Frosted Header */}
      <div className="sticky top-0 z-30 bg-[#F5F5F7]/80 backdrop-blur-xl border-b border-black/[0.04]">
        <div className="max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between">
          <Link
            href="/connect"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.04)] text-xs font-semibold text-[#1D1D1F] active:scale-95 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Firms
          </Link>
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.04)] text-xs font-semibold text-[#1D1D1F] active:scale-95 transition"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Share2 className="w-3.5 h-3.5 text-[#007AFF]" />}
            {copiedShare ? "Copied" : "Share"}
          </button>
        </div>
      </div>

      {/* Responsive Container: Mobile 1-Col / Desktop 2-Col Bento */}
      <div className="relative max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 md:px-8 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT COLUMN (Sticky Sidebar on Desktop): Identity + About + App */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-5">
            {/* Hero / Identity Card */}
            <div className="rounded-[28px] overflow-hidden bg-white border border-black/[0.06] shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
              {firm.coverImage ? (
                <div className="h-32 lg:h-36 w-full overflow-hidden">
                  <img src={firm.coverImage} alt="" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div
                  className="h-24 lg:h-28 w-full relative overflow-hidden"
                  style={{ background: `linear-gradient(135deg, ${accent} 0%, #1D1D1F 100%)` }}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_60%)]" />
                </div>
              )}

              <div className="relative z-10 px-6 pb-6 -mt-11 text-center space-y-3">
                <div
                  className="w-[84px] h-[84px] mx-auto rounded-[22px] border-[4px] border-white shadow-[0_10px_28px_rgba(0,0,0,0.14)] flex items-center justify-center text-white font-bold text-2xl overflow-hidden"
                  style={{ backgroundColor: accent }}
                >
                  {firm.logo ? (
                    <img src={firm.logo} alt={firm.name} className="w-full h-full object-cover" />
                  ) : (
                    firm.name.slice(0, 2).toUpperCase()
                  )}
                </div>

                <div>
                  {firm.category && (
                    <span className="inline-block mb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73]">
                      {firm.category}
                    </span>
                  )}
                  <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#1D1D1F]">{firm.name}</h1>
                  {firm.tagline && (
                    <p className="text-[13px] text-[#6E6E73] mt-1 leading-relaxed">{firm.tagline}</p>
                  )}
                </div>

                {firm.showSaveContact && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowSaveSheet(true)}
                      className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-2xl bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-semibold active:scale-[0.99] transition shadow-[0_4px_14px_rgba(0,0,0,0.12)]"
                    >
                      <UserPlus className="w-4 h-4" /> Save Contact
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* About Us */}
            {firm.about && (
              <div className="rounded-[24px] bg-white border border-black/[0.06] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#86868B]">
                    About {firm.name}
                  </h2>
                </div>
                <p
                  className={`text-[13.5px] text-[#1D1D1F] leading-[1.6] whitespace-pre-line ${
                    !aboutExpanded && firm.about.length > 180 ? "line-clamp-3" : ""
                  }`}
                >
                  {firm.about}
                </p>
                {firm.about.length > 180 && (
                  <button
                    type="button"
                    onClick={() => setAboutExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] hover:text-[#0066D6] pt-0.5"
                  >
                    {aboutExpanded ? "Show less" : "Read more"}
                  </button>
                )}
              </div>
            )}

            {/* Universal App Download (App Store Style Card) */}
            {hasApp && (
              <div className="rounded-[24px] bg-white border border-black/[0.06] p-5 shadow-[0_6px_24px_rgba(0,0,0,0.04)] space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-[14px] flex items-center justify-center text-white shadow-sm overflow-hidden"
                      style={{ backgroundColor: accent }}
                    >
                      {firm.logo ? (
                        <img src={firm.logo} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Smartphone className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <h2 className="text-[15px] font-bold text-[#1D1D1F]">{firm.appName || `${firm.name} App`}</h2>
                      <p className="text-[12px] text-[#6E6E73]">iOS &amp; Android Mobile App</p>
                    </div>
                  </div>
                  <button
                    onClick={handleUniversalAppClick}
                    className="px-4 py-1.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-xs font-bold active:scale-95 transition"
                  >
                    GET
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {firm.androidAppUrl && (
                    <a
                      href={firm.androidAppUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => track("app")}
                      className="py-2 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-center text-xs font-semibold text-[#1D1D1F] transition"
                    >
                      Google Play
                    </a>
                  )}
                  {firm.iosAppUrl && (
                    <a
                      href={firm.iosAppUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => track("app")}
                      className="py-2 px-3 rounded-xl bg-[#F5F5F7] hover:bg-[#E8E8ED] text-center text-xs font-semibold text-[#1D1D1F] transition"
                    >
                      App Store
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Contacts + Links + Reviews + Map/Office */}
          <div className="lg:col-span-8 space-y-6">
            {/* Categorized Contacts Directory */}
            {firm.contacts.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#86868B] px-1">
                  Contact Directory
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {firm.contacts.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-[22px] bg-white border border-black/[0.06] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wide">
                            {c.category}
                          </span>
                          {c.phone && (
                            <span className="text-[11px] font-medium text-[#86868B] tabular-nums">
                              {c.phone}
                            </span>
                          )}
                        </div>
                        <p className="text-[15px] font-semibold text-[#1D1D1F] tracking-[-0.01em] pt-0.5">
                          {c.name || c.category}
                        </p>
                        {(c.role || c.email) && (
                          <p className="text-[12px] text-[#6E6E73] truncate">
                            {[c.role, c.email].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        {c.phone && (
                          <a
                            href={`tel:${c.phone}`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-semibold active:scale-95 transition"
                          >
                            <Phone className="w-3.5 h-3.5" /> Call
                          </a>
                        )}
                        {c.whatsapp && (
                          <a
                            href={`https://wa.me/${c.whatsapp.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold active:scale-95 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                        {c.email && (
                          <a
                            href={`mailto:${c.email}`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-semibold active:scale-95 transition"
                          >
                            <Mail className="w-3.5 h-3.5" /> Email
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Links & Social Media */}
            {firm.links.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#86868B] px-1">
                  Links &amp; Social
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {firm.links.map((l) => {
                    const { Icon, bg, color } = getPlatformMeta(l.platform);
                    return (
                      <a
                        key={l.id}
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => track("link", l.id)}
                        className="flex items-center justify-between px-4 py-3.5 rounded-[20px] bg-white hover:bg-white/95 border border-black/[0.06] shadow-[0_4px_16px_rgba(0,0,0,0.03)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.07)] hover:-translate-y-0.5 active:scale-[0.99] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-10 h-10 rounded-[12px] ${bg} ${color} flex items-center justify-center shrink-0`}>
                            <Icon className="w-[18px] h-[18px]" />
                          </div>
                          <span className="font-semibold text-[14px] text-[#1D1D1F] truncate">{l.label}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#C7C7CC] shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Google Review + Auto-Copy */}
            {firm.googleReviewUrl && (
              <div className="rounded-[24px] bg-white border border-black/[0.06] p-5 md:p-6 shadow-[0_6px_24px_rgba(0,0,0,0.04)] space-y-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[13px] bg-amber-50 border border-amber-200/60 flex items-center justify-center shrink-0">
                      <Star className="w-5 h-5 text-[#FF9F0A] fill-[#FF9F0A]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-[15px] font-bold text-[#1D1D1F]">Rate Us on Google</h2>
                        <div className="flex items-center gap-0.5">
                          {[0, 1, 2, 3, 4].map((s) => (
                            <Star key={s} className="w-3 h-3 text-[#FF9F0A] fill-[#FF9F0A]" />
                          ))}
                        </div>
                      </div>
                      <p className="text-[11.5px] text-[#6E6E73]">Tap below to auto-copy review &amp; post</p>
                    </div>
                  </div>
                  <button
                    onClick={handleGoogleReview}
                    className="hidden md:inline-flex py-2.5 px-5 rounded-full bg-gradient-to-r from-[#FF9F0A] to-[#F59300] hover:brightness-95 text-white font-bold text-[13px] items-center justify-center gap-2 active:scale-[0.99] transition shadow-[0_6px_18px_rgba(255,159,10,0.28)]"
                  >
                    {templates.length > 0 ? <Copy className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                    {templates.length > 0 ? "Copy Review & Open Google" : "Write a Google Review"}
                  </button>
                </div>

                {templates.length > 0 && (
                  <div className="space-y-2.5">
                    {templates.length > 1 && (
                      <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F5F5F7] max-w-full overflow-x-auto">
                        {templates.map((_, i) => (
                          <button
                            key={i}
                            onClick={() => setSelectedReviewIdx(i)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                              selectedReviewIdx === i
                                ? "bg-white text-[#1D1D1F] shadow-sm"
                                : "text-[#6E6E73] hover:text-[#1D1D1F]"
                            }`}
                          >
                            Option {i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/60 text-[13px] text-[#1D1D1F] italic leading-relaxed">
                      &ldquo;{templates[selectedReviewIdx] || templates[0]}&rdquo;
                    </div>
                  </div>
                )}

                <button
                  onClick={handleGoogleReview}
                  className="md:hidden w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#FF9F0A] to-[#F59300] hover:brightness-95 text-white font-bold text-[13px] flex items-center justify-center gap-2 active:scale-[0.99] transition shadow-[0_6px_18px_rgba(255,159,10,0.28)]"
                >
                  {templates.length > 0 ? <Copy className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                  {templates.length > 0 ? "Copy Review & Open Google" : "Write a Google Review"}
                </button>
              </div>
            )}

            {/* Locations & Office View */}
            {firm.locations.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#86868B] px-1">
                  Location &amp; Office View
                </h2>
                <div className="space-y-4">
                  {firm.locations.map((loc) => {
                    const imgs = Array.isArray(loc.officeImages) ? loc.officeImages : [];
                    const hasBothMapAndPhotos = Boolean(loc.mapEmbedUrl) && imgs.length > 0;
                    return (
                      <div
                        key={loc.id}
                        className="rounded-[24px] bg-white border border-black/[0.06] p-5 md:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="font-bold text-[15px] text-[#1D1D1F] flex items-center gap-1.5">
                              <MapPin className="w-4 h-4 text-[#FF3B30] shrink-0" /> {loc.label}
                            </p>
                            {loc.address && (
                              <p className="text-[13px] text-[#6E6E73] leading-relaxed">{loc.address}</p>
                            )}
                            {loc.timings && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[11px] font-medium text-[#6E6E73] mt-1">
                                <Clock className="w-3 h-3" /> {loc.timings}
                              </span>
                            )}
                          </div>
                        </div>

                        {(loc.mapEmbedUrl || imgs.length > 0) && (
                          <div className={`grid grid-cols-1 ${hasBothMapAndPhotos ? "md:grid-cols-2" : ""} gap-4`}>
                            {loc.mapEmbedUrl && (
                              <div className="rounded-2xl overflow-hidden border border-black/[0.06] h-52 md:h-60">
                                <iframe
                                  src={loc.mapEmbedUrl}
                                  className="w-full h-full border-0"
                                  loading="lazy"
                                  referrerPolicy="no-referrer-when-downgrade"
                                />
                              </div>
                            )}

                            {imgs.length > 0 && (
                              <div className="space-y-2">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#86868B]">
                                  Office / Store View
                                </p>
                                {imgs.length === 1 ? (
                                  <button
                                    onClick={() => setLightboxImg(imgs[0])}
                                    className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden border border-black/[0.06] active:scale-[0.99] transition group block"
                                  >
                                    <img
                                      src={imgs[0]}
                                      alt="Office View"
                                      className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                                    />
                                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold">
                                      Tap to zoom
                                    </span>
                                  </button>
                                ) : (
                                  <div className={`grid ${imgs.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"} gap-2.5`}>
                                    {imgs.map((img, i) => (
                                      <button
                                        key={i}
                                        onClick={() => setLightboxImg(img)}
                                        className="aspect-[4/3] rounded-2xl overflow-hidden border border-black/[0.06] active:scale-95 transition"
                                      >
                                        <img src={img} alt="Office" className="w-full h-full object-cover" />
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {loc.mapUrl && (
                          <a
                            href={loc.mapUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-600 text-[13px] font-semibold active:scale-[0.99] transition"
                          >
                            <MapPin className="w-4 h-4 text-[#FF3B30]" /> Get Directions on Google Maps
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Office Photo Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button className="w-10 h-10 flex items-center justify-center absolute top-4 right-4 text-white rounded-full bg-white/15" aria-label="Close image preview">
            <X className="w-5 h-5" />
          </button>
          <img src={lightboxImg} alt="Office View" className="max-w-full max-h-[85dvh] rounded-3xl object-contain shadow-2xl" />
        </div>
      )}

      {/* Apple Save Contact Sheet */}
      {showSaveSheet && (
        <div
          onClick={() => setShowSaveSheet(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-bold text-[#1D1D1F]">Save {firm.name}</h3>
                <p className="text-[12px] text-[#6E6E73]">
                  Direct mobile me save karein ya dialer me open karein
                </p>
              </div>
              <button
                onClick={() => setShowSaveSheet(false)}
                className="w-8 h-8 rounded-full bg-[#F5F5F7] flex items-center justify-center text-[#6E6E73]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {firm.contacts.length > 0 && (
              <div className="rounded-2xl bg-[#F5F5F7] divide-y divide-black/[0.06] overflow-hidden">
                {firm.contacts.map((c) => (
                  <div key={c.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase text-[#007AFF]">{c.category}</p>
                      <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                        {c.phone || (c.whatsapp ? `+${c.whatsapp.replace(/\D/g, "")}` : c.email)}
                      </p>
                      {c.name && <p className="text-[11px] text-[#6E6E73] truncate">{c.name}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(c.phone || c.whatsapp) && (
                        <>
                          <a
                            href={`tel:${c.phone || c.whatsapp}`}
                            className="px-3 py-1.5 rounded-full bg-[#007AFF] text-white text-[11px] font-semibold"
                          >
                            Dial &amp; Save
                          </a>
                          <button
                            onClick={async () => {
                              const num = c.phone || c.whatsapp;
                              await navigator.clipboard.writeText(num);
                              setCopiedNum(num);
                              setTimeout(() => setCopiedNum(""), 1800);
                            }}
                            className="p-2 rounded-full bg-white text-[#1D1D1F] border border-black/[0.06]"
                            title="Copy number"
                          >
                            {copiedNum === (c.phone || c.whatsapp) ? (
                              <Check className="w-3.5 h-3.5 text-[#34C759]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <a
              href={`/api/qr-hub/public/firms/${encodeURIComponent(firm.slug)}/vcard`}
              className="w-full py-3 px-4 rounded-2xl bg-[#1D1D1F] hover:bg-black text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition"
            >
              <UserPlus className="w-4 h-4" /> Add All to Phone Contacts (.vcf)
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
