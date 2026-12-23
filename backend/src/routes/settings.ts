import { Router, Request, Response } from "express";
import { findAll, updateOne, insertOne, prisma } from "../lib/db";
import { adminGuard, requirePermission } from "../middleware/authGuard";
import { getSessionUser } from "../lib/auth";
import type { Settings } from "../lib/types";
import {
  getHqSettingsAsync,
  saveHqSettings,
  pingDomainUrl,
  togglePortalControl,
  type PortalKey,
} from "../services/hqSettingsService";

const router = Router();

// -------------------------------------------------------------------
// MASTER HQ CORPORATE GOVERNANCE & DOMAIN ROUTING
// -------------------------------------------------------------------

// GET /api/settings/hq — Master HQ Corporate Legal & Domain Settings
router.get("/hq", requirePermission("hq-settings"), async (req: Request, res: Response) => {
  try {
    const hq = await getHqSettingsAsync();
    return res.json({ success: true, data: hq });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to load HQ settings" });
  }
});

// PUT /api/settings/hq — Save Master HQ Corporate Settings permanently
router.put("/hq", requirePermission("hq-settings"), async (req: Request, res: Response) => {
  try {
    const updated = await saveHqSettings(req.body);
    return res.json({
      success: true,
      message: "Master HQ Corporate settings saved permanently to database!",
      data: updated,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to save HQ settings" });
  }
});

// POST /api/settings/hq/ping — Live Domain Route Health Ping
router.post("/hq/ping", requirePermission("hq-settings"), async (req: Request, res: Response) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ success: false, error: "Target domain URL required" });
    }
    const result = await pingDomainUrl(url);
    return res.json({ success: true, result });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Ping check failed" });
  }
});

// GET /api/settings/gateway-key — Get current gateway secret key (Admin only)
router.get("/gateway-key", adminGuard, async (req: Request, res: Response) => {
  try {
    const hq = await getHqSettingsAsync();
    const currentKey = hq.adminSecretKey || process.env.ADMIN_SECRET_KEY || "hp-admin-gateway-key-2026";
    return res.json({
      success: true,
      key: currentKey,
      stealthActive: true,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to load gateway key" });
  }
});

// PUT /api/settings/gateway-key — Update gateway secret key (Admin only)
router.put("/gateway-key", adminGuard, async (req: Request, res: Response) => {
  try {
    const { key } = req.body;
    if (!key || typeof key !== "string" || key.trim().length < 4) {
      return res.status(400).json({ success: false, error: "Gateway key must be at least 4 characters long" });
    }
    const cleanKey = key.trim();
    const updated = await saveHqSettings({ adminSecretKey: cleanKey });
    return res.json({
      success: true,
      message: "Admin Stealth Gateway Secret Key updated successfully!",
      key: updated.adminSecretKey,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to update gateway key" });
  }
});

// GET /api/settings/gateway-verify — Verify candidate key (Used by Edge Middleware)
router.get("/gateway-verify", async (req: Request, res: Response) => {
  try {
    const candidate = req.query.key;
    if (!candidate || typeof candidate !== "string") {
      return res.json({ valid: false });
    }
    const hq = await getHqSettingsAsync();
    const activeKey = hq.adminSecretKey || process.env.ADMIN_SECRET_KEY || "hp-admin-gateway-key-2026";
    const isValid = candidate.trim().toLowerCase() === activeKey.trim().toLowerCase();
    return res.json({ valid: isValid });
  } catch {
    return res.json({ valid: false });
  }
});

// PATCH /api/settings/hq/portal-toggle — Instant 1-click Web or Admin ON/OFF toggle
router.patch("/hq/portal-toggle", requirePermission("hq-settings"), async (req: Request, res: Response) => {
  try {
    const { portal, target, enabled, notice } = req.body;
    const validPortals: PortalKey[] = ["hipro", "hbs", "vendor"];
    if (!validPortals.includes(portal)) {
      return res.status(400).json({ success: false, error: "Invalid portal key (hipro | hbs | vendor)" });
    }
    if (target !== "web" && target !== "admin") {
      return res.status(400).json({ success: false, error: "Invalid target (web | admin)" });
    }
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ success: false, error: "enabled must be a boolean" });
    }

    const updated = await togglePortalControl(portal, target, enabled, notice);
    return res.json({
      success: true,
      message: `${portal.toUpperCase()} ${target === "web" ? "Live Web" : "Admin Console"} ${enabled ? "enabled" : "disabled"}!`,
      data: updated,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || "Failed to toggle portal control" });
  }
});

// GET /api/settings/hq/public — Public portal status & maintenance mode checks
router.get("/hq/public", async (req: Request, res: Response) => {
  try {
    const hq = await getHqSettingsAsync();
    return res.json({
      success: true,
      data: {
        holdingName: hq.holdingName,
        headOffice: hq.headOffice,
        centralEmail: hq.centralEmail,
        supportPhone: hq.supportPhone,
        emergencyHelpline: hq.emergencyHelpline,
        maintenanceMode: hq.maintenanceMode,
        portalControls: hq.portalControls,
        portalRouting: hq.portalRouting,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------------
// GENERAL WEBSITE CMS SETTINGS
// -------------------------------------------------------------------

// GET /api/settings — Public safe / Admin full
router.get("/", async (req: Request, res: Response) => {
  try {
    const data = await findAll<Settings>("settings");
    let currentSettings: Settings;

    if (data.length === 0) {
      currentSettings = await insertOne<Settings>("settings", {
        id: "global",
        cloudinaryCloudName: "",
        cloudinaryUploadPreset: "",
      });
    } else {
      currentSettings = data[0];
    }

    // Check if the request comes from an authenticated admin
    const user = await getSessionUser(req);
    if (user && user.role === "admin") {
      return res.json({ success: true, data: currentSettings });
    }

    // Public / Unauthenticated callers: expose only safe public fields
    const safePublicSettings = {
      id: currentSettings.id,
      companyEmail: currentSettings.companyEmail,
      companyPhone: currentSettings.companyPhone,
      companyAddress: currentSettings.companyAddress,
      socialLinks: currentSettings.socialLinks,
      pageContent: currentSettings.pageContent,
      navigationConfig: currentSettings.navigationConfig,
      updatedAt: currentSettings.updatedAt,
    };

    return res.json({ success: true, data: safePublicSettings });
  } catch (error) {
    return res.status(500).json({ success: false, error: "Failed to fetch settings" });
  }
});

// PATCH /api/settings — Protected (Super Admin or granular CMS/HQ permission)
router.patch(
  "/",
  requirePermission([
    "settings",
    "hq-settings",
    "contact-page",
    "cta-management",
    "cost-estimator",
    "navigation",
    "image-showcase",
    "projects",
    "projects-hero",
    "blogs",
    "blogs-hero",
    "hero",
  ]),
  async (req: Request, res: Response) => {
    try {
      const caller = (req as any).user;
      const body = { ...(req.body || {}) };
      if (caller?.role !== "admin") {
        // Non-admins cannot mutate Cloudinary credentials or global secrets
        delete body.cloudinaryCloudName;
        delete body.cloudinaryUploadPreset;
      }
      const data = await findAll<Settings>("settings");
      
      let updated;
      if (data.length === 0) {
        updated = await insertOne<Settings>("settings", {
          id: "global",
          ...body,
        });
      } else {
        updated = await updateOne<Settings>("settings", data[0].id!, body);
      }
      
      return res.json({ success: true, data: updated });
    } catch (error) {
      return res.status(500).json({ success: false, error: "Failed to update settings" });
    }
  }
);

// GET /api/settings/backup-export — Real full-database JSON backup
router.get("/backup-export", requirePermission("backup"), async (req: Request, res: Response) => {
  try {
    const scope = typeof req.query.scope === "string" ? req.query.scope.toLowerCase() : "all";
    const include = (group: string) => scope === "all" || scope === group;

    const safeQuery = async <T>(fn: () => Promise<T[]>): Promise<T[]> => {
      try {
        return await fn();
      } catch {
        return [];
      }
    };

    const data: Record<string, any[]> = {};

    if (include("erm") || include("all")) {
      data.staffAndUsers = await safeQuery(() =>
        prisma.adminUser.findMany({
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            emergencyContact: true,
            homeAddress: true,
            dateOfBirth: true,
            employeeCode: true,
            designation: true,
            department: true,
            role: true,
            status: true,
            exitType: true,
            exitDate: true,
            exitReason: true,
            joiningDate: true,
            photoUrl: true,
            loginAlertEmailEnabled: true,
            lastLoginAt: true,
            permissions: true,
            createdAt: true,
          },
        })
      );
      data.ermSalaryProfiles = await safeQuery(() => prisma.ermSalaryProfile.findMany());
      data.ermPayrollSlips = await safeQuery(() => prisma.ermPayrollSlip.findMany());
      data.employeeDocuments = await safeQuery(() => prisma.employeeDocument.findMany());
    }

    if (include("worksphere") || include("all")) {
      data.workProjects = await safeQuery(() => prisma.workProject.findMany());
      data.workTasks = await safeQuery(() => prisma.workTask.findMany());
      data.workSubtasks = await safeQuery(() => prisma.workSubtask.findMany());
      data.workTaskComments = await safeQuery(() => prisma.workTaskComment.findMany());
      data.workRequirements = await safeQuery(() => prisma.workRequirement.findMany());
      data.workActivityLogs = await safeQuery(() => prisma.workActivityLog.findMany());
      data.workNotifications = await safeQuery(() => prisma.workNotification.findMany());
      data.dailyWorkReports = await safeQuery(() => prisma.dailyWorkReport.findMany());
      data.sopTemplates = await safeQuery(() => prisma.sopTemplate.findMany());
      data.sopSubmissions = await safeQuery(() => prisma.sopSubmission.findMany());
      data.fieldCheckIns = await safeQuery(() => prisma.fieldCheckIn.findMany());
      data.siteVisits = await safeQuery(() => prisma.siteVisit.findMany());
      data.officeEntries = await safeQuery(() => prisma.officeEntry.findMany());
      data.leaveRequests = await safeQuery(() => prisma.leaveRequest.findMany());
      data.workNotices = await safeQuery(() => prisma.workNotice.findMany());
    }

    if (include("crm") || include("all")) {
      data.crmLeads = await safeQuery(() => prisma.crmLead.findMany());
      data.crmFollowUps = await safeQuery(() => prisma.crmFollowUp.findMany());
      data.crmClients = await safeQuery(() => prisma.crmClient.findMany());
      data.crmQuotations = await safeQuery(() => prisma.crmQuotation.findMany());
      data.quoteRequests = await safeQuery(() => prisma.quoteRequest.findMany());
      data.contactMessages = await safeQuery(() => prisma.contactMessage.findMany());
      data.hbsLeads = await safeQuery(() => prisma.hbsLead.findMany());
      data.newsletterSubscribers = await safeQuery(() => prisma.newsletterSubscriber.findMany());
    }

    if (include("erp") || include("all")) {
      data.erpInventoryItems = await safeQuery(() => prisma.erpInventoryItem.findMany());
      data.erpStockMovements = await safeQuery(() => prisma.erpStockMovement.findMany());
      data.erpAssets = await safeQuery(() => prisma.erpAsset.findMany());
      data.erpExpenses = await safeQuery(() => prisma.erpExpense.findMany());
      data.erpInvoices = await safeQuery(() => prisma.erpInvoice.findMany());
      data.erpVendors = await safeQuery(() => prisma.erpVendor.findMany());
      data.erpPurchaseOrders = await safeQuery(() => prisma.erpPurchaseOrder.findMany());
    }

    if (include("cms") || include("all")) {
      data.settings = await safeQuery(() => prisma.settings.findMany());
      data.stats = await safeQuery(() => prisma.stats.findMany());
      data.heroSlides = await safeQuery(() => prisma.heroSlide.findMany());
      data.teamMembers = await safeQuery(() => prisma.teamMember.findMany());
      data.guarantees = await safeQuery(() => prisma.guarantee.findMany());
      data.testimonials = await safeQuery(() => prisma.testimonial.findMany());
      data.aboutPageContent = await safeQuery(() => prisma.aboutPageContent.findMany());
      data.projects = await safeQuery(() => prisma.project.findMany());
      data.services = await safeQuery(() => prisma.service.findMany());
      data.blogs = await safeQuery(() => prisma.blogPost.findMany());
      data.jobPostings = await safeQuery(() => prisma.jobPosting.findMany());
      data.jobApplications = await safeQuery(() => prisma.jobApplication.findMany());
      data.hbsContent = await safeQuery(() => prisma.hbsContent.findMany());
      data.hbsServices = await safeQuery(() => prisma.hbsService.findMany());
      data.hbsProjects = await safeQuery(() => prisma.hbsProject.findMany());
      data.hbsTestimonials = await safeQuery(() => prisma.hbsTestimonial.findMany());
      data.empanelmentContent = await safeQuery(() => prisma.empanelmentContent.findMany());
    }

    if (include("empanelment") || include("all")) {
      data.vendorCategories = await safeQuery(() => prisma.vendorCategory.findMany());
      data.vendorSubcategories = await safeQuery(() => prisma.vendorSubcategory.findMany());
      data.vendorApplications = await safeQuery(() => prisma.vendorApplication.findMany());
      data.vendorApplicationSubcategories = await safeQuery(() => prisma.vendorApplicationSubcategory.findMany());
      data.vendorAccounts = await safeQuery(() => prisma.vendorAccount.findMany());
      data.vendorActivityLogs = await safeQuery(() => prisma.vendorActivityLog.findMany());
      data.empanelmentTenders = await safeQuery(() => prisma.empanelmentTender.findMany());
      data.vendorBids = await safeQuery(() => prisma.vendorBid.findMany());
      data.siteGatePasses = await safeQuery(() => prisma.siteGatePass.findMany());
      data.vendorWorkOrders = await safeQuery(() => prisma.vendorWorkOrder.findMany());
      data.vendorInvoices = await safeQuery(() => prisma.vendorInvoice.findMany());
      data.empanelmentTickets = await safeQuery(() => prisma.empanelmentTicket.findMany());
      data.vendorNotifications = await safeQuery(() => prisma.vendorNotification.findMany());
    }

    if (include("automail") || include("all")) {
      data.automailContacts = await safeQuery(() => prisma.automailContact.findMany());
      data.automailCampaigns = await safeQuery(() => prisma.automailCampaign.findMany());
      data.automailSendLogs = await safeQuery(() => prisma.automailSendLog.findMany());
      data.automailDailyStats = await safeQuery(() => prisma.automailDailyStat.findMany());
      data.automailSettings = await safeQuery(() => prisma.automailSetting.findMany());
    }

    const recordCounts: Record<string, number> = {};
    let totalRecords = 0;
    for (const [k, arr] of Object.entries(data)) {
      recordCounts[k] = arr.length;
      totalRecords += arr.length;
    }

    const payload = {
      exportedBy: (req as any).user?.email || "admin",
      generatedAt: new Date().toISOString(),
      scope,
      totalRecords,
      recordCounts,
      data,
    };

    if (req.query.download === "1") {
      const dateStr = new Date().toISOString().split("T")[0];
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="hipro_holding_backup_${scope}_${dateStr}.json"`
      );
      return res.send(JSON.stringify(payload, null, 2));
    }

    return res.json({ success: true, ...payload });
  } catch (error) {
    console.error("Backup export error:", error);
    return res.status(500).json({ success: false, error: "Failed to generate live database backup" });
  }
});

export default router;
