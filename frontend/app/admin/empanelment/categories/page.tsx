"use client";

import React, { useState, useEffect } from "react";
import {
  Boxes,
  Plus,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  X,
  HardHat,
  Zap,
  Droplets,
  Hammer,
  Paintbrush,
  Truck,
  RefreshCw,
  ShieldCheck,
  Building2,
  Wrench,
  Flame,
  Layers,
  Edit3,
  Trash2,
} from "lucide-react";
import EmpanelmentAdminPageHeader from "@/components/admin/empanelment/EmpanelmentAdminPageHeader";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import FormOptionsEditor from "@/components/admin/empanelment/FormOptionsEditor";

const ICON_OPTIONS = [
  { id: "boxes", label: "Boxes", Icon: Boxes },
  { id: "hard-hat", label: "Hard Hat", Icon: HardHat },
  { id: "zap", label: "Electrical", Icon: Zap },
  { id: "droplets", label: "Plumbing", Icon: Droplets },
  { id: "hammer", label: "Fabrication", Icon: Hammer },
  { id: "paintbrush", label: "Finishing", Icon: Paintbrush },
  { id: "truck", label: "Logistics", Icon: Truck },
  { id: "shield-check", label: "Security & QA", Icon: ShieldCheck },
  { id: "building-2", label: "Structure", Icon: Building2 },
  { id: "wrench", label: "Maintenance", Icon: Wrench },
  { id: "flame", label: "Fire & Safety", Icon: Flame },
  { id: "layers", label: "Flooring", Icon: Layers },
];

export default function CategoryStudioPage() {
  const [activeStudioTab, setActiveStudioTab] = useState<"categories" | "form-options">("categories");
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedCategoryId, setExpandedCategoryId] = useState<string | null>(null);

  // New Main Category Modal
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catSlugEdited, setCatSlugEdited] = useState(false);
  const [catHindi, setCatHindi] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catIcon, setCatIcon] = useState("boxes");
  const [catAudience, setCatAudience] = useState<"ALL" | "CONTRACTOR" | "SUPPLIER">("ALL");
  const [catSortOrder, setCatSortOrder] = useState(0);
  const [submittingCat, setSubmittingCat] = useState(false);
  const [catModalError, setCatModalError] = useState("");

  // New Subcategory Modal
  const [targetCategory, setTargetCategory] = useState<any | null>(null);
  const [subName, setSubName] = useState("");
  const [subHindi, setSubHindi] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [submittingSub, setSubmittingSub] = useState(false);
  const [subModalError, setSubModalError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [syncingCategories, setSyncingCategories] = useState(false);

  // Modern Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<{ type: "category" | "subcategory"; item: any } | null>(null);
  const [isDeletingTarget, setIsDeletingTarget] = useState(false);
  const [deleteTargetError, setDeleteTargetError] = useState("");

  // Edit Category Modal
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatHindi, setEditCatHindi] = useState("");
  const [editCatDesc, setEditCatDesc] = useState("");
  const [editCatIcon, setEditCatIcon] = useState("boxes");
  const [editCatAudience, setEditCatAudience] = useState<"ALL" | "CONTRACTOR" | "SUPPLIER">("ALL");
  const [editCatSortOrder, setEditCatSortOrder] = useState(0);
  const [editCatActive, setEditCatActive] = useState(true);
  const [submittingEditCat, setSubmittingEditCat] = useState(false);
  const [editCatError, setEditCatError] = useState("");

  // Edit Subcategory Modal
  const [editingSubcategory, setEditingSubcategory] = useState<any | null>(null);
  const [editSubName, setEditSubName] = useState("");
  const [editSubHindi, setEditSubHindi] = useState("");
  const [editSubDesc, setEditSubDesc] = useState("");
  const [editSubActive, setEditSubActive] = useState(true);
  const [submittingEditSub, setSubmittingEditSub] = useState(false);
  const [editSubError, setEditSubError] = useState("");

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const handleNameChange = (val: string) => {
    setCatName(val);
    if (!catSlugEdited) {
      setCatSlug(slugify(val));
    }
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      let res = await fetch("/api/empanelment/admin/categories", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        res = await fetch("/api/empanelment/categories", { cache: "no-store" });
      }
      if (res.ok) {
        const json = await res.json();
        const list = json.categories || json.data || [];
        if (json.success && Array.isArray(list)) {
          setCategories(list);
          if (list.length > 0 && !expandedCategoryId) {
            setExpandedCategoryId(list[0].id);
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSyncCanonicalCategories = async () => {
    setSyncingCategories(true);
    setError("");
    try {
      const res = await fetch("/api/empanelment/admin/categories/seed", {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to synchronize categories");
      }
      setActionSuccess("All 6 master trade categories and 30 specialized scopes synchronized successfully!");
      setTimeout(() => setActionSuccess(""), 4500);
      await fetchCategories();
    } catch (err: any) {
      setError(err.message || "Failed to sync categories");
    } finally {
      setSyncingCategories(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      setCatModalError("Category Name is required");
      return;
    }
    const finalSlug = catSlug.trim() || slugify(catName);
    if (!finalSlug || finalSlug.length < 2) {
      setCatModalError("A valid kebab-case slug of at least 2 characters is required");
      return;
    }

    setSubmittingCat(true);
    setCatModalError("");

    try {
      const res = await fetch("/api/empanelment/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: catName.trim(),
          slug: finalSlug,
          nameHindi: catHindi.trim() || undefined,
          description: catDesc.trim() || undefined,
          icon: catIcon || "boxes",
          audience: catAudience,
          sortOrder: Number(catSortOrder) || 0,
          isActive: true,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to create master category");
      }

      setActionSuccess(`Master Trade Category "${catName.trim()}" created successfully!`);
      setIsAddCategoryModalOpen(false);
      setCatName("");
      setCatSlug("");
      setCatSlugEdited(false);
      setCatHindi("");
      setCatDesc("");
      setCatIcon("boxes");
      setCatAudience("ALL");
      fetchCategories();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setCatModalError(err.message || "Failed to add category");
    } finally {
      setSubmittingCat(false);
    }
  };

  const handleAddSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCategory || !subName.trim()) return;

    setSubmittingSub(true);
    setSubModalError("");

    try {
      const res = await fetch(
        `/api/empanelment/admin/categories/${targetCategory.id}/subcategories`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            name: subName.trim(),
            nameHindi: subHindi.trim() || undefined,
            description: subDesc.trim() || undefined,
          }),
        }
      );

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to create subcategory");
      }

      setActionSuccess(`Subcategory "${subName}" created under ${targetCategory.name}!`);
      setTargetCategory(null);
      setSubName("");
      setSubHindi("");
      setSubDesc("");
      fetchCategories();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setSubModalError(err.message || "Failed to add subcategory");
    } finally {
      setSubmittingSub(false);
    }
  };

  const handleOpenEditCategory = (cat: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCategory(cat);
    setEditCatName(cat.name || "");
    setEditCatHindi(cat.nameHindi || "");
    setEditCatDesc(cat.description || "");
    setEditCatIcon(cat.icon || "boxes");
    setEditCatAudience(
      cat.audience === "CONTRACTOR" || cat.audience === "SUPPLIER" ? cat.audience : "ALL"
    );
    setEditCatSortOrder(cat.sortOrder ?? 0);
    setEditCatActive(cat.isActive !== false);
    setEditCatError("");
  };

  const handleSaveEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    if (!editCatName.trim()) {
      setEditCatError("Category Name is required.");
      return;
    }

    setSubmittingEditCat(true);
    setEditCatError("");

    try {
      const res = await fetch(`/api/empanelment/admin/categories/${editingCategory.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editCatName.trim(),
          nameHindi: editCatHindi.trim() || undefined,
          description: editCatDesc.trim() || undefined,
          icon: editCatIcon,
          audience: editCatAudience,
          sortOrder: parseInt(String(editCatSortOrder), 10) || 0,
          isActive: editCatActive,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update category");
      }

      setEditingCategory(null);
      setActionSuccess(`Category "${editCatName.trim()}" updated successfully.`);
      fetchCategories();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setEditCatError(err.message || "Failed to update category");
    } finally {
      setSubmittingEditCat(false);
    }
  };

  const handleDeleteCategory = (cat: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTarget({ type: "category", item: cat });
    setDeleteTargetError("");
  };

  const handleDeleteSubcategory = (sub: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTarget({ type: "subcategory", item: sub });
    setDeleteTargetError("");
  };

  const handleConfirmDeleteTarget = async () => {
    if (!deleteTarget) return;
    setIsDeletingTarget(true);
    setDeleteTargetError("");

    try {
      if (deleteTarget.type === "category") {
        const res = await fetch(`/api/empanelment/admin/categories/${deleteTarget.item.id}`, {
          method: "DELETE",
          credentials: "include",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to delete category");
        }
        setActionSuccess(json.message || `Category "${deleteTarget.item.name}" deleted.`);
      } else {
        const res = await fetch(`/api/empanelment/admin/subcategories/${deleteTarget.item.id}`, {
          method: "DELETE",
          credentials: "include",
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to delete subcategory");
        }
        setActionSuccess(json.message || `Subcategory "${deleteTarget.item.name}" deleted.`);
      }
      setDeleteTarget(null);
      fetchCategories();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setDeleteTargetError(err.message || "Failed to delete item");
    } finally {
      setIsDeletingTarget(false);
    }
  };

  const handleOpenEditSubcategory = (sub: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSubcategory(sub);
    setEditSubName(sub.name || "");
    setEditSubHindi(sub.nameHindi || "");
    setEditSubDesc(sub.description || "");
    setEditSubActive(sub.isActive !== false);
    setEditSubError("");
  };

  const handleSaveEditSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubcategory) return;
    if (!editSubName.trim()) {
      setEditSubError("Subcategory Name is required.");
      return;
    }

    setSubmittingEditSub(true);
    setEditSubError("");

    try {
      const res = await fetch(`/api/empanelment/admin/subcategories/${editingSubcategory.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editSubName.trim(),
          nameHindi: editSubHindi.trim() || undefined,
          description: editSubDesc.trim() || undefined,
          isActive: editSubActive,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update subcategory");
      }

      setEditingSubcategory(null);
      setActionSuccess(`Subcategory "${editSubName.trim()}" updated successfully.`);
      fetchCategories();
      setTimeout(() => setActionSuccess(""), 4000);
    } catch (err: any) {
      setEditSubError(err.message || "Failed to update subcategory");
    } finally {
      setSubmittingEditSub(false);
    }
  };

  // handleDeleteSubcategory is handled via handleConfirmDeleteTarget

  const getCategoryIcon = (icon?: string, slug?: string) => {
    const key = icon || slug;
    switch (key) {
      case "hard-hat":
      case "civil-construction":
        return <HardHat className="w-5 h-5 text-amber-600" />;
      case "zap":
      case "electrical-mep":
        return <Zap className="w-5 h-5 text-blue-600" />;
      case "droplets":
      case "plumbing-sanitation":
        return <Droplets className="w-5 h-5 text-cyan-600" />;
      case "hammer":
      case "fabrication-peb":
        return <Hammer className="w-5 h-5 text-orange-600" />;
      case "paintbrush":
      case "flooring-finishing":
        return <Paintbrush className="w-5 h-5 text-purple-600" />;
      case "truck":
      case "material-supply":
        return <Truck className="w-5 h-5 text-emerald-600" />;
      case "shield-check":
        return <ShieldCheck className="w-5 h-5 text-emerald-600" />;
      case "building-2":
        return <Building2 className="w-5 h-5 text-indigo-600" />;
      case "wrench":
        return <Wrench className="w-5 h-5 text-slate-600" />;
      case "flame":
        return <Flame className="w-5 h-5 text-rose-600" />;
      case "layers":
        return <Layers className="w-5 h-5 text-blue-500" />;
      default:
        return <Boxes className="w-5 h-5 text-amber-600" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Apple-Style Page Header */}
      <EmpanelmentAdminPageHeader
        breadcrumbs={[{ label: "Category Studio" }]}
        title="Trade & Category Studio"
        description="Manage canonical contractor classifications, specialized subcategories, Hindi terms, and procurement scopes."
        badge={`${categories.length} Master Trades`}
      >
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleSyncCanonicalCategories}
            disabled={syncingCategories || loading}
            className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            title="Synchronize all 6 Canonical Master Categories and 30 Subcategories"
          >
            <Boxes className={`w-3.5 h-3.5 text-amber-400 ${syncingCategories ? "animate-spin" : ""}`} />
            <span>{syncingCategories ? "Syncing..." : "Sync 6 Master Trades"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAddCategoryModalOpen(true);
              setCatName("");
              setCatSlug("");
              setCatSlugEdited(false);
              setCatHindi("");
              setCatDesc("");
              setCatIcon("boxes");
              setCatAudience("ALL");
              setCatSortOrder(categories.length + 1);
              setCatModalError("");
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-slate-950 stroke-[2.5]" />
            <span>Add Main Category</span>
          </button>
          <button
            onClick={fetchCategories}
            disabled={loading}
            className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200/80 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
            title="Refresh Categories"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </EmpanelmentAdminPageHeader>

      {/* Studio Tabs: Master Categories vs Dynamic Form Options */}
      <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-1.5 inline-flex flex-wrap gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveStudioTab("categories")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeStudioTab === "categories"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Trade Categories &amp; Subcategories ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveStudioTab("form-options")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeStudioTab === "form-options"
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Registration Form Options &amp; Supplier Types
        </button>
      </div>

      {activeStudioTab === "form-options" ? (
        <FormOptionsEditor />
      ) : (
        <>

      {actionSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-medium">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Missing Master Categories Notification Banner */}
      {!loading && categories.length < 6 && (
        <div className="p-4 rounded-2xl bg-amber-50/95 border border-amber-300 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Missing Canonical Categories ({categories.length} of 6 active)</span>
            </div>
            <p className="text-amber-700 text-[11px]">
              Civil Construction, Electrical, Plumbing, Fabrication, Flooring &amp; Material Supply with 30 trade scopes should be present.
            </p>
          </div>
          <button
            onClick={handleSyncCanonicalCategories}
            disabled={syncingCategories || loading}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-all cursor-pointer shadow-xs disabled:opacity-50"
          >
            <Boxes className={`w-3.5 h-3.5 ${syncingCategories ? "animate-spin" : ""}`} />
            <span>{syncingCategories ? "Populating..." : "Populate All 6 Master Categories"}</span>
          </button>
        </div>
      )}

      {/* Categories Grid / List */}
      <div className="space-y-3.5">
        {loading ? (
          <div className="p-14 text-center text-xs text-slate-400 bg-white/70 backdrop-blur-xl rounded-3xl border border-slate-200/60">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto text-amber-600 mb-2" />
            Loading categories and subcategories...
          </div>
        ) : (
          categories.map((cat) => {
            const isExpanded = expandedCategoryId === cat.id;
            const subcategories = cat.subcategories || [];

            return (
              <div
                key={cat.id}
                className="bg-white/85 backdrop-blur-xl rounded-3xl border border-slate-200/60 shadow-[0_2px_12px_rgba(15,23,42,0.02)] overflow-hidden transition-all duration-200"
              >
                {/* Category Header Bar */}
                <div
                  onClick={() => setExpandedCategoryId(isExpanded ? null : cat.id)}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                      {getCategoryIcon(cat.icon, cat.slug)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold text-sm sm:text-base text-slate-900">
                          {cat.name}
                        </h2>
                        {cat.nameHindi && (
                          <span className="text-xs text-slate-400 font-medium">
                            ({cat.nameHindi})
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          {cat.slug}
                        </span>
                        {cat.audience === "SUPPLIER" ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            Suppliers Only
                          </span>
                        ) : cat.audience === "CONTRACTOR" ? (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Contractors Only
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            All Vendors
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {cat.description || "Canonical trade category"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {subcategories.length} Subcategories
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTargetCategory(cat);
                        setSubName("");
                        setSubHindi("");
                        setSubDesc("");
                        setSubModalError("");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Add Sub</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleOpenEditCategory(cat, e)}
                      title="Edit Category"
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteCategory(cat, e)}
                      title="Delete / Deactivate Category"
                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/60 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* Subcategories Expanded Table */}
                {isExpanded && (
                  <div className="border-t border-slate-100 bg-slate-50/40 p-5 sm:p-6 space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                      <span>Subcategories under {cat.name}</span>
                      <span className="font-mono text-slate-400 text-[11px]">
                        Order: {cat.sortOrder ?? 0}
                      </span>
                    </div>

                    {subcategories.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
                        No subcategories registered yet. Click &quot;Add Sub&quot; to define specific scopes.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {subcategories.map((sub: any) => (
                          <div
                            key={sub.id}
                            className="bg-white p-3.5 rounded-2xl border border-slate-200/70 shadow-2xs space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div>
                                <h3 className="font-bold text-xs text-slate-900">{sub.name}</h3>
                                {sub.nameHindi && (
                                  <p className="text-[11px] text-slate-400 font-medium">
                                    {sub.nameHindi}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-100 text-slate-500 border border-slate-200">
                                  {sub.slug}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenEditSubcategory(sub, e)}
                                  title="Edit Subcategory"
                                  className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteSubcategory(sub, e)}
                                  title="Delete Subcategory"
                                  className="p-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                            {sub.description && (
                              <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                                {sub.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Master Category Modal */}
      {isAddCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setIsAddCategoryModalOpen(false)}
          />

          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200/80 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  Master Trade Classification
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">Create Main Category</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddCategoryModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {catModalError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>{catModalError}</div>
              </div>
            )}

            <form onSubmit={handleAddCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. HVAC & Climate Control"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Slug (kebab-case) *
                  </label>
                  <input
                    type="text"
                    required
                    value={catSlug}
                    onChange={(e) => {
                      setCatSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                      setCatSlugEdited(true);
                    }}
                    placeholder="e.g. hvac-climate-control"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hindi Translation (वैकल्पिक)
                  </label>
                  <input
                    type="text"
                    value={catHindi}
                    onChange={(e) => setCatHindi(e.target.value)}
                    placeholder="e.g. एचवीएसी एवं शीतलन"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Visual Category Icon
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {ICON_OPTIONS.map(({ id, label, Icon }) => {
                    const isSelected = catIcon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCatIcon(id)}
                        className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all text-center cursor-pointer ${
                          isSelected
                            ? "bg-amber-50 border-amber-400 text-amber-900 shadow-2xs font-bold"
                            : "bg-white border-slate-200/80 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                        }`}
                        title={label}
                      >
                        <Icon className={`w-4 h-4 ${isSelected ? "text-amber-600" : "text-slate-500"}`} />
                        <span className="text-[10px] truncate max-w-full leading-tight">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Scope &amp; Description
                </label>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Comprehensive description of trades and works under this master category..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visible For (Form Audience)
                  </label>
                  <select
                    value={catAudience}
                    onChange={(e) => setCatAudience(e.target.value as any)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                  >
                    <option value="ALL">Both Contractors &amp; Suppliers</option>
                    <option value="SUPPLIER">Material &amp; Equipment Suppliers Only</option>
                    <option value="CONTRACTOR">Contractors &amp; Workers Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={catSortOrder}
                    onChange={(e) => setCatSortOrder(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCat}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submittingCat ? "Creating..." : "Create Master Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Subcategory Modal */}
      {targetCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setTargetCategory(null)} />

          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl p-4 sm:p-6 md:p-7 max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200/80 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  {targetCategory.name}
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">Add Specialized Subcategory</h3>
              </div>
              <button
                onClick={() => setTargetCategory(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {subModalError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>{subModalError}</div>
              </div>
            )}

            <form onSubmit={handleAddSubcategory} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subcategory Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="e.g. Earthwork & Excavation"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hindi Translation (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={subHindi}
                  onChange={(e) => setSubHindi(e.target.value)}
                  placeholder="e.g. मिट्टी खुदाई एवं भराव"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trade Scope / Description
                </label>
                <textarea
                  rows={2}
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                  placeholder="Details of works covered under this subcategory..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTargetCategory(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingSub}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submittingSub ? "Saving..." : "Add Subcategory"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Master Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setEditingCategory(null)}
          />

          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200/80 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  Update Classification
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">Edit Category: {editingCategory.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editCatError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>{editCatError}</div>
              </div>
            )}

            <form onSubmit={handleSaveEditCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hindi Translation (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={editCatHindi}
                  onChange={(e) => setEditCatHindi(e.target.value)}
                  placeholder="e.g. सिविल निर्माण"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Visual Category Icon
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {ICON_OPTIONS.map(({ id, label, Icon }) => {
                    const isSelected = editCatIcon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setEditCatIcon(id)}
                        className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all text-center cursor-pointer ${
                          isSelected
                            ? "bg-amber-50 border-amber-400 text-amber-900 shadow-2xs font-bold"
                            : "bg-white border-slate-200/80 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                        }`}
                        title={label}
                      >
                        <Icon className={`w-4 h-4 ${isSelected ? "text-amber-600" : "text-slate-500"}`} />
                        <span className="text-[10px] truncate max-w-full leading-tight">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Scope &amp; Description
                </label>
                <textarea
                  rows={2}
                  value={editCatDesc}
                  onChange={(e) => setEditCatDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Visible For (Form Audience)
                </label>
                <select
                  value={editCatAudience}
                  onChange={(e) => setEditCatAudience(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                >
                  <option value="ALL">Both Contractors &amp; Suppliers</option>
                  <option value="SUPPLIER">Material &amp; Equipment Suppliers Only</option>
                  <option value="CONTRACTOR">Contractors &amp; Workers Only</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editCatSortOrder}
                    onChange={(e) => setEditCatSortOrder(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                  />
                </div>
                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editCatActive}
                      onChange={(e) => setEditCatActive(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300"
                    />
                    <span className="text-xs font-semibold text-slate-800">Active Trade Category</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEditCat}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submittingEditCat ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subcategory Modal */}
      {editingSubcategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={() => setEditingSubcategory(null)} />

          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl p-4 sm:p-6 md:p-7 max-h-[90dvh] overflow-y-auto shadow-2xl border border-slate-200/80 space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                  Update Scope
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-1">Edit Subcategory</h3>
              </div>
              <button
                onClick={() => setEditingSubcategory(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editSubError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>{editSubError}</div>
              </div>
            )}

            <form onSubmit={handleSaveEditSubcategory} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subcategory Name (English) *
                </label>
                <input
                  type="text"
                  required
                  value={editSubName}
                  onChange={(e) => setEditSubName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hindi Translation (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={editSubHindi}
                  onChange={(e) => setEditSubHindi(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Trade Scope / Description
                </label>
                <textarea
                  rows={2}
                  value={editSubDesc}
                  onChange={(e) => setEditSubDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500 text-slate-900 bg-slate-50/50"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editSubActive}
                    onChange={(e) => setEditSubActive(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300"
                  />
                  <span className="text-xs font-semibold text-slate-800">Active Scope</span>
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSubcategory(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEditSub}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {submittingEditSub ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modern High-End Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.type === "category" ? "Delete Trade Category?" : "Delete Specialized Subcategory?"}
        description={
          deleteTarget?.type === "category"
            ? `Are you sure you want to delete category "${deleteTarget?.item?.name}"? If active records depend on it, it will be safely deactivated.`
            : `Are you sure you want to delete specialized subcategory "${deleteTarget?.item?.name}"?`
        }
        itemName={deleteTarget?.item?.name || ""}
        itemDetails={
          deleteTarget?.item
            ? [
                { label: "Type", value: deleteTarget.type === "category" ? "Master Category" : "Subcategory" },
                { label: "Slug", value: deleteTarget.item.slug || "—" },
                ...(deleteTarget.item.nameHindi ? [{ label: "Hindi Term", value: deleteTarget.item.nameHindi }] : []),
              ]
            : []
        }
        isDeleting={isDeletingTarget}
        error={deleteTargetError}
        confirmButtonText="Delete Record"
        onConfirm={handleConfirmDeleteTarget}
        onClose={() => {
          if (!isDeletingTarget) {
            setDeleteTarget(null);
            setDeleteTargetError("");
          }
        }}
      />
        </>
      )}
    </div>
  );
}
