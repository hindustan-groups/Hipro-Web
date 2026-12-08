"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronRight,
  Phone,
  Mail,
  Globe,
  Share2,
  Check,
  Loader2,
  Sparkles,
} from "lucide-react";

interface HubSettings {
  groupName: string;
  groupTagline: string;
  groupLogo: string;
  coverImage: string;
  accentColor: string;
  showGroupContacts: boolean;
  groupEmail: string;
  groupPhone: string;
  groupWebsite: string;
}

interface HubFirmSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: string;
  logo: string;
  accentColor: string;
}

export default function ConnectHubPage() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<HubSettings | null>(null);
  const [firms, setFirms] = useState<HubFirmSummary[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/qr-hub/public")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setSettings(json.data.settings);
          setFirms(json.data.firms || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const categories = ["All", ...Array.from(new Set(firms.map((f) => f.category).filter(Boolean)))];
  const visibleFirms =
    selectedCategory === "All" ? firms : firms.filter((f) => f.category === selectedCategory);

  const shareHub = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: settings?.groupName || "Connect Hub", url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#1D1D1F]" />
      </div>
    );
  }

  const accent = settings?.accentColor || "#1B365D";

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] antialiased selection:bg-[#007AFF]/15">
      {/* Subtle Apple-style ambient top glow */}
      <div
        className="fixed inset-x-0 top-0 h-80 pointer-events-none opacity-25 blur-3xl"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${accent}, transparent 70%)`,
        }}
      />

      {/* Sticky Top Frosted Bar */}
      <div className="sticky top-0 z-30 bg-[#F5F5F7]/80 backdrop-blur-xl border-b border-black/[0.04]">
        <div className="max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.03)] text-[11px] font-semibold tracking-tight text-[#6E6E73]">
            <Sparkles className="w-3 h-3 text-[#007AFF]" />
            Official Group Directory
          </span>
          <button
            onClick={shareHub}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-black/[0.06] shadow-[0_2px_10px_rgba(0,0,0,0.04)] text-xs font-semibold text-[#1D1D1F] active:scale-95 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#34C759]" /> : <Share2 className="w-3.5 h-3.5 text-[#007AFF]" />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </div>

      {/* Main Responsive Layout: Mobile 1-Col / Desktop Split Bento */}
      <div className="relative max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 md:px-8 pt-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column (Sticky on Desktop): Group Hero Card */}
          <div className="lg:col-span-4 lg:sticky lg:top-20">
            <div className="rounded-[28px] overflow-hidden bg-white/95 backdrop-blur-2xl border border-black/[0.06] shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
              {settings?.coverImage ? (
                <div className="h-32 lg:h-36 w-full overflow-hidden">
                  <img src={settings.coverImage} alt="" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div
                  className="h-24 lg:h-28 w-full relative overflow-hidden"
                  style={{ background: `linear-gradient(135deg, ${accent} 0%, #1D1D1F 100%)` }}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.22),transparent_60%)]" />
                </div>
              )}

              <div className="px-6 pb-6 -mt-11 text-center space-y-3">
                <div
                  className="w-[84px] h-[84px] mx-auto rounded-[22px] border-[4px] border-white shadow-[0_10px_28px_rgba(0,0,0,0.12)] flex items-center justify-center text-white font-bold text-2xl overflow-hidden"
                  style={{ backgroundColor: accent }}
                >
                  {settings?.groupLogo ? (
                    <img src={settings.groupLogo} alt={settings.groupName} className="w-full h-full object-cover" />
                  ) : (
                    <Building2 className="w-9 h-9" />
                  )}
                </div>

                <div className="space-y-1">
                  <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    {settings?.groupName || "Hindustan Projects Group"}
                  </h1>
                  {settings?.groupTagline && (
                    <p className="text-[13px] text-[#6E6E73] leading-relaxed">
                      {settings.groupTagline}
                    </p>
                  )}
                </div>

                {settings?.showGroupContacts && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    {settings.groupPhone && (
                      <a
                        href={`tel:${settings.groupPhone}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-xs font-semibold text-[#1D1D1F] transition active:scale-95"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#007AFF]" /> Call HQ
                      </a>
                    )}
                    {settings.groupEmail && (
                      <a
                        href={`mailto:${settings.groupEmail}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-xs font-semibold text-[#1D1D1F] transition active:scale-95"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#5856D6]" /> Email
                      </a>
                    )}
                    {settings.groupWebsite && (
                      <a
                        href={settings.groupWebsite}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] text-xs font-semibold text-[#1D1D1F] transition active:scale-95"
                      >
                        <Globe className="w-3.5 h-3.5 text-[#34C759]" /> Website
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Filter + Firms Bento Grid */}
          <div className="lg:col-span-8 space-y-4">
            {categories.length > 2 && (
              <div className="flex gap-1.5 overflow-x-auto p-1.5 rounded-2xl bg-[#E8E8ED]/80 backdrop-blur-md w-full md:w-fit">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      selectedCategory === cat
                        ? "bg-white text-[#1D1D1F] shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
                        : "text-[#6E6E73] hover:text-[#1D1D1F]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#86868B]">
                Our Companies
              </p>
              <span className="text-[11px] font-medium text-[#86868B]">{visibleFirms.length} Active</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {visibleFirms.map((firm) => (
                <Link
                  key={firm.id}
                  href={`/connect/${firm.slug}`}
                  className="group flex flex-col justify-between rounded-[24px] bg-white/95 hover:bg-white border border-black/[0.06] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_14px_34px_rgba(0,0,0,0.09)] hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="w-14 h-14 md:w-16 md:h-16 rounded-[18px] flex items-center justify-center text-white font-bold text-lg shrink-0 overflow-hidden shadow-[0_6px_16px_rgba(0,0,0,0.12)]"
                      style={{ backgroundColor: firm.accentColor || "#1B365D" }}
                    >
                      {firm.logo ? (
                        <img src={firm.logo} alt={firm.name} className="w-full h-full object-cover" />
                      ) : (
                        firm.name.slice(0, 2).toUpperCase()
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      {firm.category && (
                        <span className="inline-block mb-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F5F5F7] text-[#6E6E73]">
                          {firm.category}
                        </span>
                      )}
                      <h2 className="font-semibold text-[16px] tracking-[-0.01em] text-[#1D1D1F] truncate">
                        {firm.name}
                      </h2>
                      {firm.tagline && (
                        <p className="text-[12.5px] text-[#6E6E73] mt-1 line-clamp-2 leading-relaxed">
                          {firm.tagline}
                        </p>
                      )}
                    </div>

                    <div className="w-8 h-8 rounded-full bg-[#F5F5F7] group-hover:bg-[#1D1D1F] text-[#86868B] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </Link>
              ))}

              {visibleFirms.length === 0 && (
                <div className="md:col-span-2 rounded-[24px] bg-white border border-black/[0.06] p-10 text-center text-sm text-[#86868B]">
                  No companies available right now.
                </div>
              )}
            </div>
          </div>
        </div>

        <footer className="pt-10 text-center text-[11px] font-medium text-[#86868B]">
          {settings?.groupName || "Hindustan Projects Group"}
        </footer>
      </div>
    </div>
  );
}
