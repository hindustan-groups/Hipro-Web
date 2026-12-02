import { Router, Request, Response } from "express";
import { prisma } from "../lib/db";
import { hashPassword } from "../lib/auth";
import { adminGuard, getUserPermissions } from "../middleware/authGuard";
import { getHqSettingsAsync, saveHqSettings } from "../services/hqSettingsService";

const router = Router();

// Protect all admin-user routes
router.use(adminGuard);

const ROOT_ADMIN_EMAIL = "admin@hindustanprojects.in";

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
        designation: true,
        department: true,
        role: true,
        status: true,
        joiningDate: true,
        permissions: true,
        isTwoFactorEnabled: true,
        createdAt: true,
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

    if (!includeMeta) {
      return res.json(filteredUsers);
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

    return res.json({ success: true, users: filteredUsers, summary });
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
      designation,
      department,
      role,
      status,
      joiningDate,
      permissions,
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

    const cleanRole = role === "admin" ? "admin" : "employee";
    const cleanStatus = status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    const cleanPerms = cleanRole === "admin" ? [] : normalizePermissionsInput(permissions);

    const newUser = await prisma.adminUser.create({
      data: {
        email: normalizedEmail,
        password: hashPassword(cleanPassword),
        name: cleanName,
        phone: typeof phone === "string" ? phone.trim() : "",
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
        designation: true,
        department: true,
        role: true,
        status: true,
        joiningDate: true,
        permissions: true,
        createdAt: true,
      },
    });

    return res.json({ success: true, user: newUser });
  } catch (error) {
    console.error("Create user error:", error);
    return res.status(500).json({ error: "Failed to create user" });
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

    const {
      name,
      email,
      password,
      phone,
      designation,
      department,
      role,
      status,
      joiningDate,
      permissions,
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
      if (currentUser.id === id && role !== "admin") {
        return res.status(400).json({ error: "Cannot demote your own active Super Admin session" });
      }
      updateData.role = role;
    }

    const effectiveRole = updateData.role || targetUser.role;
    if (permissions !== undefined) {
      updateData.permissions = JSON.stringify(
        effectiveRole === "admin" ? [] : normalizePermissionsInput(permissions)
      );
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
        designation: true,
        department: true,
        role: true,
        status: true,
        joiningDate: true,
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

    const nextStatus = targetUser.status === "INACTIVE" ? "ACTIVE" : "INACTIVE";
    const updated = await prisma.adminUser.update({
      where: { id },
      data: { status: nextStatus },
      select: { id: true, name: true, email: true, status: true },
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

// DELETE /api/admin-users/:id
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const currentUser = (req as any).user;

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

export default router;
