import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser, verifyPassword } from "../lib/auth";
import { getHqSettingsAsync, saveHqSettings } from "../services/hqSettingsService";
import {
  findBranchGeofenceMatch,
  findSiteGeofenceMatch,
  haversineDistanceMeters,
  parseValidCoord,
  resolveReverseGeocode,
  sanitizeRadiusMeters,
  type OfficeBranchGeo,
  type SavedWorkSiteGeo,
} from "../services/workGeolocationService";

const router = Router();

async function workAuthGuard(req: Request, res: Response, next: NextFunction) {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const isStaffPortal = portalHeader === "staff";
    const user = isStaffPortal
      ? await getStaffSessionUser(req, res)
      : await getSessionUser(req, res);

    if (!user) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    if (isStaffPortal && user.role === "admin") {
      return res.status(403).json({
        success: false,
        error: "Forbidden — Master Admin must use /admin/work, not Staff Portal",
      });
    }
    (req as any).user = user;
    (req as any).workPortal = isStaffPortal ? "staff" : "admin";
    return next();
  } catch {
    return res.status(401).json({ success: false, error: "Unauthorized" });
  }
}

router.use(workAuthGuard);

function isWorkManager(user: any): boolean {
  return user?.role === "admin" || hasPermission(user, "work-manage");
}

function isPortalManager(req: Request): boolean {
  if ((req as any).workPortal === "staff") return false;
  return isWorkManager((req as any).user);
}

function canAccessOfficeEntry(req: Request): boolean {
  if ((req as any).workPortal === "staff") return hasPermission((req as any).user, "office-entry");
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, "office-entry");
}

function getParam(val: unknown): string {
  if (Array.isArray(val)) return String(val[0] || "");
  return typeof val === "string" ? val : "";
}

function parseDeadlineIst(val: unknown): Date {
  const raw = String(val || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T23:59:59.999+05:30`);
  }
  return new Date(raw);
}

async function logWorkActivity(
  userId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  description: string
) {
  try {
    await prisma.workActivityLog.create({
      data: { userId, action, entityType, entityId, description },
    });
  } catch (err) {
    console.warn("[WORK ACTIVITY LOG] Failed:", err);
  }
}

async function notifyUser(
  userId: string,
  title: string,
  message: string,
  relatedEntityType?: string,
  relatedEntityId?: string
) {
  try {
    await prisma.workNotification.create({
      data: { userId, title, message, relatedEntityType, relatedEntityId },
    });
  } catch (err) {
    console.warn("[WORK NOTIFICATION] Failed:", err);
  }
}

let lastCleanupRunAt = 0;
let lastCleanupEnabled = true;

async function syncAndCheckAutoCleanup7Days(): Promise<boolean> {
  try {
    const now = Date.now();
    if (now - lastCleanupRunAt < 15 * 60 * 1000) {
      return lastCleanupEnabled;
    }
    const hq = await getHqSettingsAsync();
    const enabled = hq.workActivityAutoCleanup7Days !== false;
    if (enabled) {
      const cutoff = new Date(now - 7 * 24 * 60 * 60 * 1000);
      await prisma.workActivityLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
    }
    lastCleanupRunAt = now;
    lastCleanupEnabled = enabled;
    return enabled;
  } catch (err) {
    console.warn("[WORK ACTIVITY AUTO-CLEANUP] Failed:", err);
    return true;
  }
}

// GET /api/work/dashboard — Summary KPIs for Admin or Staff Workspace
router.get("/dashboard", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const now = new Date();
    const autoCleanup7Days = await syncAndCheckAutoCleanup7Days();

    const taskWhere = manager ? {} : { assignedToId: user.id };
    const projectWhere = manager
      ? {}
      : {
          OR: [{ managerId: user.id }, { tasks: { some: { assignedToId: user.id } } }],
        };

    const [
      totalProjects,
      activeProjects,
      completedProjects,
      totalTasks,
      pendingTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
      myPendingTasks,
      recentActivity,
      unreadNotifications,
    ] = await Promise.all([
      prisma.workProject.count({ where: projectWhere }),
      prisma.workProject.count({ where: { ...projectWhere, status: "ACTIVE" } }),
      prisma.workProject.count({ where: { ...projectWhere, status: "COMPLETED" } }),
      prisma.workTask.count({ where: taskWhere }),
      prisma.workTask.count({ where: { ...taskWhere, status: "PENDING" } }),
      prisma.workTask.count({ where: { ...taskWhere, status: "IN_PROGRESS" } }),
      prisma.workTask.count({ where: { ...taskWhere, status: "COMPLETED" } }),
      prisma.workTask.count({
        where: { ...taskWhere, status: { not: "COMPLETED" }, deadline: { lt: now } },
      }),
      prisma.workTask.count({
        where: { assignedToId: user.id, status: { not: "COMPLETED" } },
      }),
      prisma.workActivityLog.findMany({
        where: manager ? {} : { userId: user.id },
        include: { user: { select: { id: true, name: true, designation: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.workNotification.count({
        where: { userId: user.id, isRead: false },
      }),
    ]);

    let todayStaffSnapshot: any = null;
    if (manager) {
      const todayStr = toIstDateKey(now);
      const dayStart = new Date(`${todayStr}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${todayStr}T23:59:59.999+05:30`);
      const [activeEmployees, todayCheckIns, todayLeaves, openReqCount] = await Promise.all([
        prisma.adminUser.findMany({
          where: { status: "ACTIVE", role: "employee" },
          select: { id: true, name: true, department: true },
          orderBy: { name: "asc" },
        }),
        prisma.fieldCheckIn.findMany({
          where: { timestamp: { gte: dayStart, lte: dayEnd } },
          select: { employeeId: true },
        }),
        prisma.leaveRequest.findMany({
          where: { status: "APPROVED", fromDate: { lte: todayStr }, toDate: { gte: todayStr } },
          select: { employeeId: true },
        }),
        prisma.workRequirement.count({
          where: { status: { in: ["REQUESTED", "APPROVED", "IN_PROGRESS", "FULFILLED"] } },
        }),
      ]);

      const presentSet = new Set(todayCheckIns.map((c) => c.employeeId));
      const leaveSet = new Set(todayLeaves.map((l) => l.employeeId));
      const presentStaff = activeEmployees
        .filter((e) => presentSet.has(e.id))
        .map((e) => ({ id: e.id, name: e.name }));
      const onLeaveStaff = activeEmployees
        .filter((e) => !presentSet.has(e.id) && leaveSet.has(e.id))
        .map((e) => ({ id: e.id, name: e.name }));
      const notCheckedInStaff = activeEmployees
        .filter((e) => !presentSet.has(e.id) && !leaveSet.has(e.id))
        .map((e) => ({ id: e.id, name: e.name }));

      todayStaffSnapshot = {
        date: todayStr,
        totalStaff: activeEmployees.length,
        presentCount: presentStaff.length,
        presentNames: presentStaff.map((s) => s.name),
        presentStaff,
        onLeaveCount: onLeaveStaff.length,
        onLeaveNames: onLeaveStaff.map((s) => s.name),
        onLeaveStaff,
        notCheckedInCount: notCheckedInStaff.length,
        notCheckedInNames: notCheckedInStaff.map((s) => s.name),
        notCheckedInStaff,
        openRequirementsCount: openReqCount,
      };
    }

    return res.json({
      success: true,
      isManager: manager,
      autoCleanup7Days,
      todayStaffSnapshot,
      stats: {
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        completedTasks,
        overdueTasks,
        myPendingTasks,
        unreadNotifications,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      },
      recentActivity,
    });
  } catch (err) {
    console.error("Work dashboard error:", err);
    return res.status(500).json({ success: false, error: "Failed to load work dashboard" });
  }
});

// GET /api/work/staff-options — Active staff & admin roster for tasks, delegation, requests & reception
router.get("/staff-options", async (_req: Request, res: Response) => {
  try {
    const staff = await prisma.adminUser.findMany({
      where: { status: "ACTIVE", role: { in: ["employee", "admin"] } },
      select: {
        id: true,
        name: true,
        email: true,
        designation: true,
        department: true,
        role: true,
      },
      orderBy: { name: "asc" },
    });

    return res.json({ success: true, staff });
  } catch (err) {
    console.error("Fetch staff options error:", err);
    return res.status(500).json({ success: false, error: "Failed to fetch staff options" });
  }
});

// ==================================================
// PROJECTS CRUD
// ==================================================

// GET /api/work/projects
router.get("/projects", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const portal = typeof req.query.portal === "string" ? req.query.portal.trim().toLowerCase() : "";
    const managerId = typeof req.query.managerId === "string" ? req.query.managerId.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const where: any = {};
    if (!manager) {
      where.OR = [{ managerId: user.id }, { tasks: { some: { assignedToId: user.id } } }];
    }
    if (status && status !== "ALL") where.status = status;
    if (portal && portal !== "all") where.portal = portal;
    if (managerId && managerId !== "ALL") where.managerId = managerId;

    const projects = await prisma.workProject.findMany({
      where,
      include: {
        manager: { select: { id: true, name: true, email: true, designation: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        tasks: { select: { id: true, status: true, deadline: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const enriched = projects
      .filter((p) => {
        if (!search) return true;
        return (
          p.title.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search) ||
          (p.manager?.name || "").toLowerCase().includes(search)
        );
      })
      .map((p) => {
        const totalTasks = p.tasks.length;
        const completedTasks = p.tasks.filter((t) => t.status === "COMPLETED").length;
        const overdueTasks = p.tasks.filter((t) => t.status !== "COMPLETED" && new Date(t.deadline) < now).length;
        const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        const { tasks: _tasks, ...rest } = p;
        return {
          ...rest,
          totalTasks,
          completedTasks,
          overdueTasks,
          progressPercentage,
        };
      });

    return res.json({ success: true, count: enriched.length, projects: enriched });
  } catch (err) {
    console.error("Fetch work projects error:", err);
    return res.status(500).json({ success: false, error: "Failed to load work projects" });
  }
});

// POST /api/work/projects
router.post("/projects", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const { title, description, portal, status, startDate, deadline, managerId } = req.body;
    if (!title?.trim() || !description?.trim() || !deadline || !managerId) {
      return res.status(400).json({
        success: false,
        error: "Title, description, manager, and deadline are required",
      });
    }

    const project = await prisma.workProject.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        portal: ["hipro", "hbs", "vendor", "general"].includes(portal) ? portal : "general",
        status: ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"].includes(status) ? status : "PLANNING",
        startDate: startDate ? new Date(startDate) : new Date(),
        deadline: new Date(deadline),
        managerId,
        createdById: user.id,
      },
      include: {
        manager: { select: { id: true, name: true, email: true, designation: true, department: true } },
      },
    });

    await logWorkActivity(user.id, "PROJECT_CREATED", "PROJECT", project.id, `Created project "${project.title}"`);
    if (managerId !== user.id) {
      await notifyUser(managerId, "New Project Assigned", `You are assigned as manager for "${project.title}".`, "PROJECT", project.id);
    }

    return res.status(201).json({ success: true, project });
  } catch (err) {
    console.error("Create work project error:", err);
    return res.status(500).json({ success: false, error: "Failed to create project" });
  }
});

// PUT /api/work/projects/:id
router.put("/projects/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const id = getParam(req.params.id);
    const existing = await prisma.workProject.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Project not found" });
    }

    const { title, description, portal, status, startDate, deadline, managerId } = req.body;
    const project = await prisma.workProject.update({
      where: { id },
      data: {
        ...(typeof title === "string" && title.trim() ? { title: title.trim() } : {}),
        ...(typeof description === "string" && description.trim() ? { description: description.trim() } : {}),
        ...(portal && ["hipro", "hbs", "vendor", "general"].includes(portal) ? { portal } : {}),
        ...(status && ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"].includes(status) ? { status } : {}),
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(deadline ? { deadline: parseDeadlineIst(deadline) } : {}),
        ...(managerId ? { managerId } : {}),
      },
      include: {
        manager: { select: { id: true, name: true, email: true, designation: true, department: true } },
      },
    });

    await logWorkActivity(user.id, "PROJECT_UPDATED", "PROJECT", project.id, `Updated project "${project.title}"`);
    return res.json({ success: true, project });
  } catch (err) {
    console.error("Update work project error:", err);
    return res.status(500).json({ success: false, error: "Failed to update project" });
  }
});

// DELETE /api/work/projects/:id
router.delete("/projects/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }
    const id = getParam(req.params.id);
    const existing = await prisma.workProject.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Project not found" });
    }

    await prisma.workProject.delete({ where: { id } });
    await logWorkActivity(user.id, "PROJECT_DELETED", "PROJECT", id, `Deleted project "${existing.title}"`);
    return res.json({ success: true });
  } catch (err) {
    console.error("Delete work project error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete project" });
  }
});

// ==================================================
// TASKS, SUBTASKS & COMMENTS
// ==================================================

// GET /api/work/tasks
router.get("/tasks", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const priority = typeof req.query.priority === "string" ? req.query.priority.trim().toUpperCase() : "";
    const projectId = typeof req.query.projectId === "string" ? req.query.projectId.trim() : "";
    const assignedToId = typeof req.query.assignedToId === "string" ? req.query.assignedToId.trim() : "";
    const venture = typeof req.query.venture === "string" ? req.query.venture.trim().toLowerCase() : "";
    const dueWindow = typeof req.query.dueWindow === "string" ? req.query.dueWindow.trim().toUpperCase() : "";
    const scope = typeof req.query.scope === "string" ? req.query.scope.trim().toLowerCase() : "";
    const delegationType = typeof req.query.delegationType === "string" ? req.query.delegationType.trim().toUpperCase() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const where: any = {};
    if (!manager || scope === "mine" || scope === "delegated") {
      if (scope === "delegated") {
        where.createdById = user.id;
        where.delegationType = "STAFF_HANDOFF";
      } else {
        where.assignedToId = user.id;
      }
    } else if (assignedToId && assignedToId !== "ALL") {
      where.assignedToId = assignedToId;
    }
    if (delegationType && delegationType !== "ALL" && scope !== "delegated") {
      where.delegationType = delegationType;
    }

    if (projectId && projectId !== "ALL") where.projectId = projectId;
    if (priority && priority !== "ALL") where.priority = priority;

    const now = new Date();
    const todayIstKey = toIstDateKey(now);
    const todayStartIst = new Date(`${todayIstKey}T00:00:00.000+05:30`);
    if (status && status !== "ALL") {
      if (status === "OVERDUE") {
        where.status = { not: "COMPLETED" };
        where.deadline = { lt: todayStartIst };
      } else {
        where.status = status;
      }
    }

    const tasks = await prisma.workTask.findMany({
      where,
      include: {
        project: { select: { id: true, title: true, status: true, portal: true, deadline: true } },
        assignedTo: { select: { id: true, name: true, email: true, designation: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        subtasks: { orderBy: { createdAt: "asc" } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    });

    const filtered = tasks
      .filter((t) => {
        const effectiveVenture = (t.ventureKey && t.ventureKey !== "general" ? t.ventureKey : t.project?.portal || "general").toLowerCase();
        if (venture && venture !== "all" && effectiveVenture !== venture) {
          return false;
        }
        if (dueWindow === "TODAY") {
          const todayKey = toIstDateKey(now);
          if (toIstDateKey(new Date(t.deadline)) !== todayKey) return false;
        } else if (dueWindow === "WEEK") {
          const weekEnd = new Date(now.getTime() + 7 * 86400000);
          const d = new Date(t.deadline);
          if (d < now || d > weekEnd) return false;
        }
        if (!search) return true;
        return (
          t.title.toLowerCase().includes(search) ||
          t.description.toLowerCase().includes(search) ||
          (t.project?.title || "").toLowerCase().includes(search) ||
          (t.assignedTo?.name || "").toLowerCase().includes(search)
        );
      })
      .map((t) => ({
        ...t,
        isOverdue: t.status !== "COMPLETED" && toIstDateKey(new Date(t.deadline)) < todayIstKey,
      }));

    return res.json({ success: true, count: filtered.length, tasks: filtered });
  } catch (err) {
    console.error("Fetch work tasks error:", err);
    return res.status(500).json({ success: false, error: "Failed to load tasks" });
  }
});

// PATCH /api/work/tasks/bulk — Admin bulk status, priority, or reassign (Admin only)
router.patch("/tasks/bulk", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, error: "Select at least one task" });
    }

    const data: Record<string, any> = {};
    if (["PENDING", "IN_PROGRESS", "COMPLETED"].includes(String(req.body?.status || "").toUpperCase())) {
      data.status = String(req.body.status).toUpperCase();
      data.completedAt = data.status === "COMPLETED" ? new Date() : null;
    }
    if (["LOW", "MEDIUM", "HIGH", "URGENT"].includes(String(req.body?.priority || "").toUpperCase())) {
      data.priority = String(req.body.priority).toUpperCase();
    }
    if (typeof req.body?.assignedToId === "string" && req.body.assignedToId.trim()) {
      data.assignedToId = req.body.assignedToId.trim();
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, error: "No valid bulk update fields provided" });
    }

    const result = await prisma.workTask.updateMany({
      where: { id: { in: ids } },
      data,
    });

    const adminUser = (req as any).user;
    await logWorkActivity(
      adminUser.id,
      "BULK_UPDATED_TASKS",
      "WORK_TASK",
      null,
      `Bulk updated ${result.count} task(s)`
    );

    return res.json({ success: true, updatedCount: result.count, message: `Updated ${result.count} task(s)!` });
  } catch (err) {
    console.error("Bulk update tasks error:", err);
    return res.status(500).json({ success: false, error: "Failed to bulk update tasks" });
  }
});

// GET /api/work/tasks/:id
router.get("/tasks/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);

    const task = await prisma.workTask.findUnique({
      where: { id },
      include: {
        project: { select: { id: true, title: true, status: true, portal: true, deadline: true } },
        assignedTo: { select: { id: true, name: true, email: true, designation: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        subtasks: { orderBy: { createdAt: "asc" } },
        comments: {
          include: { user: { select: { id: true, name: true, designation: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!task) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }
    if (!isPortalManager(req) && task.assignedToId !== user.id && task.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    return res.json({
      success: true,
      task: {
        ...task,
        isOverdue: task.status !== "COMPLETED" && new Date(task.deadline) < new Date(),
      },
    });
  } catch (err) {
    console.error("Fetch task detail error:", err);
    return res.status(500).json({ success: false, error: "Failed to load task details" });
  }
});

// POST /api/work/tasks
router.post("/tasks", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const { title, description, projectId, assignedToId, priority, status, startDate, deadline } = req.body;
    if (!title?.trim() || !description?.trim() || !projectId || !assignedToId || !deadline) {
      return res.status(400).json({
        success: false,
        error: "Title, description, project, assigned staff, and deadline are required",
      });
    }

    const task = await prisma.workTask.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        projectId,
        assignedToId,
        createdById: user.id,
        priority: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority) ? priority : "MEDIUM",
        status: ["PENDING", "IN_PROGRESS", "COMPLETED"].includes(status) ? status : "PENDING",
        startDate: startDate ? new Date(startDate) : new Date(),
        deadline: parseDeadlineIst(deadline),
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
      include: {
        project: { select: { id: true, title: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
    });

    await logWorkActivity(
      user.id,
      "TASK_CREATED",
      "TASK",
      task.id,
      `Assigned task "${task.title}" to ${task.assignedTo?.name || "staff"}`
    );

    if (assignedToId !== user.id) {
      await notifyUser(
        assignedToId,
        "New Task Assigned",
        `You have been assigned "${task.title}" under ${task.project?.title || "project"}.`,
        "TASK",
        task.id
      );
    }

    return res.status(201).json({ success: true, task });
  } catch (err) {
    console.error("Create work task error:", err);
    return res.status(500).json({ success: false, error: "Failed to create task" });
  }
});

// PUT /api/work/tasks/:id
router.put("/tasks/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const id = getParam(req.params.id);
    const existing = await prisma.workTask.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }

    const { title, description, projectId, assignedToId, priority, status, startDate, deadline } = req.body;
    const task = await prisma.workTask.update({
      where: { id },
      data: {
        ...(typeof title === "string" && title.trim() ? { title: title.trim() } : {}),
        ...(typeof description === "string" && description.trim() ? { description: description.trim() } : {}),
        ...(projectId ? { projectId } : {}),
        ...(assignedToId ? { assignedToId } : {}),
        ...(priority && ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority) ? { priority } : {}),
        ...(status && ["PENDING", "IN_PROGRESS", "COMPLETED"].includes(status)
          ? { status, completedAt: status === "COMPLETED" ? new Date() : null }
          : {}),
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(deadline ? { deadline: parseDeadlineIst(deadline) } : {}),
      },
    });

    await logWorkActivity(user.id, "TASK_UPDATED", "TASK", task.id, `Updated task "${task.title}"`);
    return res.json({ success: true, task });
  } catch (err) {
    console.error("Update work task error:", err);
    return res.status(500).json({ success: false, error: "Failed to update task" });
  }
});

// PATCH /api/work/tasks/:id/status — Staff or Admin status update
router.patch("/tasks/:id/status", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const { status } = req.body;

    if (!["PENDING", "IN_PROGRESS", "COMPLETED"].includes(status)) {
      return res.status(400).json({ success: false, error: "Invalid status" });
    }

    const existing = await prisma.workTask.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }
    if (!isPortalManager(req) && existing.assignedToId !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden — You can only update your own tasks" });
    }

    const updated = await prisma.workTask.update({
      where: { id },
      data: {
        status,
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
    });

    await logWorkActivity(
      user.id,
      "TASK_STATUS_CHANGED",
      "TASK",
      id,
      `${user.name} marked "${existing.title}" as ${status}`
    );

    if (existing.createdById !== user.id) {
      await notifyUser(
        existing.createdById,
        "Task Status Updated",
        `${user.name} updated "${existing.title}" to ${status}.`,
        "TASK",
        id
      );
    }

    return res.json({ success: true, task: updated });
  } catch (err) {
    console.error("Update task status error:", err);
    return res.status(500).json({ success: false, error: "Failed to update task status" });
  }
});

// DELETE /api/work/tasks/:id
router.delete("/tasks/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const id = getParam(req.params.id);
    const existing = await prisma.workTask.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }

    await prisma.workTask.delete({ where: { id } });
    await logWorkActivity(user.id, "TASK_DELETED", "TASK", id, `Deleted task "${existing.title}"`);
    return res.json({ success: true });
  } catch (err) {
    console.error("Delete work task error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete task" });
  }
});

// POST /api/work/tasks/:id/comments
router.post("/tasks/:id/comments", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!text) {
      return res.status(400).json({ success: false, error: "Comment text is required" });
    }

    const task = await prisma.workTask.findUnique({ where: { id } });
    if (!task) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }
    if (!isPortalManager(req) && task.assignedToId !== user.id && task.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    const comment = await prisma.workTaskComment.create({
      data: { taskId: id, userId: user.id, text },
      include: { user: { select: { id: true, name: true, designation: true, role: true } } },
    });

    await logWorkActivity(user.id, "COMMENT_ADDED", "TASK", id, `${user.name} commented on "${task.title}"`);
    return res.status(201).json({ success: true, comment });
  } catch (err) {
    console.error("Add task comment error:", err);
    return res.status(500).json({ success: false, error: "Failed to add comment" });
  }
});

// POST /api/work/tasks/:id/subtasks
router.post("/tasks/:id/subtasks", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title) {
      return res.status(400).json({ success: false, error: "Subtask title is required" });
    }

    const task = await prisma.workTask.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ success: false, error: "Task not found" });
    if (!isPortalManager(req) && task.assignedToId !== user.id && task.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    const subtask = await prisma.workSubtask.create({
      data: {
        taskId: id,
        title,
        createdById: user.id,
        deadline: req.body?.deadline ? new Date(req.body.deadline) : null,
      },
    });
    return res.status(201).json({ success: true, subtask });
  } catch (err) {
    console.error("Add subtask error:", err);
    return res.status(500).json({ success: false, error: "Failed to add subtask" });
  }
});

// PATCH /api/work/tasks/:id/subtasks/:subtaskId
router.patch("/tasks/:id/subtasks/:subtaskId", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const subtaskId = getParam(req.params.subtaskId);

    const task = await prisma.workTask.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ success: false, error: "Task not found" });
    if (!isPortalManager(req) && task.assignedToId !== user.id && task.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    const existing = await prisma.workSubtask.findFirst({ where: { id: subtaskId, taskId: id } });
    if (!existing) return res.status(404).json({ success: false, error: "Subtask not found" });

    const nextCompleted = !existing.isCompleted;
    const subtask = await prisma.workSubtask.update({
      where: { id: subtaskId },
      data: {
        isCompleted: nextCompleted,
        completedAt: nextCompleted ? new Date() : null,
        completedById: nextCompleted ? user.id : null,
      },
    });

    return res.json({ success: true, subtask });
  } catch (err) {
    console.error("Toggle subtask error:", err);
    return res.status(500).json({ success: false, error: "Failed to toggle subtask" });
  }
});

// DELETE /api/work/tasks/:id/subtasks/:subtaskId
router.delete("/tasks/:id/subtasks/:subtaskId", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const subtaskId = getParam(req.params.subtaskId);

    const task = await prisma.workTask.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ success: false, error: "Task not found" });
    if (!isPortalManager(req) && task.assignedToId !== user.id && task.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden" });
    }

    await prisma.workSubtask.deleteMany({ where: { id: subtaskId, taskId: id } });
    return res.json({ success: true });
  } catch (err) {
    console.error("Delete subtask error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete subtask" });
  }
});

// GET /api/work/notifications & PATCH /api/work/notifications/:id/read
router.get("/notifications", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const notifications = await prisma.workNotification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    return res.json({ success: true, notifications });
  } catch (err) {
    console.error("Fetch notifications error:", err);
    return res.status(500).json({ success: false, error: "Failed to load notifications" });
  }
});

router.patch("/notifications/:id/read", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    await prisma.workNotification.updateMany({
      where: { id, userId: user.id },
      data: { isRead: true },
    });
    return res.json({ success: true });
  } catch (err) {
    console.error("Mark notification read error:", err);
    return res.status(500).json({ success: false, error: "Failed to mark notification read" });
  }
});

// ==================================================
// FIELD OPERATIONS: GPS CHECK-INS & SITE VISITS
// ==================================================

// GET /api/work/reverse-geocode?lat=...&lon=... — Server-side multi-source reverse geocoding (Office Geofence -> Google Places/Geocode -> OSM Overpass/Nominatim/Photon -> BigDataCloud)
router.get("/reverse-geocode", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ success: false, error: "Valid lat and lon are required" });
    }

    const org = await getEffectiveOrgConfig();
    const assignedOfficeId = org.employeeAssignments?.[user?.id]?.officeId;
    const result = await resolveReverseGeocode(lat, lon, {
      branches: org.officeBranches as OfficeBranchGeo[],
      workSites: org.workSites as SavedWorkSiteGeo[],
      assignedOfficeId,
    });

    return res.json({ success: true, ...result });
  } catch (err) {
    console.error("Reverse geocode error:", err);
    return res.status(500).json({ success: false, error: "Reverse geocode failed" });
  }
});

function formatTime12h(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!m) return hhmm || "";
  const h24 = Number(m[1]);
  const min = m[2];
  if (!Number.isFinite(h24) || h24 < 0 || h24 > 23) return hhmm;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${min} ${period}`;
}

function isEmployeeWeeklyOffOnDate(
  config: Awaited<ReturnType<typeof getEffectiveAttendanceConfig>>,
  employeeId: string,
  dateStr: string
): boolean {
  const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  const effectiveWeeklyOffDays = Array.isArray(config.employeeWeeklyOffOverrides?.[employeeId])
    ? config.employeeWeeklyOffOverrides[employeeId]
    : config.weeklyOffDays;
  return effectiveWeeklyOffDays.includes(dayOfWeek);
}

function isHolidayOnDate(
  config: Awaited<ReturnType<typeof getEffectiveAttendanceConfig>>,
  dateStr: string
): boolean {
  return (config.holidays || []).some((h: any) => h?.date === dateStr);
}

async function getTodayPunchState(employeeId: string) {
  const todayStr = toIstDateKey(new Date());
  const dayStart = new Date(`${todayStr}T00:00:00.000+05:30`);
  const dayEnd = new Date(`${todayStr}T23:59:59.999+05:30`);
  const logs = await prisma.fieldCheckIn.findMany({
    where: {
      employeeId,
      timestamp: { gte: dayStart, lte: dayEnd },
    },
    orderBy: { timestamp: "asc" },
    select: {
      id: true,
      type: true,
      purpose: true,
      timestamp: true,
      address: true,
      city: true,
    },
  });

  const checkIns = logs.filter((l) => l.type === "CHECK_IN");
  const checkOuts = logs.filter((l) => l.type === "CHECK_OUT");
  const firstIn = checkIns[0] || null;
  const lastOut = checkOuts[checkOuts.length - 1] || null;
  const lastPunch = logs[logs.length - 1] || null;
  const isCheckedInNow = Boolean(lastPunch && lastPunch.type === "CHECK_IN");

  const now = new Date();
  let completedHours = 0;
  let openSessionStart: Date | null = null;
  for (const lg of logs) {
    if (lg.type === "CHECK_IN") {
      if (!openSessionStart) openSessionStart = new Date(lg.timestamp);
    } else if (lg.type === "CHECK_OUT" && openSessionStart) {
      const outTs = new Date(lg.timestamp);
      if (outTs > openSessionStart) {
        completedHours += (outTs.getTime() - openSessionStart.getTime()) / 3600000;
      }
      openSessionStart = null;
    }
  }
  if (openSessionStart && now > openSessionStart) {
    completedHours += (now.getTime() - openSessionStart.getTime()) / 3600000;
  }
  const workedHoursToday = Math.min(24, Math.max(0, Math.round(completedHours * 10) / 10));

  return {
    date: todayStr,
    hasCheckedIn: checkIns.length > 0,
    hasCheckedOut: checkOuts.length > 0,
    isCheckedInNow,
    logsCount: logs.length,
    workedHoursToday,
    firstCheckIn: firstIn
      ? {
          id: firstIn.id,
          timestamp: firstIn.timestamp,
          timeIst: toIstHHMM(new Date(firstIn.timestamp)),
          timeLabel: formatTime12h(toIstHHMM(new Date(firstIn.timestamp))),
          address: firstIn.address,
          purpose: firstIn.purpose,
        }
      : null,
    lastCheckOut: lastOut
      ? {
          id: lastOut.id,
          timestamp: lastOut.timestamp,
          timeIst: toIstHHMM(new Date(lastOut.timestamp)),
          timeLabel: formatTime12h(toIstHHMM(new Date(lastOut.timestamp))),
          address: lastOut.address,
          purpose: lastOut.purpose,
        }
      : null,
    lastPunch: lastPunch
      ? {
          id: lastPunch.id,
          type: lastPunch.type,
          purpose: lastPunch.purpose,
          timestamp: lastPunch.timestamp,
          timeIst: toIstHHMM(new Date(lastPunch.timestamp)),
          timeLabel: formatTime12h(toIstHHMM(new Date(lastPunch.timestamp))),
          address: lastPunch.address,
        }
      : null,
    nextSuggestedAction:
      checkIns.length === 0 ? "CHECK_IN" : isCheckedInNow ? "CHECK_OUT" : "COMPLETED",
  };
}

// GET /api/work/attendance/today-status — Real-time punch sequence guard for Staff Home & GPS Modal
router.get("/attendance/today-status", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const targetEmpId =
      isPortalManager(req) && typeof req.query.employeeId === "string" && req.query.employeeId.trim()
        ? req.query.employeeId.trim()
        : user.id;
    const state = await getTodayPunchState(targetEmpId);
    return res.json({ success: true, ...state });
  } catch (err) {
    console.error("Today attendance status error:", err);
    return res.status(500).json({ success: false, error: "Failed to load today's attendance status" });
  }
});

// POST /api/work/field-checkins
router.post("/field-checkins", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const org = await getEffectiveOrgConfig();
    if (!isPortalManager(req)) {
      if (org.workFeatureControls?.fieldGpsEnabled === false) {
        return res.status(403).json({
          success: false,
          error: "Field GPS check-in module is disabled by HQ Admin.",
        });
      }
    }
    const {
      type,
      photo,
      latitude,
      longitude,
      accuracy,
      address,
      city,
      state,
      country,
      purpose,
      notes,
      projectId,
      taskId,
      faceVerified,
      blinkVerified,
      faceConfidence,
    } = req.body;

    if (!photo || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        error: "Photo and live GPS coordinates (latitude, longitude) are required",
      });
    }

    const checkType = type === "CHECK_OUT" ? "CHECK_OUT" : "CHECK_IN";
    const cleanPurpose =
      typeof purpose === "string" && purpose.trim()
        ? purpose.trim()
        : checkType === "CHECK_OUT"
        ? "SHIFT_END"
        : "SHIFT_START";

    const todayState = await getTodayPunchState(user.id);
    if (checkType === "CHECK_OUT") {
      if (!todayState.hasCheckedIn) {
        return res.status(400).json({
          success: false,
          code: "CHECKIN_REQUIRED_BEFORE_CHECKOUT",
          error:
            "Pehle Check-In karein! Aaj abhi tak aapka Check-In record nahi hua hai, isliye Check-Out nahi ho sakta.",
        });
      }
      if (!todayState.isCheckedInNow) {
        return res.status(400).json({
          success: false,
          code: "ALREADY_CHECKED_OUT",
          error:
            "Aap pehle hi Check-Out kar chuke hain. Dobara Check-Out karne ke liye naya Check-In zaroori hai.",
        });
      }
    } else if (
      checkType === "CHECK_IN" &&
      todayState.isCheckedInNow &&
      cleanPurpose !== "SITE_VISIT" &&
      cleanPurpose !== "CLIENT_MEETING"
    ) {
      return res.status(400).json({
        success: false,
        code: "ALREADY_CHECKED_IN",
        error:
          "Aap pehle se Checked-In hain. Shift khatam karne ke liye Check-Out karein ya Site Visit log karein.",
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, error: "Invalid GPS coordinates" });
    }

    const numericAccuracy = Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : 0;
    const maxAllowedAccuracy = org.workFeatureControls?.maxGpsAccuracyMeters || 150;
    if (!isPortalManager(req) && org.workFeatureControls?.strictGpsAccuracy && numericAccuracy > maxAllowedAccuracy) {
      return res.status(400).json({
        success: false,
        error: `GPS accuracy too low (±${numericAccuracy}m). Required <= ${maxAllowedAccuracy}m. Step near a window or outdoors, tap Retry GPS, and submit from mobile.`,
      });
    }

    const assignedOfficeId = org.employeeAssignments?.[user?.id]?.officeId;
    const geoMatch = findBranchGeofenceMatch(
      lat,
      lng,
      org.officeBranches as OfficeBranchGeo[],
      assignedOfficeId
    );
    const siteMatch = !geoMatch.matchedBranch
      ? findSiteGeofenceMatch(lat, lng, org.workSites as SavedWorkSiteGeo[])
      : { matchedSite: null, nearbySites: [] };

    const baseNotes = typeof notes === "string" ? notes.trim() : "";
    const confidencePct = Number.isFinite(Number(faceConfidence))
      ? Math.min(100, Math.max(0, Math.round(Number(faceConfidence))))
      : null;
    const faceTag =
      faceVerified === true
        ? blinkVerified === true
          ? `[Liveness: Face + Eye Blink Verified ✓${confidencePct !== null ? ` ${confidencePct}%` : ""}]`
          : `[Face Verified ✓${confidencePct !== null ? ` ${confidencePct}%` : ""}]`
        : "";
    const geoTag = geoMatch.matchedBranch
      ? `[Verified Office: ${geoMatch.matchedBranch.name} · ${geoMatch.matchedBranch.distanceMeters}m]`
      : siteMatch.matchedSite
      ? `[Verified Site: ${siteMatch.matchedSite.name} · ${siteMatch.matchedSite.distanceMeters}m]`
      : numericAccuracy > 150
      ? `[Coarse GPS ±${numericAccuracy}m]`
      : "";
    const combinedPrefix = [faceTag, geoTag].filter(Boolean).join(" ");
    const finalNotes = combinedPrefix ? (baseNotes ? `${combinedPrefix} ${baseNotes}` : combinedPrefix) : baseNotes;

    const incomingAddress = typeof address === "string" ? address.trim() : "";
    const matchedLabel = geoMatch.matchedBranch?.name || siteMatch.matchedSite?.name || "";
    const resolvedAddress =
      matchedLabel && (!incomingAddress || !incomingAddress.toLowerCase().includes(matchedLabel.toLowerCase()))
        ? `${matchedLabel}${incomingAddress ? ` — ${incomingAddress}` : ""}`
        : incomingAddress || "GPS Location";

    const checkIn = await prisma.fieldCheckIn.create({
      data: {
        employeeId: user.id,
        type: checkType,
        photo: String(photo),
        latitude: lat,
        longitude: lng,
        accuracy: numericAccuracy,
        address: resolvedAddress,
        city:
          (typeof city === "string" && city.trim())
            ? city.trim()
            : geoMatch.matchedBranch?.city || siteMatch.matchedSite?.city || "",
        state: typeof state === "string" ? state.trim() : "",
        country: typeof country === "string" && country.trim() ? country.trim() : "India",
        purpose: typeof purpose === "string" && purpose.trim() ? purpose.trim() : checkType === "CHECK_OUT" ? "SHIFT_END" : "SHIFT_START",
        notes: finalNotes,
        projectId: projectId || null,
        taskId: taskId || null,
      },
      include: {
        employee: { select: { id: true, name: true, email: true, designation: true, department: true, phone: true } },
      },
    });

    const locDesc = geoMatch.matchedBranch
      ? `${geoMatch.matchedBranch.name} (${geoMatch.matchedBranch.distanceMeters}m)`
      : siteMatch.matchedSite
      ? `${siteMatch.matchedSite.name} (${siteMatch.matchedSite.distanceMeters}m)`
      : checkIn.city
      ? `${checkIn.city}${checkIn.state ? `, ${checkIn.state}` : ""}`
      : `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`;
    const actionLabel = checkType === "CHECK_OUT" ? "Check-out" : "Check-in";

    await logWorkActivity(
      user.id,
      checkType === "CHECK_OUT" ? "FIELD_CHECKOUT" : "FIELD_CHECKIN",
      "FIELD",
      checkIn.id,
      `${user.name} logged attendance ${actionLabel.toLowerCase()} at ${locDesc}`
    );

    const admins = await prisma.adminUser.findMany({ where: { role: "admin", status: "ACTIVE" }, select: { id: true } });
    for (const admin of admins) {
      if (admin.id !== user.id) {
        await notifyUser(
          admin.id,
          `Attendance ${actionLabel}`,
          `${user.name} ${actionLabel.toLowerCase()} at ${locDesc}.`,
          "FIELD",
          checkIn.id
        );
      }
    }

    const nextTodayState = await getTodayPunchState(user.id);

    return res.status(201).json({
      success: true,
      message: `Field ${actionLabel.toLowerCase()} recorded with GPS watermark`,
      checkIn,
      geofence: geoMatch,
      todayStatus: nextTodayState,
    });
  } catch (err) {
    console.error("Create field check-in error:", err);
    return res.status(500).json({ success: false, error: "Failed to save field check-in" });
  }
});

// GET /api/work/field-checkins
router.get("/field-checkins", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const employeeId = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";
    const type = typeof req.query.type === "string" ? req.query.type.trim().toUpperCase() : "";
    const date = typeof req.query.date === "string" ? req.query.date.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const where: any = {};
    if (!manager) {
      where.employeeId = user.id;
    } else if (employeeId && employeeId !== "ALL") {
      where.employeeId = employeeId;
    }

    if (type && type !== "ALL") where.type = type;
    if (date) {
      const start = new Date(`${date}T00:00:00.000+05:30`);
      const end = new Date(`${date}T23:59:59.999+05:30`);
      if (!isNaN(start.getTime())) {
        where.timestamp = { gte: start, lte: end };
      }
    }

    const checkIns = await prisma.fieldCheckIn.findMany({
      where,
      include: {
        employee: { select: { id: true, name: true, email: true, designation: true, department: true, phone: true } },
      },
      orderBy: { timestamp: "desc" },
      take: date ? 500 : 250,
    });

    const filtered = checkIns.filter((c) => {
      if (!search) return true;
      return (
        (c.employee?.name || "").toLowerCase().includes(search) ||
        c.address.toLowerCase().includes(search) ||
        c.city.toLowerCase().includes(search) ||
        c.purpose.toLowerCase().includes(search) ||
        c.notes.toLowerCase().includes(search)
      );
    });

    return res.json({ success: true, count: filtered.length, checkIns: filtered });
  } catch (err) {
    console.error("Fetch field check-ins error:", err);
    return res.status(500).json({ success: false, error: "Failed to load field check-ins" });
  }
});

// POST /api/work/site-visits
router.post("/site-visits", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const org = await getEffectiveOrgConfig();
    if (!isPortalManager(req)) {
      if (org.workFeatureControls?.fieldGpsEnabled === false) {
        return res.status(403).json({
          success: false,
          error: "Field GPS site visits are disabled by HQ Admin.",
        });
      }
    }
    const {
      destinationName,
      contactPerson,
      contactPhone,
      purpose,
      workDone,
      photo,
      latitude,
      longitude,
      accuracy,
      address,
      city,
      state,
      projectId,
      taskId,
    } = req.body;

    if (!destinationName?.trim() || !workDone?.trim() || !photo || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        error: "Destination name, work summary, photo, and GPS coordinates are required",
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, error: "Invalid GPS coordinates" });
    }

    const numericAccuracy = Number.isFinite(Number(accuracy)) ? Math.round(Number(accuracy)) : 0;
    const maxAllowedAccuracy = org.workFeatureControls?.maxGpsAccuracyMeters || 150;
    if (!isPortalManager(req) && org.workFeatureControls?.strictGpsAccuracy && numericAccuracy > maxAllowedAccuracy) {
      return res.status(400).json({
        success: false,
        error: `GPS accuracy too low (±${numericAccuracy}m). Required <= ${maxAllowedAccuracy}m. Step near a window or outdoors, tap Retry GPS, and submit from mobile.`,
      });
    }

    const now = new Date();
    const startOfToday = new Date(`${toIstDateKey(now)}T00:00:00.000+05:30`);
    const todayVisitsCount = await prisma.siteVisit.count({
      where: { employeeId: user.id, timestamp: { gte: startOfToday } },
    });
    const stopNumber = todayVisitsCount + 1;

    const siteMatch = findSiteGeofenceMatch(lat, lng, org.workSites as SavedWorkSiteGeo[]);
    const rawSiteAddr = typeof address === "string" ? address.trim() : "";
    const resolvedSiteAddr =
      siteMatch.matchedSite && (!rawSiteAddr || !rawSiteAddr.toLowerCase().includes(siteMatch.matchedSite.name.toLowerCase()))
        ? `${siteMatch.matchedSite.name}${rawSiteAddr ? ` — ${rawSiteAddr}` : ""}`
        : rawSiteAddr;

    const siteVisit = await prisma.siteVisit.create({
      data: {
        employeeId: user.id,
        destinationName: destinationName.trim(),
        contactPerson: typeof contactPerson === "string" ? contactPerson.trim() : "",
        contactPhone: typeof contactPhone === "string" ? contactPhone.trim() : "",
        purpose: typeof purpose === "string" && purpose.trim() ? purpose.trim() : "CLIENT_MEETING",
        workDone: workDone.trim(),
        photo: String(photo),
        latitude: lat,
        longitude: lng,
        accuracy: numericAccuracy,
        address: resolvedSiteAddr,
        city:
          (typeof city === "string" && city.trim())
            ? city.trim()
            : siteMatch.matchedSite?.city || "",
        state: typeof state === "string" ? state.trim() : "",
        stopNumber,
        projectId: projectId || null,
        taskId: taskId || null,
      },
      include: {
        employee: { select: { id: true, name: true, email: true, designation: true, department: true, phone: true } },
      },
    });

    await logWorkActivity(
      user.id,
      "SITE_VISIT_LOGGED",
      "SITE_VISIT",
      siteVisit.id,
      `${user.name} logged Stop #${stopNumber}: ${siteVisit.destinationName}`
    );

    const admins = await prisma.adminUser.findMany({ where: { role: "admin", status: "ACTIVE" }, select: { id: true } });
    for (const admin of admins) {
      if (admin.id !== user.id) {
        await notifyUser(
          admin.id,
          `Site Visit Logged: ${siteVisit.destinationName}`,
          `${user.name} recorded Stop #${stopNumber} at ${siteVisit.destinationName}.`,
          "SITE_VISIT",
          siteVisit.id
        );
      }
    }

    return res.status(201).json({
      success: true,
      message: `Stop #${stopNumber} at "${siteVisit.destinationName}" saved`,
      siteVisit,
    });
  } catch (err) {
    console.error("Create site visit error:", err);
    return res.status(500).json({ success: false, error: "Failed to save site visit" });
  }
});

// GET /api/work/site-visits
router.get("/site-visits", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const employeeId = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";
    const purpose = typeof req.query.purpose === "string" ? req.query.purpose.trim().toUpperCase() : "";
    const date = typeof req.query.date === "string" ? req.query.date.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const where: any = {};
    if (!manager) {
      where.employeeId = user.id;
    } else if (employeeId && employeeId !== "ALL") {
      where.employeeId = employeeId;
    }

    if (purpose && purpose !== "ALL") where.purpose = purpose;
    if (date) {
      const start = new Date(`${date}T00:00:00.000+05:30`);
      const end = new Date(`${date}T23:59:59.999+05:30`);
      if (!isNaN(start.getTime())) {
        where.timestamp = { gte: start, lte: end };
      }
    }

    const visits = await prisma.siteVisit.findMany({
      where,
      include: {
        employee: { select: { id: true, name: true, email: true, designation: true, department: true, phone: true } },
      },
      orderBy: { timestamp: "desc" },
      take: date ? 500 : 250,
    });

    const filtered = visits.filter((v) => {
      if (!search) return true;
      return (
        v.destinationName.toLowerCase().includes(search) ||
        v.workDone.toLowerCase().includes(search) ||
        (v.employee?.name || "").toLowerCase().includes(search) ||
        v.city.toLowerCase().includes(search)
      );
    });

    return res.json({ success: true, count: filtered.length, siteVisits: filtered });
  } catch (err) {
    console.error("Fetch site visits error:", err);
    return res.status(500).json({ success: false, error: "Failed to load site visits" });
  }
});

// ==================================================
// REPORTS, AUDIT LOGS & NOTIFICATION MARK-ALL-READ
// ==================================================

// PATCH /api/work/notifications/read-all
router.patch("/notifications/read-all", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    await prisma.workNotification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    return res.json({ success: true });
  } catch (err) {
    console.error("Mark all notifications read error:", err);
    return res.status(500).json({ success: false, error: "Failed to mark all notifications read" });
  }
});

// GET /api/work/activity-logs
router.get("/activity-logs", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const autoCleanup7Days = await syncAndCheckAutoCleanup7Days();
    const logs = await prisma.workActivityLog.findMany({
      where: manager ? {} : { userId: user.id },
      include: {
        user: { select: { id: true, name: true, designation: true, department: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return res.json({ success: true, autoCleanup7Days, logs });
  } catch (err) {
    console.error("Fetch activity logs error:", err);
    return res.status(500).json({ success: false, error: "Failed to load activity logs" });
  }
});

// PATCH /api/work/activity-logs/auto-cleanup — Toggle 7-day auto-delete setting (Admin only)
router.patch("/activity-logs/auto-cleanup", async (req: Request, res: Response) => {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const user = (req as any).user;
    if (portalHeader === "staff" || !isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const enabled = Boolean(req.body?.enabled);
    await saveHqSettings({ workActivityAutoCleanup7Days: enabled });
    let purgedCount = 0;
    if (enabled) {
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const purged = await prisma.workActivityLog.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      purgedCount = purged.count;
    }
    return res.json({
      success: true,
      autoCleanup7Days: enabled,
      purgedCount,
      message: enabled
        ? `7-day auto-delete enabled (${purgedCount} old logs cleaned)`
        : "7-day auto-delete turned OFF",
    });
  } catch (err) {
    console.error("Toggle activity auto-cleanup error:", err);
    return res.status(500).json({ success: false, error: "Failed to update auto-cleanup setting" });
  }
});

// DELETE /api/work/activity-logs — Delete selected or all activity logs (Admin only)
router.delete("/activity-logs", async (req: Request, res: Response) => {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const user = (req as any).user;
    if (portalHeader === "staff" || !isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }

    const deleteAll = Boolean(req.body?.deleteAll);
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
      : [];

    if (!deleteAll && ids.length === 0) {
      return res.status(400).json({ success: false, error: "Select at least one activity log or choose Delete All" });
    }

    const result = deleteAll
      ? await prisma.workActivityLog.deleteMany({})
      : await prisma.workActivityLog.deleteMany({ where: { id: { in: ids } } });

    return res.json({
      success: true,
      deletedCount: result.count,
      message: deleteAll
        ? `All activity logs cleared (${result.count} removed)`
        : `Deleted ${result.count} selected activity log(s)`,
    });
  } catch (err) {
    console.error("Delete activity logs error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete activity logs" });
  }
});

// GET /api/work/reports/overview — Comprehensive Project, Task & Staff Performance Reports
router.get("/reports/overview", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Manager or Admin access required" });
    }

    const now = new Date();

    const [projects, tasks, staffList, checkIns, siteVisits] = await Promise.all([
      prisma.workProject.findMany({
        include: {
          manager: { select: { id: true, name: true, department: true } },
          tasks: { select: { id: true, status: true, deadline: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.workTask.findMany({
        include: {
          project: { select: { id: true, title: true, portal: true } },
          assignedTo: { select: { id: true, name: true, department: true } },
        },
        orderBy: { deadline: "asc" },
      }),
      prisma.adminUser.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, name: true, email: true, role: true, designation: true, department: true },
        orderBy: { name: "asc" },
      }),
      prisma.fieldCheckIn.findMany({
        select: { id: true, employeeId: true, type: true, timestamp: true },
      }),
      prisma.siteVisit.findMany({
        select: { id: true, employeeId: true, timestamp: true },
      }),
    ]);

    const projectReports = projects.map((p) => {
      const totalTasks = p.tasks.length;
      const completedTasks = p.tasks.filter((t) => t.status === "COMPLETED").length;
      const pendingTasks = p.tasks.filter((t) => t.status === "PENDING").length;
      const inProgressTasks = p.tasks.filter((t) => t.status === "IN_PROGRESS").length;
      const overdueTasks = p.tasks.filter((t) => t.status !== "COMPLETED" && new Date(t.deadline) < now).length;
      const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      return {
        id: p.id,
        title: p.title,
        portal: p.portal,
        status: p.status,
        manager: p.manager?.name || "Unassigned",
        startDate: p.startDate,
        deadline: p.deadline,
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        progressPercentage,
      };
    });

    const projectSummary = {
      total: projects.length,
      active: projects.filter((p) => p.status === "ACTIVE").length,
      completed: projects.filter((p) => p.status === "COMPLETED").length,
      onHold: projects.filter((p) => p.status === "ON_HOLD").length,
      planning: projects.filter((p) => p.status === "PLANNING").length,
    };

    const taskSummary = {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === "PENDING").length,
      inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
      completed: tasks.filter((t) => t.status === "COMPLETED").length,
      overdue: tasks.filter((t) => t.status !== "COMPLETED" && new Date(t.deadline) < now).length,
      priority: {
        low: tasks.filter((t) => t.priority === "LOW").length,
        medium: tasks.filter((t) => t.priority === "MEDIUM").length,
        high: tasks.filter((t) => t.priority === "HIGH").length,
        urgent: tasks.filter((t) => t.priority === "URGENT").length,
      },
    };

    const enrichedTasks = tasks.map((t) => ({
      id: t.id,
      title: t.title,
      projectTitle: t.project?.title || "Project",
      assignedToName: t.assignedTo?.name || "Unassigned",
      department: t.assignedTo?.department || "General",
      priority: t.priority,
      status: t.status,
      deadline: t.deadline,
      isOverdue: t.status !== "COMPLETED" && new Date(t.deadline) < now,
    }));

    const employeeReports = staffList.map((emp) => {
      const empTasks = tasks.filter((t) => t.assignedToId === emp.id);
      const completed = empTasks.filter((t) => t.status === "COMPLETED").length;
      const inProgress = empTasks.filter((t) => t.status === "IN_PROGRESS").length;
      const pending = empTasks.filter((t) => t.status === "PENDING").length;
      const overdue = empTasks.filter((t) => t.status !== "COMPLETED" && new Date(t.deadline) < now).length;
      const empCheckIns = checkIns.filter((c) => c.employeeId === emp.id).length;
      const empVisits = siteVisits.filter((v) => v.employeeId === emp.id).length;

      return {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        role: emp.role,
        designation: emp.designation,
        department: emp.department,
        assignedTasks: empTasks.length,
        completedTasks: completed,
        inProgressTasks: inProgress,
        pendingTasks: pending,
        overdueTasks: overdue,
        completionRate: empTasks.length > 0 ? Math.round((completed / empTasks.length) * 100) : 0,
        checkInsCount: empCheckIns,
        siteVisitsCount: empVisits,
      };
    });

    return res.json({
      success: true,
      projectSummary,
      projects: projectReports,
      taskSummary,
      tasks: enrichedTasks,
      employees: employeeReports,
    });
  } catch (err) {
    console.error("Work reports overview error:", err);
    return res.status(500).json({ success: false, error: "Failed to generate work reports" });
  }
});

async function verifyAdminPasswordForWorkDelete(req: Request, res: Response): Promise<any | null> {
  const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
  if (portalHeader === "staff") {
    res.status(403).json({ success: false, error: "Forbidden — Staff portal cannot delete GPS records" });
    return null;
  }

  const adminUser = await getSessionUser(req, res);
  if (!adminUser || !isWorkManager(adminUser)) {
    res.status(403).json({ success: false, error: "Forbidden — Admin WorkSphere access required" });
    return null;
  }

  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!password.trim()) {
    res.status(400).json({ success: false, error: "Admin password is required to delete GPS records" });
    return null;
  }

  const dbAdmin = await prisma.adminUser.findUnique({
    where: { id: adminUser.id },
    select: { id: true, name: true, password: true },
  });

  if (!dbAdmin || !verifyPassword(password, dbAdmin.password)) {
    res.status(403).json({ success: false, error: "Incorrect admin password. Record was not deleted." });
    return null;
  }

  return adminUser;
}

// DELETE /api/work/field-checkins/:id — Admin-only password-protected GPS check-in delete
router.delete("/field-checkins/:id", async (req: Request, res: Response) => {
  try {
    const adminUser = await verifyAdminPasswordForWorkDelete(req, res);
    if (!adminUser) return;

    const id = getParam(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, error: "Check-in ID is required" });
    }

    const existing = await prisma.fieldCheckIn.findUnique({
      where: { id },
      include: { employee: { select: { name: true } } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, error: "GPS check-in record not found" });
    }

    await prisma.fieldCheckIn.delete({ where: { id } });
    await logWorkActivity(
      adminUser.id,
      "DELETED_FIELD_CHECKIN",
      "FIELD_CHECKIN",
      id,
      `Deleted ${existing.type} GPS record for ${existing.employee?.name || "staff"} (${existing.address})`
    );

    return res.json({ success: true, message: "GPS check-in deleted securely" });
  } catch (err) {
    console.error("Delete field check-in error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete GPS check-in" });
  }
});

// DELETE /api/work/site-visits/:id — Admin-only password-protected site visit delete
router.delete("/site-visits/:id", async (req: Request, res: Response) => {
  try {
    const adminUser = await verifyAdminPasswordForWorkDelete(req, res);
    if (!adminUser) return;

    const id = getParam(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, error: "Site visit ID is required" });
    }

    const existing = await prisma.siteVisit.findUnique({
      where: { id },
      include: { employee: { select: { name: true } } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Site visit record not found" });
    }

    await prisma.siteVisit.delete({ where: { id } });
    await logWorkActivity(
      adminUser.id,
      "DELETED_SITE_VISIT",
      "SITE_VISIT",
      id,
      `Deleted site visit "${existing.destinationName}" for ${existing.employee?.name || "staff"}`
    );

    return res.json({ success: true, message: "Site visit deleted securely" });
  } catch (err) {
    console.error("Delete site visit error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete site visit" });
  }
});

// ==================================================
// OFFICE TIMING & MONTHLY ATTENDANCE CALENDAR
// ==================================================

async function getEffectiveAttendanceConfig() {
  const hq = await getHqSettingsAsync();
  const cfg = hq.workAttendanceConfig;
  return {
    shiftStart: cfg?.shiftStart || "09:30",
    shiftEnd: cfg?.shiftEnd || "18:30",
    lunchStart: cfg?.lunchStart || "13:30",
    lunchEnd: cfg?.lunchEnd || "14:15",
    graceMinutes: typeof cfg?.graceMinutes === "number" ? cfg.graceMinutes : 15,
    halfDayHours: typeof cfg?.halfDayHours === "number" ? cfg.halfDayHours : 4.5,
    fullDayHours: typeof cfg?.fullDayHours === "number" ? cfg.fullDayHours : 8,
    weeklyOffDays: Array.isArray(cfg?.weeklyOffDays) ? cfg.weeklyOffDays : [0],
    holidays: Array.isArray(cfg?.holidays) ? cfg.holidays : [],
    minLeaveNoticeDays: typeof cfg?.minLeaveNoticeDays === "number" ? cfg.minLeaveNoticeDays : 1,
    allowEmergencyLeave: cfg?.allowEmergencyLeave !== false,
    employeeWeeklyOffOverrides:
      cfg?.employeeWeeklyOffOverrides && typeof cfg.employeeWeeklyOffOverrides === "object"
        ? cfg.employeeWeeklyOffOverrides
        : {},
    employeeShiftOverrides:
      cfg?.employeeShiftOverrides && typeof cfg.employeeShiftOverrides === "object"
        ? cfg.employeeShiftOverrides
        : {},
    employeeLeaveAllowed:
      cfg?.employeeLeaveAllowed && typeof cfg.employeeLeaveAllowed === "object"
        ? cfg.employeeLeaveAllowed
        : {},
    employeeFlexibleMode:
      cfg?.employeeFlexibleMode && typeof cfg.employeeFlexibleMode === "object"
        ? cfg.employeeFlexibleMode
        : {},
    manualAbsentOverrides:
      cfg?.manualAbsentOverrides && typeof cfg.manualAbsentOverrides === "object"
        ? cfg.manualAbsentOverrides
        : {},
  };
}

function toIstDateKey(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function toIstMinutes(d: Date): number {
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

function parseTimeToMinutes(hhmm: string, fallback: number): number {
  const [h, m] = (hhmm || "").split(":").map((n) => Number(n));
  if (Number.isFinite(h) && Number.isFinite(m) && h >= 0 && h < 24 && m >= 0 && m < 60) {
    return h * 60 + m;
  }
  return fallback;
}

// GET /api/work/attendance/settings — Office shift timing & holidays (Admin & Staff read)
router.get("/attendance/settings", async (_req: Request, res: Response) => {
  try {
    const config = await getEffectiveAttendanceConfig();
    return res.json({ success: true, config });
  } catch (err) {
    console.error("Get attendance settings error:", err);
    return res.status(500).json({ success: false, error: "Failed to load office timing settings" });
  }
});

// PUT /api/work/attendance/settings — Update office timing, grace, weekly off & holidays (Admin only)
router.put("/attendance/settings", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const {
      shiftStart,
      shiftEnd,
      lunchStart,
      lunchEnd,
      graceMinutes,
      halfDayHours,
      fullDayHours,
      weeklyOffDays,
      holidays,
      minLeaveNoticeDays,
      allowEmergencyLeave,
    } = req.body || {};

    const existingCfg = await getEffectiveAttendanceConfig();
    const cleanConfig = {
      shiftStart: typeof shiftStart === "string" && /^\d{2}:\d{2}$/.test(shiftStart) ? shiftStart : "09:30",
      shiftEnd: typeof shiftEnd === "string" && /^\d{2}:\d{2}$/.test(shiftEnd) ? shiftEnd : "18:30",
      lunchStart: typeof lunchStart === "string" && /^\d{2}:\d{2}$/.test(lunchStart) ? lunchStart : "13:30",
      lunchEnd: typeof lunchEnd === "string" && /^\d{2}:\d{2}$/.test(lunchEnd) ? lunchEnd : "14:15",
      graceMinutes: Math.max(0, Math.min(120, Number(graceMinutes ?? 15) || 0)),
      halfDayHours: Math.max(1, Math.min(12, Number(halfDayHours ?? 4.5) || 4.5)),
      fullDayHours: Math.max(1, Math.min(16, Number(fullDayHours ?? 8) || 8)),
      weeklyOffDays: Array.isArray(weeklyOffDays)
        ? weeklyOffDays.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
        : [0],
      holidays: Array.isArray(holidays)
        ? holidays
            .filter((h: any) => h && typeof h.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(h.date))
            .map((h: any) => ({
              date: h.date,
              name: typeof h.name === "string" && h.name.trim() ? h.name.trim() : "Company Holiday",
            }))
        : [],
      minLeaveNoticeDays: Math.max(0, Math.min(30, Number(minLeaveNoticeDays ?? 1) || 0)),
      allowEmergencyLeave: allowEmergencyLeave !== false,
      employeeWeeklyOffOverrides: existingCfg.employeeWeeklyOffOverrides || {},
      employeeShiftOverrides: existingCfg.employeeShiftOverrides || {},
      employeeLeaveAllowed: existingCfg.employeeLeaveAllowed || {},
      employeeFlexibleMode: existingCfg.employeeFlexibleMode || {},
      manualAbsentOverrides: existingCfg.manualAbsentOverrides || {},
    };

    await saveHqSettings({ workAttendanceConfig: cleanConfig });
    const adminUser = (req as any).user;
    await logWorkActivity(
      adminUser.id,
      "UPDATED_OFFICE_TIMING",
      "ATTENDANCE_CONFIG",
      null,
      `Updated office shift timing (${cleanConfig.shiftStart} - ${cleanConfig.shiftEnd}, grace ${cleanConfig.graceMinutes}m)`
    );

    return res.json({ success: true, config: cleanConfig, message: "Office timing & calendar rules saved!" });
  } catch (err) {
    console.error("Update attendance settings error:", err);
    return res.status(500).json({ success: false, error: "Failed to save office timing settings" });
  }
});

// PATCH /api/work/attendance/employee-off — Toggle Sunday Off per employee (Admin only)
router.patch("/attendance/employee-off", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const employeeId = typeof req.body?.employeeId === "string" ? req.body.employeeId.trim() : "";
    const sundayOff = Boolean(req.body?.sundayOff);
    if (!employeeId) {
      return res.status(400).json({ success: false, error: "employeeId is required" });
    }

    const cfg = await getEffectiveAttendanceConfig();
    const baseNonSunday = cfg.weeklyOffDays.filter((d) => d !== 0);
    const nextEmpDays = sundayOff ? Array.from(new Set([0, ...baseNonSunday])).sort() : baseNonSunday;
    const nextOverrides = {
      ...(cfg.employeeWeeklyOffOverrides || {}),
      [employeeId]: nextEmpDays,
    };

    await saveHqSettings({
      workAttendanceConfig: {
        ...cfg,
        employeeWeeklyOffOverrides: nextOverrides,
      },
    });

    return res.json({
      success: true,
      employeeId,
      sundayOff,
      message: sundayOff ? "Sunday Off enabled for this employee" : "Sunday Off turned OFF (working Sunday) for this employee",
    });
  } catch (err) {
    console.error("Toggle employee Sunday off error:", err);
    return res.status(500).json({ success: false, error: "Failed to update employee Sunday off rule" });
  }
});

// PATCH /api/work/attendance/employee-flexible — Toggle Flexible / Part-Time Mode (e.g. Content Creators)
router.patch("/attendance/employee-flexible", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const { employeeId, flexibleMode } = req.body || {};
    if (!employeeId) {
      return res.status(400).json({ success: false, error: "Employee ID is required" });
    }
    const cfg = await getEffectiveAttendanceConfig();
    const nextMap = {
      ...(cfg.employeeFlexibleMode || {}),
      [String(employeeId)]: Boolean(flexibleMode),
    };
    await saveHqSettings({
      workAttendanceConfig: {
        ...cfg,
        employeeFlexibleMode: nextMap,
      },
    });
    return res.json({
      success: true,
      employeeId,
      flexibleMode: Boolean(flexibleMode),
      message: flexibleMode
        ? "Flexible / Part-Time mode enabled (no Late/Absent penalties)"
        : "Regular fixed-shift mode restored",
    });
  } catch (err) {
    console.error("Toggle flexible mode error:", err);
    return res.status(500).json({ success: false, error: "Failed to update flexible mode" });
  }
});

// POST /api/work/attendance/manual-mark — Admin marks Present / Half-Day / Clear for a date or range
router.post("/attendance/manual-mark", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const adminUser = (req as any).user;
    const {
      employeeId,
      fromDate,
      toDate,
      mode = "PRESENT",
      inTime,
      outTime,
      skipSundays = true,
      note = "",
    } = req.body || {};

    if (!employeeId || !fromDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(fromDate))) {
      return res.status(400).json({ success: false, error: "Employee and valid From Date (YYYY-MM-DD) are required" });
    }
    const endStr = toDate && /^\d{4}-\d{2}-\d{2}$/.test(String(toDate)) ? String(toDate) : String(fromDate);
    if (endStr < String(fromDate)) {
      return res.status(400).json({ success: false, error: "To Date cannot be before From Date" });
    }

    const emp = await prisma.adminUser.findUnique({
      where: { id: String(employeeId) },
      select: { id: true, name: true },
    });
    if (!emp) {
      return res.status(404).json({ success: false, error: "Employee not found" });
    }

    const cfg = await getEffectiveAttendanceConfig();
    const empShift = cfg.employeeShiftOverrides?.[emp.id];
    const defaultIn = typeof inTime === "string" && /^\d{2}:\d{2}$/.test(inTime) ? inTime : empShift?.shiftStart || cfg.shiftStart || "09:30";
    const defaultOut =
      typeof outTime === "string" && /^\d{2}:\d{2}$/.test(outTime)
        ? outTime
        : mode === "HALF_DAY"
        ? "14:00"
        : empShift?.shiftEnd || cfg.shiftEnd || "18:30";

    const cleanMode = ["PRESENT", "HALF_DAY", "ABSENT", "CLEAR"].includes(String(mode).toUpperCase())
      ? String(mode).toUpperCase()
      : "PRESENT";
    const isSingleDay = String(fromDate) === endStr;

    const dates: string[] = [];
    const cur = new Date(`${fromDate}T00:00:00.000Z`);
    const end = new Date(`${endStr}T00:00:00.000Z`);
    while (cur <= end && dates.length < 366) {
      const iso = cur.toISOString().slice(0, 10);
      if (!(skipSundays && !isSingleDay && cur.getUTCDay() === 0 && cleanMode !== "CLEAR")) {
        dates.push(iso);
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    const nextAbsentMap: Record<string, Record<string, string | boolean>> = {
      ...(cfg.manualAbsentOverrides || {}),
    };
    const empAbsentDays: Record<string, string | boolean> = {
      ...(nextAbsentMap[emp.id] || {}),
    };
    let absentMapChanged = false;

    let updatedDays = 0;
    for (const d of dates) {
      const dayStart = new Date(`${d}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${d}T23:59:59.999+05:30`);
      const existingLogs = await prisma.fieldCheckIn.findMany({
        where: { employeeId: emp.id, timestamp: { gte: dayStart, lte: dayEnd } },
        orderBy: { timestamp: "asc" },
      });
      const preservedIn =
        existingLogs.find((l) => l.type === "CHECK_IN" && l.photo) ||
        existingLogs.find((l) => l.photo) ||
        null;
      const preservedOut =
        [...existingLogs].reverse().find((l) => l.type === "CHECK_OUT" && l.photo) || null;

      await prisma.fieldCheckIn.deleteMany({
        where: {
          employeeId: emp.id,
          timestamp: { gte: dayStart, lte: dayEnd },
        },
      });

      if (cleanMode === "PRESENT" || cleanMode === "HALF_DAY") {
        if (empAbsentDays[d] !== undefined) {
          delete empAbsentDays[d];
          absentMapChanged = true;
        }
        const checkInTs = new Date(`${d}T${defaultIn}:00.000+05:30`);
        const checkOutTs = new Date(`${d}T${defaultOut}:00.000+05:30`);
        const reason = String(note || "").trim() || `Marked ${cleanMode === "HALF_DAY" ? "Half-Day" : "Present"} by ${adminUser.name}`;

        await prisma.fieldCheckIn.createMany({
          data: [
            {
              employeeId: emp.id,
              type: "CHECK_IN",
              photo: preservedIn?.photo || "",
              latitude: preservedIn?.latitude ?? 0,
              longitude: preservedIn?.longitude ?? 0,
              accuracy: preservedIn?.accuracy ?? 0,
              address: preservedIn?.address || "Admin Manual Attendance",
              city: preservedIn?.city || "",
              state: preservedIn?.state || "",
              country: preservedIn?.country || "India",
              purpose: preservedIn?.purpose || "OFFICE_ATTENDANCE",
              notes: preservedIn?.notes ? `${preservedIn.notes} · [${reason}]` : reason,
              timestamp: checkInTs,
            },
            {
              employeeId: emp.id,
              type: "CHECK_OUT",
              photo: preservedOut?.photo || "",
              latitude: preservedOut?.latitude ?? 0,
              longitude: preservedOut?.longitude ?? 0,
              accuracy: preservedOut?.accuracy ?? 0,
              address: preservedOut?.address || "Admin Manual Attendance",
              city: preservedOut?.city || "",
              state: preservedOut?.state || "",
              country: preservedOut?.country || "India",
              purpose: preservedOut?.purpose || "OFFICE_ATTENDANCE",
              notes: preservedOut?.notes ? `${preservedOut.notes} · [${reason}]` : reason,
              timestamp: checkOutTs,
            },
          ],
        });
      } else if (cleanMode === "ABSENT") {
        empAbsentDays[d] = String(note || "").trim() || `Marked Absent by ${adminUser.name}`;
        absentMapChanged = true;
      } else if (cleanMode === "CLEAR") {
        if (empAbsentDays[d] !== undefined) {
          delete empAbsentDays[d];
          absentMapChanged = true;
        }
      }
      updatedDays += 1;
    }

    if (absentMapChanged) {
      if (Object.keys(empAbsentDays).length === 0) {
        delete nextAbsentMap[emp.id];
      } else {
        nextAbsentMap[emp.id] = empAbsentDays;
      }
      await saveHqSettings({
        workAttendanceConfig: {
          ...cfg,
          manualAbsentOverrides: nextAbsentMap,
        },
      });
    }

    await logWorkActivity(
      adminUser.id,
      "MANUAL_ATTENDANCE_MARKED",
      "ATTENDANCE",
      emp.id,
      `${adminUser.name} marked ${cleanMode} for ${emp.name} (${fromDate} to ${endStr}, ${updatedDays} days)`
    );

    return res.json({
      success: true,
      updatedDays,
      message:
        cleanMode === "CLEAR"
          ? `Reset attendance to automatic for ${emp.name} (${updatedDays} days)`
          : cleanMode === "ABSENT"
          ? `Marked Absent for ${emp.name} (${updatedDays} days)`
          : `Marked ${cleanMode === "HALF_DAY" ? "Half-Day" : "Present"} for ${emp.name} (${updatedDays} days)`,
    });
  } catch (err) {
    console.error("Manual attendance mark error:", err);
    return res.status(500).json({ success: false, error: "Failed to mark manual attendance" });
  }
});

async function computeEmployeeMonthCalendar(targetEmployeeId: string, monthInput?: string) {
  const nowIstKey = toIstDateKey(new Date());
  const rawMonth =
    typeof monthInput === "string" && /^\d{4}-\d{2}$/.test(monthInput.trim())
      ? monthInput.trim()
      : nowIstKey.slice(0, 7);
  const [yearNum, monthNum] = rawMonth.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();

  const rangeStart = new Date(`${rawMonth}-01T00:00:00.000+05:30`);
  const rangeEnd = new Date(`${rawMonth}-${String(daysInMonth).padStart(2, "0")}T23:59:59.999+05:30`);

  const [config, employee, checkIns, tasks, approvedLeaves] = await Promise.all([
    getEffectiveAttendanceConfig(),
    prisma.adminUser.findUnique({
      where: { id: targetEmployeeId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        emergencyContact: true,
        homeAddress: true,
        dateOfBirth: true,
        photoUrl: true,
        employeeCode: true,
        designation: true,
        department: true,
        joiningDate: true,
        status: true,
        lastLoginAt: true,
      },
    }),
    prisma.fieldCheckIn.findMany({
      where: {
        employeeId: targetEmployeeId,
        timestamp: { gte: rangeStart, lte: rangeEnd },
      },
      orderBy: { timestamp: "asc" },
    }),
    prisma.workTask.findMany({
      where: { assignedToId: targetEmployeeId },
      select: { id: true, status: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: targetEmployeeId,
        status: "APPROVED",
        fromDate: { lte: `${rawMonth}-${String(daysInMonth).padStart(2, "0")}` },
        toDate: { gte: `${rawMonth}-01` },
      },
    }),
  ]);

  if (!employee) {
    return null;
  }

  const empShiftOverride = config.employeeShiftOverrides?.[targetEmployeeId];
  const effectiveShift = {
    shiftStart: empShiftOverride?.shiftStart || config.shiftStart,
    shiftEnd: empShiftOverride?.shiftEnd || config.shiftEnd,
    lunchStart: empShiftOverride?.lunchStart || config.lunchStart,
    lunchEnd: empShiftOverride?.lunchEnd || config.lunchEnd,
    graceMinutes: typeof empShiftOverride?.graceMinutes === "number" ? empShiftOverride.graceMinutes : config.graceMinutes,
    isCustom: Boolean(empShiftOverride),
  };
  const leaveAllowed = config.employeeLeaveAllowed?.[targetEmployeeId] !== false;
  const isFlexibleMode = config.employeeFlexibleMode?.[targetEmployeeId] === true;
  const nowIstMins = toIstMinutes(new Date());

  const shiftStartMins = parseTimeToMinutes(effectiveShift.shiftStart, 9 * 60 + 30);
  const lateCutoffMins = shiftStartMins + effectiveShift.graceMinutes;
  const holidayMap = new Map(config.holidays.map((h) => [h.date, h.name]));
  const effectiveWeeklyOffDays = Array.isArray(config.employeeWeeklyOffOverrides?.[targetEmployeeId])
    ? config.employeeWeeklyOffOverrides[targetEmployeeId]
    : config.weeklyOffDays;
  const joiningDateStr = employee.joiningDate ? toIstDateKey(new Date(employee.joiningDate)) : null;

  const byDay = new Map<string, typeof checkIns>();
  for (const ci of checkIns) {
    const key = toIstDateKey(new Date(ci.timestamp));
    const list = byDay.get(key) || [];
    list.push(ci);
    byDay.set(key, list);
  }

  const days = [];
  let present = 0;
  let late = 0;
  let halfDay = 0;
  let absent = 0;
  let weeklyOff = 0;
  let holiday = 0;
  let onLeave = 0;
  let totalHours = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${rawMonth}-${String(day).padStart(2, "0")}`;
    const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
    const dayLogs = byDay.get(dateStr) || [];
    const checkInLogs = dayLogs.filter((l) => l.type === "CHECK_IN");
    const checkOutLogs = dayLogs.filter((l) => l.type === "CHECK_OUT");
    const firstIn = checkInLogs[0] || dayLogs[0] || null;
    const lastOut = checkOutLogs[checkOutLogs.length - 1] || null;

    let workingHours = 0;
    let openSessionStart: Date | null = null;
    for (const lg of dayLogs) {
      if (lg.type === "CHECK_IN") {
        if (!openSessionStart) openSessionStart = new Date(lg.timestamp);
      } else if (lg.type === "CHECK_OUT" && openSessionStart) {
        const outTs = new Date(lg.timestamp);
        if (outTs > openSessionStart) {
          workingHours += (outTs.getTime() - openSessionStart.getTime()) / 3600000;
        }
        openSessionStart = null;
      }
    }
    if (workingHours === 0 && firstIn && lastOut && new Date(lastOut.timestamp) > new Date(firstIn.timestamp)) {
      workingHours = (new Date(lastOut.timestamp).getTime() - new Date(firstIn.timestamp).getTime()) / 3600000;
    }
    workingHours = Math.round(workingHours * 10) / 10;

    const lateMinutes = isFlexibleMode
      ? 0
      : firstIn
      ? Math.max(0, toIstMinutes(new Date(firstIn.timestamp)) - lateCutoffMins)
      : 0;
    const holidayName = holidayMap.get(dateStr) || null;
    const isWeeklyOff = effectiveWeeklyOffDays.includes(dayOfWeek);
    const matchingLeave = approvedLeaves.find((lv) => dateStr >= lv.fromDate && dateStr <= lv.toDate) || null;
    const empManualAbsent = config.manualAbsentOverrides?.[targetEmployeeId] || {};
    const isManualAbsent = Boolean(empManualAbsent[dateStr]);

    let status:
      | "PRESENT"
      | "LATE"
      | "HALF_DAY"
      | "ABSENT"
      | "WEEKLY_OFF"
      | "HOLIDAY"
      | "ON_LEAVE"
      | "UPCOMING"
      | "NOT_JOINED";
    if (isManualAbsent) {
      status = "ABSENT";
      absent++;
    } else if (dayLogs.length > 0) {
      if (!isFlexibleMode && dateStr < nowIstKey && !lastOut && workingHours === 0) {
        status = "HALF_DAY";
        halfDay++;
      } else if (!isFlexibleMode && lastOut && workingHours > 0 && workingHours < config.halfDayHours) {
        status = "HALF_DAY";
        halfDay++;
      } else if (!isFlexibleMode && lateMinutes > 0) {
        status = "LATE";
        late++;
      } else {
        status = "PRESENT";
        present++;
      }
    } else if (joiningDateStr && dateStr < joiningDateStr) {
      status = "NOT_JOINED";
    } else if (holidayName) {
      status = "HOLIDAY";
      if (dateStr <= nowIstKey) holiday++;
    } else if (isWeeklyOff) {
      status = "WEEKLY_OFF";
      if (dateStr <= nowIstKey) weeklyOff++;
    } else if (matchingLeave) {
      status = "ON_LEAVE";
      onLeave++;
    } else if (dateStr > nowIstKey) {
      status = "UPCOMING";
    } else if (isFlexibleMode) {
      status = "WEEKLY_OFF";
      if (dateStr <= nowIstKey) weeklyOff++;
    } else if (dateStr === nowIstKey && nowIstMins < 20 * 60) {
      status = "UPCOMING";
    } else {
      status = "ABSENT";
      absent++;
    }

    totalHours += workingHours;

    days.push({
      date: dateStr,
      day,
      dayOfWeek,
      status,
      isJoiningDate: Boolean(joiningDateStr && dateStr === joiningDateStr),
      holidayName,
      leaveType: matchingLeave?.leaveType || null,
      firstCheckIn: firstIn ? firstIn.timestamp : null,
      lastCheckOut: lastOut ? lastOut.timestamp : null,
      workingHours,
      lateMinutes,
      address: firstIn?.address || lastOut?.address || "",
      accuracy: firstIn?.accuracy ?? null,
      checkInsCount: dayLogs.length,
      hasPhoto: dayLogs.some((l) => Boolean(l.photo)),
    });
  }

  return {
    month: rawMonth,
    rangeStart,
    rangeEnd,
    config,
    effectiveShift,
    effectiveWeeklyOffDays,
    sundayOffEnabled: effectiveWeeklyOffDays.includes(0),
    leaveAllowed,
    flexibleMode: isFlexibleMode,
    leavesInMonth: approvedLeaves,
    employee: {
      ...employee,
      tasksOpen: tasks.filter((t) => t.status !== "COMPLETED").length,
      tasksDone: tasks.filter((t) => t.status === "COMPLETED").length,
    },
    summary: {
      present,
      late,
      halfDay,
      absent,
      weeklyOff,
      holiday,
      onLeave,
      totalHours: Math.round(totalHours * 10) / 10,
      totalCheckIns: checkIns.length,
    },
    days,
    checkIns,
  };
}

// GET /api/work/attendance/calendar — Monthly attendance calendar for an employee (strictly isolated)
router.get("/attendance/calendar", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const requestedEmployeeId = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";
    const targetEmployeeId = manager && requestedEmployeeId ? requestedEmployeeId : user.id;

    const cal = await computeEmployeeMonthCalendar(
      targetEmployeeId,
      typeof req.query.month === "string" ? req.query.month : undefined
    );
    if (!cal) {
      return res.status(404).json({ success: false, error: "Employee not found" });
    }

    return res.json({
      success: true,
      month: cal.month,
      config: cal.config,
      effectiveShift: cal.effectiveShift,
      effectiveWeeklyOffDays: cal.effectiveWeeklyOffDays,
      sundayOffEnabled: cal.sundayOffEnabled,
      leaveAllowed: cal.leaveAllowed,
      flexibleMode: cal.flexibleMode,
      leavesInMonth: cal.leavesInMonth,
      employee: cal.employee,
      summary: cal.summary,
      days: cal.days,
    });
  } catch (err) {
    console.error("Attendance calendar error:", err);
    return res.status(500).json({ success: false, error: "Failed to load monthly attendance calendar" });
  }
});

// PATCH /api/work/attendance/employee-config — Per-employee shift, lunch, & leave permission (Admin only)
router.patch("/attendance/employee-config", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const employeeId = typeof req.body?.employeeId === "string" ? req.body.employeeId.trim() : "";
    if (!employeeId) {
      return res.status(400).json({ success: false, error: "employeeId is required" });
    }

    const cfg = await getEffectiveAttendanceConfig();
    const nextShifts = { ...(cfg.employeeShiftOverrides || {}) };
    const nextLeaveAllowed = { ...(cfg.employeeLeaveAllowed || {}) };

    if (req.body?.resetShift === true) {
      delete nextShifts[employeeId];
    } else if (req.body?.shiftStart && req.body?.shiftEnd) {
      nextShifts[employeeId] = {
        shiftStart: /^\d{2}:\d{2}$/.test(req.body.shiftStart) ? req.body.shiftStart : cfg.shiftStart,
        shiftEnd: /^\d{2}:\d{2}$/.test(req.body.shiftEnd) ? req.body.shiftEnd : cfg.shiftEnd,
        lunchStart: /^\d{2}:\d{2}$/.test(req.body.lunchStart) ? req.body.lunchStart : cfg.lunchStart,
        lunchEnd: /^\d{2}:\d{2}$/.test(req.body.lunchEnd) ? req.body.lunchEnd : cfg.lunchEnd,
        graceMinutes: Math.max(0, Math.min(120, Number(req.body.graceMinutes ?? cfg.graceMinutes) || 0)),
      };
    }

    if (typeof req.body?.leaveAllowed === "boolean") {
      nextLeaveAllowed[employeeId] = req.body.leaveAllowed;
    }

    await saveHqSettings({
      workAttendanceConfig: {
        ...cfg,
        employeeShiftOverrides: nextShifts,
        employeeLeaveAllowed: nextLeaveAllowed,
      },
    });

    return res.json({ success: true, message: "Employee timing & leave settings updated!" });
  } catch (err) {
    console.error("Update employee attendance config error:", err);
    return res.status(500).json({ success: false, error: "Failed to update employee settings" });
  }
});

// GET /api/work/leaves — List leave requests (Admin sees all/filtered; Staff sees own)
router.get("/leaves", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const statusFilter = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const employeeIdFilter = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";

    const where: any = {};
    if (!manager) {
      where.employeeId = user.id;
    } else if (employeeIdFilter && employeeIdFilter !== "ALL") {
      where.employeeId = employeeIdFilter;
    }
    if (statusFilter && statusFilter !== "ALL") {
      where.status = statusFilter;
    }

    const leaves = await prisma.leaveRequest.findMany({
      where,
      include: {
        employee: {
          select: { id: true, name: true, email: true, employeeCode: true, designation: true, department: true, photoUrl: true },
        },
        reviewedBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return res.json({ success: true, leaves });
  } catch (err) {
    console.error("Fetch leave requests error:", err);
    return res.status(500).json({ success: false, error: "Failed to load leave requests" });
  }
});

// POST /api/work/leaves — Submit leave request with advance-notice & permission validation
router.post("/leaves", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const cfg = await getEffectiveAttendanceConfig();

    if (cfg.employeeLeaveAllowed?.[user.id] === false) {
      return res.status(403).json({
        success: false,
        error: "Leave applications are currently disabled for your account. Contact Master Admin.",
      });
    }

    const fromDate = typeof req.body?.fromDate === "string" ? req.body.fromDate.trim() : "";
    const toDate = typeof req.body?.toDate === "string" ? req.body.toDate.trim() : fromDate;
    const leaveType = typeof req.body?.leaveType === "string" ? req.body.leaveType.trim().toUpperCase() : "CASUAL";
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      return res.status(400).json({ success: false, error: "Valid From and To dates (YYYY-MM-DD) are required" });
    }
    if (toDate < fromDate) {
      return res.status(400).json({ success: false, error: "To Date cannot be earlier than From Date" });
    }
    if (reason.length < 4) {
      return res.status(400).json({ success: false, error: "Please provide a clear reason for your leave" });
    }

    const todayStr = toIstDateKey(new Date());
    const diffDays = Math.round(
      (new Date(`${fromDate}T00:00:00Z`).getTime() - new Date(`${todayStr}T00:00:00Z`).getTime()) / 86400000
    );

    const isUrgent = leaveType === "SICK" || leaveType === "EMERGENCY";
    if (isUrgent && !cfg.allowEmergencyLeave && diffDays < cfg.minLeaveNoticeDays) {
      return res.status(400).json({
        success: false,
        error: `Same-day / emergency leave is disabled. Leave must be applied at least ${cfg.minLeaveNoticeDays} day(s) in advance.`,
      });
    }
    if (!isUrgent && diffDays < cfg.minLeaveNoticeDays) {
      return res.status(400).json({
        success: false,
        error: `Planned ${leaveType.toLowerCase()} leave must be applied at least ${cfg.minLeaveNoticeDays} day(s) in advance (or choose Emergency/Sick Leave for urgent requests).`,
      });
    }

    if (diffDays < -7) {
      return res.status(400).json({
        success: false,
        error: "Leave cannot be applied for dates more than 7 days in the past. Ask Admin to update your attendance sheet instead.",
      });
    }

    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        employeeId: user.id,
        status: { in: ["PENDING", "APPROVED"] },
        fromDate: { lte: toDate },
        toDate: { gte: fromDate },
      },
      select: { id: true, fromDate: true, toDate: true, status: true },
    });
    if (overlapping) {
      return res.status(409).json({
        success: false,
        error: `You already have a ${overlapping.status.toLowerCase()} leave overlapping (${overlapping.fromDate} to ${overlapping.toDate}).`,
      });
    }

    const created = await prisma.leaveRequest.create({
      data: {
        employeeId: user.id,
        fromDate,
        toDate,
        leaveType,
        reason,
        status: "PENDING",
      },
    });

    await logWorkActivity(
      user.id,
      "APPLIED_LEAVE",
      "LEAVE_REQUEST",
      created.id,
      `${user.name} applied for ${leaveType} leave (${fromDate} to ${toDate})`
    );

    const admins = await prisma.adminUser.findMany({
      where: { status: "ACTIVE", role: "admin" },
      select: { id: true },
    });
    await Promise.all(
      admins.map((adm) =>
        notifyUser(
          adm.id,
          "New Leave Request",
          `${user.name} requested ${leaveType} leave (${fromDate} to ${toDate}).`,
          "LEAVE_REQUEST",
          created.id
        )
      )
    );

    return res.json({ success: true, leave: created, message: "Leave request submitted to Master Admin!" });
  } catch (err) {
    console.error("Create leave request error:", err);
    return res.status(500).json({ success: false, error: "Failed to submit leave request" });
  }
});

// PATCH /api/work/leaves/:id/review — Admin Approve or Reject Leave Request
router.patch("/leaves/:id/review", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const id = getParam(req.params.id);
    const status = typeof req.body?.status === "string" ? req.body.status.trim().toUpperCase() : "";
    const adminRemark = typeof req.body?.adminRemark === "string" ? req.body.adminRemark.trim() : "";

    if (status !== "APPROVED" && status !== "REJECTED") {
      return res.status(400).json({ success: false, error: "Status must be APPROVED or REJECTED" });
    }

    const existing = await prisma.leaveRequest.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Leave request not found" });
    }

    const adminUser = (req as any).user;
    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: {
        status,
        adminRemark,
        reviewedById: adminUser.id,
        reviewedAt: new Date(),
      },
    });

    await notifyUser(
      existing.employeeId,
      `Leave ${status}`,
      `Your ${existing.leaveType} leave (${existing.fromDate} to ${existing.toDate}) was ${status}${adminRemark ? `: ${adminRemark}` : "."}`,
      "LEAVE_REQUEST",
      updated.id
    );
    await logWorkActivity(
      adminUser.id,
      `LEAVE_${status}`,
      "LEAVE_REQUEST",
      updated.id,
      `${status} leave request (${existing.fromDate} to ${existing.toDate})`
    );

    return res.json({ success: true, leave: updated, message: `Leave request ${status.toLowerCase()}!` });
  } catch (err) {
    console.error("Review leave request error:", err);
    return res.status(500).json({ success: false, error: "Failed to review leave request" });
  }
});

// ==================================================
// COMPANIES / VENTURES, OFFICES, BOSS CONTROLS & NOTICE BOARD
// ==================================================

async function getEffectiveOrgConfig() {
  const hq = await getHqSettingsAsync();
  const defaultVentures = [
    { id: "general", name: "Holding HQ / General", code: "general", category: "Corporate", enabled: true, description: "Central HQ, HR, Finance & Admin operations" },
    { id: "hipro", name: "HiPRO Civil", code: "hipro", category: "Construction", enabled: true, description: "Civil infrastructure & turnkey engineering" },
    { id: "hbs", name: "Hind Building (HBS)", code: "hbs", category: "Waterproofing", enabled: true, description: "Waterproofing, structural repair & diagnostics" },
    { id: "vendor", name: "Vendor Procurement", code: "vendor", category: "Procurement", enabled: true, description: "Empanelment, tenders & work orders" },
    { id: "snaptech", name: "SnapTech", code: "snaptech", category: "Technology", enabled: true, description: "IT, software, digital & tech services" },
    { id: "freshinbasket", name: "Fresh In Basket", code: "freshinbasket", category: "E-Commerce", enabled: true, description: "Fresh produce, store & dispatch operations" },
  ];
  const defaultBranches = [
    {
      id: "hq-bhilwara",
      name: "Head Office (Bhilwara)",
      city: "Bhilwara",
      area: "Opp. Mukherji Park, Bhopal Ganj",
      fullAddress: "Opposite Mukherji Park, Above Bhagwati Coffee House, Bhopal Ganj, Bhilwara, Rajasthan 311001",
      latitude: 25.3510922,
      longitude: 74.6330429,
      radiusMeters: 150,
      enabled: true,
    },
    { id: "jaipur-branch", name: "Jaipur Branch", city: "Jaipur", radiusMeters: 150, enabled: true },
    { id: "udaipur-site", name: "Udaipur Office", city: "Udaipur", radiusMeters: 150, enabled: true },
  ];
  const defaultControls = {
    dailySopEnabled: true,
    noticeBoardEnabled: true,
    fieldGpsEnabled: true,
    leaveSystemEnabled: true,
    marketingTrackingEnabled: true,
    strictGpsAccuracy: false,
    maxGpsAccuracyMeters: 150,
  };
  const rawBranches = Array.isArray(hq.officeBranches) && hq.officeBranches.length > 0 ? hq.officeBranches : defaultBranches;
  const enrichedBranches = rawBranches.map((b: any) => {
    const hasCoords =
      parseValidCoord(b.latitude, -90, 90) !== undefined &&
      parseValidCoord(b.longitude, -180, 180) !== undefined;
    if (!hasCoords && b.id === "hq-bhilwara") {
      return {
        ...b,
        area: b.area || "Opp. Mukherji Park, Bhopal Ganj",
        fullAddress:
          b.fullAddress ||
          "Opposite Mukherji Park, Above Bhagwati Coffee House, Bhopal Ganj, Bhilwara, Rajasthan 311001",
        latitude: 25.3510922,
        longitude: 74.6330429,
        radiusMeters: sanitizeRadiusMeters(b.radiusMeters, 150),
      };
    }
    return {
      ...b,
      radiusMeters: sanitizeRadiusMeters(b.radiusMeters, 150),
    };
  });
  const enrichedSites = (Array.isArray(hq.workSites) ? hq.workSites : []).map((s: any) => ({
    ...s,
    radiusMeters: sanitizeRadiusMeters(s.radiusMeters, 150),
  }));
  return {
    ventures: Array.isArray(hq.ventures) && hq.ventures.length > 0 ? hq.ventures : defaultVentures,
    officeBranches: enrichedBranches,
    workSites: enrichedSites,
    workFeatureControls: {
      ...defaultControls,
      ...(hq.workFeatureControls || {}),
      strictGpsAccuracy: Boolean(hq.workFeatureControls?.strictGpsAccuracy),
      maxGpsAccuracyMeters: sanitizeRadiusMeters(hq.workFeatureControls?.maxGpsAccuracyMeters, 150),
    },
    employeeAssignments:
      hq.employeeAssignments && typeof hq.employeeAssignments === "object" ? hq.employeeAssignments : {},
  };
}

// GET /api/work/org-config — Dynamic Companies/Ventures, Office Branches & Feature Controls
router.get("/org-config", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const org = await getEffectiveOrgConfig();

    if (manager) {
      return res.json({ success: true, ...org });
    }

    return res.json({
      success: true,
      ventures: org.ventures.filter((v) => v.enabled),
      officeBranches: org.officeBranches.filter((b) => b.enabled),
      workSites: org.workSites.filter((s) => s.enabled !== false),
      workFeatureControls: org.workFeatureControls,
      myAssignment: org.employeeAssignments[user.id] || {
        officeId: "",
        ventureIds: [],
        marketingVentures: [],
      },
    });
  } catch (err) {
    console.error("Get org config error:", err);
    return res.status(500).json({ success: false, error: "Failed to load organization config" });
  }
});

// PUT /api/work/org-config — Save Companies/Ventures, Office Branches & Boss ON/OFF Controls (Admin only)
router.put("/org-config", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const existing = await getEffectiveOrgConfig();
    const incomingVentures = Array.isArray(req.body?.ventures) ? req.body.ventures : existing.ventures;
    const incomingBranches = Array.isArray(req.body?.officeBranches) ? req.body.officeBranches : existing.officeBranches;
    const incomingSites = Array.isArray(req.body?.workSites) ? req.body.workSites : existing.workSites;
    const rawControls =
      req.body?.workFeatureControls && typeof req.body.workFeatureControls === "object"
        ? { ...existing.workFeatureControls, ...req.body.workFeatureControls }
        : existing.workFeatureControls;
    const incomingControls = {
      ...rawControls,
      strictGpsAccuracy: Boolean(rawControls.strictGpsAccuracy),
      maxGpsAccuracyMeters: sanitizeRadiusMeters(rawControls.maxGpsAccuracyMeters, 150),
    };

    const cleanVentures = incomingVentures
      .filter((v: any) => v && typeof v.name === "string" && v.name.trim())
      .map((v: any) => {
        const cleanCode = (typeof v.code === "string" && v.code.trim() ? v.code : v.name)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        return {
          id: typeof v.id === "string" && v.id.trim() ? v.id.trim() : cleanCode,
          name: v.name.trim(),
          code: cleanCode,
          category: typeof v.category === "string" && v.category.trim() ? v.category.trim() : "Business",
          enabled: v.enabled !== false,
          marketingLeadId: typeof v.marketingLeadId === "string" ? v.marketingLeadId.trim() : "",
          description: typeof v.description === "string" ? v.description.trim() : "",
        };
      });

    const cleanBranches = incomingBranches
      .filter((b: any) => b && typeof b.name === "string" && b.name.trim())
      .map((b: any) => {
        const cleanId = (typeof b.id === "string" && b.id.trim() ? b.id.trim() : b.name)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const latitude = parseValidCoord(b.latitude, -90, 90);
        const longitude = parseValidCoord(b.longitude, -180, 180);
        return {
          id: cleanId,
          name: b.name.trim(),
          city: typeof b.city === "string" ? b.city.trim() : "",
          area: typeof b.area === "string" ? b.area.trim() : "",
          fullAddress: typeof b.fullAddress === "string" ? b.fullAddress.trim() : "",
          ventureCode: typeof b.ventureCode === "string" ? b.ventureCode.trim() : "",
          ...(latitude !== undefined && longitude !== undefined
            ? { latitude, longitude }
            : {}),
          radiusMeters: sanitizeRadiusMeters(b.radiusMeters, 150),
          enabled: b.enabled !== false,
        };
      });

    const cleanSites = incomingSites
      .filter((s: any) => s && typeof s.name === "string" && s.name.trim())
      .map((s: any) => {
        const cleanId = (typeof s.id === "string" && s.id.trim() ? s.id.trim() : s.name)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const latitude = parseValidCoord(s.latitude, -90, 90);
        const longitude = parseValidCoord(s.longitude, -180, 180);
        return {
          id: cleanId || `site-${Date.now().toString(36)}`,
          name: s.name.trim(),
          clientName: typeof s.clientName === "string" ? s.clientName.trim() : "",
          city: typeof s.city === "string" ? s.city.trim() : "",
          area: typeof s.area === "string" ? s.area.trim() : "",
          fullAddress: typeof s.fullAddress === "string" ? s.fullAddress.trim() : "",
          latitude: latitude ?? 0,
          longitude: longitude ?? 0,
          radiusMeters: sanitizeRadiusMeters(s.radiusMeters, 150),
          enabled: s.enabled !== false,
        };
      })
      .filter((s: any) => s.latitude !== 0 || s.longitude !== 0);

    await saveHqSettings({
      ventures: cleanVentures,
      officeBranches: cleanBranches,
      workSites: cleanSites,
      workFeatureControls: incomingControls,
    });

    const adminUser = (req as any).user;
    await logWorkActivity(
      adminUser.id,
      "UPDATED_ORG_CONFIG",
      "ORG_CONFIG",
      null,
      `Updated companies (${cleanVentures.length}), offices (${cleanBranches.length}), saved sites (${cleanSites.length}), and Boss module controls`
    );

    return res.json({
      success: true,
      ventures: cleanVentures,
      officeBranches: cleanBranches,
      workSites: cleanSites,
      workFeatureControls: incomingControls,
      message: "Companies, offices, sites & Boss controls saved!",
    });
  } catch (err) {
    console.error("Save org config error:", err);
    return res.status(500).json({ success: false, error: "Failed to save organization settings" });
  }
});

// POST /api/work/org-config/quick-pin-site — 1-Tap Save a Field Visit / Check-in GPS coordinate as a Permanent Verified Site
router.post("/org-config/quick-pin-site", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const lat = parseValidCoord(req.body?.latitude, -90, 90);
    const lng = parseValidCoord(req.body?.longitude, -180, 180);
    if (!name || lat === undefined || lng === undefined || (Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001)) {
      return res.status(400).json({ success: false, error: "Valid site name and GPS coordinates are required" });
    }

    const existing = await getEffectiveOrgConfig();
    const existingSites = existing.workSites || [];
    const nearbyDuplicate = existingSites.find(
      (s: any) =>
        parseValidCoord(s.latitude, -90, 90) !== undefined &&
        parseValidCoord(s.longitude, -180, 180) !== undefined &&
        haversineDistanceMeters(lat, lng, Number(s.latitude), Number(s.longitude)) <= 60
    );

    if (nearbyDuplicate) {
      return res.json({
        success: true,
        alreadyPinned: true,
        site: nearbyDuplicate,
        message: `Coordinates already pinned as "${nearbyDuplicate.name}"`,
      });
    }

    const baseId = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";
    const id = existingSites.some((s: any) => s.id === baseId) ? `${baseId}-${Date.now().toString(36).slice(-4)}` : baseId;
    const newSite = {
      id,
      name,
      clientName: typeof req.body?.clientName === "string" ? req.body.clientName.trim() : "",
      city: typeof req.body?.city === "string" ? req.body.city.trim() : "",
      area: typeof req.body?.area === "string" ? req.body.area.trim() : "",
      fullAddress: typeof req.body?.fullAddress === "string" ? req.body.fullAddress.trim() : "",
      latitude: lat,
      longitude: lng,
      radiusMeters: sanitizeRadiusMeters(req.body?.radiusMeters, 150),
      enabled: true,
    };

    const nextSites = [...existingSites, newSite];
    await saveHqSettings({ workSites: nextSites });

    const adminUser = (req as any).user;
    await logWorkActivity(
      adminUser.id,
      "PINNED_WORK_SITE",
      "ORG_CONFIG",
      newSite.id,
      `Pinned verified work site "${newSite.name}" (${lat.toFixed(5)}, ${lng.toFixed(5)})`
    );

    return res.status(201).json({
      success: true,
      site: newSite,
      workSites: nextSites,
      message: `Pinned "${newSite.name}" (${newSite.radiusMeters}m geofence) — future visits here auto-match!`,
    });
  } catch (err) {
    console.error("Quick pin work site error:", err);
    return res.status(500).json({ success: false, error: "Failed to save work site pin" });
  }
});

// PATCH /api/work/org-config/employee — Assign employee to Office, Ventures & Marketing responsibility (Admin only)
router.patch("/org-config/employee", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const employeeId = typeof req.body?.employeeId === "string" ? req.body.employeeId.trim() : "";
    if (!employeeId) {
      return res.status(400).json({ success: false, error: "employeeId is required" });
    }

    const existing = await getEffectiveOrgConfig();
    const officeId = typeof req.body?.officeId === "string" ? req.body.officeId.trim() : "";
    const ventureIds = Array.isArray(req.body?.ventureIds)
      ? req.body.ventureIds.filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
    const marketingVentures = Array.isArray(req.body?.marketingVentures)
      ? req.body.marketingVentures.filter((x: unknown): x is string => typeof x === "string" && x.trim().length > 0)
      : [];

    const assignmentPayload = { officeId, ventureIds, marketingVentures };
    const nextAssignments: Record<string, { officeId?: string; ventureIds?: string[]; marketingVentures?: string[] }> = {
      ...(existing.employeeAssignments || {}),
      [employeeId]: assignmentPayload,
    };

    await saveHqSettings({ employeeAssignments: nextAssignments });
    return res.json({
      success: true,
      assignment: assignmentPayload,
      message: "Employee office, venture & marketing assignment updated!",
    });
  } catch (err) {
    console.error("Assign employee org error:", err);
    return res.status(500).json({ success: false, error: "Failed to update employee assignment" });
  }
});

// GET /api/work/notices — Company-Wide Notice Board
router.get("/notices", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const org = await getEffectiveOrgConfig();

    if (!manager && !org.workFeatureControls.noticeBoardEnabled) {
      return res.json({ success: true, disabled: true, notices: [] });
    }

    const now = new Date();
    const notices = await prisma.workNotice.findMany({
      where: manager
        ? {}
        : {
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
      include: {
        createdBy: { select: { id: true, name: true, designation: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    if (manager) {
      return res.json({ success: true, notices });
    }

    const myAssign = org.employeeAssignments[user.id] || { officeId: "", ventureIds: [] };
    const filtered = notices.filter((n) => {
      const officeMatch = n.officeId === "ALL" || (Boolean(myAssign.officeId) && n.officeId === myAssign.officeId);
      const ventureMatch =
        n.ventureCode === "ALL" ||
        (myAssign.ventureIds || []).includes(n.ventureCode);
      return officeMatch && ventureMatch;
    });

    return res.json({ success: true, notices: filtered });
  } catch (err) {
    console.error("Fetch work notices error:", err);
    return res.status(500).json({ success: false, error: "Failed to load notice board" });
  }
});

// POST /api/work/notices — Publish official Notice (Admin only)
router.post("/notices", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const priority = typeof req.body?.priority === "string" ? req.body.priority.trim().toUpperCase() : "NORMAL";
    const ventureCode = typeof req.body?.ventureCode === "string" && req.body.ventureCode.trim() ? req.body.ventureCode.trim() : "ALL";
    const officeId = typeof req.body?.officeId === "string" && req.body.officeId.trim() ? req.body.officeId.trim() : "ALL";
    const expiresAt = req.body?.expiresAt ? new Date(req.body.expiresAt) : null;

    if (!title || !message) {
      return res.status(400).json({ success: false, error: "Notice title and message are required" });
    }

    const adminUser = (req as any).user;
    const created = await prisma.workNotice.create({
      data: {
        title,
        message,
        priority: ["NORMAL", "IMPORTANT", "URGENT"].includes(priority) ? priority : "NORMAL",
        ventureCode,
        officeId,
        isActive: true,
        expiresAt: expiresAt && !isNaN(expiresAt.getTime()) ? expiresAt : null,
        createdById: adminUser.id,
      },
    });

    await logWorkActivity(adminUser.id, "PUBLISHED_NOTICE", "WORK_NOTICE", created.id, `Published notice "${title}"`);

    const activeStaff = await prisma.adminUser.findMany({
      where: { status: "ACTIVE", role: "employee" },
      select: { id: true },
    });
    await Promise.all(
      activeStaff.map((s) =>
        notifyUser(s.id, `Notice: ${title}`, message.slice(0, 140), "WORK_NOTICE", created.id)
      )
    );

    return res.json({ success: true, notice: created, message: "Notice published to Notice Board!" });
  } catch (err) {
    console.error("Create notice error:", err);
    return res.status(500).json({ success: false, error: "Failed to publish notice" });
  }
});

// PATCH /api/work/notices/:id — Toggle ON/OFF or edit notice (Admin only)
router.patch("/notices/:id", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const id = getParam(req.params.id);
    const existing = await prisma.workNotice.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Notice not found" });
    }
    const updated = await prisma.workNotice.update({
      where: { id },
      data: {
        isActive: typeof req.body?.isActive === "boolean" ? req.body.isActive : !existing.isActive,
      },
    });
    return res.json({ success: true, notice: updated });
  } catch (err) {
    console.error("Update notice error:", err);
    return res.status(500).json({ success: false, error: "Failed to update notice" });
  }
});

// DELETE /api/work/notices/:id — Delete notice (Admin only)
router.delete("/notices/:id", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const id = getParam(req.params.id);
    await prisma.workNotice.delete({ where: { id } });
    return res.json({ success: true });
  } catch (err) {
    console.error("Delete notice error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete notice" });
  }
});

// ==================================================
// DAILY SOP CHECKLISTS & FIXED SUBMISSION TIME
// ==================================================

function parseJsonArray(raw: string): any[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toIstHHMM(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(11, 16);
}

function doesSopMatchStaff(
  tpl: { assignedToId: string | null; officeId: string; department: string; ventureCode: string },
  emp: { id: string; department: string },
  assignment?: { officeId?: string; ventureIds?: string[] }
): boolean {
  if (tpl.assignedToId) {
    return tpl.assignedToId === emp.id;
  }
  const officeOk = tpl.officeId === "ALL" || (Boolean(assignment?.officeId) && assignment?.officeId === tpl.officeId);
  const deptOk =
    tpl.department === "ALL" ||
    (emp.department || "General").toLowerCase() === tpl.department.toLowerCase();
  const ventureOk =
    tpl.ventureCode === "ALL" ||
    (assignment?.ventureIds || []).includes(tpl.ventureCode);
  return officeOk && deptOk && ventureOk;
}

// GET /api/work/sop/templates
router.get("/sop/templates", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const org = await getEffectiveOrgConfig();

    if (!manager && !org.workFeatureControls.dailySopEnabled) {
      return res.json({ success: true, disabled: true, templates: [] });
    }

    const templates = await prisma.sopTemplate.findMany({
      where: manager ? {} : { isActive: true },
      include: {
        assignedTo: { select: { id: true, name: true, department: true, employeeCode: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = templates.map((t) => ({
      ...t,
      cutoffTimeLabel: formatTime12h(t.cutoffTime),
      items: parseJsonArray(t.itemsJson),
    }));

    if (manager) {
      return res.json({ success: true, templates: mapped });
    }

    const myAssign = org.employeeAssignments[user.id];
    const myTemplates = mapped.filter((t) => doesSopMatchStaff(t, user, myAssign));
    return res.json({ success: true, templates: myTemplates });
  } catch (err) {
    console.error("Fetch SOP templates error:", err);
    return res.status(500).json({ success: false, error: "Failed to load SOP templates" });
  }
});

// POST /api/work/sop/templates — Create Daily SOP Template (Admin only)
router.post("/sop/templates", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const ventureCode = typeof req.body?.ventureCode === "string" && req.body.ventureCode.trim() ? req.body.ventureCode.trim() : "ALL";
    const officeId = typeof req.body?.officeId === "string" && req.body.officeId.trim() ? req.body.officeId.trim() : "ALL";
    const department = typeof req.body?.department === "string" && req.body.department.trim() ? req.body.department.trim() : "ALL";
    const assignedToId = typeof req.body?.assignedToId === "string" && req.body.assignedToId.trim() ? req.body.assignedToId.trim() : null;
    const cutoffTime =
      typeof req.body?.cutoffTime === "string" && /^\d{2}:\d{2}$/.test(req.body.cutoffTime)
        ? req.body.cutoffTime
        : "19:00";
    const items = Array.isArray(req.body?.items)
      ? req.body.items.filter((i: unknown): i is string => typeof i === "string" && i.trim().length > 0).map((i: string) => i.trim())
      : [];

    if (!title || items.length === 0) {
      return res.status(400).json({ success: false, error: "SOP title and at least one checklist item are required" });
    }

    const adminUser = (req as any).user;
    const created = await prisma.sopTemplate.create({
      data: {
        title,
        description,
        ventureCode,
        officeId,
        department,
        assignedToId,
        cutoffTime,
        itemsJson: JSON.stringify(items),
        isActive: true,
        createdById: adminUser.id,
      },
    });

    await logWorkActivity(
      adminUser.id,
      "CREATED_SOP_TEMPLATE",
      "SOP_TEMPLATE",
      created.id,
      `Created Daily SOP "${title}" (Cutoff: ${cutoffTime})`
    );

    return res.json({ success: true, template: { ...created, items }, message: "Daily SOP template created!" });
  } catch (err) {
    console.error("Create SOP template error:", err);
    return res.status(500).json({ success: false, error: "Failed to create SOP template" });
  }
});

// PATCH /api/work/sop/templates/:id — Toggle ON/OFF (Admin only)
router.patch("/sop/templates/:id", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const id = getParam(req.params.id);
    const existing = await prisma.sopTemplate.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "SOP template not found" });
    }
    const updated = await prisma.sopTemplate.update({
      where: { id },
      data: {
        isActive: typeof req.body?.isActive === "boolean" ? req.body.isActive : !existing.isActive,
        cutoffTime:
          typeof req.body?.cutoffTime === "string" && /^\d{2}:\d{2}$/.test(req.body.cutoffTime)
            ? req.body.cutoffTime
            : existing.cutoffTime,
      },
    });
    return res.json({ success: true, template: updated });
  } catch (err) {
    console.error("Update SOP template error:", err);
    return res.status(500).json({ success: false, error: "Failed to update SOP template" });
  }
});

// DELETE /api/work/sop/templates/:id — Delete SOP template (Admin only)
router.delete("/sop/templates/:id", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, error: "Forbidden — Admin access required" });
    }
    const id = getParam(req.params.id);
    await prisma.sopTemplate.delete({ where: { id } });
    return res.json({ success: true });
  } catch (err) {
    console.error("Delete SOP template error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete SOP template" });
  }
});

const SOP_HARD_CLOSE_TIME = "23:30";

async function getStaffSopWindowAndHours(employeeId: string) {
  const now = new Date();
  const todayStr = toIstDateKey(now);
  const nowTime = toIstHHMM(now);
  const cfg = await getEffectiveAttendanceConfig();
  const empShift = cfg.employeeShiftOverrides?.[employeeId];
  const shiftStart = empShift?.shiftStart || cfg.shiftStart || "09:30";
  const rawShiftEnd = empShift?.shiftEnd || cfg.shiftEnd || "18:30";
  // Guard accidental 07:00 AM entry when 19:00 PM was intended
  const shiftEnd = rawShiftEnd < shiftStart && rawShiftEnd < "12:00" ? "19:00" : rawShiftEnd;
  const unlockTime = shiftEnd < SOP_HARD_CLOSE_TIME ? shiftEnd : "18:30";

  const punchState = await getTodayPunchState(employeeId);
  const firstInIst = punchState.firstCheckIn?.timeIst || null;
  const lastOutIst = punchState.lastCheckOut?.timeIst || null;
  const hasCheckedInToday = punchState.hasCheckedIn;
  const hasCheckedOutToday = punchState.hasCheckedOut;
  const autoHoursWorked = punchState.workedHoursToday;

  let windowState: "BEFORE_CHECK_IN" | "BEFORE_CHECK_OUT" | "OPEN" | "CLOSED_AFTER_CUTOFF" = "OPEN";
  let canSubmit = true;
  let lockReason = "";

  if (!hasCheckedInToday) {
    windowState = "BEFORE_CHECK_IN";
    canSubmit = false;
    lockReason =
      "Pehle aaj ka Check-In karein aur shift complete hone par Check-Out karein — Check-Out hote hi Daily SOP & Work Report auto-unlock ho jayega.";
  } else if (!hasCheckedOutToday) {
    windowState = "BEFORE_CHECK_OUT";
    canSubmit = false;
    lockReason = `Check-In (${formatTime12h(firstInIst || "")}) recorded ✓. Ab shift khatam hone par Check-Out karein — Check-Out ke baad SOP & Daily Work Report turant unlock ho jayega.`;
  } else if (nowTime > SOP_HARD_CLOSE_TIME) {
    windowState = "CLOSED_AFTER_CUTOFF";
    canSubmit = false;
    lockReason = `${formatTime12h(SOP_HARD_CLOSE_TIME)} IST ke baad aaj ki SOP / Work Report close ho chuki hai. Ab kal ka window open hoga.`;
  }

  return {
    date: todayStr,
    currentTimeIst: nowTime,
    currentTimeLabel: formatTime12h(nowTime),
    shiftStart,
    shiftStartLabel: formatTime12h(shiftStart),
    shiftEnd,
    shiftEndLabel: formatTime12h(shiftEnd),
    unlockTime,
    unlockTimeLabel: formatTime12h(unlockTime),
    hardCloseTime: SOP_HARD_CLOSE_TIME,
    hardCloseLabel: formatTime12h(SOP_HARD_CLOSE_TIME),
    windowState,
    canSubmit,
    lockReason,
    autoHoursWorked,
    hasCheckedInToday,
    hasCheckedOutToday,
    isCheckedInNow: punchState.isCheckedInNow,
    firstCheckInIst: firstInIst,
    firstCheckInLabel: firstInIst ? formatTime12h(firstInIst) : null,
    lastCheckOutIst: lastOutIst,
    lastCheckOutLabel: lastOutIst ? formatTime12h(lastOutIst) : null,
  };
}

// GET /api/work/sop/daily — Daily SOP status for Staff or Compliance Matrix for Admin
router.get("/sop/daily", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const org = await getEffectiveOrgConfig();
    const todayStr = toIstDateKey(new Date());
    const dateStr =
      typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
        ? req.query.date.trim()
        : todayStr;
    const nowTime = toIstHHMM(new Date());

    if (!manager && !org.workFeatureControls.dailySopEnabled) {
      return res.json({ success: true, disabled: true, date: dateStr, sops: [] });
    }

    const [templates, submissions] = await Promise.all([
      prisma.sopTemplate.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.sopSubmission.findMany({
        where: manager ? { date: dateStr } : { date: dateStr, employeeId: user.id },
        include: {
          employee: { select: { id: true, name: true, department: true, employeeCode: true } },
        },
      }),
    ]);

    if (!manager) {
      const myAssign = org.employeeAssignments[user.id];
      const myTemplates = templates.filter((t) => doesSopMatchStaff(t, user, myAssign));
      const subMap = new Map(submissions.map((s) => [s.templateId, s]));
      const windowInfo = await getStaffSopWindowAndHours(user.id);

      const sops = myTemplates.map((t) => {
        const items = parseJsonArray(t.itemsJson) as string[];
        const sub = subMap.get(t.id) || null;
        const normalizedCutoff = t.cutoffTime < windowInfo.shiftStart && t.cutoffTime < "12:00" ? "19:00" : t.cutoffTime;
        const effectiveCutoff = normalizedCutoff > windowInfo.unlockTime ? normalizedCutoff : windowInfo.unlockTime;
        const isPastCutoff = dateStr < todayStr || (dateStr === todayStr && nowTime > effectiveCutoff);
        const status = sub ? sub.status : isPastCutoff ? "MISSED" : "PENDING";
        return {
          templateId: t.id,
          title: t.title,
          description: t.description,
          ventureCode: t.ventureCode,
          cutoffTime: t.cutoffTime,
          cutoffTimeLabel: formatTime12h(t.cutoffTime),
          possibleMorningCutoffWarning: t.cutoffTime < windowInfo.shiftStart && t.cutoffTime < "12:00",
          items,
          status,
          submission: sub
            ? {
                id: sub.id,
                completedItems: parseJsonArray(sub.completedItemsJson),
                remarks: sub.remarks,
                proofNote: sub.proofNote,
                submittedAt: sub.submittedAt,
                status: sub.status,
              }
            : null,
        };
      });

      return res.json({ success: true, date: dateStr, currentTimeIst: nowTime, windowInfo, sops });
    }

    // Manager view: compliance across all active employees with rich filtering & Leave/Off awareness
    const filterDepartment = typeof req.query.department === "string" ? req.query.department.trim() : "";
    const filterVenture = typeof req.query.ventureCode === "string" ? req.query.ventureCode.trim() : "";
    const filterEmployeeId = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";
    const filterStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const filterSearch = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    const [activeStaff, attendanceCfg, approvedLeaves] = await Promise.all([
      prisma.adminUser.findMany({
        where: { status: "ACTIVE", role: "employee" },
        select: { id: true, name: true, email: true, department: true, designation: true, employeeCode: true },
        orderBy: { name: "asc" },
      }),
      getEffectiveAttendanceConfig(),
      prisma.leaveRequest.findMany({
        where: {
          status: "APPROVED",
          fromDate: { lte: dateStr },
          toDate: { gte: dateStr },
        },
        select: { employeeId: true },
      }),
    ]);

    const onLeaveSet = new Set(approvedLeaves.map((l) => l.employeeId));
    const isHoliday = isHolidayOnDate(attendanceCfg, dateStr);
    const subByKey = new Map(submissions.map((s) => [`${s.templateId}:${s.employeeId}`, s]));
    const complianceRows: any[] = [];

    for (const emp of activeStaff) {
      const empAssign = org.employeeAssignments[emp.id];
      const rawEnd = attendanceCfg.employeeShiftOverrides?.[emp.id]?.shiftEnd || attendanceCfg.shiftEnd || "18:30";
      const empShiftStart = attendanceCfg.employeeShiftOverrides?.[emp.id]?.shiftStart || attendanceCfg.shiftStart || "09:30";
      const empShiftEnd = rawEnd < empShiftStart && rawEnd < "12:00" ? "19:00" : rawEnd;
      const isLeave = onLeaveSet.has(emp.id);
      const isWeekOff = isHoliday || isEmployeeWeeklyOffOnDate(attendanceCfg, emp.id, dateStr);

      for (const t of templates) {
        if (!doesSopMatchStaff(t, emp, empAssign)) continue;
        const sub = subByKey.get(`${t.id}:${emp.id}`) || null;
        const normalizedCutoff = t.cutoffTime < empShiftStart && t.cutoffTime < "12:00" ? "19:00" : t.cutoffTime;
        const effectiveCutoff = normalizedCutoff > empShiftEnd ? normalizedCutoff : empShiftEnd;
        const isPastCutoff = dateStr < todayStr || (dateStr === todayStr && nowTime > effectiveCutoff);
        const status = sub
          ? sub.status
          : isLeave
          ? "ON_LEAVE"
          : isWeekOff
          ? "WEEKLY_OFF"
          : isPastCutoff
          ? "MISSED"
          : "PENDING";

        complianceRows.push({
          templateId: t.id,
          templateTitle: t.title,
          ventureCode: t.ventureCode,
          cutoffTime: t.cutoffTime,
          cutoffTimeLabel: formatTime12h(t.cutoffTime),
          employee: emp,
          status,
          submittedAt: sub?.submittedAt || null,
          remarks: sub?.remarks || "",
          completedCount: sub ? parseJsonArray(sub.completedItemsJson).filter(Boolean).length : 0,
          totalItems: parseJsonArray(t.itemsJson).length,
        });
      }
    }

    const filteredRows = complianceRows.filter((r) => {
      if (filterEmployeeId && filterEmployeeId !== "ALL" && r.employee.id !== filterEmployeeId) return false;
      if (filterDepartment && filterDepartment !== "ALL" && (r.employee.department || "").toLowerCase() !== filterDepartment.toLowerCase()) return false;
      if (filterVenture && filterVenture !== "ALL" && (r.ventureCode || "").toUpperCase() !== filterVenture.toUpperCase()) return false;
      if (filterStatus && filterStatus !== "ALL" && r.status !== filterStatus) return false;
      if (filterSearch) {
        const hay = `${r.employee.name} ${r.employee.employeeCode} ${r.employee.department} ${r.templateTitle} ${r.remarks}`.toLowerCase();
        if (!hay.includes(filterSearch)) return false;
      }
      return true;
    });

    const summary = {
      totalExpected: filteredRows.length,
      onTime: filteredRows.filter((r) => r.status === "ON_TIME").length,
      late: filteredRows.filter((r) => r.status === "LATE").length,
      pending: filteredRows.filter((r) => r.status === "PENDING").length,
      missed: filteredRows.filter((r) => r.status === "MISSED").length,
      exempt: filteredRows.filter((r) => r.status === "ON_LEAVE" || r.status === "WEEKLY_OFF").length,
    };

    return res.json({ success: true, date: dateStr, currentTimeIst: nowTime, summary, rows: filteredRows });
  } catch (err) {
    console.error("Fetch daily SOP error:", err);
    return res.status(500).json({ success: false, error: "Failed to load daily SOP status" });
  }
});

// POST /api/work/sop/submit — Staff submits Daily SOP checklist
router.post("/sop/submit", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const org = await getEffectiveOrgConfig();
    if (!org.workFeatureControls.dailySopEnabled) {
      return res.status(403).json({ success: false, error: "Daily SOP system is currently turned OFF by Master HQ." });
    }

    const templateId = typeof req.body?.templateId === "string" ? req.body.templateId.trim() : "";
    const completedItems = Array.isArray(req.body?.completedItems) ? req.body.completedItems.map(Boolean) : [];
    const remarks = typeof req.body?.remarks === "string" ? req.body.remarks.trim() : "";
    const proofNote = typeof req.body?.proofNote === "string" ? req.body.proofNote.trim() : "";

    if (!templateId) {
      return res.status(400).json({ success: false, error: "templateId is required" });
    }

    const template = await prisma.sopTemplate.findUnique({ where: { id: templateId } });
    if (!template || !template.isActive) {
      return res.status(404).json({ success: false, error: "Active SOP template not found" });
    }

    const win = await getStaffSopWindowAndHours(user.id);
    if (!win.canSubmit) {
      return res.status(403).json({
        success: false,
        error: win.lockReason,
        message: win.lockReason,
        windowState: win.windowState,
      });
    }

    const now = new Date();
    const dateStr = toIstDateKey(now);
    const nowTime = toIstHHMM(now);
    const normalizedCutoff = template.cutoffTime < win.shiftStart && template.cutoffTime < "12:00" ? "19:00" : template.cutoffTime;
    const effectiveCutoff = normalizedCutoff > win.unlockTime ? normalizedCutoff : win.unlockTime;
    // Allow 45-minute grace window after staff's own check-out so evening field workers are never flagged LATE unfairly
    const outMins = win.lastCheckOutIst ? parseTimeToMinutes(win.lastCheckOutIst, 0) : 0;
    const nowMins = toIstMinutes(now);
    const withinCheckoutGrace = outMins > 0 && nowMins - outMins <= 45;
    const status = nowTime <= effectiveCutoff || withinCheckoutGrace ? "ON_TIME" : "LATE";

    const submission = await prisma.sopSubmission.upsert({
      where: {
        templateId_employeeId_date: {
          templateId,
          employeeId: user.id,
          date: dateStr,
        },
      },
      update: {
        completedItemsJson: JSON.stringify(completedItems),
        remarks,
        proofNote,
        status,
        submittedAt: now,
      },
      create: {
        templateId,
        employeeId: user.id,
        date: dateStr,
        completedItemsJson: JSON.stringify(completedItems),
        remarks,
        proofNote,
        status,
        submittedAt: now,
      },
    });

    await logWorkActivity(
      user.id,
      `SOP_${status}`,
      "SOP_SUBMISSION",
      submission.id,
      `${user.name} submitted Daily SOP "${template.title}" (${status} at ${nowTime})`
    );

    return res.json({
      success: true,
      submission,
      status,
      message:
        status === "ON_TIME"
          ? `Daily SOP submitted ON TIME (${nowTime} IST)!`
          : `Daily SOP submitted LATE (after ${template.cutoffTime} cutoff).`,
    });
  } catch (err) {
    console.error("Submit SOP error:", err);
    return res.status(500).json({ success: false, error: "Failed to submit Daily SOP" });
  }
});

// =========================================================================
// IN-OFFICE ENTRY, VISITOR & RECEPTION REGISTER
// =========================================================================

const VALID_ENTRY_TYPES = new Set([
  "CLIENT_MEETING",
  "VENDOR_DELIVERY",
  "INTERVIEW",
  "WALK_IN_LEAD",
  "COURIER",
  "OTHER",
]);
const VALID_ENTRY_STATUSES = new Set(["WAITING", "IN_OFFICE", "CHECKED_OUT"]);

function buildPassCode() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OFF-${ymd}-${rand}`;
}

router.get("/office-entries", async (req: Request, res: Response) => {
  try {
    if (!canAccessOfficeEntry(req)) {
      return res.status(403).json({
        success: false,
        message: "In-Office Entry access is restricted to Counter / Telecaller / Authorized staff",
      });
    }
    const { officeKey, ventureKey, entryType, status, date, search } = req.query as Record<string, string>;
    const where: any = {};

    if (officeKey && officeKey !== "ALL") where.officeKey = officeKey;
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (entryType && entryType !== "ALL") where.entryType = entryType;
    if (status && status !== "ALL") where.status = status;

    if (date) {
      const start = new Date(`${date}T00:00:00+05:30`);
      const end = new Date(`${date}T23:59:59.999+05:30`);
      if (!Number.isNaN(start.getTime())) {
        where.checkInAt = { gte: start, lte: end };
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { visitorName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { purpose: { contains: q, mode: "insensitive" } },
        { passCode: { contains: q, mode: "insensitive" } },
      ];
    }

    const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const todayStr = istNow.toISOString().slice(0, 10);
    const todayStart = new Date(`${todayStr}T00:00:00+05:30`);
    const todayEnd = new Date(`${todayStr}T23:59:59.999+05:30`);

    const summaryWhere: any = { checkInAt: { gte: todayStart, lte: todayEnd } };
    if (officeKey && officeKey !== "ALL") summaryWhere.officeKey = officeKey;
    if (ventureKey && ventureKey !== "ALL") summaryWhere.ventureKey = ventureKey;

    const [entries, todayEntries] = await Promise.all([
      prisma.officeEntry.findMany({
        where,
        orderBy: { checkInAt: "desc" },
        take: 200,
        include: {
          whomToMeet: { select: { id: true, name: true, designation: true, department: true } },
          loggedBy: { select: { id: true, name: true } },
        },
      }),
      prisma.officeEntry.findMany({
        where: summaryWhere,
        select: { status: true },
      }),
    ]);

    const summary = {
      totalToday: todayEntries.length,
      insideNow: todayEntries.filter((e) => e.status === "IN_OFFICE").length,
      waitingNow: todayEntries.filter((e) => e.status === "WAITING").length,
      checkedOutToday: todayEntries.filter((e) => e.status === "CHECKED_OUT").length,
    };

    return res.json({ success: true, entries, summary });
  } catch (err) {
    console.error("List office entries error:", err);
    return res.status(500).json({ success: false, message: "Failed to load office entries" });
  }
});

router.post("/office-entries", async (req: Request, res: Response) => {
  try {
    if (!canAccessOfficeEntry(req)) {
      return res.status(403).json({
        success: false,
        message: "In-Office Entry access is restricted to Counter / Telecaller / Authorized staff",
      });
    }
    const user = (req as any).user;
    const {
      officeKey = "bhilwara-hq",
      ventureKey = "HOLDING",
      entryType = "CLIENT_MEETING",
      visitorName,
      phone = "",
      email = "",
      companyName = "",
      purpose = "",
      vehicleNo = "",
      idProofNote = "",
      whomToMeetId,
      status = "IN_OFFICE",
      notes = "",
    } = req.body || {};

    if (!visitorName || !String(visitorName).trim()) {
      return res.status(400).json({ success: false, message: "Visitor name is required" });
    }

    const safeType = VALID_ENTRY_TYPES.has(entryType) ? entryType : "OTHER";
    const safeStatus = VALID_ENTRY_STATUSES.has(status) && status !== "CHECKED_OUT" ? status : "IN_OFFICE";

    const entry = await prisma.officeEntry.create({
      data: {
        passCode: buildPassCode(),
        officeKey: String(officeKey || "bhilwara-hq").trim(),
        ventureKey: String(ventureKey || "HOLDING").trim(),
        entryType: safeType,
        visitorName: String(visitorName).trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim(),
        companyName: String(companyName || "").trim(),
        purpose: String(purpose || "").trim(),
        vehicleNo: String(vehicleNo || "").trim(),
        idProofNote: String(idProofNote || "").trim(),
        whomToMeetId: whomToMeetId ? String(whomToMeetId) : null,
        loggedById: user.id,
        status: safeStatus,
        notes: String(notes || "").trim(),
      },
      include: {
        whomToMeet: { select: { id: true, name: true, designation: true, department: true } },
        loggedBy: { select: { id: true, name: true } },
      },
    });

    if (entry.whomToMeetId && entry.whomToMeetId !== user.id) {
      await notifyUser(
        entry.whomToMeetId,
        `Visitor Arrived: ${entry.visitorName}`,
        `${entry.visitorName}${entry.companyName ? ` (${entry.companyName})` : ""} checked in at ${entry.officeKey} for ${entry.purpose || entry.entryType}. Pass: ${entry.passCode}`,
        "OFFICE_ENTRY",
        entry.id
      );
    }

    await logWorkActivity(
      user.id,
      "OFFICE_ENTRY_CREATED",
      "OFFICE_ENTRY",
      entry.id,
      `${user.name} logged ${entry.entryType} visitor "${entry.visitorName}" (${entry.passCode}) at ${entry.officeKey}`
    );

    return res.status(201).json({ success: true, entry, message: `Entry logged (${entry.passCode})` });
  } catch (err) {
    console.error("Create office entry error:", err);
    return res.status(500).json({ success: false, message: "Failed to log office entry" });
  }
});

router.patch("/office-entries/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessOfficeEntry(req)) {
      return res.status(403).json({
        success: false,
        message: "In-Office Entry access is restricted to Counter / Telecaller / Authorized staff",
      });
    }
    const user = (req as any).user;
    const id = String(req.params.id);
    const { action, status, notes, whomToMeetId } = req.body || {};

    const existing = await prisma.officeEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Office entry not found" });
    }

    const data: any = {};
    if (action === "CHECK_OUT" || status === "CHECKED_OUT") {
      data.status = "CHECKED_OUT";
      data.checkOutAt = existing.checkOutAt || new Date();
    } else if (action === "START_MEETING" || status === "IN_OFFICE") {
      data.status = "IN_OFFICE";
      data.checkOutAt = null;
    } else if (status === "WAITING") {
      data.status = "WAITING";
      data.checkOutAt = null;
    }

    if (typeof notes === "string") data.notes = notes.trim();
    if (whomToMeetId !== undefined) data.whomToMeetId = whomToMeetId ? String(whomToMeetId) : null;

    const updated = await prisma.officeEntry.update({
      where: { id },
      data,
      include: {
        whomToMeet: { select: { id: true, name: true, designation: true, department: true } },
        loggedBy: { select: { id: true, name: true } },
      },
    });

    await logWorkActivity(
      user.id,
      `OFFICE_ENTRY_${updated.status}`,
      "OFFICE_ENTRY",
      updated.id,
      `${user.name} updated visitor "${updated.visitorName}" (${updated.passCode}) to ${updated.status}`
    );

    return res.json({ success: true, entry: updated, message: `Updated to ${updated.status}` });
  } catch (err) {
    console.error("Update office entry error:", err);
    return res.status(500).json({ success: false, message: "Failed to update office entry" });
  }
});

router.delete("/office-entries/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/Manager can delete office entries" });
    }
    const id = String(req.params.id);
    const existing = await prisma.officeEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Office entry not found" });
    }
    await prisma.officeEntry.delete({ where: { id } });
    await logWorkActivity(
      user.id,
      "OFFICE_ENTRY_DELETED",
      "OFFICE_ENTRY",
      id,
      `${user.name} deleted office entry "${existing.visitorName}" (${existing.passCode})`
    );
    return res.json({ success: true, message: "Office entry deleted" });
  } catch (err) {
    console.error("Delete office entry error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete office entry" });
  }
});

// =========================================================================
// EMPLOYEE DAILY WORK REPORTS (PART OF DAILY SOP & ADMIN REVIEW)
// =========================================================================

router.get("/sop/work-reports", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const todayStr = toIstDateKey(new Date());
    const date = typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim()) ? req.query.date.trim() : "";
    const fromDate =
      typeof req.query.fromDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.fromDate.trim())
        ? req.query.fromDate.trim()
        : date || todayStr;
    const toDate =
      typeof req.query.toDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.toDate.trim())
        ? req.query.toDate.trim()
        : date || fromDate;

    if (manager) {
      const filterEmployeeId = typeof req.query.employeeId === "string" ? req.query.employeeId.trim() : "";
      const filterDepartment = typeof req.query.department === "string" ? req.query.department.trim() : "";
      const filterVenture =
        typeof (req.query.ventureKey ?? req.query.primaryVenture) === "string"
          ? String(req.query.ventureKey ?? req.query.primaryVenture).trim()
          : "";
      const filterWorkMode = typeof req.query.workMode === "string" ? req.query.workMode.trim().toUpperCase() : "";
      const filterStatus = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
      const filterSearch = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

      const rangeStart = fromDate <= toDate ? fromDate : toDate;
      const rangeEnd = fromDate <= toDate ? toDate : fromDate;

      const where: any = {
        date: rangeStart === rangeEnd ? rangeStart : { gte: rangeStart, lte: rangeEnd },
      };
      if (filterEmployeeId && filterEmployeeId !== "ALL") where.employeeId = filterEmployeeId;
      if (filterDepartment && filterDepartment !== "ALL") {
        where.employee = { department: { equals: filterDepartment, mode: "insensitive" } };
      }
      if (filterVenture && filterVenture !== "ALL") {
        where.OR = [
          { primaryVenture: { equals: filterVenture, mode: "insensitive" } },
          { ventureKey: { equals: filterVenture, mode: "insensitive" } },
        ];
      }
      if (filterWorkMode && filterWorkMode !== "ALL") where.workMode = filterWorkMode;
      if (filterStatus && filterStatus !== "ALL") where.status = filterStatus;

      const rawReports = await prisma.dailyWorkReport.findMany({
        where,
        orderBy: [{ date: "desc" }, { updatedAt: "desc" }],
        take: 400,
        include: {
          employee: {
            select: { id: true, name: true, employeeCode: true, designation: true, department: true, phone: true, photoUrl: true },
          },
          reviewedBy: { select: { id: true, name: true } },
        },
      });

      const reports = rawReports.filter((r) => {
        if (!filterSearch) return true;
        const hay = `${r.employee?.name || ""} ${r.employee?.employeeCode || ""} ${r.employee?.department || ""} ${r.workSummary || ""} ${r.tasksCompleted || ""} ${r.tomorrowPlan || ""} ${r.blockers || ""}`.toLowerCase();
        return hay.includes(filterSearch);
      });

      let missingStaff: any[] = [];
      if (rangeStart === rangeEnd) {
        const dayStart = new Date(`${rangeStart}T00:00:00.000+05:30`);
        const dayEnd = new Date(`${rangeStart}T23:59:59.999+05:30`);
        const [activeStaff, allDayReports, approvedLeaves, dayPunches, attendanceCfg] = await Promise.all([
          prisma.adminUser.findMany({
            where: { status: "ACTIVE", role: "employee" },
            select: { id: true, name: true, employeeCode: true, designation: true, department: true, phone: true },
            orderBy: { name: "asc" },
          }),
          prisma.dailyWorkReport.findMany({
            where: { date: rangeStart },
            select: { employeeId: true },
          }),
          prisma.leaveRequest.findMany({
            where: {
              status: "APPROVED",
              fromDate: { lte: rangeStart },
              toDate: { gte: rangeStart },
            },
            select: { employeeId: true },
          }),
          prisma.fieldCheckIn.findMany({
            where: { timestamp: { gte: dayStart, lte: dayEnd } },
            orderBy: { timestamp: "desc" },
            select: { employeeId: true, type: true, timestamp: true },
          }),
          getEffectiveAttendanceConfig(),
        ]);

        const submittedSet = new Set(allDayReports.map((r) => r.employeeId));
        const leaveSet = new Set(approvedLeaves.map((l) => l.employeeId));
        const isHoliday = isHolidayOnDate(attendanceCfg, rangeStart);
        const latestPunchByEmp = new Map<string, string>();
        for (const p of dayPunches) {
          if (!latestPunchByEmp.has(p.employeeId)) latestPunchByEmp.set(p.employeeId, p.type);
        }

        missingStaff = activeStaff
          .filter((emp) => {
            if (submittedSet.has(emp.id)) return false;
            if (leaveSet.has(emp.id)) return false;
            if (isHoliday || isEmployeeWeeklyOffOnDate(attendanceCfg, emp.id, rangeStart)) return false;
            if (filterDepartment && filterDepartment !== "ALL" && (emp.department || "").toLowerCase() !== filterDepartment.toLowerCase()) {
              return false;
            }
            if (filterEmployeeId && filterEmployeeId !== "ALL" && emp.id !== filterEmployeeId) return false;
            return true;
          })
          .map((emp) => ({
            ...emp,
            punchStatus:
              latestPunchByEmp.get(emp.id) === "CHECK_OUT"
                ? "CHECKED_OUT"
                : latestPunchByEmp.get(emp.id) === "CHECK_IN"
                ? "CHECKED_IN"
                : "NOT_PUNCHED",
          }));
      }

      const summary = {
        totalReports: reports.length,
        submittedCount: reports.filter((r) => r.status === "SUBMITTED").length,
        reviewedCount: reports.filter((r) => r.status === "REVIEWED").length,
        needsRevisionCount: reports.filter((r) => r.status === "NEEDS_REVISION").length,
        missingCount: missingStaff.length,
        totalHours: Math.round(reports.reduce((acc, r) => acc + (Number(r.hoursWorked) || 0), 0) * 10) / 10,
      };

      return res.json({
        success: true,
        date: rangeStart,
        fromDate: rangeStart,
        toDate: rangeEnd,
        reports,
        missingStaff,
        summary,
        isManager: true,
      });
    }

    const [reports, windowInfo] = await Promise.all([
      prisma.dailyWorkReport.findMany({
        where: { employeeId: user.id },
        orderBy: { date: "desc" },
        take: 14,
        include: {
          reviewedBy: { select: { id: true, name: true } },
        },
      }),
      getStaffSopWindowAndHours(user.id),
    ]);
    const todayReport = reports.find((r) => r.date === todayStr) || null;
    return res.json({ success: true, date: todayStr, todayReport, reports, windowInfo, isManager: false });
  } catch (err) {
    console.error("Daily work reports error:", err);
    return res.status(500).json({ success: false, message: "Failed to load daily work reports" });
  }
});

router.post("/sop/work-reports", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const win = await getStaffSopWindowAndHours(user.id);
    if (!win.canSubmit) {
      return res.status(403).json({
        success: false,
        error: win.lockReason,
        message: win.lockReason,
        windowState: win.windowState,
      });
    }

    const {
      ventureKey,
      primaryVenture,
      workMode = "OFFICE",
      workSummary,
      tasksCompleted = "",
      tomorrowPlan = "",
      metrics,
      metricsJson,
      hoursWorked,
      blockers = "",
    } = req.body || {};

    if (!workSummary || !String(workSummary).trim()) {
      return res.status(400).json({ success: false, message: "Please describe today's work summary" });
    }

    const resolvedVenture = String(primaryVenture || ventureKey || "HOLDING").trim().toUpperCase();
    const validModes = new Set(["OFFICE", "FIELD", "HYBRID", "WFH"]);
    const resolvedWorkMode = validModes.has(String(workMode).trim().toUpperCase())
      ? String(workMode).trim().toUpperCase()
      : "OFFICE";

    let serializedMetrics = "{}";
    if (metrics && typeof metrics === "object" && !Array.isArray(metrics)) {
      serializedMetrics = JSON.stringify({
        calls: Math.max(0, Number((metrics as any).calls) || 0),
        visits: Math.max(0, Number((metrics as any).visits) || 0),
        tasksClosed: Math.max(0, Number((metrics as any).tasksClosed) || 0),
        followUps: Math.max(0, Number((metrics as any).followUps) || 0),
      });
    } else if (typeof metricsJson === "string" && metricsJson.trim()) {
      try {
        JSON.parse(metricsJson);
        serializedMetrics = metricsJson;
      } catch {
        serializedMetrics = "{}";
      }
    }

    const finalHours =
      win.autoHoursWorked > 0
        ? win.autoHoursWorked
        : Math.min(24, Math.max(0, Number(hoursWorked) || 0));

    const todayStr = toIstDateKey(new Date());
    const report = await prisma.dailyWorkReport.upsert({
      where: { employeeId_date: { employeeId: user.id, date: todayStr } },
      update: {
        ventureKey: resolvedVenture,
        primaryVenture: resolvedVenture,
        workMode: resolvedWorkMode,
        workSummary: String(workSummary).trim(),
        tasksCompleted: String(tasksCompleted || "").trim(),
        tomorrowPlan: String(tomorrowPlan || "").trim(),
        metricsJson: serializedMetrics,
        hoursWorked: finalHours,
        blockers: String(blockers || "").trim(),
        status: "SUBMITTED",
      },
      create: {
        employeeId: user.id,
        date: todayStr,
        ventureKey: resolvedVenture,
        primaryVenture: resolvedVenture,
        workMode: resolvedWorkMode,
        workSummary: String(workSummary).trim(),
        tasksCompleted: String(tasksCompleted || "").trim(),
        tomorrowPlan: String(tomorrowPlan || "").trim(),
        metricsJson: serializedMetrics,
        hoursWorked: finalHours,
        blockers: String(blockers || "").trim(),
        status: "SUBMITTED",
      },
    });

    await logWorkActivity(
      user.id,
      "DAILY_WORK_REPORT_SUBMITTED",
      "DAILY_WORK_REPORT",
      report.id,
      `${user.name} submitted Daily Work Report for ${todayStr} (${resolvedVenture} · ${resolvedWorkMode})`
    );

    return res.json({ success: true, report, message: "Daily Work Report submitted for review!" });
  } catch (err) {
    console.error("Submit daily work report error:", err);
    return res.status(500).json({ success: false, message: "Failed to submit daily work report" });
  }
});

router.patch("/sop/work-reports/:id/review", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/Manager can review daily work reports" });
    }
    const user = (req as any).user;
    const id = String(req.params.id);
    const { status = "REVIEWED", adminRemark = "" } = req.body || {};
    if (!["REVIEWED", "NEEDS_REVISION"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid review status" });
    }

    const updated = await prisma.dailyWorkReport.update({
      where: { id },
      data: {
        status,
        adminRemark: String(adminRemark || "").trim(),
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
      include: { employee: { select: { id: true, name: true } } },
    });

    await notifyUser(
      updated.employeeId,
      `Daily Report ${status === "REVIEWED" ? "Reviewed" : "Needs Revision"} (${updated.date})`,
      adminRemark ? `${user.name}: ${adminRemark}` : `Your Daily Work Report for ${updated.date} was marked ${status}.`,
      "DAILY_WORK_REPORT",
      updated.id
    );

    return res.json({ success: true, report: updated, message: `Report marked ${status}` });
  } catch (err) {
    console.error("Review daily work report error:", err);
    return res.status(500).json({ success: false, message: "Failed to review report" });
  }
});

// =========================================================================
// EMPLOYEE SELF PROFILE (VIEW + UPDATE PHONE / PHOTO)
// =========================================================================

router.get("/my-profile", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const [profile, docsCount, salaryProfile] = await Promise.all([
      prisma.adminUser.findUnique({
        where: { id: user.id },
        select: {
          id: true,
          name: true,
          email: true,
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
          joiningDate: true,
          lastLoginAt: true,
        },
      }),
      prisma.employeeDocument.count({ where: { employeeId: user.id, status: "VERIFIED" } }),
      prisma.ermSalaryProfile.findUnique({
        where: { employeeId: user.id },
        select: { baseSalary: true, hra: true, allowances: true, bankAccount: true, ifscCode: true, upiId: true },
      }),
    ]);

    return res.json({ success: true, profile, verifiedDocsCount: docsCount, salaryProfile });
  } catch (err) {
    console.error("Get my profile error:", err);
    return res.status(500).json({ success: false, message: "Failed to load profile" });
  }
});

router.patch("/my-profile", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { phone, emergencyContact, homeAddress, dateOfBirth, photoUrl } = req.body || {};
    const data: any = {};
    if (typeof phone === "string") data.phone = phone.trim();
    if (typeof emergencyContact === "string") data.emergencyContact = emergencyContact.trim();
    if (typeof homeAddress === "string") data.homeAddress = homeAddress.trim();
    if (dateOfBirth !== undefined) {
      if (!dateOfBirth) data.dateOfBirth = null;
      else {
        const parsedDob = new Date(dateOfBirth);
        if (!isNaN(parsedDob.getTime())) data.dateOfBirth = parsedDob;
      }
    }
    if (typeof photoUrl === "string") data.photoUrl = photoUrl.trim();

    const updated = await prisma.adminUser.update({
      where: { id: user.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        emergencyContact: true,
        homeAddress: true,
        dateOfBirth: true,
        photoUrl: true,
        employeeCode: true,
        designation: true,
        department: true,
      },
    });
    return res.json({ success: true, profile: updated, message: "Profile updated!" });
  } catch (err) {
    console.error("Update my profile error:", err);
    return res.status(500).json({ success: false, message: "Failed to update profile" });
  }
});

// ── Colleagues Directory (for Staff Delegation, Team Chat & Requirements) ──
router.get("/colleagues", async (req: Request, res: Response) => {
  try {
    const currentUser = (req as any).user;
    const todayStr = toIstDateKey(new Date());
    const dayStart = new Date(`${todayStr}T00:00:00.000+05:30`);
    const dayEnd = new Date(`${todayStr}T23:59:59.999+05:30`);

    const [users, todayPunches, approvedLeaves, unreadMessages] = await Promise.all([
      prisma.adminUser.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          photoUrl: true,
          employeeCode: true,
          designation: true,
          department: true,
          role: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.fieldCheckIn.findMany({
        where: { timestamp: { gte: dayStart, lte: dayEnd } },
        orderBy: { timestamp: "desc" },
        select: { employeeId: true, type: true, timestamp: true },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: "APPROVED",
          fromDate: { lte: todayStr },
          toDate: { gte: todayStr },
        },
        select: { employeeId: true },
      }),
      prisma.workDirectMessage.findMany({
        where: { receiverId: currentUser.id, isRead: false },
        select: { senderId: true },
      }),
    ]);

    const leaveSet = new Set(approvedLeaves.map((l) => l.employeeId));
    const latestPunchByEmp = new Map<string, { type: string; timestamp: Date }>();
    for (const p of todayPunches) {
      if (!latestPunchByEmp.has(p.employeeId)) {
        latestPunchByEmp.set(p.employeeId, { type: p.type, timestamp: p.timestamp });
      }
    }
    const unreadFromMap = new Map<string, number>();
    for (const m of unreadMessages) {
      unreadFromMap.set(m.senderId, (unreadFromMap.get(m.senderId) || 0) + 1);
    }

    const colleagues = users.map((u) => {
      const punch = latestPunchByEmp.get(u.id);
      const todayStatus = leaveSet.has(u.id)
        ? "ON_LEAVE"
        : punch?.type === "CHECK_OUT"
        ? "CHECKED_OUT"
        : punch?.type === "CHECK_IN"
        ? "CHECKED_IN"
        : "NOT_PUNCHED";
      return {
        ...u,
        todayStatus,
        lastPunchTimeLabel: punch ? formatTime12h(toIstHHMM(new Date(punch.timestamp))) : null,
        unreadCount: unreadFromMap.get(u.id) || 0,
      };
    });

    return res.json({ success: true, colleagues });
  } catch (err) {
    console.error("Fetch colleagues error:", err);
    return res.status(500).json({ success: false, error: "Failed to load colleagues" });
  }
});

// ── Employee-to-Employee Task Delegation (Admin Always Visible) ──
router.post("/tasks/delegate", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { title, description, assignedToId, projectId, ventureKey, priority, deadline } = req.body || {};
    if (!title?.trim() || !description?.trim() || !assignedToId || !deadline) {
      return res.status(400).json({
        success: false,
        error: "Title, description, colleague, and deadline are required",
      });
    }

    const assignee = await prisma.adminUser.findUnique({
      where: { id: assignedToId },
      select: { id: true, name: true, status: true },
    });
    if (!assignee || assignee.status !== "ACTIVE") {
      return res.status(400).json({ success: false, error: "Selected colleague is not active" });
    }

    let resolvedProjectId = typeof projectId === "string" && projectId.trim() ? projectId.trim() : "";
    if (!resolvedProjectId) {
      let defaultProj = await prisma.workProject.findFirst({
        where: { title: "General Operations & Inter-Staff Tasks", status: { not: "ARCHIVED" } },
        select: { id: true },
      });
      if (!defaultProj) {
        defaultProj = await prisma.workProject.create({
          data: {
            title: "General Operations & Inter-Staff Tasks",
            description: "Shared workspace for cross-venture and inter-staff delegated tasks.",
            portal: "general",
            status: "ACTIVE",
            deadline: new Date(Date.now() + 90 * 86400000),
            managerId: user.id,
            createdById: user.id,
          },
          select: { id: true },
        });
      }
      resolvedProjectId = defaultProj.id;
    }

    const task = await prisma.workTask.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        projectId: resolvedProjectId,
        assignedToId,
        createdById: user.id,
        ventureKey: typeof ventureKey === "string" && ventureKey.trim() ? ventureKey.trim() : "general",
        delegationType: "STAFF_HANDOFF",
        priority: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority) ? priority : "MEDIUM",
        status: "PENDING",
        deadline: parseDeadlineIst(deadline),
      },
      include: {
        project: { select: { id: true, title: true, portal: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    await logWorkActivity(
      user.id,
      "TASK_DELEGATED",
      "TASK",
      task.id,
      `${user.name} delegated "${task.title}" (${task.ventureKey}) to ${assignee.name}`
    );

    if (assignedToId !== user.id) {
      await notifyUser(
        assignedToId,
        "Colleague Assigned You a Task",
        `${user.name} handed off "${task.title}" (${task.ventureKey}) to you.`,
        "TASK",
        task.id
      );
    }

    // Notify Admins for full oversight
    const admins = await prisma.adminUser.findMany({
      where: { role: "admin", status: "ACTIVE", id: { notIn: [user.id, assignedToId] } },
      select: { id: true },
    });
    for (const adm of admins) {
      await notifyUser(
        adm.id,
        "Staff-to-Staff Task Handoff",
        `${user.name} delegated "${task.title}" (${task.ventureKey}) to ${assignee.name}.`,
        "TASK",
        task.id
      );
    }

    return res.status(201).json({ success: true, task });
  } catch (err) {
    console.error("Delegate task error:", err);
    return res.status(500).json({ success: false, error: "Failed to delegate task" });
  }
});

// ── Verify or Reopen Completed Delegated Task ──
router.patch("/tasks/:id/verify", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const id = getParam(req.params.id);
    const { action, note } = req.body || {};
    if (!["VERIFY", "REOPEN"].includes(action)) {
      return res.status(400).json({ success: false, error: "Invalid action (use VERIFY or REOPEN)" });
    }

    const existing = await prisma.workTask.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Task not found" });
    }
    if (!isPortalManager(req) && existing.createdById !== user.id) {
      return res.status(403).json({ success: false, error: "Only the task creator or Admin can verify/reopen" });
    }

    const updated = await prisma.workTask.update({
      where: { id },
      data:
        action === "VERIFY"
          ? {
              status: "COMPLETED",
              completedAt: existing.completedAt || new Date(),
              verifiedByCreatorAt: new Date(),
              verifiedByCreatorId: user.id,
              verificationNote: typeof note === "string" && note.trim() ? note.trim() : "Verified & Closed",
            }
          : {
              status: "IN_PROGRESS",
              completedAt: null,
              verifiedByCreatorAt: null,
              verifiedByCreatorId: null,
              verificationNote: typeof note === "string" && note.trim() ? note.trim() : "Reopened for revision",
            },
    });

    await logWorkActivity(
      user.id,
      action === "VERIFY" ? "TASK_VERIFIED" : "TASK_REOPENED",
      "TASK",
      id,
      `${user.name} ${action === "VERIFY" ? "verified & closed" : "reopened"} "${existing.title}"`
    );

    if (existing.assignedToId !== user.id) {
      await notifyUser(
        existing.assignedToId,
        action === "VERIFY" ? "Delegated Task Verified" : "Delegated Task Reopened",
        `${user.name} ${action === "VERIFY" ? "verified & closed" : "reopened"} "${existing.title}".`,
        "TASK",
        id
      );
    }

    return res.json({ success: true, task: updated });
  } catch (err) {
    console.error("Verify task error:", err);
    return res.status(500).json({ success: false, error: "Failed to verify task" });
  }
});

// ── Internal Requirements & Support Requests ──
router.get("/requirements", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const scope = typeof req.query.scope === "string" ? req.query.scope.trim().toLowerCase() : "";
    const status = typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const ventureKey = typeof req.query.ventureKey === "string" ? req.query.ventureKey.trim().toLowerCase() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim().toUpperCase() : "";

    const where: any = {};
    if (!manager) {
      if (scope === "mine") {
        where.requesterId = user.id;
      } else if (scope === "incoming") {
        where.targetUserId = user.id;
      } else {
        where.OR = [{ requesterId: user.id }, { targetUserId: user.id }];
      }
    }
    if (status && status !== "ALL") where.status = status;
    if (ventureKey && ventureKey !== "all") where.ventureKey = { equals: ventureKey, mode: "insensitive" };
    if (category && category !== "ALL") where.category = category;

    const requirements = await prisma.workRequirement.findMany({
      where,
      include: {
        requester: { select: { id: true, name: true, employeeCode: true, designation: true, department: true } },
        targetUser: { select: { id: true, name: true, employeeCode: true, designation: true, department: true } },
        fulfilledBy: { select: { id: true, name: true, employeeCode: true } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    return res.json({ success: true, count: requirements.length, requirements });
  } catch (err) {
    console.error("Fetch requirements error:", err);
    return res.status(500).json({ success: false, error: "Failed to load requirements" });
  }
});

router.post("/requirements", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { title, description, category, ventureKey, priority, neededBy, targetUserId, targetDepartment } = req.body || {};
    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({ success: false, error: "Title and description are required" });
    }

    const reqNumber = `REQ-${Date.now().toString().slice(-6)}`;
    const requirement = await prisma.workRequirement.create({
      data: {
        reqNumber,
        title: title.trim(),
        description: description.trim(),
        category: typeof category === "string" && category.trim() ? category.trim().toUpperCase() : "COLLEAGUE_HELP",
        ventureKey: typeof ventureKey === "string" && ventureKey.trim() ? ventureKey.trim() : "general",
        priority: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority) ? priority : "MEDIUM",
        neededBy: neededBy ? new Date(neededBy) : null,
        requesterId: user.id,
        targetUserId: typeof targetUserId === "string" && targetUserId.trim() ? targetUserId.trim() : null,
        targetDepartment: typeof targetDepartment === "string" && targetDepartment.trim() ? targetDepartment.trim() : null,
        status: "REQUESTED",
      },
      include: {
        requester: { select: { id: true, name: true, employeeCode: true } },
        targetUser: { select: { id: true, name: true, employeeCode: true } },
      },
    });

    await logWorkActivity(
      user.id,
      "REQUIREMENT_CREATED",
      "REQUIREMENT",
      requirement.id,
      `${user.name} raised ${requirement.reqNumber}: "${requirement.title}" (${requirement.ventureKey})`
    );

    if (requirement.targetUserId && requirement.targetUserId !== user.id) {
      await notifyUser(
        requirement.targetUserId,
        "New Requirement Assigned to You",
        `${user.name} requested "${requirement.title}" (${requirement.reqNumber}).`,
        "REQUIREMENT",
        requirement.id
      );
    }

    const admins = await prisma.adminUser.findMany({
      where: { role: "admin", status: "ACTIVE", id: { notIn: [user.id, ...(requirement.targetUserId ? [requirement.targetUserId] : [])] } },
      select: { id: true },
    });
    for (const adm of admins) {
      await notifyUser(
        adm.id,
        `New Requirement (${requirement.reqNumber})`,
        `${user.name} raised "${requirement.title}" for ${requirement.ventureKey}.`,
        "REQUIREMENT",
        requirement.id
      );
    }

    return res.status(201).json({ success: true, requirement });
  } catch (err) {
    console.error("Create requirement error:", err);
    return res.status(500).json({ success: false, error: "Failed to raise requirement" });
  }
});

router.patch("/requirements/:id/status", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const id = getParam(req.params.id);
    const { status, note, targetUserId } = req.body || {};

    const validStatuses = ["APPROVED", "IN_PROGRESS", "FULFILLED", "CONFIRMED", "REJECTED", "REOPEN"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: "Invalid requirement status" });
    }

    const existing = await prisma.workRequirement.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Requirement not found" });
    }

    const isRequester = existing.requesterId === user.id;
    const isTarget = existing.targetUserId === user.id;

    if (["CONFIRMED", "REOPEN"].includes(status)) {
      if (!manager && !isRequester) {
        return res.status(403).json({ success: false, error: "Only the requester or Admin can confirm or reopen" });
      }
    } else if (!manager && !isTarget) {
      return res.status(403).json({ success: false, error: "Only Admin or assigned colleague can update this stage" });
    }

    const data: any = {};
    if (typeof targetUserId === "string" && targetUserId.trim() && manager) {
      data.targetUserId = targetUserId.trim();
    }

    if (status === "REOPEN") {
      data.status = "IN_PROGRESS";
      data.confirmedAt = null;
      if (typeof note === "string" && note.trim()) data.fulfillmentNote = note.trim();
    } else if (status === "FULFILLED") {
      data.status = "FULFILLED";
      data.fulfilledById = user.id;
      data.fulfilledAt = new Date();
      if (typeof note === "string" && note.trim()) data.fulfillmentNote = note.trim();
    } else if (status === "CONFIRMED") {
      data.status = "CONFIRMED";
      data.confirmedAt = new Date();
      if (typeof note === "string" && note.trim()) data.fulfillmentNote = note.trim();
    } else if (status === "REJECTED") {
      data.status = "REJECTED";
      data.rejectionReason = typeof note === "string" && note.trim() ? note.trim() : "Rejected";
    } else {
      data.status = status;
      if (typeof note === "string" && note.trim()) data.fulfillmentNote = note.trim();
    }

    const updated = await prisma.workRequirement.update({
      where: { id },
      data,
      include: {
        requester: { select: { id: true, name: true } },
        targetUser: { select: { id: true, name: true } },
        fulfilledBy: { select: { id: true, name: true } },
      },
    });

    await logWorkActivity(
      user.id,
      "REQUIREMENT_UPDATED",
      "REQUIREMENT",
      id,
      `${user.name} updated ${existing.reqNumber} to ${updated.status}`
    );

    if (existing.requesterId !== user.id) {
      await notifyUser(
        existing.requesterId,
        `Requirement ${existing.reqNumber} Updated`,
        `${user.name} marked "${existing.title}" as ${updated.status}.`,
        "REQUIREMENT",
        id
      );
    }
    if (existing.targetUserId && existing.targetUserId !== user.id) {
      await notifyUser(
        existing.targetUserId,
        `Requirement ${existing.reqNumber} ${updated.status}`,
        `${user.name} updated "${existing.title}" to ${updated.status}.`,
        "REQUIREMENT",
        id
      );
    }

    return res.json({ success: true, requirement: updated });
  } catch (err) {
    console.error("Update requirement status error:", err);
    return res.status(500).json({ success: false, error: "Failed to update requirement" });
  }
});

// DELETE /api/work/requirements/:id — Admin can delete any; requester can delete own REQUESTED/REJECTED
router.delete("/requirements/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const id = getParam(req.params.id);

    const existing = await prisma.workRequirement.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, error: "Requirement not found" });
    }

    const isOwnDeletable =
      existing.requesterId === user.id && ["REQUESTED", "REJECTED"].includes(existing.status);

    if (!manager && !isOwnDeletable) {
      return res.status(403).json({
        success: false,
        error: "Only Admin or the requester (while REQUESTED/REJECTED) can delete this requirement",
      });
    }

    await prisma.workRequirement.delete({ where: { id } });
    await logWorkActivity(
      user.id,
      "REQUIREMENT_DELETED",
      "REQUIREMENT",
      id,
      `${user.name} deleted requirement ${existing.reqNumber} (${existing.title})`
    );

    return res.json({ success: true, message: "Requirement deleted" });
  } catch (err) {
    console.error("Delete requirement error:", err);
    return res.status(500).json({ success: false, error: "Failed to delete requirement" });
  }
});

// ── Requirement Reply / Comment Thread ──
router.get("/requirements/:id/comments", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const id = getParam(req.params.id);

    const reqDoc = await prisma.workRequirement.findUnique({
      where: { id },
      select: { id: true, requesterId: true, targetUserId: true, targetDepartment: true },
    });
    if (!reqDoc) {
      return res.status(404).json({ success: false, error: "Requirement not found" });
    }
    const canView =
      manager ||
      reqDoc.requesterId === user.id ||
      reqDoc.targetUserId === user.id ||
      Boolean(reqDoc.targetDepartment && user.department && reqDoc.targetDepartment.toLowerCase() === String(user.department).toLowerCase());

    if (!canView) {
      return res.status(403).json({ success: false, error: "Not authorized to view replies on this requirement" });
    }

    const comments = await prisma.workRequirementComment.findMany({
      where: { requirementId: id },
      orderBy: { createdAt: "asc" },
      include: {
        user: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
      },
    });
    return res.json({ success: true, comments });
  } catch (err) {
    console.error("Fetch requirement comments error:", err);
    return res.status(500).json({ success: false, error: "Failed to load replies" });
  }
});

router.post("/requirements/:id/comments", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const id = getParam(req.params.id);
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

    if (!text) {
      return res.status(400).json({ success: false, error: "Reply message cannot be empty" });
    }

    const reqDoc = await prisma.workRequirement.findUnique({
      where: { id },
      select: { id: true, reqNumber: true, title: true, requesterId: true, targetUserId: true, targetDepartment: true },
    });
    if (!reqDoc) {
      return res.status(404).json({ success: false, error: "Requirement not found" });
    }
    const canPost =
      manager ||
      reqDoc.requesterId === user.id ||
      reqDoc.targetUserId === user.id ||
      Boolean(reqDoc.targetDepartment && user.department && reqDoc.targetDepartment.toLowerCase() === String(user.department).toLowerCase());

    if (!canPost) {
      return res.status(403).json({ success: false, error: "Not authorized to reply to this requirement" });
    }

    const comment = await prisma.workRequirementComment.create({
      data: {
        requirementId: id,
        userId: user.id,
        text,
      },
      include: {
        user: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
      },
    });

    const recipientIds = Array.from(
      new Set([reqDoc.requesterId, reqDoc.targetUserId].filter((rid): rid is string => Boolean(rid) && rid !== user.id))
    );
    for (const rid of recipientIds) {
      await notifyUser(
        rid,
        `Reply on ${reqDoc.reqNumber}`,
        `${user.name}: ${text.slice(0, 120)}`,
        "REQUIREMENT",
        reqDoc.id
      );
    }

    return res.status(201).json({ success: true, comment });
  } catch (err) {
    console.error("Post requirement comment error:", err);
    return res.status(500).json({ success: false, error: "Failed to post reply" });
  }
});

// ── Employee-to-Employee Direct Work Messages ──
router.get("/messages", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const peerId = typeof req.query.peerId === "string" ? req.query.peerId.trim() : "";

    const where = peerId
      ? {
          OR: [
            { senderId: user.id, receiverId: peerId },
            { senderId: peerId, receiverId: user.id },
          ],
        }
      : {
          OR: [{ senderId: user.id }, { receiverId: user.id }],
        };

    const [messages, unreadCount] = await Promise.all([
      prisma.workDirectMessage.findMany({
        where,
        orderBy: { createdAt: "asc" },
        take: peerId ? 200 : 120,
        include: {
          sender: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
          receiver: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
        },
      }),
      prisma.workDirectMessage.count({
        where: { receiverId: user.id, isRead: false },
      }),
    ]);

    return res.json({ success: true, messages, unreadCount });
  } catch (err) {
    console.error("Fetch direct messages error:", err);
    return res.status(500).json({ success: false, error: "Failed to load messages" });
  }
});

router.post("/messages", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const receiverId = typeof req.body?.receiverId === "string" ? req.body.receiverId.trim() : "";
    const messageText = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    const ventureKey = typeof req.body?.ventureKey === "string" && req.body.ventureKey.trim() ? req.body.ventureKey.trim() : "general";

    if (!receiverId || !messageText) {
      return res.status(400).json({ success: false, error: "Recipient and message text are required" });
    }
    if (receiverId === user.id) {
      return res.status(400).json({ success: false, error: "Cannot send a direct chat message to yourself" });
    }

    const recipient = await prisma.adminUser.findUnique({
      where: { id: receiverId },
      select: { id: true, name: true, status: true },
    });
    if (!recipient || recipient.status !== "ACTIVE") {
      return res.status(404).json({ success: false, error: "Selected team member is not active" });
    }

    const created = await prisma.workDirectMessage.create({
      data: {
        senderId: user.id,
        receiverId,
        message: messageText,
        ventureKey,
      },
      include: {
        sender: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
        receiver: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true } },
      },
    });

    await notifyUser(
      receiverId,
      `Message from ${user.name}`,
      messageText.slice(0, 140),
      "MESSAGE",
      user.id
    );

    return res.status(201).json({ success: true, message: created });
  } catch (err) {
    console.error("Send direct message error:", err);
    return res.status(500).json({ success: false, error: "Failed to send message" });
  }
});

router.patch("/messages/read", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const peerId = typeof req.body?.peerId === "string" ? req.body.peerId.trim() : "";
    if (!peerId) {
      return res.status(400).json({ success: false, error: "peerId is required" });
    }
    const result = await prisma.workDirectMessage.updateMany({
      where: { senderId: peerId, receiverId: user.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return res.json({ success: true, updatedCount: result.count });
  } catch (err) {
    console.error("Mark messages read error:", err);
    return res.status(500).json({ success: false, error: "Failed to mark messages as read" });
  }
});

// =========================================================================
// UNIFIED EMPLOYEE 360° & SINGLE-DATE CONSOLIDATED RECORD
// =========================================================================

router.get("/employees/:id/360", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isPortalManager(req);
    const isStaffDirectoryManager = (req as any).workPortal !== "staff" && hasPermission(user, "users");
    const isKycDocsManager = (req as any).workPortal !== "staff" && hasPermission(user, ["erm", "erm-docs"]);
    const isPayrollManager = (req as any).workPortal !== "staff" && hasPermission(user, "erm");
    const requestedId = getParam(req.params.id).trim();
    const targetId = requestedId === "me" ? user.id : requestedId;

    if (!targetId) {
      return res.status(400).json({ success: false, error: "Employee ID is required" });
    }
    if (!manager && !isStaffDirectoryManager && !isKycDocsManager && !isPayrollManager && targetId !== user.id) {
      return res.status(403).json({ success: false, error: "Forbidden — You can only inspect your own record" });
    }

    const canViewPayroll = user?.role === "admin" || isPayrollManager || targetId === user.id;
    const canViewDocs = user?.role === "admin" || isKycDocsManager || isStaffDirectoryManager || targetId === user.id;

    const todayIstKey = toIstDateKey(new Date());
    const dateParam =
      typeof req.query.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim())
        ? req.query.date.trim()
        : null;
    const monthParam =
      typeof req.query.month === "string" && /^\d{4}-\d{2}$/.test(req.query.month.trim())
        ? req.query.month.trim()
        : dateParam
        ? dateParam.slice(0, 7)
        : todayIstKey.slice(0, 7);

    const cal = await computeEmployeeMonthCalendar(targetId, monthParam);
    if (!cal) {
      return res.status(404).json({ success: false, error: "Employee not found" });
    }

    const monthPrefix = cal.month;
    const [
      org,
      siteVisits,
      sopTemplates,
      sopSubmissions,
      workReports,
      tasks,
      leaves,
      expenses,
      payslips,
      documents,
      requirements,
      salaryProfile,
    ] = await Promise.all([
      getEffectiveOrgConfig(),
      prisma.siteVisit.findMany({
        where: { employeeId: targetId, timestamp: { gte: cal.rangeStart, lte: cal.rangeEnd } },
        orderBy: { timestamp: "desc" },
        take: 150,
      }),
      prisma.sopTemplate.findMany({
        select: { id: true, title: true, ventureCode: true, cutoffTime: true, itemsJson: true },
      }),
      prisma.sopSubmission.findMany({
        where: {
          employeeId: targetId,
          date: { gte: `${monthPrefix}-01`, lte: `${monthPrefix}-31` },
        },
        orderBy: { date: "desc" },
      }),
      prisma.dailyWorkReport.findMany({
        where: { employeeId: targetId },
        orderBy: { date: "desc" },
        take: 31,
        include: { reviewedBy: { select: { id: true, name: true } } },
      }),
      prisma.workTask.findMany({
        where: { OR: [{ assignedToId: targetId }, { createdById: targetId }] },
        include: {
          project: { select: { id: true, title: true, portal: true } },
          assignedTo: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
        },
        orderBy: [{ deadline: "asc" }],
        take: 80,
      }),
      prisma.leaveRequest.findMany({
        where: { employeeId: targetId },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { reviewedBy: { select: { id: true, name: true } } },
      }),
      prisma.erpExpense.findMany({
        where: { employeeId: targetId },
        orderBy: { expenseDate: "desc" },
        take: 40,
        include: { reviewedBy: { select: { id: true, name: true } } },
      }),
      canViewPayroll
        ? prisma.ermPayrollSlip.findMany({
            where:
              user?.role === "admin" || isPayrollManager
                ? { employeeId: targetId }
                : { employeeId: targetId, status: { in: ["APPROVED", "PAID"] } },
            orderBy: { month: "desc" },
            take: 12,
          })
        : Promise.resolve([]),
      canViewDocs
        ? prisma.employeeDocument.findMany({
            where: { employeeId: targetId },
            orderBy: { createdAt: "desc" },
            take: 40,
            include: { verifiedBy: { select: { id: true, name: true } } },
          })
        : Promise.resolve([]),
      prisma.workRequirement.findMany({
        where: { OR: [{ requesterId: targetId }, { targetUserId: targetId }] },
        orderBy: { createdAt: "desc" },
        take: 30,
        include: {
          requester: { select: { id: true, name: true } },
          targetUser: { select: { id: true, name: true } },
        },
      }),
      canViewPayroll ? prisma.ermSalaryProfile.findUnique({ where: { employeeId: targetId } }) : Promise.resolve(null),
    ]);

    const tplMap = new Map(sopTemplates.map((t) => [t.id, t]));
    const enrichedSops = sopSubmissions.map((s) => {
      const tpl = tplMap.get(s.templateId);
      return {
        ...s,
        templateTitle: tpl?.title || "Daily SOP",
        ventureCode: tpl?.ventureCode || "ALL",
        cutoffTime: tpl?.cutoffTime || "",
        items: tpl ? parseJsonArray(tpl.itemsJson) : [],
        completedItems: parseJsonArray(s.completedItemsJson),
      };
    });

    const assign = org.employeeAssignments?.[targetId] || { officeId: "", ventureIds: [], marketingVentures: [] };
    const officeName = org.officeBranches.find((b: any) => b.id === assign.officeId)?.name || assign.officeId || "Unassigned";
    const ventureNames = (assign.ventureIds || []).map(
      (vid: string) => (org.ventures as any[]).find((v) => v.id === vid || v.code === vid)?.name || vid
    );

    const focusDate =
      dateParam || (todayIstKey.startsWith(cal.month) ? todayIstKey : `${cal.month}-01`);

    const dayAttendance = cal.days.find((d) => d.date === focusDate) || null;
    const dayCheckIns = [...cal.checkIns]
      .filter((ci) => toIstDateKey(new Date(ci.timestamp)) === focusDate)
      .reverse();
    const daySiteVisits = siteVisits.filter((sv) => toIstDateKey(new Date(sv.timestamp)) === focusDate);
    const daySops = enrichedSops.filter((s) => s.date === focusDate);
    const dayWorkReport = workReports.find((r) => r.date === focusDate) || null;
    const dayTasks = tasks.filter(
      (t) =>
        toIstDateKey(new Date(t.deadline)) === focusDate ||
        toIstDateKey(new Date(t.createdAt)) === focusDate ||
        (t.completedAt && toIstDateKey(new Date(t.completedAt)) === focusDate)
    );
    const dayLeaves = leaves.filter((lv) => focusDate >= lv.fromDate && focusDate <= lv.toDate);
    const dayExpenses = expenses.filter((ex) => toIstDateKey(new Date(ex.expenseDate)) === focusDate);

    return res.json({
      success: true,
      month: cal.month,
      focusDate,
      employee: {
        ...cal.employee,
        officeId: assign.officeId || "",
        officeName,
        ventureIds: assign.ventureIds || [],
        ventureNames,
      },
      salaryProfile: canViewPayroll ? salaryProfile : null,
      permissions: {
        canViewPayroll,
        canViewDocs,
      },
      effectiveShift: cal.effectiveShift,
      sundayOffEnabled: cal.sundayOffEnabled,
      flexibleMode: cal.flexibleMode,
      leaveAllowed: cal.leaveAllowed,
      attendance: {
        summary: cal.summary,
        days: cal.days,
      },
      dayRecord: {
        date: focusDate,
        attendance: dayAttendance,
        checkIns: dayCheckIns,
        siteVisits: daySiteVisits,
        sopSubmissions: daySops,
        workReport: dayWorkReport,
        tasks: dayTasks,
        leaves: dayLeaves,
        expenses: dayExpenses,
      },
      records: {
        checkIns: [...cal.checkIns].reverse(),
        siteVisits,
        sopSubmissions: enrichedSops,
        workReports,
        tasks,
        leaves,
        expenses,
        payslips,
        documents,
        requirements,
      },
    });
  } catch (err) {
    console.error("Employee 360 error:", err);
    return res.status(500).json({ success: false, error: "Failed to load unified employee 360 record" });
  }
});

// =========================================================================
// BUSINESS AUTOMATIONS CONFIG & MANUAL RUN (ADMIN / WORK MANAGER)
// =========================================================================
import {
  getAutomationConfig,
  saveAutomationConfig,
  runBusinessAutomations,
} from "../services/automationEngine";

router.get("/automations/config", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, message: "Work Manager access required" });
    }
    const config = await getAutomationConfig();
    return res.json({ success: true, config });
  } catch (err) {
    console.error("Automation config fetch error:", err);
    return res.status(500).json({ success: false, message: "Failed to load automation config" });
  }
});

router.put("/automations/config", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, message: "Work Manager access required" });
    }
    const allowedKeys = [
      "enabled",
      "autoCaptureLeads",
      "morningAttendanceAlert",
      "eveningSopAlert",
      "crmFollowUpDigest",
      "erpOverdueAndLowStock",
      "monthlyDraftPayroll",
    ];
    const patch: Record<string, boolean> = {};
    for (const k of allowedKeys) {
      if (typeof req.body?.[k] === "boolean") patch[k] = req.body[k];
    }
    const config = await saveAutomationConfig(patch);
    return res.json({ success: true, config, message: "Automation settings saved" });
  } catch (err) {
    console.error("Automation config save error:", err);
    return res.status(500).json({ success: false, message: "Failed to save automation config" });
  }
});

router.post("/automations/run", async (req: Request, res: Response) => {
  try {
    if (!isPortalManager(req)) {
      return res.status(403).json({ success: false, message: "Work Manager access required" });
    }
    const out = await runBusinessAutomations({ manual: true });
    return res.json({ success: true, ...out });
  } catch (err) {
    console.error("Automation manual run error:", err);
    return res.status(500).json({ success: false, message: "Failed to run automations" });
  }
});

export default router;
