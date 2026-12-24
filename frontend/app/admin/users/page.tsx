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
  CreditCard,
  Upload,
  X,
  MapPin,
  ListTodo,
  Clock,
  Printer,
  FileSpreadsheet,
} from "lucide-react";
import Employee360Modal from "@/components/work/Employee360Modal";
import PrintableReportSheet from "@/components/work/PrintableReportSheet";
import { downloadExcelCsv, parseCsvText } from "@/lib/exportUtils";
import { invalidateFastCache } from "@/lib/fastCache";

interface StaffTracking {
  tasksOpen: number;
  tasksDone: number;
  tasksTotal: number;
  checkInsTotal: number;
  lastCheckIn?: {
    id: string;
    locationLabel?: string | null;
    accuracyMeters?: number | null;
    latitude: number;
    longitude: number;
    createdAt: string;
  } | null;
}

interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  emergencyContact?: string;
  homeAddress?: string;
  dateOfBirth?: string | null;
  photoUrl?: string;
  employeeCode?: string;
  designation?: string;
  department?: string;
  role: "admin" | "employee" | string;
  status?: "ACTIVE" | "INACTIVE" | "LEFT" | string;
  exitType?: string;
  exitDate?: string | null;
  exitReason?: string;
  joiningDate?: string;
  lastLoginAt?: string | null;
  permissions?: string | string[];
  isTwoFactorEnabled?: boolean;
  createdAt?: string;
  tracking?: StaffTracking;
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

  // Ventures & Growth
  { key: "snaptech", label: "SnapTech · Tech & Client Ops", group: "Ventures & Growth" },
  { key: "freshinbasket", label: "Fresh In Basket · Store & Dispatch", group: "Ventures & Growth" },
  { key: "marketing-ops", label: "Marketing · Multi-Venture Campaigns", group: "Ventures & Growth" },

  // Global Operations
  { key: "work-manage", label: "WorkSphere · Project & Task Manager", group: "Global Operations" },
  { key: "office-entry", label: "In-Office Entry (Counter / Telecaller)", group: "Global Operations" },
  { key: "crm", label: "Unified CRM Pipeline & Follow-Ups", group: "Global Operations" },
  { key: "erp", label: "ERP Inventory, Stock & Assets", group: "Global Operations" },
  { key: "cashbook", label: "Daily Cashbook (Money IN / OUT)", group: "Global Operations" },
  { key: "erm", label: "ERM Payroll & Salary Structures", group: "Global Operations" },
  { key: "erm-docs", label: "WorkSphere · Employee KYC & Docs", group: "Global Operations" },
  { key: "automail", label: "AutoMail Studio", group: "Global Operations" },
  { key: "users", label: "Staff & Roles (RBAC)", group: "Global Operations" },
  { key: "security", label: "Security & 2FA Vault", group: "Global Operations" },
  { key: "hq-settings", label: "Master HQ Settings", group: "Global Operations" },

  // Holding Tools
  { key: "qr-hub", label: "QR & Link Hub (Digital Cards & Links)", group: "Holding Tools" },
  { key: "contact-page", label: "HiPRO · Contact Page Editor", group: "HiPRO Civil" },
  { key: "cta-management", label: "HiPRO · CTA Buttons Manager", group: "HiPRO Civil" },
  { key: "jobs", label: "HiPRO · Career Jobs Editor", group: "HiPRO Civil" },
  { key: "hbs-media", label: "HBS · Media Library", group: "Hind Building (HBS)" },
  { key: "hbs-footer", label: "HBS · Footer & Legal Links", group: "Hind Building (HBS)" },
  { key: "backup", label: "Database Backup Vault", group: "Holding Tools" },
  { key: "data-tools", label: "Data Import & Export", group: "Holding Tools" },
  { key: "api-keys", label: "API Keys & Secrets", group: "Holding Tools" },

  // Staff App Sidebar Tabs (Uncheck any tab to hide it from Staff Workspace)
  { key: "staff-tasks", label: "Staff · My Tasks & Handoffs", group: "Staff Workspace Tabs" },
  { key: "staff-requests", label: "Staff · Requests & Help", group: "Staff Workspace Tabs" },
  { key: "staff-sop", label: "Staff · Daily SOP & Work Report", group: "Staff Workspace Tabs" },
  { key: "staff-projects", label: "Staff · My Projects", group: "Staff Workspace Tabs" },
  { key: "staff-field", label: "Staff · Field GPS & Visits", group: "Staff Workspace Tabs" },
  { key: "staff-expenses", label: "Staff · My Expenses", group: "Staff Workspace Tabs" },
  { key: "staff-payslips", label: "Staff · My Payslips", group: "Staff Workspace Tabs" },
  { key: "staff-documents", label: "Staff · My ID & Documents", group: "Staff Workspace Tabs" },
  { key: "staff-attendance", label: "Staff · Attendance & Calendar", group: "Staff Workspace Tabs" },
];

const STAFF_WORKSPACE_TAB_KEYS = [
  "staff-tasks",
  "staff-requests",
  "staff-sop",
  "staff-projects",
  "staff-field",
  "staff-expenses",
  "staff-payslips",
  "staff-documents",
  "staff-attendance",
];

const ROLE_PRESETS: Array<{ label: string; department: string; designation: string; permissions: string[] }> = [
  {
    label: "Operations / General Manager",
    department: "Operations",
    designation: "General Manager",
    permissions: [
      "work-manage", "office-entry", "crm", "erp", "cashbook", "erm", "automail",
      "leads", "quotes", "contacts", "hbs", "empanelment", "hipro",
      ...STAFF_WORKSPACE_TAB_KEYS,
    ],
  },
  {
    label: "Branch / Project Manager",
    department: "Engineering",
    designation: "Project Manager",
    permissions: [
      "work-manage", "office-entry", "crm", "erp",
      ...STAFF_WORKSPACE_TAB_KEYS,
    ],
  },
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
  {
    label: "SnapTech Executive",
    department: "IT & Digital",
    designation: "Tech & Client Executive",
    permissions: ["snaptech", "marketing-ops"],
  },
  {
    label: "Fresh In Basket Ops",
    department: "Operations",
    designation: "Store & Dispatch Executive",
    permissions: ["freshinbasket"],
  },
  {
    label: "Marketing & Growth Lead",
    department: "Marketing & CMS",
    designation: "Marketing Lead",
    permissions: ["marketing-ops", "snaptech", "freshinbasket", "blogs", "automail"],
  },
  {
    label: "Counter / Telecaller Desk",
    department: "Operations",
    designation: "Front Desk / Telecaller",
    permissions: ["office-entry"],
  },
];

const DEPT_PERMISSION_MAP: Record<string, string[]> = {
  Engineering: ["work-manage", "projects", "services", "cost-estimator", "hbs-services", "hbs-projects", "empanelment-gate-passes", "empanelment-work-orders"],
  Operations: ["work-manage", "office-entry", "freshinbasket", "hbs-overview", "hbs-leads", "empanelment-overview", "empanelment-gate-passes", "empanelment-tickets"],
  Procurement: ["erp", "empanelment", "empanelment-overview", "empanelment-applications", "empanelment-directory", "empanelment-categories", "empanelment-tenders", "empanelment-work-orders"],
  "Marketing & CMS": ["hipro", "hero", "about", "projects", "services", "blogs", "testimonials", "team", "stats", "image-showcase", "navigation", "hbs", "hbs-home", "hbs-about", "hbs-why-choose-us", "hbs-branding", "hbs-seo", "empanelment-content", "marketing-ops", "automail"],
  "Sales & Leads": ["crm", "quotes", "contacts", "leads", "cost-estimator", "hbs-leads", "newsletter", "automail", "office-entry"],
  "Finance & Billing": ["erp", "cashbook", "erm", "quotes", "empanelment-work-orders"],
  "IT & Digital": ["snaptech", "marketing-ops", "security", "api-keys", "backup", "data-tools", "hq-settings"],
  "HR & Admin": ["erm", "erm-docs", "users", "applications", "work-manage", "office-entry", "data-tools"],
};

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
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentUserPerms, setCurrentUserPerms] = useState<string[]>([]);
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
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [idCardUser, setIdCardUser] = useState<StaffUser | null>(null);
  const [threeSixtyUserId, setThreeSixtyUserId] = useState<string | null>(null);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [permSearch, setPermSearch] = useState("");
  const [permDeptFilter, setPermDeptFilter] = useState("ALL");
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
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCsvText, setImportCsvText] = useState("");
  const [importDefaultPwd, setImportDefaultPwd] = useState("Hipro@1234");
  const [importingCsv, setImportingCsv] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errors: Array<{ row: number; email?: string; reason: string }>;
  } | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    emergencyContact: "",
    homeAddress: "",
    dateOfBirth: "",
    photoUrl: "",
    employeeCode: "",
    designation: "Staff Officer",
    department: "General",
    joiningDate: new Date().toISOString().split("T")[0],
    status: "ACTIVE",
    password: "",
    role: "employee",
    permissions: [] as string[],
  });

  const isCurrentUserAdmin = currentUserRole === "admin";
  const RESTRICTED_VAULT_KEYS = useMemo(
    () => new Set(["security", "api-keys", "backup", "hq-settings"]),
    []
  );
  const selectableSections = useMemo(() => {
    if (isCurrentUserAdmin) return AVAILABLE_SECTIONS;
    return AVAILABLE_SECTIONS.filter(
      (sec) => !RESTRICTED_VAULT_KEYS.has(sec.key) || currentUserPerms.includes(sec.key)
    );
  }, [isCurrentUserAdmin, currentUserPerms, RESTRICTED_VAULT_KEYS]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const me = json?.user || json?.data || (json?.id ? json : null);
        if (me) {
          setCurrentUserId(me.id || null);
          setCurrentUserRole(me.role || null);
          setCurrentUserPerms(parsePerms(me.permissions));
        }
      })
      .catch(() => {});
  }, []);

  const groupedSections = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const deptKeys =
      permDeptFilter !== "ALL" && permDeptFilter !== "SELECTED"
        ? DEPT_PERMISSION_MAP[permDeptFilter] || null
        : null;
    const groups: Record<string, typeof AVAILABLE_SECTIONS> = {};
    for (const sec of selectableSections) {
      if (permDeptFilter === "SELECTED" && !formData.permissions.includes(sec.key)) {
        continue;
      }
      if (deptKeys && !deptKeys.includes(sec.key)) {
        continue;
      }
      if (q && !sec.label.toLowerCase().includes(q) && !sec.key.toLowerCase().includes(q) && !sec.group.toLowerCase().includes(q)) {
        continue;
      }
      if (!groups[sec.group]) groups[sec.group] = [];
      groups[sec.group].push(sec);
    }
    return groups;
  }, [permSearch, permDeptFilter, formData.permissions, selectableSections]);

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
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setToast({
          message: data?.error || `Failed to load staff & roles (HTTP ${res.status})`,
          type: "error",
        });
        setUsers([]);
        return;
      }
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
      emergencyContact: "",
      homeAddress: "",
      dateOfBirth: "",
      photoUrl: "",
      employeeCode: "",
      designation: "Staff Officer",
      department: "General",
      joiningDate: new Date().toISOString().split("T")[0],
      status: "ACTIVE",
      password: "",
      role: "employee",
      permissions: [...STAFF_WORKSPACE_TAB_KEYS],
    });
    setShowPassword(false);
  };

  const isEditingRoot = Boolean(
    editingUserId && formData.email.trim().toLowerCase() === "admin@hindustanprojects.in"
  );

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (user: StaffUser) => {
    setEditingUserId(user.id);
    setPermSearch("");
    const existingPerms = parsePerms(user.permissions);
    const hasStaffTabConfig =
      existingPerms.includes("staff-tabs-configured") ||
      existingPerms.some((p) => p.startsWith("staff-"));
    const normalizedPerms = hasStaffTabConfig
      ? existingPerms.filter((p) => p !== "staff-tabs-configured")
      : Array.from(new Set([...existingPerms, ...STAFF_WORKSPACE_TAB_KEYS]));
    setFormData({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      emergencyContact: user.emergencyContact || "",
      homeAddress: user.homeAddress || "",
      dateOfBirth: user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split("T")[0] : "",
      photoUrl: user.photoUrl || "",
      employeeCode: user.employeeCode || "",
      designation: user.designation || "Staff Officer",
      department: user.department || "General",
      joiningDate: user.joiningDate ? new Date(user.joiningDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      status: user.status || "ACTIVE",
      password: "",
      role: user.role || "employee",
      permissions: normalizedPerms,
    });
    setShowPassword(false);
    setShowForm(true);
  };

  const handleCloneStaff = (user: StaffUser) => {
    setEditingUserId(null);
    setPermSearch("");
    setFormData({
      name: "",
      email: "",
      phone: "",
      emergencyContact: "",
      homeAddress: "",
      dateOfBirth: "",
      photoUrl: "",
      employeeCode: "",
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
    const headers = [
      "Emp No.",
      "Name",
      "Email",
      "Phone",
      "Role",
      "Designation",
      "Department",
      "Status",
      "Open Tasks",
      "Done Tasks",
      "GPS Check-Ins",
      "2FA",
      "Permissions",
    ];
    const rows = users.map((u) => [
      u.employeeCode || "",
      u.name,
      u.email,
      u.phone || "",
      u.role,
      u.designation || "Staff Officer",
      u.department || "General",
      u.status || "ACTIVE",
      String(u.tracking?.tasksOpen ?? 0),
      String(u.tracking?.tasksDone ?? 0),
      String(u.tracking?.checkInsTotal ?? 0),
      u.isTwoFactorEnabled ? "Enabled" : "Disabled",
      u.role === "admin" ? "ALL" : parsePerms(u.permissions).join("; "),
    ]);
    downloadExcelCsv(`hipro-staff-rbac-${new Date().toISOString().split("T")[0]}.csv`, headers, rows);
  };

  const handleDownloadSampleCsv = () => {
    downloadExcelCsv(
      "hipro-staff-import-template.csv",
      ["name", "email", "phone", "designation", "department", "employeeCode", "password", "permissions"],
      [
        [
          "Rahul Sharma",
          "rahul.sharma@hindustanprojects.in",
          "9876543210",
          "Site Engineer",
          "Engineering",
          "",
          "Hipro@1234",
          "staff-tasks|staff-sop|staff-attendance",
        ],
      ]
    );
  };

  const handleCsvFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportCsvText(text);
    setImportResult(null);
  };

  const handleSubmitCsvImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importCsvText.trim()) {
      setToast({ message: "Please select a CSV file or paste CSV rows first", type: "error" });
      return;
    }
    setImportingCsv(true);
    setImportResult(null);
    try {
      const res = await fetch("/api/admin-users/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          csvText: importCsvText,
          defaultPassword: importDefaultPwd.trim() || "Hipro@1234",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ message: json.error || "Staff CSV import failed", type: "error" });
      } else {
        setImportResult({
          importedCount: json.importedCount || 0,
          skippedCount: json.skippedCount || 0,
          errors: Array.isArray(json.errors) ? json.errors : [],
        });
        setToast({
          message: `Imported ${json.importedCount || 0} staff accounts${json.skippedCount ? ` (${json.skippedCount} skipped)` : ""}`,
          type: json.importedCount > 0 ? "success" : "error",
        });
        if (json.importedCount > 0) {
          invalidateFastCache("/api/admin-users");
          await fetchUsers();
        }
      }
    } catch {
      setToast({ message: "Network error while importing staff CSV", type: "error" });
    } finally {
      setImportingCsv(false);
    }
  };

  const isEditingSelfAsNonAdmin = Boolean(
    editingUserId && !isCurrentUserAdmin && currentUserId && editingUserId === currentUserId
  );

  const handleTogglePermission = (key: string) => {
    if (isEditingSelfAsNonAdmin) return;
    setFormData((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSelectAllGroup = (group: string) => {
    if (isEditingSelfAsNonAdmin) return;
    const groupKeys = selectableSections.filter((s) => s.group === group).map((s) => s.key);
    const allSelected = groupKeys.every((k) => formData.permissions.includes(k));
    setFormData((prev) => ({
      ...prev,
      permissions: allSelected
        ? prev.permissions.filter((p) => !groupKeys.includes(p))
        : Array.from(new Set([...prev.permissions, ...groupKeys])),
    }));
  };

  const applyPreset = (preset: (typeof ROLE_PRESETS)[number]) => {
    if (isEditingSelfAsNonAdmin) return;
    const allowedPresetPerms = isCurrentUserAdmin
      ? preset.permissions
      : preset.permissions.filter(
          (k) => !RESTRICTED_VAULT_KEYS.has(k) || currentUserPerms.includes(k)
        );
    setFormData((prev) => {
      const existingStaffTabs = prev.permissions.filter((p) => p.startsWith("staff-"));
      const keptStaffTabs = existingStaffTabs.length > 0 ? existingStaffTabs : STAFF_WORKSPACE_TAB_KEYS;
      return {
        ...prev,
        role: "employee",
        department: preset.department,
        designation: preset.designation,
        permissions: Array.from(new Set([...allowedPresetPerms, ...keptStaffTabs])),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);

    try {
      const isEdit = Boolean(editingUserId);
      const url = isEdit ? `/api/admin-users/${editingUserId}` : "/api/admin-users";
      const method = isEdit ? "PUT" : "POST";

      const payload: Record<string, any> = { ...formData, sendWelcomeEmail };
      if (isEditingSelfAsNonAdmin) {
        delete payload.permissions;
        delete payload.role;
      } else {
        payload.permissions =
          formData.role === "employee"
            ? Array.from(new Set([...formData.permissions, "staff-tabs-configured"]))
            : formData.permissions;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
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
        invalidateFastCache("/api/work/");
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload?folder=staff-photos", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const json = await res.json();
      if (res.ok && json.url) {
        setFormData((prev) => ({ ...prev, photoUrl: json.url }));
        setToast({ message: "Passport photo (DP) uploaded!", type: "success" });
      } else {
        setToast({ message: json.error || "Failed to upload photo", type: "error" });
      }
    } catch {
      setToast({ message: "Network error while uploading photo", type: "error" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSendInvite = async (user: StaffUser) => {
    const tempPassInput = window.prompt(
      `Send /staff-login email to ${user.email} (from admin@hindustanprojects.in).\n\nOptional: Enter a NEW temporary password (min 6 chars) to reset & include it in the email, or leave blank to send the login link + email only:`,
      ""
    );
    if (tempPassInput === null) return;
    const temporaryPassword = tempPassInput.trim();
    if (temporaryPassword && temporaryPassword.length < 6) {
      setToast({ message: "Temporary password must be at least 6 characters", type: "error" });
      return;
    }

    setInvitingId(user.id);
    setToast(null);
    try {
      const res = await fetch(`/api/admin-users/${user.id}/send-invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(temporaryPassword ? { temporaryPassword } : {}),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setToast({
          message: json.message || `Login portal email sent from admin@hindustanprojects.in to ${user.email}`,
          type: "success",
        });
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

  const [offboardTarget, setOffboardTarget] = useState<StaffUser | null>(null);
  const [offboardMode, setOffboardMode] = useState<"offboard" | "delete">("offboard");
  const [exitType, setExitType] = useState("RESIGNED");
  const [exitDate, setExitDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [exitReason, setExitReason] = useState("");
  const [deleteAdminPassword, setDeleteAdminPassword] = useState("");
  const [offboardErr, setOffboardErr] = useState("");
  const [offboardSubmitting, setOffboardSubmitting] = useState(false);

  const openOffboardModal = (user: StaffUser) => {
    setOffboardTarget(user);
    setOffboardMode(isCurrentUserAdmin && user.status === "LEFT" ? "delete" : "offboard");
    setExitType(user.exitType || "RESIGNED");
    setExitDate(
      user.exitDate ? new Date(user.exitDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]
    );
    setExitReason(user.exitReason || "");
    setDeleteAdminPassword("");
    setOffboardErr("");
  };

  const handleOffboardOrDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offboardTarget) return;
    setOffboardErr("");
    setOffboardSubmitting(true);
    try {
      if (offboardMode === "offboard") {
        const res = await fetch(`/api/admin-users/${offboardTarget.id}/offboard`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ exitType, exitDate, exitReason }),
        });
        const json = await res.json();
        if (!res.ok) {
          setOffboardErr(json.error || "Failed to mark employee as Left");
          return;
        }
        setToast({
          message: `"${offboardTarget.name}" marked as Ex-Employee (${exitType}). Login blocked & full records preserved.`,
          type: "success",
        });
      } else {
        if (!deleteAdminPassword.trim()) {
          setOffboardErr("Please enter your Admin password to confirm permanent deletion.");
          return;
        }
        const res = await fetch(`/api/admin-users/${offboardTarget.id}/secure-delete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ adminPassword: deleteAdminPassword }),
        });
        const json = await res.json();
        if (!res.ok) {
          setOffboardErr(json.error || "Failed to permanently delete account");
          return;
        }
        setToast({ message: `User "${offboardTarget.name}" permanently deleted.`, type: "success" });
      }
      setOffboardTarget(null);
      fetchUsers();
    } catch {
      setOffboardErr("Network error occurred. Please try again.");
    } finally {
      setOffboardSubmitting(false);
    }
  };

  const departmentOptions = useMemo(() => {
    return Array.from(new Set([...DEFAULT_DEPARTMENTS, ...customDepartments, ...summary.departments])).sort();
  }, [customDepartments, summary.departments]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 px-0 sm:px-2">
      {/* ── Top Header Banner ── */}
      <div className="rounded-3xl bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_4px_30px_rgba(15,23,42,0.03)] p-4 sm:p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors mb-2.5 group"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Cockpit</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm ring-1 ring-black/5">
              <UsersIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 font-mono">
                  RBAC Matrix
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-mono">
                  {summary.active} Active · {summary.total}
                </span>
              </div>
              <h1 className="text-base sm:text-xl md:text-2xl font-black text-slate-900 font-display tracking-tight mt-0.5 leading-snug">
                Staff Directory &amp; Access Control
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1">
                Module-by-module RBAC across HiPRO, HBS, Vendor Hub &amp; Global Ops.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setImportResult(null);
              setShowImportModal(true);
            }}
            className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={users.length === 0}
            className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-2xs disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPrintReport(true)}
            disabled={users.length === 0}
            className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-2xs disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Print / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => (showForm ? (setShowForm(false), resetForm()) : openCreateForm())}
            className="h-10 sm:h-9 inline-flex items-center justify-center gap-1.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap"
          >
            {showForm ? "Close Form" : <><Plus className="w-4 h-4 shrink-0" /> <span>Add Staff</span></>}
          </button>
        </div>
      </div>

      {/* ── KPI Summary Strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 sm:p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Total Accounts</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{summary.total}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/80 p-3.5 sm:p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 font-mono">Active Staff</p>
          <p className="text-2xl font-black text-emerald-800 mt-1">{summary.active}</p>
        </div>
        <div className="rounded-2xl bg-red-50/60 border border-red-200/80 p-3.5 sm:p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-red-700 font-mono">Inactive / Paused</p>
          <p className="text-2xl font-black text-red-800 mt-1">{summary.inactive}</p>
        </div>
        <div className="rounded-2xl bg-amber-50/60 border border-amber-200/80 p-3.5 sm:p-4 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 font-mono">Master Admins</p>
          <p className="text-2xl font-black text-amber-800 mt-1">{summary.admins}</p>
        </div>
        <div className="rounded-2xl bg-blue-50/60 border border-blue-200/80 px-4 py-3 sm:p-4 shadow-2xs col-span-2 sm:col-span-1 flex sm:block items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 font-mono">Departments</p>
          <p className="text-xl sm:text-2xl font-black text-blue-800 sm:mt-1">{departmentOptions.length}</p>
        </div>
      </div>

      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-xs ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss alert" className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-black/5 text-slate-500 cursor-pointer shrink-0">✕</button>
        </div>
      )}

      {/* ── Create / Edit Staff Modal Sheet ── */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 font-mono">
                    {editingUserId ? "Edit Staff & RBAC" : "New Staff Account"}
                  </span>
                  {formData.role === "employee" && (
                    <button
                      type="button"
                      onClick={() => document.getElementById("rbac-permissions-matrix")?.scrollIntoView({ behavior: "smooth" })}
                      className="text-[10px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-0.5 rounded-full border border-indigo-200 cursor-pointer whitespace-nowrap"
                    >
                      Jump to Permissions ({formData.permissions.length}) ↓
                    </button>
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 mt-1 truncate">
                  {editingUserId ? "Update Profile, Department & Access" : "Configure Staff Profile & Permissions"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                aria-label="Close staff modal"
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
            {formData.role === "employee" && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 mr-1 inline-flex items-center gap-1 shrink-0">
                  <Sparkles className="w-3 h-3 text-blue-500" /> Presets:
                </span>
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="h-9 sm:h-8 px-3 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-[11px] sm:text-[10px] font-bold text-slate-700 border border-slate-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Employee No. / Code *
              </label>
              <input
                required
                type="text"
                value={formData.employeeCode}
                onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value.toUpperCase() })}
                className="w-full min-h-[44px] sm:min-h-0 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-mono font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                placeholder="e.g. HP-EMP-001"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Full Name *
              </label>
              <input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                placeholder="e.g. Ramesh Sharma"
              />
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Official Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  required
                  type="email"
                  disabled={isEditingRoot}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  placeholder="ramesh@hindustanprojects.in"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Emergency Contact Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-rose-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="text"
                  value={formData.emergencyContact}
                  onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="Family / Guardian +91..."
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Date of Birth (DOB)
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Home / Permanent Address
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="text"
                  value={formData.homeAddress}
                  onChange={(e) => setFormData({ ...formData, homeAddress: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="House No., Street, City, PIN Code"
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
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <input
                    type="text"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="New department name..."
                    className="flex-1 min-w-0 w-full sm:w-auto min-h-[44px] sm:min-h-0 bg-white border border-blue-300 rounded-xl px-3 py-2 text-base sm:text-xs text-slate-900 font-semibold focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                  <button
                    type="button"
                    disabled={addingDept}
                    onClick={handleAddDepartment}
                    className="h-10 sm:h-auto px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs disabled:opacity-50 cursor-pointer shrink-0 w-full sm:w-auto"
                  >
                    {addingDept ? "..." : "Save"}
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Building2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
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
                <Briefcase className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder="e.g. Site Engineer / Manager"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Joining Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  type="date"
                  value={formData.joiningDate}
                  onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                {editingUserId ? "Reset Password (Optional)" : "Initial Password *"}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3.5 top-3.5 sm:top-3" />
                <input
                  required={!editingUserId}
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-mono focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                  placeholder={editingUserId ? "Leave blank to keep existing" : "Min 6 characters"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-2.5 sm:top-2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Access Role *
              </label>
              <select
                disabled={isEditingRoot || !isCurrentUserAdmin}
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <option value="employee">Staff / Officer (Scoped Access)</option>
                {isCurrentUserAdmin && (
                  <option value="admin">Super Admin (Full HQ Access)</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-slate-600 font-bold uppercase tracking-wider mb-1 text-[11px]">
                Account Status
              </label>
              <select
                disabled={isEditingRoot}
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-slate-900 font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <option value="ACTIVE">ACTIVE (Login Allowed)</option>
                <option value="INACTIVE">INACTIVE (Suspended)</option>
              </select>
            </div>

            <div className="md:col-span-2 lg:col-span-3 flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
              <div className="w-16 h-20 sm:w-20 sm:h-24 rounded-xl bg-white border-2 border-dashed border-slate-300 overflow-hidden flex items-center justify-center shrink-0">
                {formData.photoUrl ? (
                  <img
                    src={formData.photoUrl}
                    alt="Staff DP"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] font-bold text-slate-400 text-center px-1">
                    Photo
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap">
                    {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{uploadingPhoto ? "Uploading..." : "Upload Photo (DP)"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {formData.photoUrl && (
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, photoUrl: "" }))}
                      className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-red-600 text-xs font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={formData.photoUrl}
                  onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                  placeholder="Or paste photo URL..."
                  className="w-full min-h-[40px] sm:min-h-0 px-3 py-2 bg-white border border-slate-200 rounded-xl text-base sm:text-[11px] text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Granular Grouped Permissions with Search */}
          {formData.role === "employee" && (
            <div id="rbac-permissions-matrix" className="space-y-4 pt-2 border-t border-slate-100">
              {isEditingSelfAsNonAdmin && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 font-semibold">
                  Self-RBAC lock: You can update your profile photo or contact details here, while your own module permissions can only be modified by Super Admin or another Staff Manager.
                </div>
              )}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
                <div>
                  <label className="text-slate-800 text-xs font-bold uppercase tracking-wider block">
                    Assigned Portal Permissions ({formData.permissions.length} selected)
                  </label>
                  <p className="text-[11px] text-slate-500">
                    All checked Portal &amp; Staff modules show automatically inside the employee&apos;s Staff App &amp; Sidebar.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                  <select
                    value={permDeptFilter}
                    onChange={(e) => setPermDeptFilter(e.target.value)}
                    className="min-h-[40px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-base sm:text-xs font-semibold text-slate-800 outline-none"
                  >
                    <option value="ALL">All Departments (Show All)</option>
                    <option value="SELECTED">Selected Only ({formData.permissions.length})</option>
                    {Object.keys(DEPT_PERMISSION_MAP).map((dept) => (
                      <option key={dept} value={dept}>
                        Dept: {dept}
                      </option>
                    ))}
                  </select>
                  {DEPT_PERMISSION_MAP[permDeptFilter !== "ALL" && permDeptFilter !== "SELECTED" ? permDeptFilter : formData.department] && !isEditingSelfAsNonAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetDept =
                          permDeptFilter !== "ALL" && permDeptFilter !== "SELECTED"
                            ? permDeptFilter
                            : formData.department;
                        const rawKeys = DEPT_PERMISSION_MAP[targetDept] || [];
                        const keys = isCurrentUserAdmin
                          ? rawKeys
                          : rawKeys.filter(
                              (k) => !RESTRICTED_VAULT_KEYS.has(k) || currentUserPerms.includes(k)
                            );
                        setFormData((prev) => ({
                          ...prev,
                          permissions: Array.from(new Set([...prev.permissions, ...keys])),
                        }));
                      }}
                      className="h-10 sm:h-auto px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs sm:text-[11px] font-bold cursor-pointer max-w-full truncate"
                    >
                      + Auto-Select {permDeptFilter !== "ALL" && permDeptFilter !== "SELECTED" ? permDeptFilter : formData.department}
                    </button>
                  )}
                  <div className="relative w-full sm:w-52">
                    <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3 sm:top-2.5" />
                    <input
                      type="text"
                      value={permSearch}
                      onChange={(e) => setPermSearch(e.target.value)}
                      placeholder="Filter permissions..."
                      className="w-full min-h-[40px] sm:min-h-0 pl-9 sm:pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 focus:bg-white outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3.5">
                {Object.entries(groupedSections).map(([groupName, items]) => {
                  const fullGroupItems = selectableSections.filter((s) => s.group === groupName);
                  const allGroupChecked = fullGroupItems.every((i) => formData.permissions.includes(i.key));
                  return (
                    <div key={groupName} className="rounded-2xl bg-slate-50/70 border border-slate-200/80 p-3.5 sm:p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-slate-800 font-mono">
                          {groupName} ({items.filter((i) => formData.permissions.includes(i.key)).length}/{items.length})
                        </span>
                        {!isEditingSelfAsNonAdmin && (
                          <button
                            type="button"
                            onClick={() => handleSelectAllGroup(groupName)}
                            className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            {allGroupChecked ? "Clear Group" : "Select All"}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {items.map((section) => {
                          const isChecked = formData.permissions.includes(section.key);
                          return (
                            <label
                              key={section.key}
                              className={`min-h-[42px] px-3 py-2 rounded-xl border flex items-center gap-2.5 transition-all ${
                                isEditingSelfAsNonAdmin ? "opacity-65 cursor-not-allowed" : "cursor-pointer"
                              } ${
                                isChecked
                                  ? "bg-blue-50 border-blue-300 ring-1 ring-blue-500/20 text-blue-950 font-bold"
                                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100/70"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isEditingSelfAsNonAdmin}
                                checked={isChecked}
                                onChange={() => handleTogglePermission(section.key)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer shrink-0 disabled:cursor-not-allowed"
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
            </div>

            {/* Sticky Modal Footer */}
            <div className="px-4 sm:px-6 py-3 pb-[calc(0.85rem+env(safe-area-inset-bottom))] sm:py-4 border-t border-slate-100 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
              {!editingUserId ? (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sendWelcomeEmail}
                    onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer shrink-0"
                  />
                  <span>Send Welcome Email</span>
                </label>
              ) : (
                <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
                  Changes sync live to Staff App
                </span>
              )}
              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                  className="h-11 sm:h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  disabled={submitting}
                  type="submit"
                  className="h-11 sm:h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-xs disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 shrink-0" />}
                  <span>{submitting ? "Saving..." : editingUserId ? "Save Changes" : "Create Staff"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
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
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute left-3 top-3.5 sm:top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone..."
              className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-blue-500/20 outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="all">All Role Tiers</option>
            <option value="admin">Master Admin</option>
            <option value="employee">Staff / Officer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs text-slate-800 font-semibold focus:bg-white outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive / Suspended</option>
            <option value="LEFT">Ex-Employees / Left Job</option>
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs text-slate-800 font-semibold focus:bg-white outline-none"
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
            className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-base sm:text-xs text-slate-800 font-semibold focus:bg-white outline-none"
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
          <>
            {/* Mobile App-Style Employee Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {users.map((user) => {
                const isRoot = user.email === "admin@hindustanprojects.in";
                const canManageUser = isCurrentUserAdmin || user.role !== "admin";
                const isActive = (user.status || "ACTIVE") === "ACTIVE";
                const perms = parsePerms(user.permissions);
                return (
                  <div key={`m-${user.id}`} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs uppercase shrink-0 overflow-hidden border border-slate-200">
                          {user.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.photoUrl} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                            user.name?.charAt(0) || "U"
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9px] font-black font-mono">
                              {user.employeeCode || (user.role === "admin" ? "HP-ADM" : "HP-EMP")}
                            </span>
                            <p className="text-xs font-black text-slate-900 truncate">{user.name}</p>
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 truncate">{user.email}</p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {user.designation || "Staff Officer"} · {user.department || "General"}
                          </p>
                        </div>
                      </div>
                      {!isRoot && user.role !== "admin" && user.status !== "LEFT" && canManageUser ? (
                        <button
                          type="button"
                          disabled={togglingId === user.id}
                          onClick={() => handleToggleStatus(user)}
                          title="Tap to toggle Active / Inactive status"
                          className={`px-2.5 py-1 rounded-full text-[9px] font-bold font-mono border shrink-0 cursor-pointer disabled:opacity-50 ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {togglingId === user.id ? "..." : isActive ? "ACTIVE" : "INACTIVE"}
                        </button>
                      ) : (
                        <span
                          className={`px-2.5 py-1 rounded-full text-[9px] font-bold font-mono border shrink-0 ${
                            user.status === "LEFT"
                              ? "bg-slate-800 text-white border-slate-900"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {user.status === "LEFT" ? `EX · ${user.exitType || "LEFT"}` : "ACTIVE"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] bg-slate-50 rounded-xl px-3 py-2 border border-slate-200/70">
                      <span className="font-bold text-slate-700">
                        Tasks: {user.tracking?.tasksOpen ?? 0} Open · {user.tracking?.tasksDone ?? 0} Done
                      </span>
                      <span className="font-mono text-slate-500">
                        {user.role === "admin" ? "Full Access" : `${perms.filter((p) => p !== "staff-tabs-configured").length} perms`}
                        {user.lastLoginAt ? " · ✓ Activated" : " · ⏳ Pending"}
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className={`grid ${canManageUser ? "grid-cols-2" : "grid-cols-1"} gap-2`}>
                        <button
                          type="button"
                          onClick={() => setThreeSixtyUserId(user.id)}
                          title="Open Employee 360° Complete Record"
                          className="h-10 px-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                        >
                          <span className="font-mono font-black text-[10px]">360°</span>
                          <span>Record</span>
                        </button>
                        {canManageUser && (
                          <button
                            type="button"
                            onClick={() => openEditForm(user)}
                            title={isRoot ? "Edit Admin" : "Edit Staff & Permissions"}
                            className="h-10 px-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" />
                            <span>{isRoot ? "Edit Admin" : "Edit & Access"}</span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIdCardUser(user)}
                          title="View Official Employee ID Card"
                          className="h-9 flex-1 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>ID Card</span>
                        </button>
                        {!isRoot && canManageUser && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCloneStaff(user)}
                              title="Clone role & permissions to new staff"
                              className="h-9 px-2.5 inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              Clone
                            </button>
                            <button
                              type="button"
                              disabled={invitingId === user.id}
                              onClick={() => handleSendInvite(user)}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer shrink-0"
                              title="Send login credentials email"
                              aria-label="Send login credentials email"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openOffboardModal(user)}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer shrink-0"
                              title="Offboard (Mark Left) or Delete"
                              aria-label="Offboard or delete staff"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {user.phone && (
                          <a
                            href={`tel:${user.phone}`}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-bold shrink-0"
                            title="Call Staff"
                            aria-label="Call staff"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 uppercase tracking-wider font-mono text-[11px]">
                  <th className="px-4 py-3.5 font-bold">Staff Identity</th>
                  <th className="px-4 py-3.5 font-bold">Department &amp; Role</th>
                  <th className="px-4 py-3.5 font-bold">Status</th>
                  <th className="px-4 py-3.5 font-bold">Live Tracking</th>
                  <th className="px-4 py-3.5 font-bold">Permissions</th>
                  <th className="px-4 py-3.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const isRoot = user.email === "admin@hindustanprojects.in";
                  const canManageUser = isCurrentUserAdmin || user.role !== "admin";
                  const isActive = (user.status || "ACTIVE") === "ACTIVE";
                  const perms = parsePerms(user.permissions);
                  const visiblePerms = perms.slice(0, 4);
                  const extraCount = perms.length - visiblePerms.length;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xs uppercase shrink-0 overflow-hidden border border-slate-200">
                            {user.photoUrl ? (
                              <img src={user.photoUrl} alt={user.name} className="w-full h-full object-cover" />
                            ) : (
                              user.name?.charAt(0) || "U"
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-slate-900 text-xs whitespace-nowrap">{user.name}</p>
                              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[9px] font-black font-mono whitespace-nowrap">
                                {user.employeeCode || (user.role === "admin" ? "HP-ADM" : "HP-EMP")}
                              </span>
                              {user.isTwoFactorEnabled && (
                                <span
                                  title="2FA Enabled"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold font-mono whitespace-nowrap"
                                >
                                  <KeyRound className="w-2.5 h-2.5" /> 2FA
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 font-mono text-[11px] truncate">{user.email}</p>
                            {user.phone && (
                              <p className="text-slate-400 font-mono text-[10px]">{user.phone}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 space-y-1 whitespace-nowrap">
                        <div>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md border whitespace-nowrap ${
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

                      <td className="px-4 py-3.5 space-y-1.5 whitespace-nowrap">
                        {isRoot || user.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono whitespace-nowrap">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ACTIVE</span>
                          </span>
                        ) : user.status === "LEFT" ? (
                          <div className="space-y-1">
                            <span
                              title={user.exitReason || "Ex-Employee / Left Job"}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-white border border-slate-900 font-mono whitespace-nowrap"
                            >
                              <XCircle className="w-3 h-3 text-rose-400" />
                              <span>EX-EMP · {user.exitType || "LEFT"}</span>
                            </span>
                            {user.exitDate && (
                              <p className="text-[9px] text-slate-500 font-mono">
                                Left {new Date(user.exitDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" })}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={togglingId === user.id}
                            onClick={() => handleToggleStatus(user)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border font-mono transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap ${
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
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold font-mono whitespace-nowrap">
                              ✓ Activated · {new Date(user.lastLoginAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold font-mono whitespace-nowrap">
                              ⏳ Pending First Login
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 space-y-1.5 min-w-[175px]">
                        <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
                          <ListTodo className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="font-bold text-slate-800">
                            {user.tracking?.tasksOpen ?? 0} Open
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-emerald-700 font-semibold">
                            {user.tracking?.tasksDone ?? 0} Done
                          </span>
                        </div>
                        {user.tracking?.lastCheckIn ? (
                          <Link
                            href="/admin/work/field"
                            className="flex items-start gap-1.5 text-[10px] text-slate-600 hover:text-blue-700"
                          >
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">
                              {user.tracking.lastCheckIn.locationLabel || `${user.tracking.lastCheckIn.latitude.toFixed(4)}, ${user.tracking.lastCheckIn.longitude.toFixed(4)}`}
                              {" · "}
                              {new Date(user.tracking.lastCheckIn.createdAt).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 whitespace-nowrap">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>No GPS visit yet ({user.tracking?.checkInsTotal ?? 0})</span>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {user.role === "admin" ? (
                          <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold font-mono text-[10px] bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg whitespace-nowrap">
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            All Portals · Master Access
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {perms.length === 0 ? (
                              <span className="text-slate-400 whitespace-nowrap">No scoped permissions</span>
                            ) : (
                              <>
                                {visiblePerms.map((p) => (
                                  <span
                                    key={p}
                                    className="bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] rounded font-mono border border-slate-200 whitespace-nowrap"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {extraCount > 0 && (
                                  <span
                                    title={perms.join(", ")}
                                    className="bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] rounded font-mono border border-blue-200 font-bold whitespace-nowrap"
                                  >
                                    +{extraCount} more
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setThreeSixtyUserId(user.id)}
                            title="Open Unified 360° Employee Record"
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-all cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setIdCardUser(user)}
                            title="View Official Employee ID Card"
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-all cursor-pointer"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                          {canManageUser && (
                            <button
                              type="button"
                              onClick={() => openEditForm(user)}
                              title={isRoot ? "Edit Root Admin profile details" : "Edit staff & permissions"}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {!isRoot && canManageUser && (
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
                                onClick={() => handleCloneStaff(user)}
                                title="Clone role & permissions to new staff"
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all cursor-pointer"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <Link
                                href="/admin/work/attendance"
                                title="Set Employee Shift Timing & Attendance"
                                className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                              >
                                <Clock className="w-4 h-4" />
                              </Link>
                            </>
                          )}
                          {!isRoot && user.role !== "admin" ? (
                            <button
                              type="button"
                              onClick={() => openOffboardModal(user)}
                              title="Offboard (Mark Left) or Permanently Delete"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : isRoot || !canManageUser ? (
                            <span
                              title="Protected Admin Account"
                              className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-md font-mono font-bold px-2 py-0.5 ml-1"
                            >
                              <Lock className="w-3 h-3" /> {isRoot ? "Root" : "Admin"}
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Official Employee ID Card Modal */}
      {idCardUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIdCardUser(null)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md max-h-[90dvh] overflow-y-auto pb-[env(safe-area-inset-bottom)] sm:pb-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-widest text-blue-300 font-bold">
                  Hindustan Projects Group
                </p>
                <h3 className="text-base font-black tracking-tight mt-0.5 truncate">
                  Official Employee ID Card
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIdCardUser(null)}
                aria-label="Close ID card"
                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-24 h-28 rounded-2xl bg-slate-100 border-2 border-slate-200 overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
                  {idCardUser.photoUrl ? (
                    <img
                      src={idCardUser.photoUrl}
                      alt={idCardUser.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-black text-slate-400 uppercase">
                      {idCardUser.name?.charAt(0) || "U"}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black font-mono">
                      {idCardUser.employeeCode || (idCardUser.role === "admin" ? "HP-ADM-001" : "HP-EMP")}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono border ${
                        idCardUser.status === "LEFT"
                          ? "bg-slate-800 text-white border-slate-900"
                          : (idCardUser.status || "ACTIVE") === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {idCardUser.status === "LEFT"
                        ? `EX-EMP · ${idCardUser.exitType || "LEFT"}`
                        : (idCardUser.status || "ACTIVE").toUpperCase()}
                    </span>
                  </div>
                  <h4 className="text-lg font-black text-slate-900 truncate">{idCardUser.name}</h4>
                  <p className="text-xs font-bold text-blue-700">
                    {idCardUser.designation || "Staff Officer"}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Dept: {idCardUser.department || "General"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Official Email</p>
                  <p className="font-mono font-semibold text-slate-800 truncate">{idCardUser.email}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Phone</p>
                  <p className="font-mono font-semibold text-slate-800">{idCardUser.phone || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Joining Date</p>
                  <p className="font-mono font-semibold text-slate-800">
                    {idCardUser.joiningDate
                      ? new Date(idCardUser.joiningDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Portal Activation</p>
                  <p className="font-mono font-semibold text-slate-800">
                    {idCardUser.lastLoginAt ? "✓ Activated" : "⏳ Pending"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Date of Birth (DOB)</p>
                  <p className="font-mono font-semibold text-slate-800">
                    {idCardUser.dateOfBirth
                      ? new Date(idCardUser.dateOfBirth).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-rose-500">Emergency Contact</p>
                  <p className="font-mono font-semibold text-slate-800">{idCardUser.emergencyContact || "—"}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Home Address</p>
                  <p className="font-semibold text-slate-800 leading-snug">{idCardUser.homeAddress || "—"}</p>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Assigned Portal Access
                </p>
                {idCardUser.role === "admin" ? (
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold font-mono">
                    Master Admin · Full Unrestricted Access
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {parsePerms(idCardUser.permissions).length === 0 ? (
                      <span className="text-xs text-slate-400">WorkSphere Staff Workspace</span>
                    ) : (
                      parsePerms(idCardUser.permissions).map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-mono"
                        >
                          {p}
                        </span>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/80 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-black uppercase tracking-wider text-indigo-900">
                    Employee Activity &amp; Live Tracking
                  </p>
                  <span className="text-[10px] font-mono text-indigo-700 font-bold">
                    {idCardUser.tracking?.checkInsTotal ?? 0} GPS Visits
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                    <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                      <ListTodo className="w-3 h-3 text-indigo-600" /> WorkSphere Tasks
                    </p>
                    <p className="font-black text-slate-900 mt-0.5">
                      {idCardUser.tracking?.tasksOpen ?? 0} Open · {idCardUser.tracking?.tasksDone ?? 0} Done
                    </p>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-indigo-100">
                    <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-600" /> Last Portal Login
                    </p>
                    <p className="font-bold text-slate-800 mt-0.5 text-[11px]">
                      {idCardUser.lastLoginAt
                        ? new Date(idCardUser.lastLoginAt).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Not logged in yet"}
                    </p>
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-indigo-100 text-[11px]">
                  <p className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-600" /> Latest GPS Check-In
                  </p>
                  {idCardUser.tracking?.lastCheckIn ? (
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {idCardUser.tracking.lastCheckIn.locationLabel ||
                        `${idCardUser.tracking.lastCheckIn.latitude.toFixed(5)}, ${idCardUser.tracking.lastCheckIn.longitude.toFixed(5)}`}
                      {idCardUser.tracking.lastCheckIn.accuracyMeters != null
                        ? ` (±${Math.round(idCardUser.tracking.lastCheckIn.accuracyMeters)}m)`
                        : ""}
                      {" · "}
                      {new Date(idCardUser.tracking.lastCheckIn.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  ) : (
                    <p className="text-slate-400 mt-0.5">No field GPS check-ins recorded yet</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <p className="text-[10px] font-mono text-slate-400">
                  Login Portal: /staff-login
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    href="/admin/work/tasks"
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold"
                  >
                    Tasks
                  </Link>
                  <Link
                    href="/admin/work/field"
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                  >
                    Live Field Map
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modern Staff Offboarding & Password-Protected Delete Modal */}
      {offboardTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOffboardTarget(null)}
        >
          <form
            onSubmit={handleOffboardOrDeleteSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90dvh] overflow-y-auto"
          >
            <div className="bg-slate-900 text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Staff Separation &amp; Account Control
                </p>
                <h3 className="text-base font-black truncate">
                  {offboardTarget.name} ({offboardTarget.employeeCode || "Staff"})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOffboardTarget(null)}
                aria-label="Close offboarding modal"
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4">
              {/* Mode Switcher */}
              <div className={`grid ${isCurrentUserAdmin ? "grid-cols-2" : "grid-cols-1"} gap-1.5 p-1 rounded-2xl bg-slate-100 text-xs`}>
                <button
                  type="button"
                  onClick={() => {
                    setOffboardMode("offboard");
                    setOffboardErr("");
                  }}
                  className={`h-10 px-3 rounded-xl font-bold transition cursor-pointer whitespace-nowrap ${
                    offboardMode === "offboard"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Mark Ex-Employee
                </button>
                {isCurrentUserAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setOffboardMode("delete");
                      setOffboardErr("");
                    }}
                    className={`h-10 px-3 rounded-xl font-bold transition cursor-pointer whitespace-nowrap ${
                      offboardMode === "delete"
                        ? "bg-red-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-red-700"
                    }`}
                  >
                    Permanent Delete
                  </button>
                )}
              </div>

              {offboardErr && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                  {offboardErr}
                </div>
              )}

              {offboardMode === "offboard" ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-blue-50 border border-blue-200 p-3 text-[11px] text-blue-900">
                    <strong>Recommended:</strong> Marks employee as <strong>EX-EMPLOYEE (LEFT)</strong>, blocks login immediately, and keeps all their tasks, Daily SOP reports, attendance, payslips &amp; KYC documents safely in company records.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Separation Type *</label>
                      <select
                        value={exitType}
                        onChange={(e) => setExitType(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold text-base sm:text-xs"
                      >
                        <option value="RESIGNED">Resigned (Self Exit)</option>
                        <option value="TERMINATED">Terminated</option>
                        <option value="CONTRACT_ENDED">Contract Ended</option>
                        <option value="RETIRED">Retired</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Last Working / Exit Date</label>
                      <input
                        type="date"
                        value={exitDate}
                        onChange={(e) => setExitDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 font-semibold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Exit Remarks / Handover Note</label>
                    <textarea
                      rows={2}
                      value={exitReason}
                      onChange={(e) => setExitReason(e.target.value)}
                      placeholder="e.g. Left for personal reasons, ID card & assets returned..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-[11px] text-red-900">
                    <strong>Warning:</strong> Permanently deleting an account cannot be undone. Enter your <strong>Master Admin Password</strong> to authorize this deletion.
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Your Admin Password *</label>
                    <div className="relative">
                      <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="password"
                        required
                        value={deleteAdminPassword}
                        onChange={(e) => setDeleteAdminPassword(e.target.value)}
                        placeholder="Enter your Admin login password..."
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:bg-white focus:border-red-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOffboardTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={offboardSubmitting}
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50 ${
                    offboardMode === "offboard"
                      ? "bg-slate-900 hover:bg-slate-800"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {offboardSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>
                    {offboardSubmitting
                      ? "Processing..."
                      : offboardMode === "offboard"
                      ? "Mark as Ex-Employee & Block Login"
                      : "Verify Password & Delete"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {threeSixtyUserId && (
        <Employee360Modal
          employeeId={threeSixtyUserId}
          onClose={() => setThreeSixtyUserId(null)}
          onDataUpdated={fetchUsers}
        />
      )}

      {/* Bulk Staff CSV Import Modal */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowImportModal(false)}
        >
          <form
            onSubmit={handleSubmitCsvImport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900">Bulk Import Staff via CSV</h2>
                  <p className="text-[11px] text-slate-500">
                    Upload Excel/CSV sheet to create Employee accounts in one step (Super Admin role cannot be imported via CSV).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200 p-3">
              <div>
                <p className="font-bold text-slate-800">Step 1: Use Standard CSV Format</p>
                <p className="text-[11px] text-slate-500">
                  Columns: <span className="font-mono">name, email, phone, designation, department, employeeCode, password, permissions</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-white border border-slate-200 text-slate-800 font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample CSV</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Choose CSV File</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileSelect}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs file:mr-2 file:px-2.5 file:py-1 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Default Temp Password</label>
                <input
                  type="text"
                  value={importDefaultPwd}
                  onChange={(e) => setImportDefaultPwd(e.target.value)}
                  placeholder="Hipro@1234"
                  className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl px-3 font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Or Paste CSV Text ({parseCsvText(importCsvText).length} parsed rows)
              </label>
              <textarea
                rows={5}
                value={importCsvText}
                onChange={(e) => setImportCsvText(e.target.value)}
                placeholder="name,email,phone,designation,department&#10;Amit Kumar,amit@hindustanprojects.in,9876500001,Civil Supervisor,Engineering"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 font-mono text-[11px]"
              />
            </div>

            {importResult && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center gap-3 font-bold">
                  <span className="text-emerald-700">✓ Imported: {importResult.importedCount}</span>
                  <span className="text-amber-700">Skipped: {importResult.skippedCount}</span>
                </div>
                {importResult.errors.length > 0 && (
                  <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-rose-700">
                    {importResult.errors.map((er, i) => (
                      <p key={i}>
                        Row {er.row} {er.email ? `(${er.email})` : ""}: {er.reason}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={importingCsv || !importCsvText.trim()}
                className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {importingCsv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{importingCsv ? "Importing..." : "Import Staff Now"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <PrintableReportSheet
        isOpen={showPrintReport}
        onClose={() => setShowPrintReport(false)}
        title="Staff Directory & Access Control Report"
        subtitle="Active & Ex-Employee HR Register with Role & Department Summary"
        ventureName="Human Resources & RBAC"
        filtersSummary={[
          { label: "Role", value: roleFilter },
          { label: "Status", value: statusFilter },
          { label: "Department", value: departmentFilter },
        ]}
        kpis={[
          { label: "Total Accounts", value: summary.total, tone: "slate" },
          { label: "Active Staff", value: summary.active, tone: "emerald" },
          { label: "Inactive / Ex", value: summary.inactive, tone: "rose" },
          { label: "Master Admins", value: summary.admins, tone: "indigo" },
        ]}
        columns={[
          { key: "code", label: "Emp Code" },
          { key: "name", label: "Full Name" },
          { key: "email", label: "Email" },
          { key: "phone", label: "Phone" },
          { key: "designation", label: "Designation" },
          { key: "department", label: "Department" },
          { key: "role", label: "Role" },
          { key: "status", label: "Status" },
        ]}
        rows={users.map((u) => ({
          code: u.employeeCode || "-",
          name: u.name,
          email: u.email,
          phone: u.phone || "-",
          designation: u.designation || "Staff Officer",
          department: u.department || "General",
          role: u.role.toUpperCase(),
          status: u.status,
        }))}
        onDownloadCsv={handleExportCsv}
      />
    </div>
  );
}
