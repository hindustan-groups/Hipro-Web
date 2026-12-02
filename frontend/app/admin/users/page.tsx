"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Shield,
  Loader2,
  ArrowLeft,
  Users as UsersIcon,
  Lock,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  Search,
  Filter,
  RotateCcw,
  Pencil,
  Phone,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  Sparkles,
  KeyRound,
  Download,
  Copy,
} from "lucide-react";

interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  designation?: string;
  department?: string;
  role: "admin" | "employee" | string;
  status?: "ACTIVE" | "INACTIVE" | string;
  joiningDate?: string;
  lastLoginAt?: string | null;
  permissions?: string | string[];
  isTwoFactorEnabled?: boolean;
  createdAt?: string;
}

interface UsersSummary {
  total: number;
  filtered: number;
  active: number;
  inactive: number;
  admins: number;
  staff: number;
  twoFactorEnabled: number;
  departments: string[];
}

const DEFAULT_DEPARTMENTS = [
  "General",
  "Engineering",
  "Operations",
  "Procurement",
  "Marketing & CMS",
  "Sales & Leads",
  "Finance & Billing",
  "IT & Digital",
  "HR & Admin",
];

const AVAILABLE_SECTIONS = [
  // HiPRO Civil
  { key: "hipro", label: "HiPRO · Control Center", group: "HiPRO Civil" },
  { key: "hero", label: "HiPRO · Hero Banner CMS", group: "HiPRO Civil" },
  { key: "about", label: "HiPRO · About Page CMS", group: "HiPRO Civil" },
  { key: "projects", label: "HiPRO · Projects Portfolio", group: "HiPRO Civil" },
  { key: "services", label: "HiPRO · Civil Services", group: "HiPRO Civil" },
  { key: "quotes", label: "HiPRO · Quotes Pipeline", group: "HiPRO Civil" },
  { key: "cost-estimator", label: "HiPRO · Cost Estimator", group: "HiPRO Civil" },
  { key: "contacts", label: "HiPRO · Direct Inquiries", group: "HiPRO Civil" },
  { key: "leads", label: "HiPRO · All Leads", group: "HiPRO Civil" },
  { key: "blogs", label: "HiPRO · Blogs & Articles", group: "HiPRO Civil" },
  { key: "testimonials", label: "HiPRO · Client Reviews", group: "HiPRO Civil" },
  { key: "team", label: "HiPRO · Leadership Team", group: "HiPRO Civil" },
  { key: "applications", label: "HiPRO · Job Applications", group: "HiPRO Civil" },
  { key: "newsletter", label: "HiPRO · Newsletter", group: "HiPRO Civil" },
  { key: "stats", label: "HiPRO · KPI Counters", group: "HiPRO Civil" },
  { key: "image-showcase", label: "HiPRO · Image Showcase", group: "HiPRO Civil" },
  { key: "navigation", label: "HiPRO · Navigation Menus", group: "HiPRO Civil" },

  // Hind Building (HBS) — Granular + Full Access
  { key: "hbs", label: "HBS · Full Portal Access (All)", group: "Hind Building (HBS)" },
  { key: "hbs-overview", label: "HBS · Control Center", group: "Hind Building (HBS)" },
  { key: "hbs-leads", label: "HBS · Customer Leads", group: "Hind Building (HBS)" },
  { key: "hbs-services", label: "HBS · Waterproofing Specs", group: "Hind Building (HBS)" },
  { key: "hbs-projects", label: "HBS · Repair Case Studies", group: "Hind Building (HBS)" },
  { key: "hbs-testimonials", label: "HBS · Client Reviews", group: "Hind Building (HBS)" },
  { key: "hbs-home", label: "HBS · Homepage CMS", group: "Hind Building (HBS)" },
  { key: "hbs-about", label: "HBS · About Page CMS", group: "Hind Building (HBS)" },
  { key: "hbs-why-choose-us", label: "HBS · Why Choose Us & FAQs", group: "Hind Building (HBS)" },
  { key: "hbs-branding", label: "HBS · Brand & Logos", group: "Hind Building (HBS)" },
  { key: "hbs-seo", label: "HBS · SEO & Metadata", group: "Hind Building (HBS)" },
  { key: "hbs-settings", label: "HBS · Settings & Hotlines", group: "Hind Building (HBS)" },

  // Vendor Hub (Empanelment) — Granular + Full Access
  { key: "empanelment", label: "Vendor · Full Hub Access (All)", group: "Vendor Hub" },
  { key: "empanelment-overview", label: "Vendor · Hub Overview", group: "Vendor Hub" },
  { key: "empanelment-applications", label: "Vendor · Applications & KYC", group: "Vendor Hub" },
  { key: "empanelment-directory", label: "Vendor · Partner Directory & PVC", group: "Vendor Hub" },
  { key: "empanelment-categories", label: "Vendor · Trade Categories", group: "Vendor Hub" },
  { key: "empanelment-tenders", label: "Vendor · Tenders & Bids", group: "Vendor Hub" },
  { key: "empanelment-work-orders", label: "Vendor · Work Orders & Billing", group: "Vendor Hub" },
  { key: "empanelment-gate-passes", label: "Vendor · Site Gate Passes", group: "Vendor Hub" },
  { key: "empanelment-content", label: "Vendor · Portal CMS", group: "Vendor Hub" },
  { key: "empanelment-tickets", label: "Vendor · Support Desk", group: "Vendor Hub" },

  // Global Operations
  { key: "work-manage", label: "WorkSphere · Project & Task Manager", group: "Global Operations" },
  { key: "automail", label: "AutoMail Studio", group: "Global Operations" },
  { key: "users", label: "Staff & Roles (RBAC)", group: "Global Operations" },
  { key: "security", label: "Security & 2FA Vault", group: "Global Operations" },
  { key: "hq-settings", label: "Master HQ Settings", group: "Global Operations" },

  // Holding Tools
  { key: "backup", label: "Database Backup Vault", group: "Holding Tools" },
  { key: "data-tools", label: "Data Import & Export", group: "Holding Tools" },
  { key: "api-keys", label: "API Keys & Secrets", group: "Holding Tools" },
];

const ROLE_PRESETS: Array<{ label: string; department: string; designation: string; permissions: string[] }> = [
  {
    label: "HiPRO CMS Manager",
    department: "Marketing & CMS",
    designation: "CMS Manager",
    permissions: ["hipro", "hero", "about", "projects", "services", "blogs", "testimonials", "team", "stats", "image-showcase", "navigation"],
  },
  {
    label: "HBS Leads & Catalog",
    department: "Operations",
    designation: "HBS Coordinator",
    permissions: ["hbs-overview", "hbs-leads", "hbs-services", "hbs-projects", "hbs-testimonials"],
  },
  {
    label: "Vendor KYC & Tenders",
    department: "Procurement",
    designation: "Procurement Officer",
    permissions: ["empanelment-overview", "empanelment-applications", "empanelment-directory", "empanelment-tenders"],
  },
  {
    label: "Gate Pass & Site Desk",
    department: "Operations",
    designation: "Site Coordinator",
    permissions: ["empanelment-overview", "empanelment-gate-passes", "empanelment-tickets"],
  },
  {
    label: "AutoMail & Leads Exec",
    department: "Sales & Leads",
    designation: "Lead Executive",
    permissions: ["quotes", "contacts", "leads", "hbs-leads", "newsletter", "automail"],
  },
];

function parsePerms(raw: string | string[] | undefined): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function UsersPage() {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [summary, setSummary] = useState<UsersSummary>({
    total: 0,
    filtered: 0,
    active: 0,
    inactive: 0,
    admins: 0,
    staff: 0,
    twoFactorEnabled: 0,
    departments: [],
  });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [permSearch, setPermSearch] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Add Department inline state
  const [showAddDept, setShowAddDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [addingDept, setAddingDept] = useState(false);
  const [customDepartments, setCustomDepartments] = useState<string[]>(DEFAULT_DEPARTMENTS);

  // Super Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [permissionFilter, setPermissionFilter] = useState("ALL");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    designation: "Staff Officer",
    department: "General",
    joiningDate: new Date().toISOString().split("T")[0],
    status: "ACTIVE",
    password: "",
    role: "employee",
    permissions: [] as string[],
  });

  const groupedSections = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const groups: Record<string, typeof AVAILABLE_SECTIONS> = {};
    for (const sec of AVAILABLE_SECTIONS) {
      if (q && !sec.label.toLowerCase().includes(q) && !sec.key.toLowerCase().includes(q) && !sec.group.toLowerCase().includes(q)) {
        continue;
      }
      if (!groups[sec.group]) groups[sec.group] = [];
      groups[sec.group].push(sec);
    }
    return groups;
  }, [permSearch]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ includeMeta: "true" });
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (departmentFilter !== "ALL") params.set("department", departmentFilter);
      if (permissionFilter !== "ALL") params.set("permission", permissionFilter);

      const res = await fetch(`/api/admin-users?${params.toString()}`, { credentials: "include" });
      const data = await res.json();
      if (Array.isArray(data)) {
        setUsers(data);
      } else if (data?.users) {
        setUsers(data.users);
        if (data.summary) {
          setSummary(data.summary);
          if (Array.isArray(data.summary.departments) && data.summary.departments.length > 0) {
            setCustomDepartments((prev) => Array.from(new Set([...prev, ...data.summary.departments])).sort());
          }
        }
      } else {
        setUsers([]);
      }
    } catch (e) {
      console.error(e);
      setToast({ message: "Failed to load staff & roles from database", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [searchQuery, roleFilter, statusFilter, departmentFilter, permissionFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (roleFilter !== "all") count++;
    if (statusFilter !== "ALL") count++;
    if (departmentFilter !== "ALL") count++;
    if (permissionFilter !== "ALL") count++;
    return count;
  }, [searchQuery, roleFilter, statusFilter, departmentFilter, permissionFilter]);

  const resetFilters = () => {
    setSearchQuery("");
    setRoleFilter("all");
    setStatusFilter("ALL");
    setDepartmentFilter("ALL");
    setPermissionFilter("ALL");
  };

  const resetForm = () => {
    setEditingUserId(null);
    setPermSearch("");
    setShowAddDept(false);
    setNewDeptName("");
    setFormData({
      name: "",
      email: "",
      phone: "",
      designation: "Staff Officer",
      department: "General",
      joiningDate: new Date().toISOString().split("T")[0],
      status: "ACTIVE",
      password: "",
      role: "employee",
      permissions: [],
    });
    setShowPassword(false);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (user: StaffUser) => {
    setEditingUserId(user.id);
    setPermSearch("");
    setFormData({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      designation: user.designation || "Staff Officer",
      department: user.department || "General",
      joiningDate: user.joiningDate ? new Date(user.joiningDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      status: user.status || "ACTIVE",
      password: "",
      role: user.role || "employee",
      permissions: parsePerms(user.permissions),
    });
    setShowPassword(false);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCloneStaff = (user: StaffUser) => {
    setEditingUserId(null);
    setPermSearch("");
    setFormData({
      name: "",
      email: "",
      phone: "",
      designation: user.designation || "Staff Officer",
      department: user.department || "General",
      joiningDate: new Date().toISOString().split("T")[0],
      status: "ACTIVE",
      password: "",
      role: user.role === "admin" ? "employee" : user.role || "employee",
      permissions: parsePerms(user.permissions),
    });
    setShowForm(true);
    setToast({ message: `Cloned role & permissions from "${user.name}". Enter new name, email & password.`, type: "success" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAddDepartment = async () => {
    const trimmed = newDeptName.trim();
    if (trimmed.length < 2) {
      setToast({ message: "Department name must be at least 2 characters", type: "error" });
      return;
    }
    setAddingDept(true);
    try {
      const res = await fetch("/api/admin-users/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setCustomDepartments((prev) => Array.from(new Set([...prev, ...(json.departments || [trimmed])])).sort());
        setFormData((prev) => ({ ...prev, department: trimmed }));
        setNewDeptName("");
        setShowAddDept(false);
        setToast({ message: `Department "${trimmed}" added and selected!`, type: "success" });
      } else {
        setToast({ message: json.error || "Failed to add department", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while adding department", type: "error" });
    } finally {
      setAddingDept(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ["Name", "Email", "Phone", "Role", "Designation", "Department", "Status", "2FA", "Permissions"];
    const rows = users.map((u) => [
      u.name,
      u.email,
      u.phone || "",
      u.role,
      u.designation || "Staff Officer",
      u.department || "General",
      u.status || "ACTIVE",
      u.isTwoFactorEnabled ? "Enabled" : "Disabled",
      u.role === "admin" ? "ALL" : parsePerms(u.permissions).join("; "),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hipro-staff-rbac-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTogglePermission = (key: string) => {
    setFormData((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSelectAllGroup = (group: string) => {
    const groupKeys = AVAILABLE_SECTIONS.filter((s) => s.group === group).map((s) => s.key);
    const allSelected = groupKeys.every((k) => formData.permissions.includes(k));
    setFormData((prev) => ({
      ...prev,
      permissions: allSelected
        ? prev.permissions.filter((p) => !groupKeys.includes(p))
        : Array.from(new Set([...prev.permissions, ...groupKeys])),
    }));
  };

  const applyPreset = (preset: (typeof ROLE_PRESETS)[number]) => {
    setFormData((prev) => ({
      ...prev,
      role: "employee",
      department: preset.department,
      designation: preset.designation,
      permissions: preset.permissions,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);

    try {
      const isEdit = Boolean(editingUserId);
      const url = isEdit ? `/api/admin-users/${editingUserId}` : "/api/admin-users";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...formData, sendWelcomeEmail }),
      });

      const json = await res.json();
      if (res.ok && json.success !== false) {
        setShowForm(false);
        resetForm();
        const createMsg = json.emailSent
          ? "New staff account created & login credentials email sent!"
          : sendWelcomeEmail && !isEdit
          ? `Staff account created (email not sent: ${json.emailError || "check AutoMail SMTP"}).`
          : "New staff account created successfully in database!";
        setToast({
          message: isEdit ? "Staff profile & RBAC permissions updated successfully!" : createMsg,
          type: "success",
        });
        fetchUsers();
      } else {
        setToast({ message: json.error || "Failed to save user account", type: "error" });
      }
    } catch {
      setToast({ message: "Network error occurred while saving user", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendInvite = async (user: StaffUser) => {
    setInvitingId(user.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin-users/${user.id}/send-invite`, {
        method: "POST",
        credentials: "include",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast({ message: `Login gateway email sent to ${user.email}`, type: "success" });
      } else {
        setToast({ message: json.error || "Failed to send login email", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while sending login email", type: "error" });
    } finally {
      setInvitingId(null);
    }
  };

  const handleToggleStatus = async (user: StaffUser) => {
    setTogglingId(user.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin-users/${user.id}/status`, {
        method: "PATCH",
        credentials: "include",
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast({
          message: `${user.name} is now ${json.user?.status || "updated"}.`,
          type: "success",
        });
        fetchUsers();
      } else {
        setToast({ message: json.error || "Failed to update status", type: "error" });
      }
    } catch {
      setToast({ message: "Network error occurred while updating status", type: "error" });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete user account "${name}"?`)) return;
    try {
      const res = await fetch(`/api/admin-users/${id}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        setToast({ message: `User "${name}" deleted successfully.`, type: "success" });
        fetchUsers();
      } else {
        const err = await res.json();
        setToast({ message: err.error || "Failed to delete user", type: "error" });
      }
    } catch {
      setToast({ message: "Network error occurred while deleting user", type: "error" });
    }
  };

  const departmentOptions = useMemo(() => {
    return Array.from(new Set([...DEFAULT_DEPARTMENTS, ...customDepartments, ...summary.departments])).sort();
  }, [customDepartments, summary.departments]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-4 sm:px-6">
      {/* ── Top Header Banner ── */}
      <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_4px_30px_rgba(15,23,42,0.03)] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors mb-3 group"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Master Cockpit</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm ring-1 ring-black/5">
              <UsersIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
                  Super RBAC Matrix
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-mono">
                  {summary.active} Active · {summary.total} Total
                </span>
              </div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 font-display tracking-tight mt-0.5">
                Staff Directory, Roles &amp; Access Control
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Granular module-by-module RBAC across HiPRO, Hind Building (HBS), Vendor Hub &amp; Global Operations.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={users.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-2xs disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => (showForm ? (setShowForm(false), resetForm()) : openCreateForm())}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            {showForm ? "Close Form" : <><Plus className="w-4 h-4" /> <span>Add Staff / Admin</span></>}
          </button>
        </div>
      </div>

      {/* ── KPI Summary Strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Total Accounts</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{summary.total}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 font-mono">Active Staff</p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{summary.active}</p>
        </div>
        <div className="rounded-2xl bg-red-50/60 border border-red-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-red-700 font-mono">Inactive / Paused</p>
          <p className="text-2xl font-black text-red-800 mt-1">{summary.inactive}</p>
        </div>
        <div className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 font-mono">Master Admins</p>
          <p className="text-2xl font-black text-amber-800 mt-1">{summary.admins}</p>
        </div>
        <div className="rounded-2xl bg-blue-50/60 border border-blue-200/80 p-4 shadow-2xs col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 font-mono">Departments</p>
          <p className="text-2xl font-black text-blue-800 mt-1">{departmentOptions.length}</p>
        </div>
      </div>

      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between shadow-xs ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
        </div>
      )}

      {/* ── Create / Edit Staff Form ── */}
      {showForm && (
        <form onSubmit={handleSubmit} className="rounded-3xl bg-white border border-slate-200/90 shadow-lg p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
                {editingUserId ? "Edit Staff & Permissions" : "New Staff Account"}
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-1">
                {editingUserId ? "Update Profile, Department & Scoped RBAC" : "Configure Staff Profile, Role & Permissions"}
              </h3>
            </div>

            {formData.role === "employee" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-400 mr-1 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-blue-500" /> Presets:
                </span>
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[10px] font-bold text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Full Name *
              </label>
              <input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                placeholder="e.g. Ramesh Sharma"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Official Email Address *
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="ramesh@hindustanprojects.in"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  Department
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddDept(!showAddDept)}
                  className="text-[10px] font-bold text-blue-600 hover:text-blue-800 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{showAddDept ? "Cancel" : "Add Department"}</span>
                </button>
              </div>
              {showAddDept ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="New department name..."
                    className="flex-1 bg-white border border-blue-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                  <button
                    type="button"
                    disabled={addingDept}
                    onClick={handleAddDepartment}
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] disabled:opacity-50 cursor-pointer"
                  >
                    {addingDept ? "..." : "Save"}
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  >
                    {departmentOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Designation
              </label>
              <div className="relative">
                <Briefcase className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="e.g. Site Engineer / Manager"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Joining Date
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="date"
                  value={formData.joiningDate}
                  onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                {editingUserId ? "Reset Password (Optional)" : "Initial Password *"}
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  required={!editingUserId}
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder={editingUserId ? "Leave blank to keep existing" : "Min 6 characters"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Access Role *
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="employee">Staff / Officer (Scoped Permission Access)</option>
                <option value="admin">Super Admin (Unrestricted Full Holding Access)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Account Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              >
                <option value="ACTIVE">ACTIVE (Login Allowed)</option>
                <option value="INACTIVE">INACTIVE (Suspended)</option>
              </select>
            </div>
          </div>

          {/* Granular Grouped Permissions with Search */}
          {formData.role === "employee" && (
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <label className="text-slate-800 text-xs font-bold uppercase tracking-wider block">
                    Assigned Portal Permissions ({formData.permissions.length} selected)
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Granular module permissions across HiPRO Civil, Hind Building (HBS), Vendor Hub &amp; Global Operations.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={permSearch}
                    onChange={(e) => setPermSearch(e.target.value)}
                    placeholder="Filter permissions..."
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white outline-none"
                  />
                </div>
              </div>

              <div className="space-y-4">
                {Object.entries(groupedSections).map(([groupName, items]) => {
                  const fullGroupItems = AVAILABLE_SECTIONS.filter((s) => s.group === groupName);
                  const allGroupChecked = fullGroupItems.every((i) => formData.permissions.includes(i.key));
                  return (
                    <div key={groupName} className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                          {groupName} ({items.filter((i) => formData.permissions.includes(i.key)).length}/{items.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleSelectAllGroup(groupName)}
                          className="text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                        >
                          {allGroupChecked ? "Clear Group" : "Select All in Group"}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {items.map((section) => {
                          const isChecked = formData.permissions.includes(section.key);
                          return (
                            <label
                              key={section.key}
                              className={`p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-all ${
                                isChecked
                                  ? "bg-blue-50 border-blue-300 ring-1 ring-blue-500/20 text-blue-950 font-bold"
                                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100/70"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleTogglePermission(section.key)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                              />
                              <span className="text-xs truncate">{section.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            {!editingUserId ? (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWelcomeEmail}
                  onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                />
                <span>Send Welcome Login Email (from <span className="font-mono text-blue-700">admin@hindustanprojects.in</span>)</span>
              </label>
            ) : (
              <div />
            )}
            <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              disabled={submitting}
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-xs disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              <span>{submitting ? "Saving..." : editingUserId ? "Save Changes" : "Create Staff Account"}</span>
            </button>
          </div>
          </div>
        </form>
      )}

      {/* ── Super Filter Bar ── */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
              Super Staff &amp; Role Filters
            </span>
            {activeFiltersCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold font-mono">
                {activeFiltersCount} active
              </span>
            )}
          </div>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="relative lg:col-span-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone..."
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="all">All Role Tiers</option>
            <option value="admin">Master Admin</option>
            <option value="employee">Staff / Officer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive / Suspended</option>
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="ALL">All Departments</option>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={permissionFilter}
            onChange={(e) => setPermissionFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="ALL">All Portal Permissions</option>
            {AVAILABLE_SECTIONS.map((sec) => (
              <option key={sec.key} value={sec.key}>
                {sec.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Active User Accounts Table ── */}
      <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-5 md:p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider font-mono">
              Registered Staff &amp; Admin Accounts ({users.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {users.length} of {summary.total || users.length} accounts.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-bold">Loading staff directory...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-bold text-slate-700">No staff accounts match your current filters.</p>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase tracking-wider font-mono">
                  <th className="px-5 py-3.5 font-bold">Staff Identity</th>
                  <th className="px-5 py-3.5 font-bold">Department &amp; Role</th>
                  <th className="px-5 py-3.5 font-bold">Status</th>
                  <th className="px-5 py-3.5 font-bold">Assigned Permissions</th>
                  <th className="px-5 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const isRoot = user.email === "admin@hindustanprojects.in";
                  const isActive = (user.status || "ACTIVE") === "ACTIVE";
                  const perms = parsePerms(user.permissions);
                  const visiblePerms = perms.slice(0, 6);
                  const extraCount = perms.length - visiblePerms.length;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {user.name?.charAt(0) || "U"}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 text-xs">{user.name}</p>
                              {user.isTwoFactorEnabled && (
                                <span
                                  title="2FA Enabled"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold font-mono"
                                >
                                  <KeyRound className="w-2.5 h-2.5" /> 2FA
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 font-mono text-[11px]">{user.email}</p>
                            {user.phone && (
                              <p className="text-slate-400 font-mono text-[10px]">{user.phone}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 space-y-1">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border ${
                              user.role === "admin"
                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                : "bg-blue-50 text-blue-800 border-blue-200"
                            }`}
                          >
                            {user.role === "admin" && <Shield className="w-3 h-3 text-amber-600" />}
                            <span>{user.role === "admin" ? "Master Admin" : "Staff"}</span>
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-700">
                          {user.designation || "Staff Officer"}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400">
                          {user.department || "General"}
                        </p>
                      </td>

                      <td className="px-5 py-4 space-y-1.5">
                        {isRoot || user.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ACTIVE</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={togglingId === user.id}
                            onClick={() => handleToggleStatus(user)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border font-mono transition-all cursor-pointer disabled:opacity-50 ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                                : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                            }`}
                            title="Click to toggle ACTIVE / INACTIVE"
                          >
                            {togglingId === user.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isActive ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            <span>{isActive ? "ACTIVE" : "INACTIVE"}</span>
                          </button>
                        )}
                        <div>
                          {user.lastLoginAt ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold font-mono">
                              ✓ Activated · {new Date(user.lastLoginAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold font-mono">
                              ⏳ Pending First Login
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {user.role === "admin" ? (
                          <span className="text-slate-600 font-semibold font-mono text-[11px] bg-slate-100 px-2.5 py-1 rounded-md">
                            Full Unrestricted Access (All Portals)
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-sm">
                            {perms.length === 0 ? (
                              <span className="text-slate-400">No scoped permissions</span>
                            ) : (
                              <>
                                {visiblePerms.map((p) => (
                                  <span
                                    key={p}
                                    className="bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] rounded font-mono border border-slate-200"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {extraCount > 0 && (
                                  <span
                                    title={perms.join(", ")}
                                    className="bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] rounded font-mono border border-blue-200 font-bold"
                                  >
                                    +{extraCount} more
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {!isRoot && (
                            <>
                              <button
                                type="button"
                                disabled={invitingId === user.id}
                                onClick={() => handleSendInvite(user)}
                                title="Send official login link email"
                                className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all cursor-pointer disabled:opacity-40"
                              >
                                {invitingId === user.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(user)}
                                title="Edit staff & permissions"
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCloneStaff(user)}
                                title="Clone role & permissions to new staff"
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all cursor-pointer"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {!isRoot && user.role !== "admin" ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(user.id, user.name)}
                              title="Delete user"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : isRoot ? (
                            <span className="text-[10px] text-slate-400 font-mono px-2">Protected Root</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
