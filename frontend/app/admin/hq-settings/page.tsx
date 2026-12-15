"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import AdminGatewayKeyCard from "@/components/admin/AdminGatewayKeyCard";
import {
  Settings,
  Building2,
  Mail,
  ShieldCheck,
  Globe,
  Database,
  Save,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Server,
  Layers,
  KeyRound,
  ExternalLink,
  RefreshCw,
  Loader2,
  AlertTriangle,
  PhoneCall,
  MapPin,
  FileText,
  Sliders,
  Check,
  Zap,
  Activity,
  XCircle,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
} from "lucide-react";

export interface GroupCompanyConfig {
  name: string;
  category?: string;
  description: string;
  website: string;
  status: string;
  active: boolean;
  order: number;
}

const DEFAULT_GROUP_COMPANIES: GroupCompanyConfig[] = [
  {
    name: "Hindustan Projects",
    category: "Architecture & Infrastructure",
    description: "Core Architecture, Turnkey Civil Construction & Infrastructure Execution.",
    website: "https://www.hindustanprojects.in/",
    status: "Flagship",
    active: true,
    order: 1,
  },
  {
    name: "Hindustan Empanelment",
    category: "Institutional Empanelment",
    description: "Contractor, Vendor & Institutional Empanelment Services.",
    website: "https://empanelment.hindustanprojects.in/",
    status: "Live Portal",
    active: true,
    order: 2,
  },
  {
    name: "SnapTech - Digital",
    category: "Digital & Technology",
    description: "Technology solutions and IT services for businesses.",
    website: "https://www.snaptech.digital/",
    status: "Live Portal",
    active: true,
    order: 3,
  },
  {
    name: "HIND BUILD SOLUTIONS",
    category: "Building Repair & Protection",
    description: "Building Repair, Maintenance & Protection Services.",
    website: "https://hindbuilding.hindustanprojects.in",
    status: "Live Portal",
    active: true,
    order: 4,
  },
];

export interface MasterHqSettings {
  holdingName: string;
  holdingCin: string;
  holdingGst: string;
  headOffice: string;
  centralEmail: string;
  supportPhone: string;
  emergencyHelpline: string;
  portalRouting: {
    hiproDomain: string;
    hbsDomain: string;
    vendorDomain: string;
  };
  maintenanceMode: {
    hipro: boolean;
    hbs: boolean;
    vendor: boolean;
    maintenanceNotice: string;
  };
  portalControls?: {
    hipro?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
    hbs?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
    vendor?: { webEnabled: boolean; adminEnabled: boolean; notice?: string };
  };
  brandAssets: {
    logoUrl: string;
    faviconUrl: string;
    letterheadHeader: string;
    officialDisclaimer: string;
  };
  updatedAt?: string;
}

export default function MasterHqSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Settings State
  const [holdingName, setHoldingName] = useState("Hindustan Projects Group");
  const [holdingCin, setHoldingCin] = useState("U45201RJ2020PTC068942");
  const [holdingGst, setHoldingGst] = useState("08AABCH1234F1Z8");
  const [headOffice, setHeadOffice] = useState("Near Circuit House, Subhash Nagar, Bhilwara, Rajasthan 311001");
  const [centralEmail, setCentralEmail] = useState("info@hindustanprojects.in");
  const [supportPhone, setSupportPhone] = useState("+91 94141 12345");
  const [emergencyHelpline, setEmergencyHelpline] = useState("+91 1482 234567");

  // Domain routing
  const [hiproDomain, setHiproDomain] = useState("https://www.hindustanprojects.in");
  const [hbsDomain, setHbsDomain] = useState("https://hindbuilding.hindustanprojects.in");
  const [vendorDomain, setVendorDomain] = useState("https://empanelment.hindustanprojects.in");

  // Maintenance & Portal Control flags
  const [hiproMaint, setHiproMaint] = useState(false);
  const [hbsMaint, setHbsMaint] = useState(false);
  const [vendorMaint, setVendorMaint] = useState(false);
  const [hiproAdminEnabled, setHiproAdminEnabled] = useState(true);
  const [hbsAdminEnabled, setHbsAdminEnabled] = useState(true);
  const [vendorAdminEnabled, setVendorAdminEnabled] = useState(true);
  const [maintNotice, setMaintNotice] = useState("This portal is currently undergoing scheduled infrastructure maintenance. Normal operations will resume shortly.");

  // Brand assets
  const [logoUrl, setLogoUrl] = useState("/logo.jpg");
  const [faviconUrl, setFaviconUrl] = useState("/favicon.ico");
  const [letterheadHeader, setLetterheadHeader] = useState("Hindustan Projects Group · Architectural Engineering, Turnkey Construction & Civil Infrastructure");
  const [officialDisclaimer, setOfficialDisclaimer] = useState("Confidentiality Notice: This digital transmission and any accompanying credentials are confidential and legally privileged. Strictly governed by Hindustan Projects Group central corporate governance protocols.");
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Domain ping states
  const [pingingDomain, setPingingDomain] = useState<string | null>(null);
  const [pingResults, setPingResults] = useState<Record<string, { online: boolean; latencyMs: number; statusText: string }>>({});

  // Group Companies & Ecosystem Portals (synced to Home Page, Services Mega Menu & Footer)
  const [groupCompanies, setGroupCompanies] = useState<GroupCompanyConfig[]>(DEFAULT_GROUP_COMPANIES);

  // Fetch real settings from backend API (HQ + Global pageContent.groupCompanies)
  const fetchSettings = async () => {
    setLoading(true);
    try {
      const [hqRes, siteRes] = await Promise.all([
        fetch("/api/settings/hq", { credentials: "include" }),
        fetch("/api/settings", { credentials: "include" }),
      ]);
      const json = await hqRes.json();
      if (json.success && json.data) {
        const d: MasterHqSettings = json.data;
        setHoldingName(d.holdingName || "Hindustan Projects Group");
        setHoldingCin(d.holdingCin || "");
        setHoldingGst(d.holdingGst || "");
        setHeadOffice(d.headOffice || "");
        setCentralEmail(d.centralEmail || "info@hindustanprojects.in");
        setSupportPhone(d.supportPhone || "");
        setEmergencyHelpline(d.emergencyHelpline || "");

        if (d.portalRouting) {
          setHiproDomain(d.portalRouting.hiproDomain || "https://www.hindustanprojects.in");
          setHbsDomain(d.portalRouting.hbsDomain || "https://hindbuilding.hindustanprojects.in");
          setVendorDomain(d.portalRouting.vendorDomain || "https://empanelment.hindustanprojects.in");
        }

        if (d.portalControls) {
          setHiproMaint(d.portalControls.hipro?.webEnabled === false);
          setHbsMaint(d.portalControls.hbs?.webEnabled === false);
          setVendorMaint(d.portalControls.vendor?.webEnabled === false);
          setHiproAdminEnabled(d.portalControls.hipro?.adminEnabled !== false);
          setHbsAdminEnabled(d.portalControls.hbs?.adminEnabled !== false);
          setVendorAdminEnabled(d.portalControls.vendor?.adminEnabled !== false);
          setMaintNotice(
            d.maintenanceMode?.maintenanceNotice ||
              d.portalControls.vendor?.notice ||
              "This portal is currently undergoing scheduled infrastructure maintenance. Normal operations will resume shortly."
          );
        } else if (d.maintenanceMode) {
          setHiproMaint(Boolean(d.maintenanceMode.hipro));
          setHbsMaint(Boolean(d.maintenanceMode.hbs));
          setVendorMaint(Boolean(d.maintenanceMode.vendor));
          setMaintNotice(d.maintenanceMode.maintenanceNotice || "");
        }

        if (d.brandAssets) {
          setLogoUrl(d.brandAssets.logoUrl || "/logo.jpg");
          setFaviconUrl(d.brandAssets.faviconUrl || "/favicon.ico");
          setLetterheadHeader(d.brandAssets.letterheadHeader || "");
          setOfficialDisclaimer(d.brandAssets.officialDisclaimer || "");
        }

        if (d.updatedAt) {
          setLastUpdated(d.updatedAt);
        }
      }

      if (siteRes.ok) {
        const siteJson = await siteRes.json();
        if (siteJson.success && siteJson.data?.pageContent) {
          try {
            const pc =
              typeof siteJson.data.pageContent === "string"
                ? JSON.parse(siteJson.data.pageContent)
                : siteJson.data.pageContent;
            if (Array.isArray(pc?.groupCompanies) && pc.groupCompanies.length > 0) {
              setGroupCompanies(
                pc.groupCompanies.map((c: any, idx: number) => ({
                  name: c.name || "",
                  category: c.category || "Architecture & Infrastructure",
                  description: c.description || "",
                  website: c.website || c.url || "",
                  status: c.status || c.statusText || (c.website || c.url ? "Live Portal" : "Coming Soon"),
                  active: c.active !== false,
                  order: typeof c.order === "number" ? c.order : idx + 1,
                }))
              );
            }
          } catch {
            /* keep default groupCompanies */
          }
        }
      }
    } catch {
      setToast({ message: "Failed to load HQ settings from server", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleGroupCompanyChange = (index: number, field: keyof GroupCompanyConfig, value: any) => {
    setGroupCompanies((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleAddGroupCompany = () => {
    setGroupCompanies((prev) => [
      ...prev,
      {
        name: "",
        category: "Architecture & Infrastructure",
        description: "",
        website: "",
        status: "Live Portal",
        active: true,
        order: prev.length + 1,
      },
    ]);
  };

  const handleRemoveGroupCompany = (index: number) => {
    setGroupCompanies((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveGroupCompany = (index: number, direction: "up" | "down") => {
    setGroupCompanies((prev) => {
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return updated.map((item, idx) => ({ ...item, order: idx + 1 }));
    });
  };

  // Save Settings to Database
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setToast(null);

    const payload: Partial<MasterHqSettings> = {
      holdingName: holdingName.trim(),
      holdingCin: holdingCin.trim(),
      holdingGst: holdingGst.trim(),
      headOffice: headOffice.trim(),
      centralEmail: centralEmail.trim(),
      supportPhone: supportPhone.trim(),
      emergencyHelpline: emergencyHelpline.trim(),
      portalRouting: {
        hiproDomain: hiproDomain.trim(),
        hbsDomain: hbsDomain.trim(),
        vendorDomain: vendorDomain.trim(),
      },
      maintenanceMode: {
        hipro: hiproMaint,
        hbs: hbsMaint,
        vendor: vendorMaint,
        maintenanceNotice: maintNotice.trim(),
      },
      portalControls: {
        hipro: {
          webEnabled: !hiproMaint,
          adminEnabled: hiproAdminEnabled,
          notice: maintNotice.trim(),
        },
        hbs: {
          webEnabled: !hbsMaint,
          adminEnabled: hbsAdminEnabled,
          notice: maintNotice.trim(),
        },
        vendor: {
          webEnabled: !vendorMaint,
          adminEnabled: vendorAdminEnabled,
          notice: maintNotice.trim(),
        },
      },
      brandAssets: {
        logoUrl: logoUrl.trim(),
        faviconUrl: faviconUrl.trim(),
        letterheadHeader: letterheadHeader.trim(),
        officialDisclaimer: officialDisclaimer.trim(),
      },
    };

    try {
      const res = await fetch("/api/settings/hq", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!json.success) {
        setToast({ message: json.error || "Failed to save HQ settings", type: "error" });
        setSaving(false);
        return;
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("portal-controls-updated"));
      }

      // Sync Group Ecosystem & Portals into global settings.pageContent (preserving all other keys)
      const currentSiteRes = await fetch("/api/settings", { credentials: "include" });
      const currentSiteJson = await currentSiteRes.json();
      let currentPageContent: any = {};
      if (currentSiteJson?.success && currentSiteJson.data?.pageContent) {
        try {
          currentPageContent =
            typeof currentSiteJson.data.pageContent === "string"
              ? JSON.parse(currentSiteJson.data.pageContent)
              : currentSiteJson.data.pageContent;
        } catch {
          currentPageContent = {};
        }
      }

      const normalizedCompanies = groupCompanies
        .filter((c) => c.name.trim().length > 0)
        .map((c, idx) => ({
          name: c.name.trim(),
          category: (c.category || "Architecture & Infrastructure").trim(),
          description: c.description.trim(),
          website: c.website.trim(),
          url: c.website.trim(),
          status: (c.status || (c.website.trim() ? "Live Portal" : "Coming Soon")).trim(),
          statusText: (c.status || (c.website.trim() ? "Live Portal" : "Coming Soon")).trim(),
          active: c.active !== false,
          order: idx + 1,
        }));

      const updatedPageContent = {
        ...currentPageContent,
        groupCompanies: normalizedCompanies,
      };

      const sitePatchRes = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pageContent: JSON.stringify(updatedPageContent) }),
      });

      if (!sitePatchRes.ok) {
        setToast({ message: "HQ settings saved, but failed to sync Group Ecosystem portals.", type: "error" });
        setSaving(false);
        return;
      }

      // Revalidate live pages so Home Page, Services Mega Menu & Footer update immediately
      try {
        await fetch("/api/revalidate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tag: "settings", paths: ["/", "/about", "/services"] }),
        });
      } catch {
        /* silent */
      }

      setToast({
        message: "✓ Master HQ Settings & Group Ecosystem Portals saved and synced to live website!",
        type: "success",
      });
      if (json.data?.updatedAt) {
        setLastUpdated(json.data.updatedAt);
      }
    } catch {
      setToast({ message: "Network error saving settings to server", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  // Real-time Domain Route Health Ping
  const handlePingDomain = async (key: string, url: string) => {
    setPingingDomain(key);
    try {
      const res = await fetch("/api/settings/hq/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url }),
      });
      const json = await res.json();
      if (json.success && json.result) {
        setPingResults((prev) => ({
          ...prev,
          [key]: {
            online: json.result.online,
            latencyMs: json.result.latencyMs,
            statusText: `${json.result.statusCode > 0 ? `HTTP ${json.result.statusCode} ` : ""}${json.result.statusText}`,
          },
        }));
      }
    } catch {
      setPingResults((prev) => ({
        ...prev,
        [key]: {
          online: false,
          latencyMs: 0,
          statusText: "Ping error",
        },
      }));
    } finally {
      setPingingDomain(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8 pb-20 px-0 sm:px-2">
      {/* ── Top Header Banner ── */}
      <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_4px_30px_rgba(15,23,42,0.03)] p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors mb-3 group"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Master Cockpit</span>
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm ring-1 ring-black/5">
              <Settings className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
                  Central Governance
                </span>
                {lastUpdated && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    Synced: {new Date(lastUpdated).toLocaleDateString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                )}
              </div>
              <h1 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 font-display tracking-tight mt-1 leading-snug">
                Master HQ System Settings
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Holding company legal identity, multi-portal DNS routing, and platform governance.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer disabled:opacity-50 shrink-0"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Save className="w-4 h-4 shrink-0" />}
          <span>{saving ? "Saving Changes..." : "Save HQ Configuration"}</span>
        </button>
      </div>

      {/* Toast Alert Feedback */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-xs ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-xs text-slate-500 font-bold">Loading Master HQ database configuration...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-8">
          {/* ── Section 1: Holding Company Legal Identity ── */}
          <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <Building2 className="w-5 h-5 text-slate-900 shrink-0 mt-0.5 sm:mt-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    1. Corporate Legal Identity & Registrations
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Official company records used across tax invoices, proposals, and contractor contracts.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-mono">
                PostgreSQL Synced
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Holding Enterprise Name *
                </label>
                <input
                  type="text"
                  required
                  value={holdingName}
                  onChange={(e) => setHoldingName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Corporate CIN / Registration No.
                </label>
                <input
                  type="text"
                  value={holdingCin}
                  onChange={(e) => setHoldingCin(e.target.value)}
                  placeholder="e.g. U45201RJ2020PTC068942"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-mono font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Group GSTIN Identification
                </label>
                <input
                  type="text"
                  value={holdingGst}
                  onChange={(e) => setHoldingGst(e.target.value)}
                  placeholder="e.g. 08AABCH1234F1Z8"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-mono font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Holding Official Email *
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={centralEmail}
                    onChange={(e) => setCentralEmail(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Corporate Helpline Phone *
                </label>
                <div className="relative">
                  <PhoneCall className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    placeholder="+91 94141 12345"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Emergency Site 24/7 Helpline
                </label>
                <div className="relative">
                  <PhoneCall className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={emergencyHelpline}
                    onChange={(e) => setEmergencyHelpline(e.target.value)}
                    placeholder="+91 1482 234567"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Registered Headquarters Address *
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={headOffice}
                    onChange={(e) => setHeadOffice(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ── Section 2: Multi-Domain Gateways & Live Route Radar ── */}
          <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-5 h-5 text-blue-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    2. Multi-Domain Gateways & Live Route Radar
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live server-to-server health ping and domain connectivity tests for each managed web property.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {/* Route 1: HiPRO */}
              <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/40 border border-blue-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                    W1
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">HiPRO Corporate Web</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-mono">
                        Flagship Civil
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="url"
                        value={hiproDomain}
                        onChange={(e) => setHiproDomain(e.target.value)}
                        className="w-full max-w-full sm:w-96 px-3 py-1.5 bg-white border border-blue-200 rounded-lg text-base sm:text-xs font-mono font-semibold text-blue-900 focus:outline-none min-w-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {pingResults.hipro && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border font-mono ${
                        pingResults.hipro.online
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-red-50 text-red-800 border-red-200"
                      }`}
                    >
                      {pingResults.hipro.online ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Online ({pingResults.hipro.latencyMs}ms)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                          <span>{pingResults.hipro.statusText}</span>
                        </>
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handlePingDomain("hipro", hiproDomain)}
                    disabled={pingingDomain === "hipro"}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-50"
                  >
                    {pingingDomain === "hipro" ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    <span>Ping Route</span>
                  </button>

                  <a
                    href={hiproDomain}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 shadow-2xs"
                  >
                    <span>Open Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Route 2: HBS */}
              <div className="p-4 sm:p-5 rounded-2xl bg-orange-50/40 border border-orange-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                    W2
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">Hind Building Solutions (HBS)</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-orange-100 text-orange-800 font-mono">
                        Waterproofing
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="url"
                        value={hbsDomain}
                        onChange={(e) => setHbsDomain(e.target.value)}
                        className="w-full max-w-full sm:w-96 px-3 py-1.5 bg-white border border-orange-200 rounded-lg text-base sm:text-xs font-mono font-semibold text-orange-900 focus:outline-none min-w-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {pingResults.hbs && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border font-mono ${
                        pingResults.hbs.online
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-red-50 text-red-800 border-red-200"
                      }`}
                    >
                      {pingResults.hbs.online ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Online ({pingResults.hbs.latencyMs}ms)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                          <span>{pingResults.hbs.statusText}</span>
                        </>
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handlePingDomain("hbs", hbsDomain)}
                    disabled={pingingDomain === "hbs"}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-50"
                  >
                    {pingingDomain === "hbs" ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    <span>Ping Route</span>
                  </button>

                  <a
                    href={hbsDomain}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 shadow-2xs"
                  >
                    <span>Open Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Route 3: Vendor Empanelment */}
              <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/40 border border-amber-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                    W3
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">Vendor Procurement Hub</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-mono">
                        KYC & Tenders
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <input
                        type="url"
                        value={vendorDomain}
                        onChange={(e) => setVendorDomain(e.target.value)}
                        className="w-full max-w-full sm:w-96 px-3 py-1.5 bg-white border border-amber-200 rounded-lg text-base sm:text-xs font-mono font-semibold text-amber-900 focus:outline-none min-w-0"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {pingResults.vendor && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border font-mono ${
                        pingResults.vendor.online
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-red-50 text-red-800 border-red-200"
                      }`}
                    >
                      {pingResults.vendor.online ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Online ({pingResults.vendor.latencyMs}ms)</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-red-600" />
                          <span>{pingResults.vendor.statusText}</span>
                        </>
                      )}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handlePingDomain("vendor", vendorDomain)}
                    disabled={pingingDomain === "vendor"}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-2xs disabled:opacity-50"
                  >
                    {pingingDomain === "vendor" ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    <span>Ping Route</span>
                  </button>

                  <a
                    href={vendorDomain}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 shadow-2xs"
                  >
                    <span>Open Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* ── Section 3: Hindustan Group Ecosystem & Live Portals ── */}
          <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-indigo-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                    3. Hindustan Group Ecosystem &amp; Live Portals
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Controls the <strong>Home Page (Hindustan Group)</strong>, <strong>Services Menu (Portals &amp; Ecosystem)</strong>, and <strong>Footer Ecosystem</strong> cards.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAddGroupCompany}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Portal / Company</span>
              </button>
            </div>

            <div className="space-y-4">
              {groupCompanies.map((company, index) => (
                <div
                  key={index}
                  className={`p-5 rounded-2xl border transition-all space-y-4 ${
                    company.active !== false
                      ? "bg-slate-50/70 border-slate-200/90"
                      : "bg-slate-100/60 border-slate-200/60 opacity-70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-[11px] font-black flex items-center justify-center font-mono">
                        #{index + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {company.name || "Untitled Portal / Company"}
                      </span>
                      {company.status && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80 font-mono">
                          {company.status}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleGroupCompanyChange(index, "active", company.active === false)}
                        title={company.active !== false ? "Visible on website (click to hide)" : "Hidden on website (click to show)"}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                          company.active !== false
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-slate-200 text-slate-600 border-slate-300 hover:bg-slate-300"
                        }`}
                      >
                        {company.active !== false ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{company.active !== false ? "Visible" : "Hidden"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveGroupCompany(index, "up")}
                        title="Move Up"
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={index === groupCompanies.length - 1}
                        onClick={() => handleMoveGroupCompany(index, "down")}
                        title="Move Down"
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveGroupCompany(index)}
                        title="Remove Company / Portal"
                        className="p-1.5 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                    <div>
                      <label className="block text-slate-500 font-bold uppercase tracking-wider mb-1 text-[10px]">
                        Company / Portal Name *
                      </label>
                      <input
                        type="text"
                        value={company.name}
                        onChange={(e) => handleGroupCompanyChange(index, "name", e.target.value)}
                        placeholder="e.g. Hindustan Empanelment"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-bold uppercase tracking-wider mb-1 text-[10px]">
                        Category / Domain
                      </label>
                      <input
                        type="text"
                        value={company.category || ""}
                        onChange={(e) => handleGroupCompanyChange(index, "category", e.target.value)}
                        placeholder="e.g. Institutional Empanelment"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-bold uppercase tracking-wider mb-1 text-[10px]">
                        Status Badge
                      </label>
                      <input
                        type="text"
                        value={company.status}
                        onChange={(e) => handleGroupCompanyChange(index, "status", e.target.value)}
                        placeholder="Live Portal / Flagship / Coming Soon"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-500 font-bold uppercase tracking-wider mb-1 text-[10px]">
                        Portal Website URL
                      </label>
                      <input
                        type="url"
                        value={company.website}
                        onChange={(e) => handleGroupCompanyChange(index, "website", e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono text-[11px] focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                    </div>

                    <div className="md:col-span-2 lg:col-span-4">
                      <label className="block text-slate-500 font-bold uppercase tracking-wider mb-1 text-[10px]">
                        Short Description / Tagline (shown on Home Page &amp; Services Menu)
                      </label>
                      <input
                        type="text"
                        value={company.description}
                        onChange={(e) => handleGroupCompanyChange(index, "description", e.target.value)}
                        placeholder="e.g. Contractor, Vendor & Institutional Empanelment Services."
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {groupCompanies.length === 0 && (
                <div className="p-8 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                  <p className="text-xs text-slate-500 mb-3">No group companies or ecosystem portals configured.</p>
                  <button
                    type="button"
                    onClick={handleAddGroupCompany}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add First Portal</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Section 4: Independent Portal Maintenance Mode & Kill-Switches ── */}
          <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Sliders className="w-5 h-5 text-red-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  4. Maintenance Mode &amp; Emergency Isolation Switches
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Independently isolate any portal during code deployment or database migrations without affecting the other web properties.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* HiPRO Switch */}
              <div className={`p-4 rounded-2xl border transition-all space-y-3 ${hiproMaint || !hiproAdminEnabled ? "bg-amber-50/60 border-amber-300" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <span className="font-bold text-xs text-slate-900">HiPRO Civil Web</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full font-mono ${!hiproMaint && hiproAdminEnabled ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                    {!hiproMaint && hiproAdminEnabled ? "All Live" : "Restricted"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Live Website</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!hiproMaint}
                      onChange={(e) => setHiproMaint(!e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Admin Console</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hiproAdminEnabled}
                      onChange={(e) => setHiproAdminEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              </div>

              {/* HBS Switch */}
              <div className={`p-4 rounded-2xl border transition-all space-y-3 ${hbsMaint || !hbsAdminEnabled ? "bg-amber-50/60 border-amber-300" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <span className="font-bold text-xs text-slate-900">Hind Building (HBS)</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full font-mono ${!hbsMaint && hbsAdminEnabled ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                    {!hbsMaint && hbsAdminEnabled ? "All Live" : "Restricted"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Live Website</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!hbsMaint}
                      onChange={(e) => setHbsMaint(!e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Admin Console</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hbsAdminEnabled}
                      onChange={(e) => setHbsAdminEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              </div>

              {/* Vendor Hub Switch */}
              <div className={`p-4 rounded-2xl border transition-all space-y-3 ${vendorMaint || !vendorAdminEnabled ? "bg-amber-50/60 border-amber-300" : "bg-slate-50 border-slate-200"}`}>
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                  <span className="font-bold text-xs text-slate-900">Vendor Hub &amp; Portal</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full font-mono ${!vendorMaint && vendorAdminEnabled ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                    {!vendorMaint && vendorAdminEnabled ? "All Live" : "Restricted"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Live Web &amp; Portal</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!vendorMaint}
                      onChange={(e) => setVendorMaint(!e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">Admin Console</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vendorAdminEnabled}
                      onChange={(e) => setVendorAdminEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Maintenance Banner Notice Message
              </label>
              <textarea
                rows={2}
                value={maintNotice}
                onChange={(e) => setMaintNotice(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
              />
            </div>
          </div>

          {/* ── Section 5: Brand Assets & Corporate Letterheads ── */}
          <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-slate-200/80 p-6 md:p-8 shadow-sm space-y-6">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
                  5. Brand Assets, Letterhead &amp; Legal Disclaimers
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Corporate assets used across PDF quote generation, automated emails, and browser identity.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Master Logo Path / URL
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-mono text-xs focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Favicon Path / URL
                </label>
                <input
                  type="text"
                  value={faviconUrl}
                  onChange={(e) => setFaviconUrl(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-mono text-xs focus:bg-white outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Letterhead Top Header Line
                </label>
                <input
                  type="text"
                  value={letterheadHeader}
                  onChange={(e) => setLetterheadHeader(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-medium text-xs focus:bg-white outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                  Official Confidentiality Disclaimer
                </label>
                <textarea
                  rows={2}
                  value={officialDisclaimer}
                  onChange={(e) => setOfficialDisclaimer(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-medium text-xs focus:bg-white outline-none"
                />
              </div>
            </div>
          </div>

          {/* ── Section 6: Stealth Admin Gateway URL & Key Protection ── */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 md:p-8 shadow-xs">
            <AdminGatewayKeyCard />
          </div>

          {/* ── Save Bar Sticky Footer ── */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-slate-500 font-medium">
              Permanent persistence: Changes save directly to the PostgreSQL database.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider shadow-sm transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? "Saving Changes..." : "Save HQ Configuration"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
