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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  const accent = settings?.accentColor || "#1B365D";

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-8">
      <div className="max-w-md mx-auto space-y-6">
        {/* Top Share Bar */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Official Group Directory
          </span>
          <button
            onClick={shareHub}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white backdrop-blur"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>

        {/* Group Header Card */}
        <div className="rounded-3xl overflow-hidden bg-white/5 border border-white/10 backdrop-blur-xl shadow-2xl">
          {settings?.coverImage ? (
            <div className="h-28 w-full overflow-hidden">
              <img src={settings.coverImage} alt="" className="w-full h-full object-cover" />
            </div>
          ) : (
            <div
              className="h-20 w-full"
              style={{ background: `linear-gradient(135deg, ${accent}, #0f172a)` }}
            />
          )}
          <div className="px-6 pb-6 -mt-10 text-center space-y-3">
            <div
              className="w-20 h-20 mx-auto rounded-2xl border-4 border-slate-900 shadow-lg flex items-center justify-center text-white font-bold text-xl overflow-hidden"
              style={{ backgroundColor: accent }}
            >
              {settings?.groupLogo ? (
                <img src={settings.groupLogo} alt={settings.groupName} className="w-full h-full object-cover" />
              ) : (
                <Building2 className="w-9 h-9" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                {settings?.groupName || "Hindustan Projects Group"}
              </h1>
              {settings?.groupTagline && (
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{settings.groupTagline}</p>
              )}
            </div>

            {settings?.showGroupContacts && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {settings.groupPhone && (
                  <a
                    href={`tel:${settings.groupPhone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call HQ
                  </a>
                )}
                {settings.groupEmail && (
                  <a
                    href={`mailto:${settings.groupEmail}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium"
                  >
                    <Mail className="w-3.5 h-3.5" /> Email
                  </a>
                )}
                {settings.groupWebsite && (
                  <a
                    href={settings.groupWebsite}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium"
                  >
                    <Globe className="w-3.5 h-3.5" /> Website
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Category Filter (only if >1 category) */}
        {categories.length > 2 && (
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? "bg-white text-slate-900"
                    : "bg-white/10 text-slate-300 hover:bg-white/15"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Firms List */}
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
            Select a Company ({visibleFirms.length})
          </p>
          {visibleFirms.map((firm) => (
            <Link
              key={firm.id}
              href={`/connect/${firm.slug}`}
              className="group block rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/25 p-4 transition-all duration-200 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0 overflow-hidden shadow-md"
                  style={{ backgroundColor: firm.accentColor || "#1B365D" }}
                >
                  {firm.logo ? (
                    <img src={firm.logo} alt={firm.name} className="w-full h-full object-cover" />
                  ) : (
                    firm.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-base text-white truncate">{firm.name}</h2>
                  </div>
                  {firm.category && (
                    <span className="inline-block mt-0.5 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                      {firm.category}
                    </span>
                  )}
                  {firm.tagline && (
                    <p className="text-xs text-slate-300 mt-1 line-clamp-2">{firm.tagline}</p>
                  )}
                </div>
                <div className="w-8 h-8 rounded-full bg-white/10 group-hover:bg-white group-hover:text-slate-900 flex items-center justify-center transition shrink-0">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </Link>
          ))}

          {visibleFirms.length === 0 && (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-8 text-center text-sm text-slate-400">
              No companies available right now.
            </div>
          )}
        </div>

        <footer className="pt-4 text-center text-[11px] text-slate-500">
          Powered by {settings?.groupName || "Hindustan Projects Group"}
        </footer>
      </div>
    </div>
  );
}
