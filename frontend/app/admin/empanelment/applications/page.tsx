"use client";

import React, { useEffect, useState, useTransition, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Inbox,
  Search,
  RefreshCw,
  Eye,
  AlertCircle,
  Copy,
  Check,
  CreditCard,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import EmpanelmentAdminPageHeader from "@/components/admin/empanelment/EmpanelmentAdminPageHeader";
import ApplicationReviewDrawer, {
  VendorApplicationDetail,
} from "@/components/admin/empanelment/ApplicationReviewDrawer";
import SmartCardPreviewModal from "@/components/admin/empanelment/SmartCardPreviewModal";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";

function ApplicationsPipelineContent() {
  const [applications, setApplications] = useState<VendorApplicationDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const searchParams = useSearchParams();
  const qStatus = searchParams?.get("status") || "ALL";

  // Filters
  const [statusFilter, setStatusFilter] = useState(qStatus);
  const [tierFilter, setTierFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [entityTypeFilter, setEntityTypeFilter] = useState("ALL");
  const [availableCategories, setAvailableCategories] = useState<string[]>([
    "Civil Construction",
    "Electrical & MEP",
    "Plumbing & Sanitation",
    "Fabrication & PEB",
    "Flooring & Finishing",
    "Material Supply",
  ]);
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vendorTypeOptions, setVendorTypeOptions] = useState<
    Array<{ value: string; en: string }>
  >([
    { value: "SUPPLIER", en: "Material / Equipment Supplier" },
    { value: "INDIVIDUAL_WORKER", en: "Individual / Only Worker" },
    { value: "RUN_SMALL_TEAM", en: "Contractor with Team" },
    { value: "OWN_BUSINESS", en: "Business / Firm" },
  ]);

  useEffect(() => {
    async function loadDynamicCategories() {
      try {
        let res = await fetch("/api/empanelment/admin/categories", {
          cache: "no-store",
          credentials: "include",
        });
        if (!res.ok) {
          res = await fetch("/api/empanelment/categories", { cache: "no-store" });
        }
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json.categories)
            ? json.categories
            : Array.isArray(json.data)
            ? json.data
            : [];
          if (list.length > 0) {
            const names = list
              .filter((c: any) => c.isActive !== false)
              .map((c: any) => c.name)
              .filter(Boolean);
            if (names.length > 0) {
              setAvailableCategories(names);
            }
          }
        }
        let cfgRes = await fetch("/api/empanelment/admin/form-config", {
          cache: "no-store",
          credentials: "include",
        }).catch(() => null);
        if (!cfgRes || !cfgRes.ok) {
          cfgRes = await fetch("/api/empanelment/form-config", { cache: "no-store" }).catch(() => null);
        }
        if (cfgRes && cfgRes.ok) {
          const cfgJson = await cfgRes.json();
          if (cfgJson.success && Array.isArray(cfgJson.config?.vendorTypes)) {
            setVendorTypeOptions(
              cfgJson.config.vendorTypes.map((vt: any) => ({ value: vt.value, en: vt.en || vt.value }))
            );
          }
        }
      } catch (_e) {}
    }
    loadDynamicCategories();
  }, []);

  useEffect(() => {
    if (qStatus && qStatus !== statusFilter) {
      setStatusFilter(qStatus);
    }
  }, [qStatus]);

  // Modals & Drawers
  const [selectedApplication, setSelectedApplication] = useState<VendorApplicationDetail | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [smartCardVendor, setSmartCardVendor] = useState<any>(null);
  const [isSmartCardOpen, setIsSmartCardOpen] = useState(false);
  const [deletingApp, setDeletingApp] = useState<VendorApplicationDetail | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const fetchApplications = async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.append("status", statusFilter);
      if (tierFilter !== "ALL") params.append("tier", tierFilter);
      if (categoryFilter !== "ALL") params.append("category", categoryFilter);
      if (entityTypeFilter !== "ALL") params.append("entityType", entityTypeFilter);
      if (search.trim()) params.append("search", search.trim());

      const res = await fetch(`/api/empanelment/admin/applications?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });

      if (res.status === 401 || (res.redirected && res.url.includes("admin-login"))) {
        window.location.href = "/admin-login";
        return;
      }

      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("application/json")) {
        throw new Error("Unable to load applications (Session expired or server error)");
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to fetch applications");
      }

      setApplications(json.applications || []);
    } catch (err: any) {
      setError(err.message || "Failed to load applications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, tierFilter, categoryFilter, entityTypeFilter]);

  const handleCopy = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenReview = (app: VendorApplicationDetail) => {
    setSelectedApplication(app);
    setIsDrawerOpen(true);
  };

  const handleOpenSmartCard = (app: VendorApplicationDetail, e: React.MouseEvent) => {
    e.stopPropagation();
    setSmartCardVendor(app);
    setIsSmartCardOpen(true);
  };

  const handleStatusUpdated = (updated: VendorApplicationDetail) => {
    if (updated.status === "DELETED") {
      setApplications((prev) => prev.filter((a) => a.id !== updated.id));
      setSelectedApplication(null);
      return;
    }
    setApplications((prev) =>
      prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a))
    );
  };

  const handleQuickDelete = (app: VendorApplicationDetail, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingApp(app);
    setDeleteError("");
  };

  const handleConfirmDelete = async () => {
    if (!deletingApp) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(`/api/empanelment/admin/applications/${deletingApp.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (json.success) {
        setApplications((prev) => prev.filter((a) => a.id !== deletingApp.id));
        setDeletingApp(null);
      } else {
        setDeleteError(json.error || "Failed to delete application lead");
      }
    } catch (_err) {
      setDeleteError("Network error while deleting application");
    } finally {
      setIsDeleting(false);
    }
  };

  const statusTabs = [
    { label: "All Pipeline", value: "ALL" },
    { label: "OTP Leads (Draft)", value: "DRAFT" },
    { label: "Pending Review", value: "PENDING" },
    { label: "Submitted", value: "SUBMITTED" },
    { label: "Under Review", value: "UNDER_REVIEW" },
    { label: "Docs Pending", value: "DOCS_REQUESTED" },
    { label: "Approved", value: "APPROVED" },
    { label: "Suspended", value: "SUSPENDED" },
    { label: "Rejected", value: "REJECTED" },
  ];

  const getInitials = (name?: string) => {
    if (!name) return "VN";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  return (
    <div className="space-y-5">
      {/* Apple-Style Page Header */}
      <EmpanelmentAdminPageHeader
        breadcrumbs={[{ label: "Applications Pipeline" }]}
        title="Contractor KYC Pipeline"
        description="Verify business credentials, past work portfolios, assign CPWD capacity tiers, and dispatch portal onboarding."
        badge={`${applications.length} Records`}
      >
        <button
          onClick={fetchApplications}
          disabled={loading}
          className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200/80 transition-all shadow-xs disabled:opacity-50"
          title="Refresh Applications"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </EmpanelmentAdminPageHeader>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Controls Bento */}
      <div className="bg-white/75 backdrop-blur-xl rounded-2xl border border-slate-200/60 p-3 shadow-xs space-y-2.5">
        {/* Status Segmented Control */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none text-xs">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab.value
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Select Row */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1 border-t border-slate-100">
          <div className="sm:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by company, owner, GSTIN, PAN, tracking ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchApplications()}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 hover:bg-white focus:bg-white rounded-xl border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/20 transition-all"
            />
          </div>

          {/* Tier Filter */}
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="bg-slate-50 hover:bg-white rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
          >
            <option value="ALL">All Tiers (A, B, C, D)</option>
            <option value="CLASS_A">Class A (&gt; ₹2 Cr)</option>
            <option value="CLASS_B">Class B (₹50L – ₹2 Cr)</option>
            <option value="CLASS_C">Class C (₹10L – ₹50L)</option>
            <option value="CLASS_D">Class D (&lt; ₹10L)</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-50 hover:bg-white rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
          >
            <option value="ALL">All Trade Categories</option>
            <option value="UNASSIGNED">Unassigned / Other (Custom)</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Vendor / Entity Type Filter */}
          <select
            value={entityTypeFilter}
            onChange={(e) => setEntityTypeFilter(e.target.value)}
            className="bg-slate-50 hover:bg-white rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
          >
            <option value="ALL">All Vendor Types</option>
            {vendorTypeOptions.map((vt) => (
              <option key={vt.value} value={vt.value}>
                {vt.en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Applications Table */}
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-slate-200/60 shadow-[0_2px_16px_rgba(15,23,42,0.02)] overflow-hidden">
        {loading ? (
          <div className="p-14 text-center text-xs text-slate-500 space-y-2">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-amber-600" />
            <p className="font-semibold text-slate-700">Loading applications pipeline...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="p-14 text-center text-xs text-slate-500 space-y-2">
            <Inbox className="w-9 h-9 mx-auto text-slate-300" />
            <p className="font-bold text-slate-700">No applications matching your filters</p>
            <p className="text-[11px] text-slate-400">Try adjusting your search terms or clearing status filters.</p>
          </div>
        ) : (
          <>
          {/* Mobile App Cards */}
          <div className="md:hidden divide-y divide-slate-100">
            {applications.map((app) => (
              <div
                key={app.id}
                onClick={() => handleOpenReview(app)}
                className="p-4 space-y-2.5 text-xs bg-white cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-black text-slate-900 text-sm truncate">{app.companyName || app.contactName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{app.contactName} · {app.phone}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] shrink-0">
                    {app.status.replace(/_/g, " ")}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">{app.category || app.primaryRole || "Unassigned"}</span>
                  <span className="font-mono text-slate-500">{app.trackingId}</span>
                </div>
                <div className="flex items-center gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                  {app.phone && (
                    <a href={`tel:${app.phone}`} className="h-8 px-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold inline-flex items-center gap-1">
                      Call
                    </a>
                  )}
                  {app.status === "APPROVED" && (
                    <button type="button" onClick={(e) => handleOpenSmartCard(app, e)} className="h-8 px-3 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold inline-flex items-center gap-1 cursor-pointer">
                      <CreditCard className="w-3.5 h-3.5" /> Card
                    </button>
                  )}
                  <button type="button" onClick={() => handleOpenReview(app)} className="h-8 px-3 rounded-xl bg-slate-100 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Eye className="w-3.5 h-3.5" /> Review
                  </button>
                  <button type="button" onClick={(e) => handleQuickDelete(app, e)} className="h-8 w-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 inline-flex items-center justify-center cursor-pointer ml-auto" title="Delete">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/40 border-b border-slate-200/60 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <tr>
                  <th className="px-4 py-3 font-semibold">Vendor & Enterprise</th>
                  <th className="px-3.5 py-3 font-semibold">Category</th>
                  <th className="px-3.5 py-3 font-semibold">Tracking ID</th>
                  <th className="px-3.5 py-3 font-semibold">Location</th>
                  <th className="px-3.5 py-3 font-semibold">Capacity Tier</th>
                  <th className="px-3.5 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr
                    key={app.id}
                    className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                    onClick={() => handleOpenReview(app)}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200/80 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {getInitials(app.companyName || app.contactName)}
                        </div>
                        <div className="min-w-0">
                          {(() => {
                            const hasDistinct = Boolean(
                              app.companyName &&
                              app.contactName &&
                              app.companyName.trim().toLowerCase() !== app.contactName.trim().toLowerCase() &&
                              app.companyName.trim().toUpperCase() !== "NOT_PROVIDED" &&
                              app.companyName.trim().toUpperCase() !== "N/A"
                            );
                            return (
                              <>
                                <p className="font-semibold text-slate-900 group-hover:text-amber-800 transition-colors truncate text-xs flex items-center gap-1.5">
                                  <span className="truncate">
                                    {hasDistinct ? app.companyName : (app.contactName || app.companyName)}
                                  </span>
                                  {(app as any).entityType === "SUPPLIER" && (
                                    <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold uppercase tracking-wide">
                                      Supplier
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400 font-medium truncate flex items-center gap-1.5 mt-0.5">
                                  <span>
                                    {hasDistinct
                                      ? app.contactName
                                      : (app as any).entityType === "SUPPLIER"
                                      ? ((app as any).supplierType || "Material Supplier")
                                      : "Individual Contractor"}
                                  </span>
                                  {hasDistinct && (app as any).entityType === "SUPPLIER" && (app as any).supplierType && (
                                    <span className="text-indigo-600 font-semibold truncate">
                                      • {(app as any).supplierType}
                                    </span>
                                  )}
                                  <span>•</span>
                                  <span>{app.phone}</span>
                                  {app.phoneVerified && (
                                    <span className="text-[9.5px] font-mono font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                      OTP ✓
                                    </span>
                                  )}
                                  {app.gstin && (
                                    <span className="text-[9.5px] font-mono font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                                      GSTIN ✓
                                    </span>
                                  )}
                                </p>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </td>

                    <td className="px-3.5 py-3.5">
                      {app.category ? (
                        <span className="font-medium text-slate-700 block truncate">
                          {app.category}
                        </span>
                      ) : app.primaryRole ? (
                        <div className="min-w-0">
                          <span className="text-amber-700 font-semibold block truncate text-xs">
                            {app.primaryRole}
                          </span>
                          <span className="inline-flex items-center px-1.5 py-0.5 mt-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold">
                            Other (Assign Category)
                          </span>
                        </div>
                      ) : (
                        <span className="italic text-slate-400 font-normal text-[11px] block">
                          Unassigned
                        </span>
                      )}
                    </td>

                    <td className="px-3.5 py-3.5 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10.5px]">
                          {app.trackingId}
                        </span>
                        <button
                          onClick={(e) => handleCopy(app.trackingId, e)}
                          title="Copy Tracking ID"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition-colors"
                        >
                          {copiedId === app.trackingId ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="px-3.5 py-3.5 text-slate-500 text-[11px] whitespace-nowrap">
                      {app.city || "—"}{app.state ? `, ${app.state}` : ""}
                    </td>

                    <td className="px-3.5 py-3.5 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {app.tier.replace(/^TIER_/, "CLASS_").replace("_", " ")}
                      </span>
                    </td>

                    <td className="px-3.5 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                          app.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : app.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : app.status === "SUSPENDED"
                            ? "bg-zinc-100 text-zinc-800 border border-zinc-300 font-bold"
                            : app.status === "DOCS_REQUESTED"
                            ? "bg-purple-50 text-purple-700 border border-purple-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            app.status === "APPROVED"
                              ? "bg-emerald-500"
                              : app.status === "REJECTED"
                              ? "bg-rose-500"
                              : app.status === "SUSPENDED"
                              ? "bg-zinc-700"
                              : app.status === "DOCS_REQUESTED"
                              ? "bg-purple-600"
                              : "bg-amber-500"
                          }`}
                        />
                        {app.status.replace(/_/g, " ")}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {app.status === "APPROVED" && (
                          <button
                            onClick={(e) => handleOpenSmartCard(app, e)}
                            title="Preview PVC Smart Card"
                            className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-[11px] border border-amber-200/80 inline-flex items-center gap-1 transition-colors"
                          >
                            <CreditCard className="w-3 h-3 text-amber-600" />
                            <span>Card</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenReview(app)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors text-[11px] inline-flex items-center gap-1.5 shadow-2xs"
                        >
                          <Eye className="w-3 h-3 text-slate-500" />
                          <span>Review</span>
                        </button>
                        <button
                          onClick={(e) => handleQuickDelete(app, e)}
                          title="Permanently Delete Application Lead"
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Slide-out Review Drawer */}
      <ApplicationReviewDrawer
        application={selectedApplication}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onStatusUpdated={handleStatusUpdated}
      />

      {/* PVC Smart Card Modal */}
      <SmartCardPreviewModal
        vendor={smartCardVendor}
        isOpen={isSmartCardOpen}
        onClose={() => setIsSmartCardOpen(false)}
      />

      {/* Modern High-End Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingApp)}
        title="Permanently Delete Application?"
        description="Are you sure you want to permanently delete this application lead? This action cannot be undone and will purge all applicant records and documents."
        itemName={deletingApp ? `${deletingApp.trackingId} — ${deletingApp.companyName || deletingApp.contactName}` : ""}
        itemDetails={
          deletingApp
            ? [
                { label: "Tracking ID", value: deletingApp.trackingId },
                { label: "Contractor", value: deletingApp.contactName || "—" },
                { label: "Firm / Business", value: deletingApp.companyName || "—" },
                { label: "Trade Category", value: deletingApp.category || "General Contractor" },
              ]
            : []
        }
        isDeleting={isDeleting}
        error={deleteError}
        confirmButtonText="Delete Application"
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!isDeleting) {
            setDeletingApp(null);
            setDeleteError("");
          }
        }}
      />
    </div>
  );
}

export default function ApplicationsPipelinePage() {
  return (
    <Suspense
      fallback={
        <div className="p-14 text-center text-xs text-slate-500">
          Loading applications pipeline...
        </div>
      }
    >
      <ApplicationsPipelineContent />
    </Suspense>
  );
}
