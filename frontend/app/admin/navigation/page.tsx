"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Save,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  ExternalLink,
  RotateCcw,
  Monitor,
  Smartphone,
  Compass,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import ImageUpload from "@/components/admin/ImageUpload";
import Navbar from "@/components/Navbar";
import {
  DEFAULT_NAV_LINKS,
  isExternalHref,
  parseAndNormalizeNavConfig,
  serializeNavConfigForSave,
  type NavLinkItem,
} from "@/lib/navigationConfig";

export default function AdminNavigation() {
  const [navConfig, setNavConfig] = useState<NavLinkItem[]>(() =>
    JSON.parse(JSON.stringify(DEFAULT_NAV_LINKS))
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    serializeNavConfigForSave(DEFAULT_NAV_LINKS)
  );
  const [services, setServices] = useState<any[]>([]);
  const [pageContent, setPageContent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" } | null>(
    null
  );
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const urlInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  useEffect(() => {
    Promise.all([
      fetch("/api/settings", { credentials: "include" })
        .then((res) => res.json())
        .catch(() => ({})),
      fetch("/api/services")
        .then((res) => res.json())
        .catch(() => ({})),
    ])
      .then(([settingsRes, servicesRes]) => {
        if (settingsRes?.success && settingsRes?.data) {
          const normalized = parseAndNormalizeNavConfig(
            settingsRes.data.navigationConfig || null
          );
          setNavConfig(normalized);
          setSavedSnapshot(serializeNavConfigForSave(normalized));
          if (settingsRes.data.pageContent) {
            setPageContent(settingsRes.data.pageContent);
          }
        }
        if (servicesRes?.success && Array.isArray(servicesRes.data)) {
          setServices(servicesRes.data);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const currentSerialized = useMemo(
    () => serializeNavConfigForSave(navConfig),
    [navConfig]
  );
  const hasUnsavedChanges = currentSerialized !== savedSnapshot;
  const visibleCount = useMemo(
    () => navConfig.filter((l) => l.visible !== false).length,
    [navConfig]
  );

  const showToast = (text: string, type: "success" | "error") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleSave = async () => {
    setSaving(true);
    setToast(null);
    const payloadString = serializeNavConfigForSave(navConfig);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ navigationConfig: payloadString }),
      });
      const data = await res.json();
      if (data.success) {
        const normalizedSaved = parseAndNormalizeNavConfig(payloadString);
        setNavConfig(normalizedSaved);
        setSavedSnapshot(serializeNavConfigForSave(normalizedSaved));
        try {
          await fetch("/api/revalidate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              tag: "settings",
              paths: ["/", "/about", "/services", "/projects", "/blogs", "/careers"],
            }),
          });
        } catch {
          /* silent revalidation fallback */
        }
        showToast(
          "Navigation saved and live header cache revalidated!",
          "success"
        );
      } else {
        showToast(data.error || "Error saving navigation settings.", "error");
      }
    } catch {
      showToast("Network error while saving navigation.", "error");
    }
    setSaving(false);
  };

  const handleResetDefaults = () => {
    const freshDefaults: NavLinkItem[] = JSON.parse(JSON.stringify(DEFAULT_NAV_LINKS));
    setNavConfig(freshDefaults);
    setSelectedIndex(null);
    showToast(
      "Loaded default navigation links (click Save Navigation to apply live).",
      "success"
    );
  };

  const handlePreviewSelect = (builderIndex: number) => {
    setSelectedIndex(builderIndex);
    const cardEl = cardRefs.current[builderIndex];
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setTimeout(() => {
      urlInputRefs.current[builderIndex]?.focus();
    }, 320);
  };

  const addTopLevelLink = () => {
    const newIndex = navConfig.length;
    setNavConfig((prev) => [
      ...prev,
      {
        href: "/",
        label: "New Link",
        isMegaMenu: false,
        isExternal: false,
        visible: true,
      },
    ]);
    setSelectedIndex(newIndex);
    setTimeout(() => {
      cardRefs.current[newIndex]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      urlInputRefs.current[newIndex]?.focus();
    }, 80);
  };

  const removeTopLevelLink = (index: number) => {
    setNavConfig((prev) => prev.filter((_, idx) => idx !== index));
    setSelectedIndex((prev) =>
      prev === index ? null : prev !== null && prev > index ? prev - 1 : prev
    );
  };

  const moveTopLevelLink = (index: number, direction: "up" | "down") => {
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= navConfig.length) return;
    setNavConfig((prev) => {
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[target];
      updated[target] = temp;
      return updated;
    });
    setSelectedIndex(target);
  };

  const updateTopLevelLink = (index: number, field: string, value: any) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const current = { ...updated[index], [field]: value };
      if (field === "href" && typeof value === "string") {
        const trimmed = value.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
          current.isExternal = true;
        } else if (trimmed.startsWith("/") || trimmed.startsWith("#")) {
          current.isExternal = false;
        }
      }
      updated[index] = current;
      return updated;
    });
  };

  // Mega Menu Handlers
  const addCategory = (linkIndex: number) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = Array.isArray(item.megaMenuCategories)
        ? [...item.megaMenuCategories]
        : [];
      cats.push({ title: "New Category", links: [] });
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  const removeCategory = (linkIndex: number, catIndex: number) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = [...(item.megaMenuCategories || [])];
      cats.splice(catIndex, 1);
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  const updateCategoryTitle = (
    linkIndex: number,
    catIndex: number,
    title: string
  ) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = [...(item.megaMenuCategories || [])];
      cats[catIndex] = { ...cats[catIndex], title };
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  const addSubLink = (linkIndex: number, catIndex: number) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = [...(item.megaMenuCategories || [])];
      const cat = {
        ...cats[catIndex],
        links: [...(cats[catIndex].links || []), { href: "/", label: "Sub Link" }],
      };
      cats[catIndex] = cat;
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  const removeSubLink = (linkIndex: number, catIndex: number, subIndex: number) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = [...(item.megaMenuCategories || [])];
      const links = [...(cats[catIndex].links || [])];
      links.splice(subIndex, 1);
      cats[catIndex] = { ...cats[catIndex], links };
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  const updateSubLink = (
    linkIndex: number,
    catIndex: number,
    subIndex: number,
    field: "label" | "href",
    value: string
  ) => {
    setNavConfig((prev) => {
      const updated = [...prev];
      const item = { ...updated[linkIndex] };
      const cats = [...(item.megaMenuCategories || [])];
      const links = [...(cats[catIndex].links || [])];
      links[subIndex] = { ...links[subIndex], [field]: value };
      cats[catIndex] = { ...cats[catIndex], links };
      item.megaMenuCategories = cats;
      updated[linkIndex] = item;
      return updated;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 text-sm font-medium gap-2.5">
        <Loader2 className="w-5 h-5 animate-spin text-construction-navy" />
        <span>Loading dynamic navigation configuration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto pb-12 overflow-x-hidden">
      {/* Header Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Navigation Menu Builder
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  {visibleCount} Visible / {navConfig.length} Total
                </span>
                {hasUnsavedChanges && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    Unsaved Changes
                  </span>
                )}
              </div>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                Dynamically manage all header links (including Vendor Panel URL), order, visibility, external tabs &amp; mega menus.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={addTopLevelLink}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Link</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-[40px] inline-flex items-center justify-center gap-2 bg-construction-navy hover:bg-blue-900 text-white px-5 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Save className="w-4 h-4 shrink-0" />
              )}
              <span>{saving ? "Saving..." : "Save Navigation"}</span>
            </button>
          </div>
        </div>

        {toast && (
          <div
            className={`mt-4 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
              toast.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{toast.text}</span>
          </div>
        )}
      </div>

      {/* Live Preview Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs">
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest font-bold text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Preview
            </span>
            <span className="text-xs text-slate-500 truncate">
              Click any nav link in preview (e.g. Vendor Panel) to edit it directly below
            </span>
          </div>

          <div className="inline-flex items-center self-start sm:self-auto bg-slate-100 p-1 rounded-xl border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => setPreviewViewport("desktop")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                previewViewport === "desktop"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport("mobile")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                previewViewport === "mobile"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-100/80 p-3 sm:p-5 rounded-b-2xl">
          {previewViewport === "desktop" ? (
            <div className="overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
              <div className="min-w-[820px] lg:min-w-0 rounded-xl border border-slate-200/90 bg-slate-50 p-2 sm:p-3 shadow-inner">
                <div className="flex items-center justify-between px-2 pb-2 text-[11px] text-slate-400 font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
                    <span className="ml-2 text-slate-500 truncate">
                      https://www.hindustanprojects.in
                    </span>
                  </div>
                  {selectedIndex !== null && navConfig[selectedIndex] && (
                    <span className="text-[11px] font-sans font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                      Editing: {navConfig[selectedIndex].label || "Link"}
                    </span>
                  )}
                </div>
                <Navbar
                  navConfigString={currentSerialized}
                  previewMode={true}
                  previewViewport="desktop"
                  selectedPreviewIndex={selectedIndex}
                  onPreviewSelectItem={(idx) => handlePreviewSelect(idx)}
                  services={services}
                  pageContent={pageContent}
                />
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[390px] mx-auto rounded-2xl border-2 border-slate-800/85 bg-white shadow-lg p-2.5">
              <div className="flex items-center justify-between px-2 pb-2 text-[10px] font-mono text-slate-400">
                <span>Mobile Header Preview (390px)</span>
                <span>Tap menu icon</span>
              </div>
              <Navbar
                navConfigString={currentSerialized}
                previewMode={true}
                previewViewport="mobile"
                selectedPreviewIndex={selectedIndex}
                onPreviewSelectItem={(idx) => handlePreviewSelect(idx)}
                services={services}
                pageContent={pageContent}
              />
            </div>
          )}

          <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 px-1">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Right-side primary button (<strong>Get a Quote</strong>) is edited from CTA Management.
              </span>
            </span>
            <Link
              href="/admin/cta-management"
              className="font-semibold text-construction-navy hover:text-construction-red inline-flex items-center gap-1 shrink-0"
            >
              <span>Manage Primary CTA</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* Links Editor List */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Header Menu Items ({navConfig.length})
            </h2>
            <p className="text-xs text-slate-500">
              Changes appear immediately in the Live Preview above. Click Save Navigation to push changes live.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {navConfig.map((link, i) => {
            const isSelected = selectedIndex === i;
            const isHidden = link.visible === false;
            const isVendorLike =
              /vendor|empanel/i.test(link.label || "") ||
              /vendor|empanel/i.test(link.href || "");

            return (
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                onClick={() => setSelectedIndex(i)}
                className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                  isSelected
                    ? "bg-blue-50/40 border-blue-400 ring-2 ring-blue-500/20"
                    : isHidden
                    ? "bg-slate-50/60 border-slate-200 opacity-75"
                    : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                }`}
              >
                {/* Card Top Header: Order, Status Badges & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-slate-200/80">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center justify-center px-2.5 h-7 rounded-lg bg-slate-900 text-white text-xs font-mono font-bold">
                      #{i + 1}
                    </span>

                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveTopLevelLink(i, "up");
                        }}
                        aria-label={`Move ${link.label} up`}
                        className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={i === navConfig.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveTopLevelLink(i, "down");
                        }}
                        aria-label={`Move ${link.label} down`}
                        className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="font-bold text-sm text-slate-900 truncate max-w-[180px] sm:max-w-none">
                      {link.label || "Untitled Link"}
                    </span>

                    {(link.isExternal || isExternalHref(link.href || "")) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                        <ExternalLink className="w-2.5 h-2.5" />
                        External
                      </span>
                    )}

                    {link.isMegaMenu && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Mega Menu
                      </span>
                    )}

                    {isVendorLike && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Vendor Link
                      </span>
                    )}

                    {isHidden && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-200 text-slate-600">
                        Hidden
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTopLevelLink(i, "visible", isHidden);
                      }}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isHidden
                          ? "bg-white border-slate-200 text-slate-500 hover:text-slate-800"
                          : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {isHidden ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hidden</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Visible</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTopLevelLink(i);
                      }}
                      aria-label={`Remove ${link.label || "link"}`}
                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Primary Inputs Row */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
                  <div className="md:col-span-4 min-w-0">
                    <label className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1.5 block">
                      Label
                    </label>
                    <input
                      value={link.label}
                      onChange={(e) =>
                        updateTopLevelLink(i, "label", e.target.value)
                      }
                      placeholder="e.g. Vendor Panel"
                      className="w-full min-h-[44px] sm:min-h-[40px] bg-white border border-slate-200 rounded-xl text-slate-900 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-construction-navy"
                    />
                  </div>

                  <div className="md:col-span-5 min-w-0">
                    <label className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1.5 block">
                      URL Route / External URL
                    </label>
                    <input
                      ref={(el) => {
                        urlInputRefs.current[i] = el;
                      }}
                      value={link.href}
                      onChange={(e) =>
                        updateTopLevelLink(i, "href", e.target.value)
                      }
                      placeholder="e.g. /about or https://vendor.hindustanprojects.in/"
                      className="w-full min-h-[44px] sm:min-h-[40px] bg-white border border-slate-200 rounded-xl text-slate-900 px-3 py-2 text-base sm:text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-construction-navy"
                    />
                  </div>

                  <div className="md:col-span-3 flex flex-wrap md:flex-col gap-3 md:gap-2 md:pt-6">
                    <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(link.isExternal)}
                        onChange={(e) =>
                          updateTopLevelLink(i, "isExternal", e.target.checked)
                        }
                        className="w-4 h-4 rounded text-construction-navy focus:ring-construction-navy border-slate-300"
                      />
                      <span>Open in New Tab</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(link.isMegaMenu)}
                        onChange={(e) =>
                          updateTopLevelLink(i, "isMegaMenu", e.target.checked)
                        }
                        className="w-4 h-4 rounded text-construction-navy focus:ring-construction-navy border-slate-300"
                      />
                      <span>Is Mega Menu?</span>
                    </label>
                  </div>
                </div>

                {/* Mega Menu Editor */}
                {link.isMegaMenu && (
                  <div className="mt-5 pt-5 border-t border-slate-200 space-y-5">
                    {link.href === "/services" && (
                      <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 px-3.5 py-2.5 text-xs text-indigo-800">
                        Note: Services &amp; Portals columns auto-sync dynamically with your active Civil Services &amp; HQ Group Portals. Use the fields below to customize the right-hand showcase banner.
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1.5 block">
                          Mega Menu Title (Right Side)
                        </label>
                        <input
                          value={link.megaMenuTitle || ""}
                          onChange={(e) =>
                            updateTopLevelLink(i, "megaMenuTitle", e.target.value)
                          }
                          className="w-full min-h-[42px] sm:min-h-[38px] bg-white border border-slate-200 rounded-xl text-slate-900 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1.5 block">
                          Mega Menu Subtitle / Description
                        </label>
                        <input
                          value={link.megaMenuSubtitle || ""}
                          onChange={(e) =>
                            updateTopLevelLink(
                              i,
                              "megaMenuSubtitle",
                              e.target.value
                            )
                          }
                          className="w-full min-h-[42px] sm:min-h-[38px] bg-white border border-slate-200 rounded-xl text-slate-900 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                      <div className="md:col-span-2 space-y-2">
                        <label className="text-[11px] uppercase tracking-wider font-bold text-slate-500 mb-1 block">
                          Featured Banner Image (Right-Side Mega Menu)
                        </label>
                        <ImageUpload
                          value={link.megaMenuImage || ""}
                          onChange={(url) =>
                            updateTopLevelLink(i, "megaMenuImage", url)
                          }
                        />
                        <input
                          value={link.megaMenuImage || ""}
                          onChange={(e) =>
                            updateTopLevelLink(i, "megaMenuImage", e.target.value)
                          }
                          placeholder="Or paste direct image URL (https://...)"
                          className="w-full min-h-[42px] sm:min-h-[38px] bg-white border border-slate-200 rounded-xl text-slate-900 px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 mt-2"
                        />
                      </div>
                    </div>

                    {/* Categories */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-sm text-slate-900">
                          Custom Mega Menu Categories
                        </h4>
                        <button
                          type="button"
                          onClick={() => addCategory(i)}
                          className="text-xs sm:text-sm font-semibold text-construction-navy hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" /> Add Category
                        </button>
                      </div>

                      <div className="grid lg:grid-cols-2 gap-4">
                        {link.megaMenuCategories?.map((cat, cIdx) => (
                          <div
                            key={cIdx}
                            className="bg-white border border-slate-200 rounded-xl p-4 relative"
                          >
                            <button
                              type="button"
                              onClick={() => removeCategory(i, cIdx)}
                              aria-label="Remove category"
                              className="absolute top-3 right-3 text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>

                            <input
                              value={cat.title}
                              onChange={(e) =>
                                updateCategoryTitle(i, cIdx, e.target.value)
                              }
                              className="w-full font-bold text-slate-900 pr-8 mb-3 border-b border-slate-100 hover:border-slate-300 focus:border-construction-navy focus:outline-none bg-transparent pb-1"
                              placeholder="Category Title"
                            />

                            <div className="space-y-2">
                              {cat.links?.map((subLink, sIdx) => (
                                <div
                                  key={sIdx}
                                  className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1fr_auto] items-center gap-2 p-2 sm:p-0 rounded-lg sm:rounded-none bg-slate-50/70 sm:bg-transparent"
                                >
                                  <GripVertical className="hidden sm:block w-4 h-4 text-slate-300 shrink-0" />
                                  <input
                                    value={subLink.label}
                                    onChange={(e) =>
                                      updateSubLink(
                                        i,
                                        cIdx,
                                        sIdx,
                                        "label",
                                        e.target.value
                                      )
                                    }
                                    placeholder="Label"
                                    className="w-full min-w-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm sm:text-xs focus:outline-none focus:ring-1 focus:ring-construction-navy"
                                  />
                                  <input
                                    value={subLink.href}
                                    onChange={(e) =>
                                      updateSubLink(
                                        i,
                                        cIdx,
                                        sIdx,
                                        "href",
                                        e.target.value
                                      )
                                    }
                                    placeholder="URL"
                                    className="w-full min-w-0 bg-white sm:bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm sm:text-xs font-mono focus:outline-none focus:ring-1 focus:ring-construction-navy"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => removeSubLink(i, cIdx, sIdx)}
                                    aria-label="Remove sublink"
                                    className="text-slate-400 hover:text-rose-600 p-1 justify-self-end cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => addSubLink(i, cIdx)}
                              className="text-xs font-bold text-slate-500 hover:text-construction-navy inline-flex items-center gap-1 mt-3 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Add Link
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={addTopLevelLink}
            className="w-full rounded-2xl border-2 border-dashed border-slate-300 hover:border-construction-navy hover:text-construction-navy hover:bg-blue-50/30 text-slate-500 font-bold py-5 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            <span>Add Top-Level Navigation Link</span>
          </button>
        </div>
      </div>
    </div>
  );
}
