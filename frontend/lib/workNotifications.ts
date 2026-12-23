export interface WorkNotificationLike {
  id?: string;
  title?: string | null;
  message?: string | null;
  href?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
}

export interface NotificationUserAccess {
  role?: string | null;
  permissions?: unknown;
}

export const WORK_NOTIF_NAV_EVENT = "hipro:work-notif-navigate";

function parsePermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((p): p is string => typeof p === "string" && p.trim().length > 0).map((p) => p.trim());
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

/**
 * Checks if a user can open a given `/admin/work/*` destination without hitting
 * `AdminAccessWrapper` "Access Denied".
 */
export function canAccessAdminWorkHref(user: NotificationUserAccess | null | undefined, href: string): boolean {
  if (!user) return true;
  if (user.role === "admin") return true;
  if (user.role !== "employee") return false;

  const perms = parsePermissions(user.permissions);
  const path = href.split("?")[0].split("#")[0];
  const segments = path.split("/");
  const workSubKey = segments[2] === "work" ? (segments[3] || "overview") : null;
  if (!workSubKey) return false;

  if (workSubKey === "crm" || workSubKey === "quotations") {
    return ["crm", "leads", "quotes", "contacts", "marketing-ops"].some((p) => perms.includes(p));
  }
  if (workSubKey === "erp" || workSubKey === "inventory") {
    return ["erp", "freshinbasket", "snaptech"].some((p) => perms.includes(p));
  }
  if (workSubKey === "finance" || workSubKey === "vendors") {
    return perms.includes("erp");
  }
  if (workSubKey === "payroll") {
    return perms.includes("erm");
  }
  if (workSubKey === "documents") {
    return perms.includes("erm") || perms.includes("erm-docs");
  }
  if (workSubKey === "office-entry") {
    return perms.includes("office-entry");
  }
  if (
    [
      "overview",
      "projects",
      "tasks",
      "requests",
      "sop",
      "field",
      "attendance",
      "notices",
      "organization",
      "reports",
    ].includes(workSubKey)
  ) {
    return perms.includes("work-manage") || perms.includes("work");
  }
  return false;
}

function normalizeHref(rawHref: string): string {
  // Repair legacy removed route `/admin/work/inventory` -> `/admin/work/erp`
  return rawHref.replace(/^\/admin\/work\/inventory(?=$|[?#])/, "/admin/work/erp");
}

function buildHrefForPortal(n: WorkNotificationLike, targetPortal: "admin" | "staff"): string {
  if (n.href && typeof n.href === "string" && n.href.trim()) {
    return normalizeHref(n.href.trim());
  }

  const entityType = (n.relatedEntityType || "").trim().toUpperCase();
  const entityId = (n.relatedEntityId || "").trim();
  const encodedId = entityId ? encodeURIComponent(entityId) : "";
  const titleLower = (n.title || "").toLowerCase();
  const text = `${n.title || ""} ${n.message || ""}`.toLowerCase();

  if (entityType) {
    switch (entityType) {
      case "TASK":
        return targetPortal === "staff"
          ? encodedId
            ? `/staff/tasks?taskId=${encodedId}`
            : "/staff/tasks"
          : encodedId
            ? `/admin/work/tasks?taskId=${encodedId}`
            : "/admin/work/tasks";

      case "PROJECT":
        return targetPortal === "staff"
          ? encodedId
            ? `/staff/projects?projectId=${encodedId}`
            : "/staff/projects"
          : encodedId
            ? `/admin/work/projects?projectId=${encodedId}`
            : "/admin/work/projects";

      case "CRM_LEAD":
        return targetPortal === "staff"
          ? encodedId
            ? `/staff/crm?leadId=${encodedId}`
            : "/staff/crm"
          : encodedId
            ? `/admin/work/crm?leadId=${encodedId}`
            : "/admin/work/crm";

      case "QUOTATION":
      case "CRM_QUOTATION":
        return targetPortal === "staff" ? "/staff/quotations" : "/admin/work/quotations";

      case "FIELD":
        return targetPortal === "staff" ? "/staff/field?tab=checkins" : "/admin/work/field?tab=checkins";

      case "SITE_VISIT":
        return targetPortal === "staff"
          ? encodedId
            ? `/staff/field?tab=visits&stopId=${encodedId}`
            : "/staff/field?tab=visits"
          : encodedId
            ? `/admin/work/field?tab=visits&stopId=${encodedId}`
            : "/admin/work/field?tab=visits";

      case "LEAVE_REQUEST":
        return targetPortal === "staff"
          ? "/staff/attendance?section=leaves"
          : "/admin/work/attendance?section=leaves";

      case "DAILY_WORK_REPORT":
        return targetPortal === "staff" ? "/staff/sop" : "/admin/work/sop";

      case "REQUIREMENT": {
        if (targetPortal === "staff") {
          const isIncoming = titleLower.includes("assigned to you");
          const qs = new URLSearchParams();
          if (isIncoming) qs.set("scope", "incoming");
          if (entityId) qs.set("reqId", entityId);
          const q = qs.toString();
          return q ? `/staff/requests?${q}` : "/staff/requests";
        }
        return encodedId ? `/admin/work/requests?reqId=${encodedId}` : "/admin/work/requests";
      }

      case "WORK_NOTICE":
        return targetPortal === "staff" ? "/staff?section=notices" : "/admin/work/notices";

      case "MESSAGE":
        return targetPortal === "staff"
          ? encodedId
            ? `/staff/team?peerId=${encodedId}`
            : "/staff/team"
          : "/admin/work/requests";

      case "OFFICE_ENTRY":
        return targetPortal === "staff" ? "/staff/office-entry" : "/admin/work/office-entry";

      case "ERM_PAYSLIP":
        return targetPortal === "staff" ? "/staff/payslips" : "/admin/work/payroll";

      case "EMPLOYEE_DOCUMENT":
        return targetPortal === "staff" ? "/staff/documents" : "/admin/work/documents";

      case "ERP_EXPENSE":
        return targetPortal === "staff" ? "/staff/expenses" : "/admin/work/finance";

      case "PURCHASE_ORDER":
        return targetPortal === "staff" ? "/staff/erp" : "/admin/work/vendors";

      case "ERP_INVENTORY":
      case "ERP_ASSET":
        return targetPortal === "staff" ? "/staff/erp" : "/admin/work/erp";
    }
  }

  // Legacy text fallback when `relatedEntityType` is absent
  if (text.includes("site visit") || text.includes("stop #")) {
    return targetPortal === "staff"
      ? encodedId
        ? `/staff/field?tab=visits&stopId=${encodedId}`
        : "/staff/field?tab=visits"
      : encodedId
        ? `/admin/work/field?tab=visits&stopId=${encodedId}`
        : "/admin/work/field?tab=visits";
  }
  if (text.includes("field check") || text.includes("checked in at") || text.includes("checked out at")) {
    return targetPortal === "staff" ? "/staff/field?tab=checkins" : "/admin/work/field?tab=checkins";
  }
  if (text.includes("office entry") || text.includes("visitor") || text.includes("in-office")) {
    return targetPortal === "staff" ? "/staff/office-entry" : "/admin/work/office-entry";
  }
  if (text.includes("quotation") || text.includes("quote ")) {
    return targetPortal === "staff" ? "/staff/quotations" : "/admin/work/quotations";
  }
  if (text.includes("crm") || text.includes("lead") || text.includes("follow-up")) {
    return targetPortal === "staff" ? "/staff/crm" : "/admin/work/crm";
  }
  if (text.includes("document") || text.includes("aadhaar") || text.includes("pan") || text.includes("kyc")) {
    return targetPortal === "staff" ? "/staff/documents" : "/admin/work/documents";
  }
  if (text.includes("task") || text.includes("subtask") || text.includes("handoff")) {
    return targetPortal === "staff"
      ? encodedId
        ? `/staff/tasks?taskId=${encodedId}`
        : "/staff/tasks"
      : encodedId
        ? `/admin/work/tasks?taskId=${encodedId}`
        : "/admin/work/tasks";
  }
  if (text.includes("requirement") || text.includes("request") || text.includes("help")) {
    return targetPortal === "staff"
      ? encodedId
        ? `/staff/requests?reqId=${encodedId}`
        : "/staff/requests"
      : encodedId
        ? `/admin/work/requests?reqId=${encodedId}`
        : "/admin/work/requests";
  }
  if (text.includes("leave")) {
    return targetPortal === "staff" ? "/staff/attendance?section=leaves" : "/admin/work/attendance?section=leaves";
  }
  if (text.includes("attendance") || text.includes("check-in") || text.includes("shift")) {
    return targetPortal === "staff" ? "/staff/attendance" : "/admin/work/attendance";
  }
  if (
    text.includes("daily report") ||
    text.includes("daily work report") ||
    text.includes("work report") ||
    text.includes("sop")
  ) {
    return targetPortal === "staff" ? "/staff/sop" : "/admin/work/sop";
  }
  if (text.includes("payslip") || text.includes("salary") || text.includes("payroll")) {
    return targetPortal === "staff" ? "/staff/payslips" : "/admin/work/payroll";
  }
  if (text.includes("expense") || text.includes("invoice") || text.includes("reimbursement")) {
    return targetPortal === "staff" ? "/staff/expenses" : "/admin/work/finance";
  }
  if (text.includes("purchase order") || text.includes("vendor") || text.includes("supplier")) {
    return targetPortal === "staff" ? "/staff/erp" : "/admin/work/vendors";
  }
  if (text.includes("inventory") || text.includes("stock") || text.includes("asset")) {
    return targetPortal === "staff" ? "/staff/erp" : "/admin/work/erp";
  }
  if (text.includes("project")) {
    return targetPortal === "staff"
      ? encodedId
        ? `/staff/projects?projectId=${encodedId}`
        : "/staff/projects"
      : encodedId
        ? `/admin/work/projects?projectId=${encodedId}`
        : "/admin/work/projects";
  }
  if (text.includes("notice")) {
    return targetPortal === "staff" ? "/staff?section=notices" : "/admin/work/notices";
  }

  return targetPortal === "staff" ? "/staff" : "/admin/work";
}

export function resolveWorkNotificationHref(
  n: WorkNotificationLike,
  portal: "admin" | "staff",
  user?: NotificationUserAccess | null
): string {
  const candidate = buildHrefForPortal(n, portal);
  if (portal === "admin" && user?.role === "employee" && !canAccessAdminWorkHref(user, candidate)) {
    return buildHrefForPortal(n, "staff");
  }
  return candidate;
}

export function dispatchWorkNotificationNavigate(href: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(WORK_NOTIF_NAV_EVENT, { detail: { href } }));
}

export function getSearchParamsFromHrefOrWindow(href?: string): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  if (href) {
    try {
      return new URL(href, window.location.origin).searchParams;
    } catch {
      // fall through
    }
  }
  return new URLSearchParams(window.location.search);
}
