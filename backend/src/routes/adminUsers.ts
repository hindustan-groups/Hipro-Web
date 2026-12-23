import { Router, Request, Response } from "express";
import { parse as parseCsvSync } from "csv-parse/sync";
import { prisma } from "../lib/db";
import { hashPassword, verifyPassword } from "../lib/auth";
import { getUserPermissions, hasPermission, requirePermission } from "../middleware/authGuard";
import { getHqSettingsAsync, saveHqSettings } from "../services/hqSettingsService";
import {
  sendOneEmail,
  resolveEffectiveMailboxConfig,
  recordDirectDispatch,
} from "../services/automail/emailSender";
import { getAutomailSettingsAsync, resolveSenderForTrigger } from "../services/automail/settingsService";
import { escapeHtml } from "../services/automail/emailTemplateWrapper";

const router = Router();

// Vault permissions that only Super Admin (or an existing holder) may grant to avoid privilege escalation
const RESTRICTED_VAULT_PERMS = new Set(["security", "api-keys", "backup", "hq-settings"]);

function validateNonAdminGrant(currentUser: any, requestedPerms: string[]): string | null {
  if (currentUser?.role === "admin") return null;
  for (const perm of requestedPerms) {
    if (RESTRICTED_VAULT_PERMS.has(perm) && !hasPermission(currentUser, perm)) {
      return `Only Master Admin can assign "${perm}" vault permission`;
    }
  }
  return null;
}

// GET /api/admin-users/departments — Read-only department list needed by both Staff RBAC and WorkSphere SOP
router.get("/departments", requirePermission(["users", "work-manage"]), async (_req: Request, res: Response) => {
  try {
    const [hq, users] = await Promise.all([
      getHqSettingsAsync(),
      prisma.adminUser.findMany({ select: { department: true } }),
    ]);
    const custom = Array.isArray(hq.customDepartments) ? hq.customDepartments : ["General"];
    const departments = Array.from(
      new Set([...custom, ...users.map((u) => (u.department || "General").trim()).filter(Boolean)])
    ).sort();
    return res.json({ success: true, departments });
  } catch (error) {
    console.error("Fetch departments error:", error);
    return res.status(500).json({ error: "Failed to fetch departments" });
  }
});

// Protect all other admin-user management endpoints with 'users' RBAC permission (or Super Admin)
router.use(requirePermission("users"));

const ROOT_ADMIN_EMAIL = "admin@hindustanprojects.in";

async function sendStaffWelcomeEmail(params: {
  userId: string;
  toEmail: string;
  name: string;
  employeeCode?: string;
  role: string;
  designation: string;
  department: string;
  permissions: string[];
  plainPassword?: string;
  isResend?: boolean;
}): Promise<{ sent: boolean; senderEmail?: string; error?: string }> {
  try {
    const hq = await getHqSettingsAsync();
    const baseUrl = (hq.portalRouting?.hiproDomain || "https://www.hindustanprojects.in").replace(/\/+$/, "");
    const gatewayKey = (hq.adminSecretKey || process.env.ADMIN_SECRET_KEY || "hp-admin-gateway-key-2026").trim();
    const loginUrl =
      params.role === "admin"
        ? `${baseUrl}/admin-login?key=${encodeURIComponent(gatewayKey)}`
        : `${baseUrl}/staff-login`;

    const automailSettings = await getAutomailSettingsAsync().catch(() => null);
    const activeBoxes = (automailSettings?.mailboxes || []).filter((m: any) => m.status === "active");
    const hasAdminMailbox = activeBoxes.some(
      (m: any) =>
        m.email?.toLowerCase().trim() === "admin@hindustanprojects.in" ||
        (m.aliases || []).some((a: string) => a.toLowerCase().trim() === "admin@hindustanprojects.in")
    );

    const routed = resolveSenderForTrigger("security_alerts");
    const resolved = await resolveEffectiveMailboxConfig({
      mailboxId: hasAdminMailbox ? undefined : routed.mailbox?.id,
      senderEmail: hasAdminMailbox
        ? "admin@hindustanprojects.in"
        : (routed as any).senderEmail || routed.mailbox?.email,
      senderName: "Hindustan Projects Master HQ",
      triggerKey: "security_alerts",
      brand: "hipro",
    });

    const roleLabel = params.role === "admin" ? "Master Admin (Full Access)" : "Staff / Officer";
    const permsSummary =
      params.role === "admin"
        ? "All Portals & Modules (Unrestricted)"
        : params.permissions.length > 0
        ? params.permissions.join(", ")
        : "WorkSphere Workspace (Projects, Tasks & Field GPS)";

    const subject = params.isResend
      ? `Portal Login Link — ${hq.holdingName || "Hindustan Projects"}`
      : `Welcome to ${hq.holdingName || "Hindustan Projects"} — Your Staff Login Credentials`;

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <div style="background: #0f172a; color: #ffffff; padding: 24px 28px; border-radius: 14px 14px 0 0;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #93c5fd; font-weight: 700;">
            ${escapeHtml(hq.holdingName || "Hindustan Projects Group")} · Staff Access
          </p>
          <h1 style="margin: 8px 0 0; font-size: 20px; font-weight: 800;">
            Welcome, ${escapeHtml(params.name)}
          </h1>
        </div>

        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-top: 0; padding: 26px 28px; border-radius: 0 0 14px 14px;">
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
            Your official staff account has been ${params.isResend ? "updated/shared" : "created"} by Master Headquarters. Use the secure portal link and credentials below to sign in:
          </p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 13px; margin-bottom: 20px;">
            ${
              params.employeeCode
                ? `<tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b; border-bottom: 1px solid #e2e8f0; width: 38%;">Employee ID</td>
              <td style="padding: 10px 14px; font-weight: 800; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(params.employeeCode)}</td>
            </tr>`
                : ""
            }
            <tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b; border-bottom: 1px solid #e2e8f0; width: 38%;">Login Email</td>
              <td style="padding: 10px 14px; font-weight: 700; color: #0f172a; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(params.toEmail)}</td>
            </tr>
            ${
              params.plainPassword
                ? `<tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b; border-bottom: 1px solid #e2e8f0;">Password</td>
              <td style="padding: 10px 14px; font-weight: 800; color: #1d4ed8; border-bottom: 1px solid #e2e8f0; font-family: monospace;">${escapeHtml(params.plainPassword)}</td>
            </tr>`
                : `<tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b; border-bottom: 1px solid #e2e8f0;">Password</td>
              <td style="padding: 10px 14px; color: #475569; border-bottom: 1px solid #e2e8f0;">Use your assigned password (contact Master Admin if reset is needed)</td>
            </tr>`
            }
            <tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b; border-bottom: 1px solid #e2e8f0;">Role &amp; Dept</td>
              <td style="padding: 10px 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0;">${escapeHtml(roleLabel)} · ${escapeHtml(params.designation)} (${escapeHtml(params.department)})</td>
            </tr>
            <tr>
              <td style="padding: 10px 14px; font-weight: 700; color: #64748b;">Assigned Access</td>
              <td style="padding: 10px 14px; color: #334155; font-size: 12px;">${escapeHtml(permsSummary)}</td>
            </tr>
          </table>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${escapeHtml(loginUrl)}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 26px; border-radius: 10px;">
              Open Official Login Portal →
            </a>
          </div>

          <p style="margin: 0 0 10px; font-size: 11px; color: #64748b; word-break: break-all;">
            Direct Gateway URL: <a href="${escapeHtml(loginUrl)}" style="color: #2563eb;">${escapeHtml(loginUrl)}</a>
          </p>
          <p style="margin: 0; font-size: 11px; color: #94a3b8;">
            Security Tip: Please keep your gateway link confidential and update your password / enable 2FA after logging in.
          </p>
        </div>
      </div>
    `;

    try {
      await sendOneEmail({
        to: params.toEmail,
        subject,
        htmlBody,
        senderName: resolved.senderName,
        senderEmail: resolved.senderEmail,
        brand: "hipro",
        customConfig: resolved.customConfig,
      });
    } catch (firstErr: any) {
      const msg = String(firstErr?.message || "");
      const isTransient = msg.includes("503") || msg.includes("502") || msg.includes("504") || msg.includes("ETIMEDOUT");
      if (!isTransient) throw firstErr;
      await new Promise((r) => setTimeout(r, 1500));
      await sendOneEmail({
        to: params.toEmail,
        subject,
        htmlBody,
        senderName: resolved.senderName,
        senderEmail: resolved.senderEmail,
        brand: "hipro",
        customConfig: resolved.customConfig,
      });
    }

    await recordDirectDispatch({
      to: params.toEmail,
      name: params.name,
      subject,
      brand: "hipro",
      senderName: resolved.senderName,
      senderEmail: resolved.senderEmail,
      source: "staff-invite",
      success: true,
    }).catch(() => {});

    return { sent: true, senderEmail: resolved.senderEmail };
  } catch (err: any) {
    console.warn("[STAFF WELCOME EMAIL] Failed:", err?.message || err);
    return { sent: false, error: err?.message || "Email dispatch error" };
  }
}

function normalizePermissionsInput(permissions: unknown): string[] {
  if (Array.isArray(permissions)) {
    return Array.from(
      new Set(
        permissions
          .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
          .map((p) => p.trim())
      )
    );
  }
  if (typeof permissions === "string") {
    try {
      const parsed = JSON.parse(permissions);
      if (Array.isArray(parsed)) {
        return normalizePermissionsInput(parsed);
      }
    } catch {
      return [];
    }
  }
  return [];
}

// GET /api/admin-users — Supports super filtering (search, role, status, department, permission)
router.get("/", async (req: Request, res: Response) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const roleFilter = typeof req.query.role === "string" ? req.query.role.trim().toLowerCase() : "";
    const statusFilter = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const departmentFilter = typeof req.query.department === "string" ? req.query.department.trim() : "";
    const permissionFilter = typeof req.query.permission === "string" ? req.query.permission.trim() : "";
    const includeMeta = req.query.includeMeta === "true";

    const allUsers = await prisma.adminUser.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        emergencyContact: true,
        homeAddress: true,
        dateOfBirth: true,
        photoUrl: true,
        employeeCode: true,
        designation: true,
        department: true,
        role: true,
        status: true,
        exitType: true,
        exitDate: true,
        exitReason: true,
        joiningDate: true,
        lastLoginAt: true,
        permissions: true,
        isTwoFactorEnabled: true,
        createdAt: true,
        assignedWorkTasks: {
          select: { id: true, status: true },
        },
        fieldCheckIns: {
          take: 1,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            address: true,
            accuracy: true,
            latitude: true,
            longitude: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            fieldCheckIns: true,
            assignedWorkTasks: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filteredUsers = allUsers.filter((u) => {
      if (roleFilter && roleFilter !== "all" && u.role.toLowerCase() !== roleFilter) {
        return false;
      }
      if (statusFilter && statusFilter !== "ALL" && (u.status || "ACTIVE").toUpperCase() !== statusFilter) {
        return false;
      }
      if (
        departmentFilter &&
        departmentFilter.toLowerCase() !== "all" &&
        (u.department || "General").toLowerCase() !== departmentFilter.toLowerCase()
      ) {
        return false;
      }
      if (permissionFilter && permissionFilter.toLowerCase() !== "all") {
        if (u.role === "admin") {
          // Super Admins implicitly have all permissions
        } else {
          const perms = getUserPermissions(u);
          if (!perms.includes(permissionFilter)) {
            return false;
          }
        }
      }
      if (search) {
        const haystack = [
          u.name,
          u.email,
          u.employeeCode || "",
          u.phone || "",
          u.designation || "",
          u.department || "",
          u.role,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    });

    const mappedUsers = filteredUsers.map(({ assignedWorkTasks, fieldCheckIns, _count, ...rest }) => ({
      ...rest,
      tracking: {
        tasksOpen: (assignedWorkTasks || []).filter((t) => t.status !== "COMPLETED").length,
        tasksDone: (assignedWorkTasks || []).filter((t) => t.status === "COMPLETED").length,
        tasksTotal: _count?.assignedWorkTasks || 0,
        checkInsTotal: _count?.fieldCheckIns || 0,
        lastCheckIn: fieldCheckIns?.[0]
          ? {
              id: fieldCheckIns[0].id,
              locationLabel: fieldCheckIns[0].address,
              accuracyMeters: fieldCheckIns[0].accuracy,
              latitude: fieldCheckIns[0].latitude,
              longitude: fieldCheckIns[0].longitude,
              createdAt: fieldCheckIns[0].createdAt,
            }
          : null,
      },
    }));

    if (!includeMeta) {
      return res.json(mappedUsers);
    }

    const hq = await getHqSettingsAsync();
    const customDepartments = Array.isArray(hq.customDepartments) ? hq.customDepartments : [];
    const departments = Array.from(
      new Set([
        ...customDepartments,
        ...allUsers.map((u) => (u.department || "General").trim()).filter(Boolean),
      ])
    ).sort();

    const summary = {
      total: allUsers.length,
      filtered: filteredUsers.length,
      active: allUsers.filter((u) => (u.status || "ACTIVE") === "ACTIVE").length,
      inactive: allUsers.filter((u) => u.status === "INACTIVE").length,
      admins: allUsers.filter((u) => u.role === "admin").length,
      staff: allUsers.filter((u) => u.role !== "admin").length,
      twoFactorEnabled: allUsers.filter((u) => u.isTwoFactorEnabled).length,
      departments,
    };

    return res.json({ success: true, users: mappedUsers, summary });
  } catch (error) {
    console.error("Fetch users error:", error);
    return res.status(500).json({ error: "Failed to fetch users" });
  }
});

// POST /api/admin-users
router.post("/", async (req: Request, res: Response) => {
  try {
    const {
      email,
      password,
      name,
      phone,
      emergencyContact,
      homeAddress,
      dateOfBirth,
      photoUrl,
      employeeCode,
      designation,
      department,
      role,
      status,
      joiningDate,
      permissions,
      sendWelcomeEmail,
    } = req.body;

    const normalizedEmail = (email || "").trim().toLowerCase();
    const cleanPassword = (password || "").trim();
    const cleanName = (name || "").trim();

    if (!normalizedEmail || !cleanPassword || !cleanName) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = await prisma.adminUser.findFirst({
      where: { email: { equals: normalizedEmail } },
    });
    if (existing) {
      return res.status(400).json({ error: "Email already exists" });
    }

    const currentUser = (req as any).user;
    if (currentUser?.role !== "admin" && role === "admin") {
      return res.status(403).json({ error: "Only Master Admin can create a Super Admin account" });
    }

    const cleanRole = role === "admin" ? "admin" : "employee";
    const cleanStatus = status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    const cleanPerms = cleanRole === "admin" ? [] : normalizePermissionsInput(permissions);

    const vaultErr = validateNonAdminGrant(currentUser, cleanPerms);
    if (vaultErr) {
      return res.status(403).json({ error: vaultErr });
    }
    const totalCount = await prisma.adminUser.count();
    const resolvedEmployeeCode =
      typeof employeeCode === "string" && employeeCode.trim()
        ? employeeCode.trim().toUpperCase()
        : `${cleanRole === "admin" ? "HP-ADM" : "HP-EMP"}-${String(totalCount + 1).padStart(3, "0")}`;

    const newUser = await prisma.adminUser.create({
      data: {
        email: normalizedEmail,
        password: hashPassword(cleanPassword),
        name: cleanName,
        phone: typeof phone === "string" ? phone.trim() : "",
        emergencyContact: typeof emergencyContact === "string" ? emergencyContact.trim() : "",
        homeAddress: typeof homeAddress === "string" ? homeAddress.trim() : "",
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        photoUrl: typeof photoUrl === "string" ? photoUrl.trim() : "",
        employeeCode: resolvedEmployeeCode,
        designation: typeof designation === "string" && designation.trim() ? designation.trim() : "Staff Officer",
        department: typeof department === "string" && department.trim() ? department.trim() : "General",
        role: cleanRole,
        status: cleanStatus,
        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
        permissions: JSON.stringify(cleanPerms),
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        emergencyContact: true,
        homeAddress: true,
        dateOfBirth: true,
        photoUrl: true,
        employeeCode: true,
        designation: true,
        department: true,
        role: true,
        status: true,
        exitType: true,
        exitDate: true,
        exitReason: true,
        joiningDate: true,
        lastLoginAt: true,
        permissions: true,
        createdAt: true,
      },
    });

    let emailResult: { sent: boolean; senderEmail?: string; error?: string } = { sent: false };
    if (sendWelcomeEmail !== false) {
      emailResult = await sendStaffWelcomeEmail({
        userId: newUser.id,
        toEmail: normalizedEmail,
        name: cleanName,
        employeeCode: newUser.employeeCode,
        role: cleanRole,
        designation: newUser.designation,
        department: newUser.department,
        permissions: cleanPerms,
        plainPassword: cleanPassword,
      });
    }

    return res.json({
      success: true,
      user: newUser,
      emailSent: emailResult.sent,
      senderEmail: emailResult.senderEmail,
      emailError: emailResult.error,
    });
  } catch (error) {
    console.error("Create user error:", error);
    return res.status(500).json({ error: "Failed to create user" });
  }
});

// POST /api/admin-users/import-csv — Bulk import staff accounts safely as 'employee'
router.post("/import-csv", async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    const { csvText, rows: bodyRows, defaultPassword } = req.body || {};
    let parsedRows: Array<Record<string, any>> = Array.isArray(bodyRows) ? bodyRows : [];

    if (parsedRows.length === 0 && typeof csvText === "string" && csvText.trim()) {
      parsedRows = parseCsvSync(csvText, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        bom: true,
        relax_column_count: true,
      });
    }

    if (parsedRows.length === 0) {
      return res.status(400).json({ error: "No staff rows found to import" });
    }

    const fallbackPwd =
      typeof defaultPassword === "string" && defaultPassword.trim().length >= 6
        ? defaultPassword.trim()
        : "Hipro@1234";

    const existingUsers = await prisma.adminUser.findMany({
      select: { email: true },
    });
    const usedEmails = new Set(existingUsers.map((u) => u.email.trim().toLowerCase()));
    let sequenceBase = existingUsers.length;

    const importedUsers: Array<{ id: string; name: string; email: string; employeeCode: string; department: string; designation: string }> = [];
    const errors: Array<{ row: number; email?: string; reason: string }> = [];

    for (let idx = 0; idx < Math.min(parsedRows.length, 300); idx += 1) {
      const raw = parsedRows[idx] || {};
      const rowNum = idx + 1;

      const normalized: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        normalized[String(k || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "")] = String(v ?? "").trim();
      }

      const name = normalized.name || normalized.fullname || normalized.staffname || "";
      const email = (normalized.email || normalized.emailid || normalized.workemail || "").toLowerCase();
      const phone = normalized.phone || normalized.mobile || normalized.phonenumber || "";
      const designation = normalized.designation || normalized.title || normalized.jobtitle || "Staff Officer";
      const department = normalized.department || normalized.dept || "General";
      const empCode = normalized.employeecode || normalized.empcode || normalized.code || "";
      const emergencyContact = normalized.emergencycontact || "";
      const homeAddress = normalized.homeaddress || normalized.address || "";
      const status = normalized.status?.toUpperCase() === "INACTIVE" ? "INACTIVE" : "ACTIVE";
      const rawPwd = normalized.password || fallbackPwd;
      const rawPerms = normalized.permissions
        ? normalized.permissions.split(/[|,;]/).map((s) => s.trim()).filter(Boolean)
        : [];
      const cleanPerms = normalizePermissionsInput(rawPerms);

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ row: rowNum, email, reason: "Valid name and email are required" });
        continue;
      }
      if (usedEmails.has(email)) {
        errors.push({ row: rowNum, email, reason: "Email already exists" });
        continue;
      }
      if (rawPwd.length < 6) {
        errors.push({ row: rowNum, email, reason: "Password must be at least 6 characters" });
        continue;
      }
      const vaultErr = validateNonAdminGrant(currentUser, cleanPerms);
      if (vaultErr) {
        errors.push({ row: rowNum, email, reason: vaultErr });
        continue;
      }

      sequenceBase += 1;
      const resolvedCode = empCode
        ? empCode.toUpperCase()
        : `HP-EMP-${String(sequenceBase).padStart(3, "0")}`;

      try {
        const created = await prisma.adminUser.create({
          data: {
            email,
            password: hashPassword(rawPwd),
            name,
            phone,
            emergencyContact,
            homeAddress,
            employeeCode: resolvedCode,
            designation: designation || "Staff Officer",
            department: department || "General",
            role: "employee",
            status,
            joiningDate: new Date(),
            permissions: JSON.stringify(cleanPerms),
          },
          select: {
            id: true,
            name: true,
            email: true,
            employeeCode: true,
            department: true,
            designation: true,
          },
        });
        usedEmails.add(email);
        importedUsers.push(created);
      } catch (rowErr: any) {
        errors.push({ row: rowNum, email, reason: rowErr?.message || "Failed to create account" });
      }
    }

    return res.json({
      success: true,
      totalRows: parsedRows.length,
      importedCount: importedUsers.length,
      skippedCount: errors.length,
      importedUsers,
      errors,
    });
  } catch (error) {
    console.error("Import staff CSV error:", error);
    return res.status(500).json({ error: "Failed to import staff CSV" });
  }
});

// PUT /api/admin-users/:id — Update staff profile, role, permissions, or reset password
router.put("/:id", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    const targetUser = await prisma.adminUser.findUnique({ where: { id } });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (targetUser.email === ROOT_ADMIN_EMAIL && currentUser.email !== ROOT_ADMIN_EMAIL) {
      return res.status(403).json({ error: "Cannot modify the Protected Root Admin account" });
    }
    if (currentUser.role !== "admin" && targetUser.role === "admin") {
      return res.status(403).json({ error: "Only Master Admin can modify a Super Admin account" });
    }

    const {
      name,
      email,
      password,
      phone,
      emergencyContact,
      homeAddress,
      dateOfBirth,
      photoUrl,
      employeeCode,
      designation,
      department,
      role,
      status,
      joiningDate,
      permissions,
      sendWelcomeEmail,
    } = req.body;

    const updateData: Record<string, any> = {};

    if (typeof name === "string" && name.trim()) {
      updateData.name = name.trim();
    }

    if (typeof email === "string" && email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== targetUser.email) {
        if (targetUser.email === ROOT_ADMIN_EMAIL) {
          return res.status(403).json({ error: "Cannot change Root Admin email" });
        }
        const dup = await prisma.adminUser.findFirst({ where: { email: normalizedEmail } });
        if (dup) {
          return res.status(400).json({ error: "Another account already uses this email" });
        }
        updateData.email = normalizedEmail;
      }
    }

    if (typeof phone === "string") {
      updateData.phone = phone.trim();
    }
    if (typeof emergencyContact === "string") {
      updateData.emergencyContact = emergencyContact.trim();
    }
    if (typeof homeAddress === "string") {
      updateData.homeAddress = homeAddress.trim();
    }
    if (dateOfBirth !== undefined) {
      if (!dateOfBirth) {
        updateData.dateOfBirth = null;
      } else {
        const parsedDob = new Date(dateOfBirth);
        if (!isNaN(parsedDob.getTime())) updateData.dateOfBirth = parsedDob;
      }
    }
    if (typeof photoUrl === "string") {
      updateData.photoUrl = photoUrl.trim();
    }
    if (typeof employeeCode === "string" && employeeCode.trim()) {
      updateData.employeeCode = employeeCode.trim().toUpperCase();
    }
    if (typeof designation === "string" && designation.trim()) {
      updateData.designation = designation.trim();
    }
    if (typeof department === "string" && department.trim()) {
      updateData.department = department.trim();
    }
    if (joiningDate) {
      const parsedDate = new Date(joiningDate);
      if (!isNaN(parsedDate.getTime())) {
        updateData.joiningDate = parsedDate;
      }
    }

    if (role === "admin" || role === "employee") {
      if (targetUser.email === ROOT_ADMIN_EMAIL && role !== "admin") {
        return res.status(403).json({ error: "Cannot demote the Protected Root Admin" });
      }
      if (currentUser.role !== "admin" && role === "admin") {
        return res.status(403).json({ error: "Only Master Admin can assign Super Admin role" });
      }
      if (currentUser.id === id && role !== "admin") {
        return res.status(400).json({ error: "Cannot demote your own active Super Admin session" });
      }
      updateData.role = role;
    }

    const effectiveRole = updateData.role || targetUser.role;
    if (permissions !== undefined) {
      const normalized = effectiveRole === "admin" ? [] : normalizePermissionsInput(permissions);
      if (currentUser.role !== "admin" && currentUser.id === id) {
        const existingPerms = normalizePermissionsInput(getUserPermissions(targetUser));
        const sameLength = normalized.length === existingPerms.length;
        const sameSet = sameLength && normalized.every((p) => existingPerms.includes(p));
        if (!sameSet) {
          return res.status(403).json({ error: "Cannot modify your own portal permissions; please ask Master Admin" });
        }
      }
      const vaultErr = validateNonAdminGrant(currentUser, normalized);
      if (vaultErr) {
        return res.status(403).json({ error: vaultErr });
      }
      updateData.permissions = JSON.stringify(normalized);
    }

    if (status === "ACTIVE" || status === "INACTIVE") {
      if (targetUser.email === ROOT_ADMIN_EMAIL && status === "INACTIVE") {
        return res.status(403).json({ error: "Cannot deactivate the Protected Root Admin" });
      }
      if (currentUser.id === id && status === "INACTIVE") {
        return res.status(400).json({ error: "Cannot deactivate yourself" });
      }
      updateData.status = status;
    }

    if (typeof password === "string" && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters" });
      }
      updateData.password = hashPassword(password.trim());
    }

    const updated = await prisma.adminUser.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        emergencyContact: true,
        homeAddress: true,
        dateOfBirth: true,
        photoUrl: true,
        employeeCode: true,
        designation: true,
        department: true,
        role: true,
        status: true,
        exitType: true,
        exitDate: true,
        exitReason: true,
        joiningDate: true,
        lastLoginAt: true,
        permissions: true,
        createdAt: true,
      },
    });

    if (updateData.status === "INACTIVE") {
      await prisma.adminSession.deleteMany({ where: { userId: id } }).catch(() => {});
    }

    return res.json({ success: true, user: updated });
  } catch (error) {
    console.error("Update user error:", error);
    return res.status(500).json({ error: "Failed to update user" });
  }
});

// PATCH /api/admin-users/:id/status — Quick ACTIVE / INACTIVE toggle
router.patch("/:id/status", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }
    if (currentUser.id === id) {
      return res.status(400).json({ error: "Cannot deactivate yourself" });
    }

    const targetUser = await prisma.adminUser.findUnique({ where: { id } });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }
    if (targetUser.email === ROOT_ADMIN_EMAIL || targetUser.role === "admin") {
      return res.status(403).json({ error: "Cannot deactivate a Super Admin account through staff management" });
    }

    const nextStatus = targetUser.status === "INACTIVE" || targetUser.status === "LEFT" ? "ACTIVE" : "INACTIVE";
    const updated = await prisma.adminUser.update({
      where: { id },
      data:
        nextStatus === "ACTIVE"
          ? { status: "ACTIVE", exitType: "", exitDate: null, exitReason: "" }
          : { status: nextStatus },
      select: { id: true, name: true, email: true, status: true, exitType: true, exitDate: true, exitReason: true },
    });

    if (nextStatus === "INACTIVE") {
      await prisma.adminSession.deleteMany({ where: { userId: id } }).catch(() => {});
    }

    return res.json({ success: true, user: updated });
  } catch (error) {
    console.error("Toggle status error:", error);
    return res.status(500).json({ error: "Failed to toggle user status" });
  }
});

// GET /api/admin-users/departments — List all configured + in-use departments
router.get("/departments", async (_req: Request, res: Response) => {
  try {
    const [hq, users] = await Promise.all([
      getHqSettingsAsync(),
      prisma.adminUser.findMany({ select: { department: true } }),
    ]);
    const custom = Array.isArray(hq.customDepartments) ? hq.customDepartments : ["General"];
    const departments = Array.from(
      new Set([...custom, ...users.map((u) => (u.department || "General").trim()).filter(Boolean)])
    ).sort();
    return res.json({ success: true, departments });
  } catch (error) {
    console.error("Fetch departments error:", error);
    return res.status(500).json({ error: "Failed to fetch departments" });
  }
});

// POST /api/admin-users/departments — Add a new department persistently
router.post("/departments", async (req: Request, res: Response) => {
  try {
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!rawName || rawName.length < 2) {
      return res.status(400).json({ error: "Department name must be at least 2 characters" });
    }

    const hq = await getHqSettingsAsync();
    const existing = Array.isArray(hq.customDepartments) ? hq.customDepartments : ["General"];
    const alreadyExists = existing.some((d) => d.toLowerCase() === rawName.toLowerCase());
    if (alreadyExists) {
      return res.status(400).json({ error: `Department "${rawName}" already exists` });
    }

    const nextDepartments = [...existing, rawName].sort();
    await saveHqSettings({ customDepartments: nextDepartments });
    return res.json({ success: true, department: rawName, departments: nextDepartments });
  } catch (error) {
    console.error("Add department error:", error);
    return res.status(500).json({ error: "Failed to add department" });
  }
});

// POST /api/admin-users/:id/send-invite — Resend official login gateway email to staff
router.post("/:id/send-invite", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;
    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    const targetUser = await prisma.adminUser.findUnique({ where: { id } });
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }
    if (currentUser?.role !== "admin" && targetUser.role === "admin") {
      return res.status(403).json({ error: "Only Master Admin can send or reset Super Admin credentials" });
    }

    const rawTempPassword =
      typeof req.body?.temporaryPassword === "string" ? req.body.temporaryPassword.trim() : "";
    let plainPassword: string | undefined = undefined;
    if (rawTempPassword) {
      if (rawTempPassword.length < 6) {
        return res.status(400).json({ error: "Temporary password must be at least 6 characters" });
      }
      await prisma.adminUser.update({
        where: { id },
        data: { password: hashPassword(rawTempPassword) },
      });
      plainPassword = rawTempPassword;
    }

    const perms = getUserPermissions(targetUser);
    const emailResult = await sendStaffWelcomeEmail({
      userId: targetUser.id,
      toEmail: targetUser.email,
      name: targetUser.name,
      employeeCode: targetUser.employeeCode || undefined,
      role: targetUser.role,
      designation: targetUser.designation,
      department: targetUser.department,
      permissions: perms,
      plainPassword,
      isResend: true,
    });

    if (!emailResult.sent) {
      return res.status(502).json({
        success: false,
        error: emailResult.error || "Failed to send login invite email",
      });
    }

    return res.json({
      success: true,
      senderEmail: emailResult.senderEmail,
      message: `Login portal & credentials sent from ${emailResult.senderEmail || "admin@hindustanprojects.in"} to ${targetUser.email}`,
    });
  } catch (error) {
    console.error("Send invite error:", error);
    return res.status(500).json({ error: "Failed to send login invite" });
  }
});

// DELETE /api/admin-users/:id
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;

    if (currentUser?.role !== "admin") {
      return res.status(403).json({ error: "Only Master Admin can permanently delete accounts. Use Offboard instead." });
    }

    if (!id) {
      return res.status(400).json({ error: "User ID is required" });
    }

    if (currentUser.id === id) {
      return res.status(400).json({ error: "Cannot delete yourself" });
    }

    // Inspect target user before deletion (SEC-B2B-04)
    const targetUser = await prisma.adminUser.findUnique({
      where: { id },
    });

    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (targetUser.role === "admin") {
      return res.status(403).json({ error: "Cannot delete a Super Admin account through staff management" });
    }

    // Invalidate all active sessions for the deleted staff user (Implementation C)
    await prisma.adminSession.deleteMany({
      where: { userId: id },
    }).catch(() => {});

    await prisma.adminUser.delete({
      where: { id },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error("Delete user error:", error);
    return res.status(500).json({ error: "Failed to delete user" });
  }
});

// POST /api/admin-users/:id/offboard — Mark staff as Ex-Employee / Left Job (preserves full history)
router.post("/:id/offboard", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;
    const { exitType, exitDate, exitReason } = req.body || {};

    if (!id) return res.status(400).json({ error: "User ID is required" });
    if (currentUser.id === id) return res.status(400).json({ error: "Cannot offboard yourself" });

    const targetUser = await prisma.adminUser.findUnique({ where: { id } });
    if (!targetUser) return res.status(404).json({ error: "User not found" });
    if (targetUser.role === "admin" || targetUser.email === ROOT_ADMIN_EMAIL) {
      return res.status(403).json({ error: "Cannot offboard a Super Admin account" });
    }

    const allowedExitTypes = ["RESIGNED", "TERMINATED", "CONTRACT_ENDED", "RETIRED"];
    const normalizedExitType = allowedExitTypes.includes(String(exitType || "").toUpperCase())
      ? String(exitType).toUpperCase()
      : "RESIGNED";
    const parsedExitDate = exitDate ? new Date(exitDate) : new Date();

    await prisma.adminSession.deleteMany({ where: { userId: id } }).catch(() => {});

    const updated = await prisma.adminUser.update({
      where: { id },
      data: {
        status: "LEFT",
        exitType: normalizedExitType,
        exitDate: isNaN(parsedExitDate.getTime()) ? new Date() : parsedExitDate,
        exitReason: typeof exitReason === "string" ? exitReason.trim() : "",
      },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        exitType: true,
        exitDate: true,
        exitReason: true,
      },
    });

    return res.json({ success: true, user: updated });
  } catch (error) {
    console.error("Offboard staff error:", error);
    return res.status(500).json({ error: "Failed to mark employee as Left / Ex-Employee" });
  }
});

// POST /api/admin-users/:id/secure-delete — Permanently delete staff ONLY after verifying Admin password
router.post("/:id/secure-delete", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;
    const { adminPassword } = req.body || {};

    if (currentUser?.role !== "admin") {
      return res.status(403).json({ error: "Only Master Admin can permanently delete accounts. Use Mark as Ex-Employee instead." });
    }

    if (!id) return res.status(400).json({ error: "User ID is required" });
    if (currentUser.id === id) return res.status(400).json({ error: "Cannot delete yourself" });
    if (typeof adminPassword !== "string" || !adminPassword.trim()) {
      return res.status(400).json({ error: "Admin password is required to permanently delete a staff account" });
    }

    const adminAccount = await prisma.adminUser.findUnique({ where: { id: currentUser.id } });
    if (!adminAccount || !verifyPassword(adminPassword, adminAccount.password)) {
      return res.status(403).json({ error: "Incorrect Admin password. Permanent deletion blocked." });
    }

    const targetUser = await prisma.adminUser.findUnique({ where: { id } });
    if (!targetUser) return res.status(404).json({ error: "User not found" });
    if (targetUser.role === "admin" || targetUser.email === ROOT_ADMIN_EMAIL) {
      return res.status(403).json({ error: "Cannot delete a Super Admin account" });
    }

    const safeStep = async (fn: () => Promise<any>) => {
      try {
        await fn();
      } catch (stepErr) {
        console.warn("[SECURE_DELETE] Non-fatal cleanup step warning:", stepErr);
      }
    };

    // 1. Delete user's personal logs, sessions, check-ins, KYC docs, payroll, leaves & expenses
    await safeStep(() => prisma.adminSession.deleteMany({ where: { userId: id } }));
    await safeStep(() => prisma.workNotification.deleteMany({ where: { userId: id } }));
    await safeStep(() => prisma.workActivityLog.deleteMany({ where: { userId: id } }));
    await safeStep(() => prisma.fieldCheckIn.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.siteVisit.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.sopSubmission.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.dailyWorkReport.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.employeeDocument.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.ermPayrollSlip.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.ermSalaryProfile.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.leaveRequest.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.erpExpense.deleteMany({ where: { employeeId: id } }));
    await safeStep(() => prisma.workTaskComment.deleteMany({ where: { userId: id } }));
    await safeStep(() => prisma.crmFollowUp.deleteMany({ where: { authorId: id } }));
    await safeStep(() => prisma.erpStockMovement.deleteMany({ where: { loggedById: id } }));

    // 2. Reassign/unlink shared company records to current Admin so no history breaks
    await safeStep(() => prisma.workProject.updateMany({ where: { managerId: id }, data: { managerId: currentUser.id } }));
    await safeStep(() => prisma.workProject.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.workTask.updateMany({ where: { assignedToId: id }, data: { assignedToId: currentUser.id } }));
    await safeStep(() => prisma.workTask.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.workRequirement.updateMany({ where: { requesterId: id }, data: { requesterId: currentUser.id } }));
    await safeStep(() => prisma.workRequirement.updateMany({ where: { targetUserId: id }, data: { targetUserId: null } }));
    await safeStep(() => prisma.workRequirement.updateMany({ where: { fulfilledById: id }, data: { fulfilledById: null } }));
    await safeStep(() => prisma.dailyWorkReport.updateMany({ where: { reviewedById: id }, data: { reviewedById: null } }));
    await safeStep(() => prisma.employeeDocument.updateMany({ where: { verifiedById: id }, data: { verifiedById: null } }));
    await safeStep(() => prisma.leaveRequest.updateMany({ where: { reviewedById: id }, data: { reviewedById: null } }));
    await safeStep(() => prisma.workNotice.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.sopTemplate.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.sopTemplate.updateMany({ where: { assignedToId: id }, data: { assignedToId: null } }));
    await safeStep(() => prisma.officeEntry.updateMany({ where: { whomToMeetId: id }, data: { whomToMeetId: null } }));
    await safeStep(() => prisma.officeEntry.updateMany({ where: { loggedById: id }, data: { loggedById: currentUser.id } }));
    await safeStep(() => prisma.crmLead.updateMany({ where: { assignedToId: id }, data: { assignedToId: null } }));
    await safeStep(() => prisma.crmLead.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.crmQuotation.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));
    await safeStep(() => prisma.erpAsset.updateMany({ where: { assignedToId: id }, data: { assignedToId: null } }));
    await safeStep(() => prisma.erpExpense.updateMany({ where: { reviewedById: id }, data: { reviewedById: null } }));
    await safeStep(() => prisma.erpInvoice.updateMany({ where: { createdById: id }, data: { createdById: currentUser.id } }));

    // 3. Finally delete the AdminUser record
    await prisma.adminUser.delete({ where: { id } });

    return res.json({ success: true });
  } catch (error: any) {
    console.error("Secure delete user error:", error);
    const detail = error?.meta?.field_name || error?.message || "Failed to permanently delete user";
    return res.status(500).json({ error: `Delete failed: ${detail}` });
  }
});

export default router;
