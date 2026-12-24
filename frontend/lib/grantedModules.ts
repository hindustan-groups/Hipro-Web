export interface GrantedModuleItem {
  id: string;
  title: string;
  subtitle: string;
  category:
    | "WorkSphere"
    | "CRM & Sales"
    | "ERP & Accounts"
    | "HiPRO Web"
    | "Hind Building"
    | "Vendor Hub"
    | "Ventures & Tools";
  href: string;
  portalTarget: "staff" | "admin";
  badge: string;
  tone: "indigo" | "blue" | "emerald" | "amber" | "orange" | "violet" | "slate";
}

export function parseUserPermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      .map((p) => p.trim());
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((p): p is string => typeof p === "string" && p.trim().length > 0).map((p) => p.trim())
        : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function hasAnyConsolePermission(rawPermissions: unknown): boolean {
  const perms = parseUserPermissions(rawPermissions);
  return perms.some((p) => !p.startsWith("staff-"));
}

/**
 * Resolves all extra portal/module permissions granted to an employee in `/admin/users`
 * into concrete, clickable workspaces (either inside `/staff` or bridged cleanly to `/admin/*`).
 */
export function getGrantedModulesForStaff(rawPermissions: unknown): GrantedModuleItem[] {
  const perms = new Set(parseUserPermissions(rawPermissions));
  const has = (k: string) => perms.has(k);
  const hasAny = (keys: string[]) => keys.some((k) => perms.has(k));

  const items: GrantedModuleItem[] = [];
  const seenHrefs = new Set<string>();
  const add = (item: GrantedModuleItem) => {
    if (seenHrefs.has(item.href)) return;
    seenHrefs.add(item.href);
    items.push(item);
  };

  const isWorkMgr = has("work-manage");

  // ── 1. Reception / CRM / Inventory (Directly inside Staff Portal + Full Console when applicable) ──
  if (has("office-entry")) {
    add({
      id: "staff-office-entry",
      title: "In-Office Entry",
      subtitle: "Visitor gate passes & reception logs",
      category: "CRM & Sales",
      href: "/staff/office-entry",
      portalTarget: "staff",
      badge: "Counter",
      tone: "indigo",
    });
  }

  if (hasAny(["crm", "leads", "quotes", "contacts", "marketing-ops"])) {
    add({
      id: "staff-crm",
      title: "CRM Pipeline",
      subtitle: "Manage assigned leads & follow-ups",
      category: "CRM & Sales",
      href: "/staff/crm",
      portalTarget: "staff",
      badge: "CRM",
      tone: "indigo",
    });
    add({
      id: "staff-quotations",
      title: "Quotations & Clients",
      subtitle: "Prepare GST client quotes & PDFs",
      category: "CRM & Sales",
      href: "/staff/quotations",
      portalTarget: "staff",
      badge: "Quotes",
      tone: "blue",
    });
  }

  if (hasAny(["erp", "freshinbasket", "snaptech"])) {
    add({
      id: "staff-erp",
      title: "Inventory & Assets",
      subtitle: "Stock IN/OUT movements & company assets",
      category: "ERP & Accounts",
      href: "/staff/erp",
      portalTarget: "staff",
      badge: "ERP",
      tone: "emerald",
    });
  }

  // ── 2. Full Manager & Finance / ERM Consoles ──
  if (has("crm")) {
    add({
      id: "admin-work-crm",
      title: "CRM Manager Console",
      subtitle: "Team leads, source sync & bulk tools",
      category: "CRM & Sales",
      href: "/admin/work/crm",
      portalTarget: "admin",
      badge: "Manager",
      tone: "indigo",
    });
  }

  if (has("erp")) {
    add({
      id: "admin-work-vendors",
      title: "Suppliers & POs",
      subtitle: "Purchase orders & auto stock-in",
      category: "ERP & Accounts",
      href: "/admin/work/vendors",
      portalTarget: "admin",
      badge: "PO",
      tone: "emerald",
    });
    add({
      id: "admin-work-finance",
      title: "Expenses & Invoices",
      subtitle: "Approve staff bills & GST client invoices",
      category: "ERP & Accounts",
      href: "/admin/work/finance",
      portalTarget: "admin",
      badge: "Finance",
      tone: "emerald",
    });
  }

  if (has("erm")) {
    add({
      id: "admin-work-payroll",
      title: "ERM & Payroll",
      subtitle: "Salary structures, payslips & payouts",
      category: "WorkSphere",
      href: "/admin/work/payroll",
      portalTarget: "admin",
      badge: "Payroll",
      tone: "violet",
    });
  }

  if (hasAny(["erm", "erm-docs"])) {
    add({
      id: "admin-work-documents",
      title: "Employee KYC & Docs",
      subtitle: "Verify Aadhaar, PAN & staff ID cards",
      category: "WorkSphere",
      href: "/admin/work/documents",
      portalTarget: "admin",
      badge: "KYC",
      tone: "violet",
    });
  }

  if (has("users")) {
    add({
      id: "admin-users",
      title: "Staff & Permissions",
      subtitle: "Manage staff directory, departments & access permissions",
      category: "WorkSphere",
      href: "/admin/users",
      portalTarget: "admin",
      badge: "Staff",
      tone: "indigo",
    });
  }

  if (has("cashbook") || has("erp")) {
    add({
      id: "admin-work-cashbook",
      title: "Daily Cashbook (Hisab-Kitab)",
      subtitle: "Daily Money IN (Aaya) & Money OUT (Gaya) tracker",
      category: "WorkSphere",
      href: "/admin/work/cashbook",
      portalTarget: "admin",
      badge: "Cash",
      tone: "emerald",
    });
  }

  if (isWorkMgr) {
    add({
      id: "admin-work-overview",
      title: "WorkSphere Command",
      subtitle: "Live staff strength, tasks & approvals",
      category: "WorkSphere",
      href: "/admin/work",
      portalTarget: "admin",
      badge: "Work HQ",
      tone: "indigo",
    });
    add({
      id: "admin-work-attendance",
      title: "Attendance & Leaves",
      subtitle: "Approve leaves, mark dates & shift timings",
      category: "WorkSphere",
      href: "/admin/work/attendance",
      portalTarget: "admin",
      badge: "HR",
      tone: "indigo",
    });
    add({
      id: "admin-work-tasks",
      title: "Team Task Board",
      subtitle: "Assign & monitor team execution",
      category: "WorkSphere",
      href: "/admin/work/tasks",
      portalTarget: "admin",
      badge: "Tasks",
      tone: "blue",
    });
    add({
      id: "admin-work-field",
      title: "Team Field GPS Map",
      subtitle: "Track live field check-ins & site visits",
      category: "WorkSphere",
      href: "/admin/work/field",
      portalTarget: "admin",
      badge: "GPS",
      tone: "emerald",
    });
    add({
      id: "admin-work-sop",
      title: "Daily SOP Reviews",
      subtitle: "Review staff end-of-day work reports",
      category: "WorkSphere",
      href: "/admin/work/sop",
      portalTarget: "admin",
      badge: "SOP",
      tone: "blue",
    });
    add({
      id: "admin-work-requests",
      title: "Team Requests",
      subtitle: "Process staff requirement tickets",
      category: "WorkSphere",
      href: "/admin/work/requests",
      portalTarget: "admin",
      badge: "Req",
      tone: "violet",
    });
    add({
      id: "admin-work-notices",
      title: "Notice Board",
      subtitle: "Publish announcements to company staff",
      category: "WorkSphere",
      href: "/admin/work/notices",
      portalTarget: "admin",
      badge: "Notice",
      tone: "amber",
    });
    add({
      id: "admin-work-reports",
      title: "Work Reports & CSV",
      subtitle: "Export attendance, tasks & performance reports",
      category: "WorkSphere",
      href: "/admin/work/reports",
      portalTarget: "admin",
      badge: "Stats",
      tone: "blue",
    });
    add({
      id: "admin-work-organization",
      title: "Companies & Offices",
      subtitle: "Companies, branches, offices & geofence setup",
      category: "WorkSphere",
      href: "/admin/work/organization",
      portalTarget: "admin",
      badge: "Boss",
      tone: "slate",
    });
  }

  // ── 3. HiPRO Corporate Website & Leads ──
  if (has("quotes")) {
    add({
      id: "admin-quotes",
      title: "HiPRO Quotes Pipeline",
      subtitle: "Website civil quotation inquiries",
      category: "HiPRO Web",
      href: "/admin/quotes",
      portalTarget: "admin",
      badge: "HiPRO",
      tone: "blue",
    });
  }
  if (has("leads")) {
    add({
      id: "admin-leads",
      title: "HiPRO All Leads Hub",
      subtitle: "Unified website inquiries & callbacks",
      category: "HiPRO Web",
      href: "/admin/leads",
      portalTarget: "admin",
      badge: "Leads",
      tone: "blue",
    });
  }
  if (has("contacts")) {
    add({
      id: "admin-contacts",
      title: "HiPRO Direct Inquiries",
      subtitle: "Contact form messages & callbacks",
      category: "HiPRO Web",
      href: "/admin/contacts",
      portalTarget: "admin",
      badge: "Inbox",
      tone: "blue",
    });
  }
  if (has("cost-estimator")) {
    add({
      id: "admin-cost-estimator",
      title: "Cost Estimator CMS",
      subtitle: "Civil construction rate calculator",
      category: "HiPRO Web",
      href: "/admin/cost-estimator",
      portalTarget: "admin",
      badge: "HiPRO",
      tone: "blue",
    });
  }
  if (has("applications") || has("jobs")) {
    add({
      id: "admin-applications",
      title: "Job Applications",
      subtitle: "Candidate resumes & hiring status",
      category: "HiPRO Web",
      href: "/admin/applications",
      portalTarget: "admin",
      badge: "Careers",
      tone: "blue",
    });
  }
  if (has("newsletter")) {
    add({
      id: "admin-newsletter",
      title: "Newsletter Subscribers",
      subtitle: "Mailing list subscribers",
      category: "HiPRO Web",
      href: "/admin/newsletter",
      portalTarget: "admin",
      badge: "Email",
      tone: "blue",
    });
  }
  if (has("projects")) {
    add({
      id: "admin-projects",
      title: "HiPRO Projects Portfolio",
      subtitle: "Website project showcase items",
      category: "HiPRO Web",
      href: "/admin/projects",
      portalTarget: "admin",
      badge: "Portfolio",
      tone: "blue",
    });
  }
  if (has("services")) {
    add({
      id: "admin-services",
      title: "HiPRO Civil Services",
      subtitle: "Service catalog & engineering specs",
      category: "HiPRO Web",
      href: "/admin/services",
      portalTarget: "admin",
      badge: "CMS",
      tone: "blue",
    });
  }
  if (has("blogs")) {
    add({
      id: "admin-blogs",
      title: "HiPRO Blog Articles",
      subtitle: "Publish & edit blog posts",
      category: "HiPRO Web",
      href: "/admin/blogs",
      portalTarget: "admin",
      badge: "Blogs",
      tone: "blue",
    });
  }
  if (
    has("hipro") ||
    hasAny(["hero", "about", "testimonials", "team", "stats", "image-showcase", "navigation"])
  ) {
    add({
      id: "admin-hipro",
      title: "HiPRO Web Studio",
      subtitle: "CMS banners, team, reviews & menus",
      category: "HiPRO Web",
      href: "/admin/hipro",
      portalTarget: "admin",
      badge: "Studio",
      tone: "blue",
    });
  }

  // ── 4. Hind Building Solutions (HBS) ──
  if (hasAny(["hbs", "hbs-leads"])) {
    add({
      id: "admin-hbs-leads",
      title: "HBS Customer Leads",
      subtitle: "Waterproofing & repair BOQ leads",
      category: "Hind Building",
      href: "/admin/hbs/leads",
      portalTarget: "admin",
      badge: "HBS",
      tone: "orange",
    });
  }
  if (hasAny(["hbs", "hbs-overview", "hbs-services", "hbs-projects", "hbs-testimonials", "hbs-home", "hbs-about", "hbs-why-choose-us", "hbs-branding", "hbs-seo", "hbs-settings"])) {
    add({
      id: "admin-hbs",
      title: "Hind Building (HBS)",
      subtitle: "Waterproofing catalog, projects & CMS",
      category: "Hind Building",
      href: "/admin/hbs",
      portalTarget: "admin",
      badge: "HBS",
      tone: "orange",
    });
  }

  // ── 5. Vendor Hub (Empanelment) ──
  if (hasAny(["empanelment", "empanelment-applications"])) {
    add({
      id: "admin-emp-apps",
      title: "Vendor KYC Applications",
      subtitle: "Review & approve contractor KYC",
      category: "Vendor Hub",
      href: "/admin/empanelment/applications",
      portalTarget: "admin",
      badge: "KYC",
      tone: "amber",
    });
  }
  if (hasAny(["empanelment", "empanelment-tenders"])) {
    add({
      id: "admin-emp-tenders",
      title: "Tenders & Bids",
      subtitle: "Manage tenders & contractor bids",
      category: "Vendor Hub",
      href: "/admin/empanelment/tenders",
      portalTarget: "admin",
      badge: "Tenders",
      tone: "amber",
    });
  }
  if (hasAny(["empanelment", "empanelment-gate-passes"])) {
    add({
      id: "admin-emp-passes",
      title: "Site Gate Passes",
      subtitle: "Vendor site entry passes",
      category: "Vendor Hub",
      href: "/admin/empanelment/gate-passes",
      portalTarget: "admin",
      badge: "Pass",
      tone: "amber",
    });
  }
  if (hasAny(["empanelment", "empanelment-overview", "empanelment-directory", "empanelment-categories", "empanelment-work-orders", "empanelment-content", "empanelment-tickets"])) {
    add({
      id: "admin-empanelment",
      title: "Vendor Procurement Hub",
      subtitle: "Partner directory, work orders & tickets",
      category: "Vendor Hub",
      href: "/admin/empanelment",
      portalTarget: "admin",
      badge: "Vendors",
      tone: "amber",
    });
  }

  // ── 6. Ventures & Holding Tools ──
  if (has("automail")) {
    add({
      id: "admin-automail",
      title: "AutoMail Studio",
      subtitle: "Campaigns, inbox & mail dispatches",
      category: "Ventures & Tools",
      href: "/admin/automail",
      portalTarget: "admin",
      badge: "Mail",
      tone: "indigo",
    });
  }
  if (has("qr-hub")) {
    add({
      id: "admin-qr-hub",
      title: "QR & Link Hub",
      subtitle: "Company QR cards & contact pages",
      category: "Ventures & Tools",
      href: "/admin/qr-hub",
      portalTarget: "admin",
      badge: "QR",
      tone: "slate",
    });
  }
  if (has("data-tools")) {
    add({
      id: "admin-data-tools",
      title: "Data Import & Export",
      subtitle: "Universal CSV / JSON data tools",
      category: "Ventures & Tools",
      href: "/admin/data-tools",
      portalTarget: "admin",
      badge: "Data",
      tone: "slate",
    });
  }
  if (has("snaptech")) {
    add({
      id: "admin-snaptech",
      title: "SnapTech Operations",
      subtitle: "Tech & client service division",
      category: "Ventures & Tools",
      href: "/admin/snaptech",
      portalTarget: "admin",
      badge: "SnapTech",
      tone: "indigo",
    });
  }

  return items;
}
