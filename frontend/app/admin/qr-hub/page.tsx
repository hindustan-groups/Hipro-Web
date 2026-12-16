"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  QrCode,
  Building2,
  Plus,
  Trash2,
  Save,
  ExternalLink,
  Copy,
  Check,
  Download,
  RefreshCw,
  Loader2,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Phone,
  Mail,
  MessageCircle,
  Globe,
  Smartphone,
  Star,
  MapPin,
  Image as ImageIcon,
  Link2,
  Users,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { compressImageToDataUrl } from "@/lib/imageUploadHelper";

interface QrHubSettings {
  id: string;
  groupName: string;
  groupTagline: string;
  groupLogo: string;
  coverImage: string;
  accentColor: string;
  publicPath: string;
  showGroupContacts: boolean;
  groupEmail: string;
  groupPhone: string;
  groupWebsite: string;
  groupViewCount?: number;
  groupShareCount?: number;
  groupSharedViewCount?: number;
}

interface QrHubContact {
  id: string;
  firmId: string;
  category: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  whatsapp: string;
  sortOrder: number;
  isActive: boolean;
}

interface QrHubLink {
  id: string;
  firmId: string;
  platform: string;
  label: string;
  url: string;
  category: string;
  sortOrder: number;
  isActive: boolean;
  clickCount: number;
}

interface QrHubLocation {
  id: string;
  firmId: string;
  label: string;
  address: string;
  timings: string;
  mapUrl: string;
  mapEmbedUrl: string;
  officeImages: string[];
  sortOrder: number;
  isActive: boolean;
}

interface QrHubFirm {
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
  sortOrder: number;
  isActive: boolean;
  viewCount: number;
  shareCount?: number;
  sharedViewCount?: number;
  reviewClickCount: number;
  appClickCount: number;
  contacts: QrHubContact[];
  links: QrHubLink[];
  locations: QrHubLocation[];
}

const CONTACT_CATEGORIES = ["Support", "HR", "Sales", "Accounts", "General", "Management"];
const LINK_PLATFORMS = [
  { value: "website", label: "Website" },
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "youtube", label: "YouTube" },
  { value: "twitter", label: "X / Twitter" },
  { value: "catalog", label: "Brochure / Catalog" },
  { value: "custom", label: "Custom Link" },
];

export default function AdminQrHubPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [activeTab, setActiveTab] = useState<"firms" | "group">("firms");
  const [builderTab, setBuilderTab] = useState<"identity" | "contacts" | "apps" | "links" | "reviews" | "locations">("identity");

  const [settings, setSettings] = useState<QrHubSettings | null>(null);
  const [firms, setFirms] = useState<QrHubFirm[]>([]);
  const [selectedFirmId, setSelectedFirmId] = useState<string>("");
  const [origin, setOrigin] = useState<string>("https://hindustanprojects.in");
  const [copiedUrl, setCopiedUrl] = useState<string>("");

  // New Firm Modal
  const [showNewFirmModal, setShowNewFirmModal] = useState(false);
  const [newFirmName, setNewFirmName] = useState("");
  const [newFirmCategory, setNewFirmCategory] = useState("Company");
  const [newFirmTagline, setNewFirmTagline] = useState("");

  // QR Modal
  const [qrModalTarget, setQrModalTarget] = useState<{ title: string; url: string; filename: string } | null>(null);

  // Sub-item drafts
  const [newContact, setNewContact] = useState({
    category: "Support",
    customCategory: "",
    name: "",
    role: "",
    email: "",
    phone: "",
    whatsapp: "",
  });
  const [newLink, setNewLink] = useState({
    platform: "website",
    category: "Social",
    label: "",
    url: "",
  });
  const [newReviewText, setNewReviewText] = useState("");
  const [newLocation, setNewLocation] = useState({
    label: "Head Office",
    address: "",
    timings: "",
    mapUrl: "",
    mapEmbedUrl: "",
    officeImages: [] as string[],
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/qr-hub/admin", { credentials: "include" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to load");
      setSettings(json.data.settings);
      const list: QrHubFirm[] = json.data.firms || [];
      setFirms(list);
      setSelectedFirmId((prev) => (prev && list.some((f) => f.id === prev) ? prev : list[0]?.id || ""));
    } catch (err: any) {
      showToast(err.message || "Failed to load QR Hub", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedFirm = firms.find((f) => f.id === selectedFirmId) || null;

  const updateSelectedFirmLocal = (patch: Partial<QrHubFirm>) => {
    if (!selectedFirm) return;
    setFirms((prev) => prev.map((f) => (f.id === selectedFirm.id ? { ...f, ...patch } : f)));
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      showToast("Link copied to clipboard");
      setTimeout(() => setCopiedUrl(""), 2000);
    } catch {
      showToast("Copy failed", "err");
    }
  };

  const saveGroupSettings = async () => {
    if (!settings) return;
    try {
      setSaving(true);
      const res = await fetch("/api/qr-hub/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Save failed");
      setSettings(json.data);
      showToast("Group settings saved!");
    } catch (err: any) {
      showToast(err.message || "Error saving settings", "err");
    } finally {
      setSaving(false);
    }
  };

  const saveFirmCore = async (firmOverride?: QrHubFirm) => {
    const target = firmOverride || selectedFirm;
    if (!target) return;
    try {
      setSaving(true);
      const res = await fetch(`/api/qr-hub/admin/firms/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          slug: target.slug,
          name: target.name,
          tagline: target.tagline,
          category: target.category,
          about: target.about,
          logo: target.logo,
          coverImage: target.coverImage,
          accentColor: target.accentColor,
          androidAppUrl: target.androidAppUrl,
          iosAppUrl: target.iosAppUrl,
          appName: target.appName,
          googleReviewUrl: target.googleReviewUrl,
          reviewTemplates: target.reviewTemplates,
          showSaveContact: target.showSaveContact,
          isActive: target.isActive,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to save firm");
      setFirms((prev) => prev.map((f) => (f.id === target.id ? json.data : f)));
      showToast(`${target.name} saved!`);
    } catch (err: any) {
      showToast(err.message || "Failed to save firm", "err");
    } finally {
      setSaving(false);
    }
  };

  const createFirm = async () => {
    if (!newFirmName.trim()) return;
    try {
      setSaving(true);
      const res = await fetch("/api/qr-hub/admin/firms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newFirmName.trim(),
          category: newFirmCategory.trim() || "Company",
          tagline: newFirmTagline.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Create failed");
      setFirms((prev) => [...prev, json.data]);
      setSelectedFirmId(json.data.id);
      setShowNewFirmModal(false);
      setNewFirmName("");
      setNewFirmTagline("");
      showToast("New firm added!");
    } catch (err: any) {
      showToast(err.message || "Failed to add firm", "err");
    } finally {
      setSaving(false);
    }
  };

  const deleteFirm = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" and all its links/contacts/locations?`)) return;
    try {
      const res = await fetch(`/api/qr-hub/admin/firms/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Delete failed");
      const remaining = firms.filter((f) => f.id !== id);
      setFirms(remaining);
      if (selectedFirmId === id) setSelectedFirmId(remaining[0]?.id || "");
      showToast("Firm deleted");
    } catch (err: any) {
      showToast(err.message || "Delete failed", "err");
    }
  };

  const moveFirm = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= firms.length) return;
    const copy = [...firms];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setFirms(copy);
    await fetch("/api/qr-hub/admin/firms/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ids: copy.map((f) => f.id) }),
    });
  };

  // --- CONTACTS ---
  const addContact = async () => {
    if (!selectedFirm) return;
    const cat = newContact.category === "Custom" ? newContact.customCategory.trim() || "Custom" : newContact.category;
    if (!newContact.email && !newContact.phone && !newContact.whatsapp && !newContact.name) {
      showToast("Enter at least name, email, phone, or WhatsApp", "err");
      return;
    }
    try {
      const res = await fetch(`/api/qr-hub/admin/firms/${selectedFirm.id}/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          category: cat,
          name: newContact.name,
          role: newContact.role,
          email: newContact.email,
          phone: newContact.phone,
          whatsapp: newContact.whatsapp,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);
      updateSelectedFirmLocal({ contacts: [...selectedFirm.contacts, json.data] });
      setNewContact({ category: "Support", customCategory: "", name: "", role: "", email: "", phone: "", whatsapp: "" });
      showToast("Contact added!");
    } catch (err: any) {
      showToast(err.message || "Failed to add contact", "err");
    }
  };

  const toggleContact = async (c: QrHubContact) => {
    const res = await fetch(`/api/qr-hub/admin/contacts/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    const json = await res.json();
    if (res.ok && json.success && selectedFirm) {
      updateSelectedFirmLocal({
        contacts: selectedFirm.contacts.map((x) => (x.id === c.id ? json.data : x)),
      });
    }
  };

  const deleteContact = async (id: string) => {
    const res = await fetch(`/api/qr-hub/admin/contacts/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok && selectedFirm) {
      updateSelectedFirmLocal({ contacts: selectedFirm.contacts.filter((x) => x.id !== id) });
      showToast("Contact removed");
    }
  };

  // --- LINKS ---
  const addLink = async () => {
    if (!selectedFirm) return;
    if (!newLink.label.trim() || !newLink.url.trim()) {
      showToast("Label and URL are required", "err");
      return;
    }
    try {
      const res = await fetch(`/api/qr-hub/admin/firms/${selectedFirm.id}/links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newLink),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);
      updateSelectedFirmLocal({ links: [...selectedFirm.links, json.data] });
      setNewLink({ platform: "website", category: "Social", label: "", url: "" });
      showToast("Link added!");
    } catch (err: any) {
      showToast(err.message || "Failed to add link", "err");
    }
  };

  const toggleLink = async (l: QrHubLink) => {
    const res = await fetch(`/api/qr-hub/admin/links/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ isActive: !l.isActive }),
    });
    const json = await res.json();
    if (res.ok && json.success && selectedFirm) {
      updateSelectedFirmLocal({
        links: selectedFirm.links.map((x) => (x.id === l.id ? json.data : x)),
      });
    }
  };

  const deleteLink = async (id: string) => {
    const res = await fetch(`/api/qr-hub/admin/links/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok && selectedFirm) {
      updateSelectedFirmLocal({ links: selectedFirm.links.filter((x) => x.id !== id) });
      showToast("Link removed");
    }
  };

  // --- LOCATIONS ---
  const addLocation = async () => {
    if (!selectedFirm) return;
    if (!newLocation.label.trim() && !newLocation.address.trim()) {
      showToast("Location label or address required", "err");
      return;
    }
    try {
      const res = await fetch(`/api/qr-hub/admin/firms/${selectedFirm.id}/locations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(newLocation),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error);
      updateSelectedFirmLocal({ locations: [...selectedFirm.locations, json.data] });
      setNewLocation({ label: "Branch Office", address: "", timings: "", mapUrl: "", mapEmbedUrl: "", officeImages: [] });
      showToast("Location added!");
    } catch (err: any) {
      showToast(err.message || "Failed to add location", "err");
    }
  };

  const deleteLocation = async (id: string) => {
    const res = await fetch(`/api/qr-hub/admin/locations/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok && selectedFirm) {
      updateSelectedFirmLocal({ locations: selectedFirm.locations.filter((x) => x.id !== id) });
      showToast("Location removed");
    }
  };

  const handleImageUpload = async (file: File, onDone: (dataUrl: string) => void) => {
    try {
      const dataUrl = await compressImageToDataUrl(file, 900);
      onDone(dataUrl);
    } catch {
      showToast("Image upload failed", "err");
    }
  };

  const masterHubUrl = `${origin}/connect`;
  const totalViews = (settings?.groupViewCount || 0) + firms.reduce((s, f) => s + (f.viewCount || 0), 0);
  const totalShares = (settings?.groupShareCount || 0) + firms.reduce((s, f) => s + (f.shareCount || 0), 0);
  const totalSharedOpens =
    (settings?.groupSharedViewCount || 0) + firms.reduce((s, f) => s + (f.sharedViewCount || 0), 0);
  const totalClicks = firms.reduce(
    (s, f) =>
      s +
      (f.reviewClickCount || 0) +
      (f.appClickCount || 0) +
      f.links.reduce((ls, l) => ls + (l.clickCount || 0), 0),
    0
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-30 md:z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white flex items-center gap-2 ${
            toast.type === "err" ? "bg-red-600" : "bg-emerald-600"
          }`}
        >
          {toast.type === "ok" ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div className="min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">QR &amp; Group Link Hub</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Dynamic Linktree + QR Directory for HiPRO, SnapTech, Freshin Basket &amp; future firms
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            onClick={() =>
              setQrModalTarget({
                title: settings?.groupName || "Master Group Hub",
                url: masterHubUrl,
                filename: "master-group-qr",
              })
            }
            className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium hover:bg-slate-800 cursor-pointer"
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>Master QR Code</span>
          </button>
          <Link
            href="/connect"
            target="_blank"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-sm font-medium hover:bg-blue-100"
          >
            <ExternalLink className="w-4 h-4" />
            Open /connect
          </Link>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Active Firms</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {firms.filter((f) => f.isActive).length}
            <span className="text-sm font-medium text-slate-400"> / {firms.length}</span>
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">QR &amp; Total Views</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{totalViews}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Shares</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{totalShares}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Opened via Share</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{totalSharedOpens}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 col-span-2 md:col-span-1">
          <p className="text-xs font-medium text-slate-500">Link / Review / App Clicks</p>
          <p className="text-2xl font-bold text-violet-600 mt-1">{totalClicks}</p>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar max-w-full">
        <button
          onClick={() => setActiveTab("firms")}
          className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === "firms"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Firms &amp; Modular Builder
        </button>
        <button
          onClick={() => setActiveTab("group")}
          className={`px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap shrink-0 ${
            activeTab === "group"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Group Branding & Master QR
        </button>
      </div>

      {/* TAB 1: GROUP SETTINGS & MASTER QR */}
      {activeTab === "group" && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-900">Group Landing Page Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Group / Holding Name</label>
                <input
                  value={settings.groupName}
                  onChange={(e) => setSettings({ ...settings, groupName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Brand Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.accentColor}
                    onChange={(e) => setSettings({ ...settings, accentColor: e.target.value })}
                    className="w-10 h-9 rounded border border-slate-200 cursor-pointer"
                  />
                  <input
                    value={settings.accentColor}
                    onChange={(e) => setSettings({ ...settings, accentColor: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Group Tagline</label>
              <input
                value={settings.groupTagline}
                onChange={(e) => setSettings({ ...settings, groupTagline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Group Logo URL or Upload</label>
                <div className="flex gap-2">
                  <input
                    value={settings.groupLogo}
                    onChange={(e) => setSettings({ ...settings, groupLogo: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, (url) => setSettings({ ...settings, groupLogo: url }));
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Cover Banner URL or Upload</label>
                <div className="flex gap-2">
                  <input
                    value={settings.coverImage}
                    onChange={(e) => setSettings({ ...settings, coverImage: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f, (url) => setSettings({ ...settings, coverImage: url }));
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showGroupContacts}
                  onChange={(e) => setSettings({ ...settings, showGroupContacts: e.target.checked })}
                  className="rounded border-slate-300"
                />
                Show Group Head-Office quick contact bar on /connect page
              </label>
              {settings.showGroupContacts && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    value={settings.groupPhone}
                    onChange={(e) => setSettings({ ...settings, groupPhone: e.target.value })}
                    placeholder="Group Phone"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    value={settings.groupEmail}
                    onChange={(e) => setSettings({ ...settings, groupEmail: e.target.value })}
                    placeholder="Group Email"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    value={settings.groupWebsite}
                    onChange={(e) => setSettings({ ...settings, groupWebsite: e.target.value })}
                    placeholder="Group Website URL"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}
            </div>

            <button
              onClick={saveGroupSettings}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Group Settings
            </button>
          </div>

          {/* Master QR Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col items-center text-center space-y-4">
            <h3 className="font-bold text-slate-900">Master Scan QR Code</h3>
            <p className="text-xs text-slate-500">
              Scan karne par sabhi active firms (HiPRO, SnapTech, Freshin Basket...) ek saath open hongi.
            </p>
            <div className="p-3 bg-white rounded-2xl border-2 border-slate-100 shadow-inner">
              <img
                src={`/api/qr-hub/public/qr?url=${encodeURIComponent(masterHubUrl)}&format=png&size=320`}
                alt="Master QR Code"
                className="w-52 h-52 object-contain"
              />
            </div>
            <div className="w-full flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-600">
              <span className="truncate flex-1">{masterHubUrl}</span>
              <button onClick={() => copyText(masterHubUrl)} className="text-blue-600 font-semibold">
                {copiedUrl === masterHubUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 w-full bg-slate-50 rounded-xl p-2.5 border border-slate-200 text-center">
              <div>
                <p className="text-[10px] text-slate-500">Hub Views</p>
                <p className="text-sm font-bold text-slate-900">{settings.groupViewCount || 0}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Hub Shares</p>
                <p className="text-sm font-bold text-emerald-600">{settings.groupShareCount || 0}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-500">Via Share</p>
                <p className="text-sm font-bold text-amber-600">{settings.groupSharedViewCount || 0}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full">
              <a
                href={`/api/qr-hub/public/qr?url=${encodeURIComponent(masterHubUrl)}&format=png&size=1024`}
                download="master-group-qr.png"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" /> PNG (HD)
              </a>
              <a
                href={`/api/qr-hub/public/qr?url=${encodeURIComponent(masterHubUrl)}&format=svg&size=1024`}
                download="master-group-qr.svg"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" /> SVG (Print)
              </a>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FIRMS & MODULAR BUILDER */}
      {activeTab === "firms" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Firms List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Firms ({firms.length})</h2>
              <button
                onClick={() => setShowNewFirmModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Firm
              </button>
            </div>

            <div className="space-y-2">
              {firms.map((firm, idx) => {
                const isSelected = firm.id === selectedFirmId;
                return (
                  <div
                    key={firm.id}
                    onClick={() => setSelectedFirmId(firm.id)}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition ${
                      isSelected
                        ? "bg-blue-50/70 border-blue-500 shadow-sm"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 overflow-hidden"
                          style={{ backgroundColor: firm.accentColor || "#1B365D" }}
                        >
                          {firm.logo ? (
                            <img src={firm.logo} alt={firm.name} className="w-full h-full object-cover" />
                          ) : (
                            firm.name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-sm text-slate-900 truncate">{firm.name}</p>
                            {!firm.isActive && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Hidden</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">/connect/{firm.slug}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => moveFirm(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => moveFirm(idx, 1)}
                          disabled={idx === firms.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{firm.viewCount} views · {firm.shareCount || 0} shares · {firm.sharedViewCount || 0} via share</span>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() =>
                            setQrModalTarget({
                              title: firm.name,
                              url: `${origin}/connect/${firm.slug}`,
                              filename: `${firm.slug}-qr`,
                            })
                          }
                          className="text-slate-600 hover:text-blue-600 font-medium flex items-center gap-0.5"
                          title="Firm QR Code"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/connect/${firm.slug}`}
                          target="_blank"
                          className="text-blue-600 hover:underline font-medium"
                        >
                          View
                        </Link>
                        <button
                          onClick={() => deleteFirm(firm.id, firm.name)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Firm Modular Builder */}
          <div className="lg:col-span-8">
            {selectedFirm ? (
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                {/* Firm Builder Header */}
                <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                  <div>
                    <h3 className="font-bold text-slate-900">{selectedFirm.name}</h3>
                    <p className="text-xs text-slate-500">
                      Jo module add & active karoge sirf wahi public page par dikhega.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const updated = { ...selectedFirm, isActive: !selectedFirm.isActive };
                        updateSelectedFirmLocal({ isActive: updated.isActive });
                        saveFirmCore(updated);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                        selectedFirm.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {selectedFirm.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {selectedFirm.isActive ? "Active" : "Hidden"}
                    </button>
                    <button
                      onClick={() =>
                        setQrModalTarget({
                          title: selectedFirm.name,
                          url: `${origin}/connect/${selectedFirm.slug}`,
                          filename: `${selectedFirm.slug}-qr`,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                    >
                      <QrCode className="w-3.5 h-3.5" /> Firm QR
                    </button>
                    <button
                      onClick={() => saveFirmCore()}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Save Changes
                    </button>
                  </div>
                </div>

                {/* Builder Sub-tabs */}
                <div className="flex overflow-x-auto border-b border-slate-200 px-3 bg-white">
                  {[
                    { id: "identity", label: "Identity & About", icon: Building2 },
                    { id: "contacts", label: `Contacts (${selectedFirm.contacts.length})`, icon: Users },
                    { id: "apps", label: "iOS / Android App", icon: Smartphone },
                    { id: "links", label: `Links (${selectedFirm.links.length})`, icon: Link2 },
                    { id: "reviews", label: "Google Review", icon: Star },
                    { id: "locations", label: `Map & Office (${selectedFirm.locations.length})`, icon: MapPin },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setBuilderTab(tab.id as any)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition ${
                          builderTab === tab.id
                            ? "border-blue-600 text-blue-600"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Builder Body */}
                <div className="p-6 space-y-5">
                  {/* 1. IDENTITY & ABOUT */}
                  {builderTab === "identity" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Firm Name</label>
                          <input
                            value={selectedFirm.name}
                            onChange={(e) => updateSelectedFirmLocal({ name: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">URL Slug (/connect/slug)</label>
                          <input
                            value={selectedFirm.slug}
                            onChange={(e) => updateSelectedFirmLocal({ slug: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Industry / Category Badge</label>
                          <input
                            value={selectedFirm.category}
                            onChange={(e) => updateSelectedFirmLocal({ category: e.target.value })}
                            placeholder="e.g. Infrastructure, Tech, Grocery"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Accent Color</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={selectedFirm.accentColor}
                              onChange={(e) => updateSelectedFirmLocal({ accentColor: e.target.value })}
                              className="w-10 h-9 rounded border border-slate-200 cursor-pointer"
                            />
                            <input
                              value={selectedFirm.accentColor}
                              onChange={(e) => updateSelectedFirmLocal({ accentColor: e.target.value })}
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Short Tagline</label>
                        <input
                          value={selectedFirm.tagline}
                          onChange={(e) => updateSelectedFirmLocal({ tagline: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">About Us (Short Intro)</label>
                        <textarea
                          rows={3}
                          value={selectedFirm.about}
                          onChange={(e) => updateSelectedFirmLocal({ about: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Logo URL or Upload</label>
                          <div className="flex gap-2">
                            <input
                              value={selectedFirm.logo}
                              onChange={(e) => updateSelectedFirmLocal({ logo: e.target.value })}
                              placeholder="https://..."
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            />
                            <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer flex items-center">
                              <Upload className="w-3.5 h-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleImageUpload(f, (url) => updateSelectedFirmLocal({ logo: url }));
                                }}
                              />
                            </label>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Cover Banner URL or Upload</label>
                          <div className="flex gap-2">
                            <input
                              value={selectedFirm.coverImage}
                              onChange={(e) => updateSelectedFirmLocal({ coverImage: e.target.value })}
                              placeholder="https://..."
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                            />
                            <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer flex items-center">
                              <Upload className="w-3.5 h-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleImageUpload(f, (url) => updateSelectedFirmLocal({ coverImage: url }));
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      </div>

                      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={selectedFirm.showSaveContact}
                          onChange={(e) => updateSelectedFirmLocal({ showSaveContact: e.target.checked })}
                        />
                        Show &ldquo;Save Contact (.vcf)&rdquo; button on public page
                      </label>
                    </div>
                  )}

                  {/* 2. CONTACTS (DYNAMIC CATEGORIES) */}
                  {builderTab === "contacts" && (
                    <div className="space-y-5">
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <p className="text-xs font-bold text-slate-700">
                          Add Department / Contact (Support, HR, Sales, Custom...)
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <select
                            value={newContact.category}
                            onChange={(e) => setNewContact({ ...newContact, category: e.target.value })}
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            {CONTACT_CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                            <option value="Custom">+ Custom Category</option>
                          </select>
                          {newContact.category === "Custom" && (
                            <input
                              value={newContact.customCategory}
                              onChange={(e) => setNewContact({ ...newContact, customCategory: e.target.value })}
                              placeholder="Custom category name"
                              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                            />
                          )}
                          <input
                            value={newContact.name}
                            onChange={(e) => setNewContact({ ...newContact, name: e.target.value })}
                            placeholder="Contact Name / Desk (e.g. Support Desk)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newContact.role}
                            onChange={(e) => setNewContact({ ...newContact, role: e.target.value })}
                            placeholder="Role / Subtitle (optional)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newContact.email}
                            onChange={(e) => setNewContact({ ...newContact, email: e.target.value })}
                            placeholder="Email (e.g. support@...)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newContact.phone}
                            onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })}
                            placeholder="Phone (e.g. +91 98...)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newContact.whatsapp}
                            onChange={(e) => setNewContact({ ...newContact, whatsapp: e.target.value })}
                            placeholder="WhatsApp (digits e.g. 9198...)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                        </div>
                        <button
                          onClick={addContact}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Contact Category
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {selectedFirm.contacts.map((c) => (
                          <div
                            key={c.id}
                            className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">
                                  {c.category}
                                </span>
                                <span className="font-semibold text-sm text-slate-900">{c.name || c.category}</span>
                                {c.role && <span className="text-xs text-slate-500">· {c.role}</span>}
                              </div>
                              <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-slate-600">
                                {c.email && <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {c.email}</span>}
                                {c.phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {c.phone}</span>}
                                {c.whatsapp && <span className="inline-flex items-center gap-1"><MessageCircle className="w-3 h-3 text-emerald-600" /> {c.whatsapp}</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleContact(c)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                                  c.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {c.isActive ? "Shown" : "Hidden"}
                              </button>
                              <button onClick={() => deleteContact(c.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {selectedFirm.contacts.length === 0 && (
                          <p className="text-xs text-slate-400 text-center py-6">No contacts added yet.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 3. UNIVERSAL APP (ANDROID + iOS) */}
                  {builderTab === "apps" && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800">
                        <strong>Universal App Section:</strong> Agar Android ya iOS link add karoge to public page pe
                        &quot;Download App&quot; card dikhega (mobile device auto-detect ke saath). Dono khali chhodne par
                        ye section automatically hide rahega.
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">App Display Name</label>
                        <input
                          value={selectedFirm.appName}
                          onChange={(e) => updateSelectedFirmLocal({ appName: e.target.value })}
                          placeholder="e.g. Freshin Basket App"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">Android App URL (Play Store / APK)</label>
                          <input
                            value={selectedFirm.androidAppUrl}
                            onChange={(e) => updateSelectedFirmLocal({ androidAppUrl: e.target.value })}
                            placeholder="https://play.google.com/store/apps/details?id=..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">iOS App URL (Apple App Store)</label>
                          <input
                            value={selectedFirm.iosAppUrl}
                            onChange={(e) => updateSelectedFirmLocal({ iosAppUrl: e.target.value })}
                            placeholder="https://apps.apple.com/app/..."
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>
                      </div>
                      <button
                        onClick={() => saveFirmCore()}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        <Save className="w-3.5 h-3.5" /> Save App Links
                      </button>
                    </div>
                  )}

                  {/* 4. LINKS & SOCIAL MEDIA */}
                  {builderTab === "links" && (
                    <div className="space-y-5">
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <p className="text-xs font-bold text-slate-700">Add Website, Social Media or Custom Link</p>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                          <select
                            value={newLink.platform}
                            onChange={(e) => setNewLink({ ...newLink, platform: e.target.value })}
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            {LINK_PLATFORMS.map((p) => (
                              <option key={p.value} value={p.value}>{p.label}</option>
                            ))}
                          </select>
                          <input
                            value={newLink.label}
                            onChange={(e) => setNewLink({ ...newLink, label: e.target.value })}
                            placeholder="Button Label (e.g. Visit Website)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newLink.url}
                            onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                            placeholder="https://..."
                            className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                        </div>
                        <button
                          onClick={addLink}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Link
                        </button>
                      </div>

                      <div className="space-y-2">
                        {selectedFirm.links.map((l) => (
                          <div
                            key={l.id}
                            className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold uppercase">
                                  {l.platform}
                                </span>
                                <span className="font-semibold text-sm text-slate-900 truncate">{l.label}</span>
                                <span className="text-[11px] text-slate-400">({l.clickCount} clicks)</span>
                              </div>
                              <p className="text-xs text-slate-500 truncate mt-0.5">{l.url}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => toggleLink(l)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                                  l.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {l.isActive ? "Shown" : "Hidden"}
                              </button>
                              <button onClick={() => deleteLink(l.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 5. GOOGLE REVIEW + AUTO-COPY TEMPLATES */}
                  {builderTab === "reviews" && (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Google Review Direct Link (e.g. https://g.page/r/.../review)
                        </label>
                        <input
                          value={selectedFirm.googleReviewUrl}
                          onChange={(e) => updateSelectedFirmLocal({ googleReviewUrl: e.target.value })}
                          placeholder="https://g.page/r/.../review"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-slate-600">
                          Ready-to-Copy Review Templates ({selectedFirm.reviewTemplates.length})
                        </label>
                        <p className="text-xs text-slate-500">
                          Customer jab Google Review button click karega, inme se selected/random review automatically copy ho jayega aur Google Review page open hoga.
                        </p>
                        <div className="flex gap-2">
                          <input
                            value={newReviewText}
                            onChange={(e) => setNewReviewText(e.target.value)}
                            placeholder="Write a sample positive review..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
                          />
                          <button
                            onClick={() => {
                              if (!newReviewText.trim()) return;
                              updateSelectedFirmLocal({
                                reviewTemplates: [...selectedFirm.reviewTemplates, newReviewText.trim()],
                              });
                              setNewReviewText("");
                            }}
                            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                          >
                            Add Template
                          </button>
                        </div>

                        <div className="space-y-2 pt-2">
                          {selectedFirm.reviewTemplates.map((tpl, i) => (
                            <div
                              key={i}
                              className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start justify-between gap-3 text-xs text-slate-800"
                            >
                              <span>&ldquo;{tpl}&rdquo;</span>
                              <button
                                onClick={() =>
                                  updateSelectedFirmLocal({
                                    reviewTemplates: selectedFirm.reviewTemplates.filter((_, idx) => idx !== i),
                                  })
                                }
                                className="text-red-500 hover:text-red-700 shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => saveFirmCore()}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        <Save className="w-3.5 h-3.5" /> Save Review Settings
                      </button>
                    </div>
                  )}

                  {/* 6. LOCATIONS & OFFICE VIEW */}
                  {builderTab === "locations" && (
                    <div className="space-y-5">
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <p className="text-xs font-bold text-slate-700">Add Office / Store Location & Office View Photos</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <input
                            value={newLocation.label}
                            onChange={(e) => setNewLocation({ ...newLocation, label: e.target.value })}
                            placeholder="Location Label (e.g. Head Office)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newLocation.timings}
                            onChange={(e) => setNewLocation({ ...newLocation, timings: e.target.value })}
                            placeholder="Timings (e.g. Mon-Sat 9:30 AM - 6:30 PM)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={newLocation.address}
                          onChange={(e) => setNewLocation({ ...newLocation, address: e.target.value })}
                          placeholder="Full Address..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <input
                            value={newLocation.mapUrl}
                            onChange={(e) => setNewLocation({ ...newLocation, mapUrl: e.target.value })}
                            placeholder="Google Maps Link (https://maps.google.com/...)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                          <input
                            value={newLocation.mapEmbedUrl}
                            onChange={(e) => setNewLocation({ ...newLocation, mapEmbedUrl: e.target.value })}
                            placeholder="Google Maps Embed src URL (optional)"
                            className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-600">Office View Photos</span>
                            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium cursor-pointer hover:bg-slate-100">
                              <ImageIcon className="w-3.5 h-3.5" /> Upload Office Photo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f)
                                    handleImageUpload(f, (url) =>
                                      setNewLocation((prev) => ({
                                        ...prev,
                                        officeImages: [...prev.officeImages, url],
                                      }))
                                    );
                                }}
                              />
                            </label>
                          </div>
                          {newLocation.officeImages.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {newLocation.officeImages.map((img, i) => (
                                <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200">
                                  <img src={img} alt="" className="w-full h-full object-cover" />
                                  <button
                                    onClick={() =>
                                      setNewLocation((prev) => ({
                                        ...prev,
                                        officeImages: prev.officeImages.filter((_, idx) => idx !== i),
                                      }))
                                    }
                                    className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={addLocation}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Location
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {selectedFirm.locations.map((loc) => (
                          <div key={loc.id} className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <p className="font-semibold text-sm text-slate-900">{loc.label}</p>
                              <p className="text-xs text-slate-600">{loc.address}</p>
                              {loc.timings && <p className="text-xs text-slate-500">{loc.timings}</p>}
                              {Array.isArray(loc.officeImages) && loc.officeImages.length > 0 && (
                                <div className="flex gap-1.5 pt-1.5">
                                  {loc.officeImages.map((img, i) => (
                                    <img key={i} src={img} alt="" className="w-12 h-12 rounded-lg object-cover border border-slate-200" />
                                  ))}
                                </div>
                              )}
                            </div>
                            <button onClick={() => deleteLocation(loc.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
                Select or add a firm to start customizing.
              </div>
            )}
          </div>
        </div>
      )}

      {/* NEW FIRM MODAL */}
      {showNewFirmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Add New Firm</h3>
              <button onClick={() => setShowNewFirmModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Firm Name *</label>
                <input
                  value={newFirmName}
                  onChange={(e) => setNewFirmName(e.target.value)}
                  placeholder="e.g. Hind Building Solutions"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                <input
                  value={newFirmCategory}
                  onChange={(e) => setNewFirmCategory(e.target.value)}
                  placeholder="e.g. Construction / Tech / Retail"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Short Tagline</label>
                <input
                  value={newFirmTagline}
                  onChange={(e) => setNewFirmTagline(e.target.value)}
                  placeholder="One-line description"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowNewFirmModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={createFirm}
                disabled={saving || !newFirmName.trim()}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                Create Firm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR CODE MODAL */}
      {qrModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 space-y-4 text-center shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 min-w-0 truncate">{qrModalTarget.title} QR</h3>
              <button onClick={() => setQrModalTarget(null)} aria-label="Close QR modal" className="text-slate-400 hover:text-slate-600 shrink-0 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-2xl inline-block">
              <img
                src={`/api/qr-hub/public/qr?url=${encodeURIComponent(qrModalTarget.url)}&format=png&size=320`}
                alt={qrModalTarget.title}
                className="w-52 h-52 object-contain"
              />
            </div>
            <p className="text-xs text-slate-500 break-all">{qrModalTarget.url}</p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`/api/qr-hub/public/qr?url=${encodeURIComponent(qrModalTarget.url)}&format=png&size=1024`}
                download={`${qrModalTarget.filename}.png`}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> PNG (HD)
              </a>
              <a
                href={`/api/qr-hub/public/qr?url=${encodeURIComponent(qrModalTarget.url)}&format=svg&size=1024`}
                download={`${qrModalTarget.filename}.svg`}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> SVG (Print)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
