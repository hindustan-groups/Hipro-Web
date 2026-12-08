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
  ExternalLink,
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

function getPlatformIcon(platform: string) {
  switch (platform) {
    case "instagram":
      return Instagram;
    case "facebook":
      return Facebook;
    case "linkedin":
      return Linkedin;
    case "youtube":
      return Youtube;
    case "twitter":
      return Twitter;
    case "catalog":
      return FileText;
    default:
      return Globe;
  }
}

export default function ConnectFirmPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [firm, setFirm] = useState<FirmDetail | null>(null);
  const [selectedReviewIdx, setSelectedReviewIdx] = useState(0);
  const [reviewToast, setReviewToast] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/qr-hub/public/firms/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((json) => {
        if (!json.success || !json.data?.firm) {
          setNotFound(true);
        } else {
          setFirm(json.data.firm);
        }
      })
      .catch(() => setNotFound(true))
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
    const url = window.location.href;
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (notFound || !firm) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-lg font-bold">Company profile not found</p>
        <Link href="/connect" className="px-4 py-2 rounded-xl bg-white text-slate-900 text-sm font-semibold">
          Back to Group Hub
        </Link>
      </div>
    );
  }

  const accent = firm.accentColor || "#1B365D";
  const hasApp = Boolean(firm.androidAppUrl || firm.iosAppUrl);
  const templates = Array.isArray(firm.reviewTemplates) ? firm.reviewTemplates : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-6 pb-14">
      {/* Review Copied Toast */}
      {reviewToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <Check className="w-4 h-4" /> Review copied! Paste it on Google
        </div>
      )}

      <div className="max-w-md mx-auto space-y-5">
        {/* Top Nav */}
        <div className="flex items-center justify-between">
          <Link
            href="/connect"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> All Firms
          </Link>
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
          >
            {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            {copiedShare ? "Copied" : "Share"}
          </button>
        </div>

        {/* Hero / Identity Card */}
        <div className="rounded-3xl overflow-hidden bg-white/5 border border-white/10 backdrop-blur-xl shadow-2xl">
          {firm.coverImage ? (
            <div className="h-32 w-full overflow-hidden">
              <img src={firm.coverImage} alt="" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div
              className="h-24 w-full"
              style={{ background: `linear-gradient(135deg, ${accent}, #0f172a)` }}
            />
          )}
          <div className="px-6 pb-6 -mt-10 text-center space-y-3">
            <div
              className="w-20 h-20 mx-auto rounded-2xl border-4 border-slate-900 shadow-lg flex items-center justify-center text-white font-bold text-xl overflow-hidden"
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
                <span className="inline-block mb-1.5 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200">
                  {firm.category}
                </span>
              )}
              <h1 className="text-xl font-bold text-white">{firm.name}</h1>
              {firm.tagline && <p className="text-xs text-slate-300 mt-1">{firm.tagline}</p>}
            </div>

            {firm.showSaveContact && (
              <div className="pt-1">
                <a
                  href={`/api/qr-hub/public/firms/${encodeURIComponent(firm.slug)}/vcard`}
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition shadow"
                >
                  <UserPlus className="w-4 h-4" /> Save Contact to Phone
                </a>
              </div>
            )}
          </div>
        </div>

        {/* About Us */}
        {firm.about && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">About Us</h2>
            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{firm.about}</p>
          </div>
        )}

        {/* Categorized Contacts (Support, HR, Sales, etc.) */}
        {firm.contacts.length > 0 && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Contact Directory</h2>
            <div className="space-y-3">
              {firm.contacts.map((c) => (
                <div key={c.id} className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 text-[10px] font-bold uppercase">
                        {c.category}
                      </span>
                      <p className="text-sm font-semibold text-white mt-1">{c.name || c.category}</p>
                      {c.role && <p className="text-[11px] text-slate-400">{c.role}</p>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
                      >
                        <Phone className="w-3.5 h-3.5 text-sky-400" /> Call
                      </a>
                    )}
                    {c.whatsapp && (
                      <a
                        href={`https://wa.me/${c.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-medium"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    )}
                    {c.email && (
                      <a
                        href={`mailto:${c.email}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
                      >
                        <Mail className="w-3.5 h-3.5 text-amber-300" /> {c.email}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Universal App Download (Android + iOS) */}
        {hasApp && (
          <div className="rounded-2xl bg-gradient-to-br from-blue-600/20 to-indigo-600/20 border border-blue-400/25 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/30 flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-blue-300" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">{firm.appName || `${firm.name} App`}</h2>
                  <p className="text-[11px] text-slate-300">Available on Mobile</p>
                </div>
              </div>
              <button
                onClick={handleUniversalAppClick}
                className="px-3.5 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100"
              >
                Get App
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {firm.androidAppUrl && (
                <a
                  href={firm.androidAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => track("app")}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-center text-xs font-semibold"
                >
                  Android (Play Store)
                </a>
              )}
              {firm.iosAppUrl && (
                <a
                  href={firm.iosAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => track("app")}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-center text-xs font-semibold"
                >
                  iOS (App Store)
                </a>
              )}
            </div>
          </div>
        )}

        {/* Links & Social Media */}
        {firm.links.length > 0 && (
          <div className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
              Links & Social Media
            </h2>
            {firm.links.map((l) => {
              const Icon = getPlatformIcon(l.platform);
              return (
                <a
                  key={l.id}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => track("link", l.id)}
                  className="flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-semibold text-sm text-white truncate">{l.label}</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                </a>
              );
            })}
          </div>
        )}

        {/* Google Review + Auto-Copy */}
        {firm.googleReviewUrl && (
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/15 to-orange-500/10 border border-amber-400/30 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
              <h2 className="text-sm font-bold text-white">Rate Us on Google</h2>
            </div>
            {templates.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-300">
                  Tap button below — review text will auto-copy so you can paste it directly on Google:
                </p>
                {templates.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {templates.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setSelectedReviewIdx(i)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                          selectedReviewIdx === i
                            ? "bg-amber-400 text-slate-900"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        Template {i + 1}
                      </button>
                    ))}
                  </div>
                )}
                <div className="p-3 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 italic">
                  &ldquo;{templates[selectedReviewIdx] || templates[0]}&rdquo;
                </div>
              </div>
            )}
            <button
              onClick={handleGoogleReview}
              className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg"
            >
              {templates.length > 0 ? <Copy className="w-4 h-4" /> : <Star className="w-4 h-4" />}
              {templates.length > 0 ? "Copy Review & Open Google" : "Write a Google Review"}
            </button>
          </div>
        )}

        {/* Locations & Office View */}
        {firm.locations.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
              Location & Office View
            </h2>
            {firm.locations.map((loc) => (
              <div key={loc.id} className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-white flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-rose-400 shrink-0" /> {loc.label}
                    </p>
                    {loc.address && <p className="text-xs text-slate-300 leading-relaxed">{loc.address}</p>}
                    {loc.timings && (
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-0.5">
                        <Clock className="w-3 h-3" /> {loc.timings}
                      </p>
                    )}
                  </div>
                </div>

                {loc.mapEmbedUrl && (
                  <div className="rounded-xl overflow-hidden border border-white/10 h-44">
                    <iframe
                      src={loc.mapEmbedUrl}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                )}

                {Array.isArray(loc.officeImages) && loc.officeImages.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-400">Office View</p>
                    <div className="grid grid-cols-3 gap-2">
                      {loc.officeImages.map((img, i) => (
                        <button
                          key={i}
                          onClick={() => setLightboxImg(img)}
                          className="aspect-square rounded-xl overflow-hidden border border-white/10"
                        >
                          <img src={img} alt="Office" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {loc.mapUrl && (
                  <a
                    href={loc.mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                  >
                    <MapPin className="w-3.5 h-3.5 text-rose-400" /> Get Directions on Google Maps
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Office Photo Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
        >
          <button className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/10">
            <X className="w-5 h-5" />
          </button>
          <img src={lightboxImg} alt="Office View" className="max-w-full max-h-[85vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
}
