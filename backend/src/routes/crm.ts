import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser } from "../lib/auth";

const router = Router();

const VALID_STAGES = new Set([
  "NEW",
  "CONTACTED",
  "MEETING_SITE_VISIT",
  "QUOTED",
  "NEGOTIATION",
  "WON",
  "LOST",
]);
const VALID_PRIORITIES = new Set(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const VALID_CHANNELS = new Set(["CALL", "MEETING", "WHATSAPP", "EMAIL", "SITE_VISIT", "NOTE"]);

async function crmAuthGuard(req: Request, res: Response, next: NextFunction) {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const isStaffPortal = portalHeader === "staff";
    const user = isStaffPortal
      ? await getStaffSessionUser(req, res)
      : await getSessionUser(req, res);

    if (!user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (isStaffPortal && user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Forbidden — Master Admin must use /admin/work/crm",
      });
    }
    (req as any).user = user;
    (req as any).workPortal = isStaffPortal ? "staff" : "admin";
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}

function isCrmManager(req: Request): boolean {
  if ((req as any).workPortal === "staff") return false;
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, "crm");
}

function canAccessCrm(req: Request): boolean {
  if (isCrmManager(req)) return true;
  const user = (req as any).user;
  return (
    hasPermission(user, "crm") ||
    hasPermission(user, "leads") ||
    hasPermission(user, "quotes") ||
    hasPermission(user, "contacts") ||
    hasPermission(user, "marketing-ops")
  );
}

const VALID_LEAD_TYPES = new Set([
  "B2C_HOMEOWNER",
  "B2B_CORPORATE",
  "BUILDER_DEVELOPER",
  "ARCHITECT_PMC",
  "CONTRACTOR",
  "DEALER_DISTRIBUTOR",
  "GOVT_PSU",
]);

function normalizeVentureKey(raw?: unknown): string {
  const v = String(raw || "").trim().toUpperCase();
  if (!v || v === "HOLDING") return "GENERAL";
  return v;
}

function normalizeOfficeKey(raw?: unknown): string {
  const o = String(raw || "").trim();
  if (!o || o === "bhilwara-hq" || o === "JAIPUR_HQ") return "hq-bhilwara";
  return o;
}

function parseOptionalDate(val: unknown): Date | null {
  if (!val) return null;
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

function computeGstSplit(gstTotal: number, placeOfSupplyState?: string) {
  const cleanGst = Number(gstTotal.toFixed(2));
  const st = String(placeOfSupplyState || "Rajasthan").trim().toLowerCase();
  const isIntraState = !st || st === "rajasthan" || st === "rj";
  if (isIntraState) {
    const half = Number((cleanGst / 2).toFixed(2));
    return {
      cgstTotal: half,
      sgstTotal: Number((cleanGst - half).toFixed(2)),
      igstTotal: 0,
    };
  }
  return { cgstTotal: 0, sgstTotal: 0, igstTotal: cleanGst };
}

function buildLeadCode() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `CRM-${ymd}-${rand}`;
}

router.use(crmAuthGuard);

router.get("/leads", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) {
      return res.status(403).json({ success: false, message: "CRM access requires CRM / Leads / Marketing permission" });
    }
    const user = (req as any).user;
    const manager = isCrmManager(req);
    const { ventureKey, officeKey, stage, source, leadType, assignedToId, followUpWindow, search } =
      req.query as Record<string, string>;

    const where: any = {};
    const andClauses: any[] = [];
    if (!manager) {
      andClauses.push({ OR: [{ assignedToId: user.id }, { createdById: user.id }] });
    }
    if (ventureKey && ventureKey !== "ALL") {
      if (ventureKey === "GENERAL") {
        andClauses.push({ ventureKey: { in: ["GENERAL", "HOLDING", "general"] } });
      } else {
        where.ventureKey = { equals: ventureKey, mode: "insensitive" };
      }
    }
    if (officeKey && officeKey !== "ALL") {
      if (officeKey === "hq-bhilwara") {
        andClauses.push({ officeKey: { in: ["hq-bhilwara", "bhilwara-hq", "JAIPUR_HQ"] } });
      } else {
        where.officeKey = officeKey;
      }
    }
    if (stage && stage !== "ALL") andClauses.push({ stage });
    if (source && source !== "ALL") where.source = source;
    if (leadType && leadType !== "ALL") where.leadType = leadType;
    if (manager && assignedToId && assignedToId !== "ALL") where.assignedToId = assignedToId;

    if (followUpWindow === "TODAY") {
      const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      const ymd = istNow.toISOString().slice(0, 10);
      where.nextFollowUpAt = { lte: new Date(`${ymd}T23:59:59.999+05:30`) };
      andClauses.push({ stage: { notIn: ["WON", "LOST"] } });
    } else if (followUpWindow === "OVERDUE") {
      where.nextFollowUpAt = { lt: new Date() };
      andClauses.push({ stage: { notIn: ["WON", "LOST"] } });
    }

    if (search && search.trim()) {
      const q = search.trim();
      andClauses.push({
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { companyName: { contains: q, mode: "insensitive" } },
          { gstin: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { leadCode: { contains: q, mode: "insensitive" } },
        ],
      });
    }
    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    const leads = await prisma.crmLead.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      take: 350,
      include: {
        assignedTo: { select: { id: true, name: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { followUps: true } },
      },
    });

    const todayEnd = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const summary = {
      total: leads.length,
      newCount: leads.filter((l) => l.stage === "NEW").length,
      wonCount: leads.filter((l) => l.stage === "WON").length,
      b2bCount: leads.filter((l) => l.leadType && l.leadType !== "B2C_HOMEOWNER").length,
      activePipelineValue: leads
        .filter((l) => l.stage !== "LOST")
        .reduce((sum, l) => sum + (Number(l.estimatedValue) || 0), 0),
      todayFollowUps: leads.filter(
        (l) =>
          l.nextFollowUpAt &&
          new Date(new Date(l.nextFollowUpAt).getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10) <= todayEnd &&
          l.stage !== "WON" &&
          l.stage !== "LOST"
      ).length,
    };

    return res.json({ success: true, leads, summary, isManager: manager });
  } catch (err) {
    console.error("CRM list leads error:", err);
    return res.status(500).json({ success: false, message: "Failed to load CRM leads" });
  }
});

router.post("/leads", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    const user = (req as any).user;
    const manager = isCrmManager(req);
    const {
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      leadType = "B2C_HOMEOWNER",
      name,
      phone = "",
      alternatePhone = "",
      email = "",
      companyName = "",
      designation = "",
      gstin = "",
      pan = "",
      billingAddress = "",
      siteAddress = "",
      city = "",
      state = "Rajasthan",
      source = "MANUAL",
      stage = "NEW",
      priority = "MEDIUM",
      probability = 25,
      estimatedValue = 0,
      expectedCloseDate,
      nextFollowUpAt,
      assignedToId,
      requirements = "",
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Lead name is required" });
    }

    const finalAssignee = manager ? (assignedToId ? String(assignedToId) : user.id) : user.id;
    const safeStage = VALID_STAGES.has(stage) ? stage : "NEW";
    const safePriority = VALID_PRIORITIES.has(priority) ? priority : "MEDIUM";
    const safeLeadType = VALID_LEAD_TYPES.has(leadType) ? leadType : companyName ? "B2B_CORPORATE" : "B2C_HOMEOWNER";

    const lead = await prisma.crmLead.create({
      data: {
        leadCode: buildLeadCode(),
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        leadType: safeLeadType,
        name: String(name).trim(),
        phone: String(phone || "").trim(),
        alternatePhone: String(alternatePhone || "").trim(),
        email: String(email || "").trim(),
        companyName: String(companyName || "").trim(),
        designation: String(designation || "").trim(),
        gstin: String(gstin || "").trim().toUpperCase(),
        pan: String(pan || "").trim().toUpperCase(),
        billingAddress: String(billingAddress || "").trim(),
        siteAddress: String(siteAddress || "").trim(),
        city: String(city || "").trim(),
        state: String(state || "Rajasthan").trim(),
        source: String(source || "MANUAL").trim(),
        stage: safeStage,
        priority: safePriority,
        probability: Math.max(0, Math.min(100, Number(probability) || 25)),
        estimatedValue: Math.max(0, Number(estimatedValue) || 0),
        expectedCloseDate: parseOptionalDate(expectedCloseDate),
        nextFollowUpAt: parseOptionalDate(nextFollowUpAt),
        assignedToId: finalAssignee,
        createdById: user.id,
        requirements: String(requirements || "").trim(),
      },
      include: {
        assignedTo: { select: { id: true, name: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { followUps: true } },
      },
    });

    if (finalAssignee && finalAssignee !== user.id) {
      await prisma.workNotification.create({
        data: {
          userId: finalAssignee,
          title: `New CRM Lead: ${lead.name}`,
          message: `Assigned ${lead.ventureKey} lead (${lead.leadCode}) — ${lead.companyName || lead.phone || "No contact"}.`,
          relatedEntityType: "CRM_LEAD",
          relatedEntityId: lead.id,
        },
      });
    }

    return res.status(201).json({ success: true, lead, message: `Lead created (${lead.leadCode})` });
  } catch (err) {
    console.error("CRM create lead error:", err);
    return res.status(500).json({ success: false, message: "Failed to create CRM lead" });
  }
});

// Register /leads/bulk BEFORE /leads/:id so Express never shadows bulk endpoints!
router.delete("/leads/bulk", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can bulk delete leads" });
    }
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: "No lead IDs provided" });
    }
    const result = await prisma.crmLead.deleteMany({ where: { id: { in: ids } } });
    return res.json({ success: true, deletedCount: result.count, message: `Deleted ${result.count} lead(s)` });
  } catch (err) {
    console.error("CRM bulk delete error:", err);
    return res.status(500).json({ success: false, message: "Failed to bulk delete leads" });
  }
});

router.patch("/leads/bulk", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can bulk update leads" });
    }
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String).filter(Boolean) : [];
    if (ids.length === 0) return res.status(400).json({ success: false, message: "No lead IDs provided" });
    const data: any = {};
    if (req.body?.stage && VALID_STAGES.has(req.body.stage)) data.stage = req.body.stage;
    if (req.body?.assignedToId !== undefined) data.assignedToId = req.body.assignedToId ? String(req.body.assignedToId) : null;
    if (Object.keys(data).length === 0) return res.status(400).json({ success: false, message: "Nothing to update" });
    const result = await prisma.crmLead.updateMany({ where: { id: { in: ids } }, data });
    return res.json({ success: true, updatedCount: result.count, message: `Updated ${result.count} lead(s)` });
  } catch (err) {
    console.error("CRM bulk update error:", err);
    return res.status(500).json({ success: false, message: "Failed to bulk update leads" });
  }
});

router.get("/leads/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) {
      return res.status(403).json({ success: false, message: "CRM access requires CRM / Leads / Marketing permission" });
    }
    const user = (req as any).user;
    const manager = isCrmManager(req);
    const id = String(req.params.id);
    const lead = await prisma.crmLead.findUnique({
      where: { id },
      include: {
        assignedTo: { select: { id: true, name: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { followUps: true } },
      },
    });
    if (!lead) {
      return res.status(404).json({ success: false, message: "CRM lead not found" });
    }
    if (!manager && lead.assignedToId !== user.id && lead.createdById !== user.id) {
      return res.status(403).json({ success: false, message: "You do not have access to this lead" });
    }
    return res.json({ success: true, lead });
  } catch (err) {
    console.error("CRM single lead error:", err);
    return res.status(500).json({ success: false, message: "Failed to load CRM lead" });
  }
});

router.patch("/leads/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    const user = (req as any).user;
    const manager = isCrmManager(req);
    const id = String(req.params.id);

    const existing = await prisma.crmLead.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Lead not found" });
    }
    if (!manager && existing.assignedToId !== user.id && existing.createdById !== user.id) {
      return res.status(403).json({ success: false, message: "You can only update your own assigned leads" });
    }

    const {
      name,
      phone,
      alternatePhone,
      email,
      companyName,
      designation,
      gstin,
      pan,
      billingAddress,
      siteAddress,
      city,
      state,
      source,
      leadType,
      stage,
      priority,
      probability,
      estimatedValue,
      expectedCloseDate,
      nextFollowUpAt,
      assignedToId,
      lostReason,
      requirements,
      ventureKey,
      officeKey,
    } = req.body || {};

    const data: any = {};
    if (typeof name === "string" && name.trim()) data.name = name.trim();
    if (typeof phone === "string") data.phone = phone.trim();
    if (typeof alternatePhone === "string") data.alternatePhone = alternatePhone.trim();
    if (typeof email === "string") data.email = email.trim();
    if (typeof companyName === "string") data.companyName = companyName.trim();
    if (typeof designation === "string") data.designation = designation.trim();
    if (typeof gstin === "string") data.gstin = gstin.trim().toUpperCase();
    if (typeof pan === "string") data.pan = pan.trim().toUpperCase();
    if (typeof billingAddress === "string") data.billingAddress = billingAddress.trim();
    if (typeof siteAddress === "string") data.siteAddress = siteAddress.trim();
    if (typeof city === "string") data.city = city.trim();
    if (typeof state === "string") data.state = state.trim();
    if (typeof source === "string" && source.trim()) data.source = source.trim();
    if (leadType && VALID_LEAD_TYPES.has(leadType)) data.leadType = leadType;
    if (stage && VALID_STAGES.has(stage)) data.stage = stage;
    if (priority && VALID_PRIORITIES.has(priority)) data.priority = priority;
    if (probability !== undefined) data.probability = Math.max(0, Math.min(100, Number(probability) || 0));
    if (estimatedValue !== undefined) data.estimatedValue = Math.max(0, Number(estimatedValue) || 0);
    if (expectedCloseDate !== undefined) data.expectedCloseDate = parseOptionalDate(expectedCloseDate);
    if (nextFollowUpAt !== undefined) data.nextFollowUpAt = parseOptionalDate(nextFollowUpAt);
    if (typeof lostReason === "string") data.lostReason = lostReason.trim();
    if (typeof requirements === "string") data.requirements = requirements.trim();
    if (typeof ventureKey === "string" && ventureKey.trim()) data.ventureKey = normalizeVentureKey(ventureKey);
    if (typeof officeKey === "string" && officeKey.trim()) data.officeKey = normalizeOfficeKey(officeKey);
    if (manager && assignedToId !== undefined) data.assignedToId = assignedToId ? String(assignedToId) : null;

    const updated = await prisma.crmLead.update({
      where: { id },
      data,
      include: {
        assignedTo: { select: { id: true, name: true, department: true } },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { followUps: true } },
      },
    });

    return res.json({ success: true, lead: updated, message: `Lead updated (${updated.stage})` });
  } catch (err) {
    console.error("CRM update lead error:", err);
    return res.status(500).json({ success: false, message: "Failed to update lead" });
  }
});

router.delete("/leads/:id", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can delete leads" });
    }
    const id = String(req.params.id);
    await prisma.crmLead.delete({ where: { id } });
    return res.json({ success: true, message: "Lead deleted" });
  } catch (err) {
    console.error("CRM delete lead error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete lead" });
  }
});

router.get("/leads/:id/followups", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const id = String(req.params.id);
    if (!isCrmManager(req)) {
      const lead = await prisma.crmLead.findUnique({
        where: { id },
        select: { assignedToId: true, createdById: true },
      });
      if (!lead || (lead.assignedToId !== user.id && lead.createdById !== user.id)) {
        return res.status(403).json({ success: false, message: "Forbidden: Lead not assigned to you" });
      }
    }
    const followUps = await prisma.crmFollowUp.findMany({
      where: { leadId: id },
      orderBy: { createdAt: "desc" },
      include: { author: { select: { id: true, name: true, designation: true } } },
    });
    return res.json({ success: true, followUps });
  } catch (err) {
    console.error("CRM followups error:", err);
    return res.status(500).json({ success: false, message: "Failed to load follow-ups" });
  }
});

router.post("/leads/:id/followups", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const { channel = "CALL", summary, nextFollowUpAt } = req.body || {};

    if (!summary || !String(summary).trim()) {
      return res.status(400).json({ success: false, message: "Follow-up summary is required" });
    }
    if (!isCrmManager(req)) {
      const lead = await prisma.crmLead.findUnique({
        where: { id },
        select: { assignedToId: true, createdById: true },
      });
      if (!lead || (lead.assignedToId !== user.id && lead.createdById !== user.id)) {
        return res.status(403).json({ success: false, message: "Forbidden: Lead not assigned to you" });
      }
    }

    const followUp = await prisma.crmFollowUp.create({
      data: {
        leadId: id,
        authorId: user.id,
        channel: VALID_CHANNELS.has(channel) ? channel : "NOTE",
        summary: String(summary).trim(),
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null,
      },
      include: { author: { select: { id: true, name: true, designation: true } } },
    });

    if (nextFollowUpAt !== undefined) {
      await prisma.crmLead.update({
        where: { id },
        data: { nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null },
      });
    }

    return res.status(201).json({ success: true, followUp });
  } catch (err) {
    console.error("CRM add followup error:", err);
    return res.status(500).json({ success: false, message: "Failed to log follow-up" });
  }
});

router.post("/import-sources", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can import website & walk-in leads" });
    }
    const user = (req as any).user;

    const [quotes, contacts, hbsLeads, walkIns] = await Promise.all([
      prisma.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 250 }),
      prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 250 }),
      prisma.hbsLead.findMany({ orderBy: { createdAt: "desc" }, take: 250 }),
      prisma.officeEntry.findMany({
        where: { entryType: { in: ["WALK_IN_LEAD", "CLIENT_MEETING"] } },
        orderBy: { checkInAt: "desc" },
        take: 250,
      }),
    ]);

    const candidates: Array<{
      sourceRefId: string;
      ventureKey: string;
      officeKey: string;
      leadType: string;
      name: string;
      phone: string;
      email: string;
      companyName: string;
      city: string;
      source: string;
      stage: string;
      assignedToId: string;
      requirements: string;
    }> = [
      ...quotes.map((q) => ({
        sourceRefId: `QUOTE:${q.id}`,
        ventureKey: "HIPRO",
        officeKey: "hq-bhilwara",
        leadType: "B2B_CORPORATE",
        name: q.name,
        phone: q.phone,
        email: q.email,
        companyName: "",
        city: q.location && q.location !== "Not provided" ? q.location : "",
        source: "QUOTE_REQUEST",
        stage: "NEW",
        assignedToId: user.id,
        requirements: `[${q.projectType}${q.budget ? ` · ${q.budget}` : ""}] ${q.description}`.trim(),
      })),
      ...contacts.map((c) => ({
        sourceRefId: `CONTACT:${c.id}`,
        ventureKey: "HIPRO",
        officeKey: "hq-bhilwara",
        leadType: "B2C_HOMEOWNER",
        name: c.name,
        phone: c.phone || "",
        email: c.email,
        companyName: "",
        city: "",
        source: "CONTACT_FORM",
        stage: "NEW",
        assignedToId: user.id,
        requirements: `[${c.service || "General Inquiry"}] ${c.message}`.trim(),
      })),
      ...hbsLeads.map((h) => ({
        sourceRefId: `HBS:${h.id}`,
        ventureKey: "HBS",
        officeKey: "hq-bhilwara",
        leadType: "B2C_HOMEOWNER",
        name: h.name,
        phone: h.phone,
        email: h.email || "",
        companyName: "",
        city: "",
        source: "HBS_LEAD",
        stage:
          h.status === "CONVERTED"
            ? "WON"
            : h.status === "LOST" || h.status === "SPAM"
            ? "LOST"
            : h.status === "QUOTED"
            ? "QUOTED"
            : h.status === "CONTACTED"
            ? "CONTACTED"
            : "NEW",
        assignedToId: user.id,
        requirements: `[${h.selectedService || "HBS Service"}] ${h.message || ""}`.trim(),
      })),
      ...walkIns.map((w) => ({
        sourceRefId: `OFFICE:${w.id}`,
        ventureKey: normalizeVentureKey(w.ventureKey),
        officeKey: normalizeOfficeKey(w.officeKey),
        leadType: w.companyName ? "B2B_CORPORATE" : "B2C_HOMEOWNER",
        name: w.visitorName,
        phone: w.phone || "",
        email: w.email || "",
        companyName: w.companyName || "",
        city: "",
        source: "IN_OFFICE",
        stage: "NEW",
        assignedToId: w.whomToMeetId || user.id,
        requirements: [w.purpose, w.notes].filter(Boolean).join(" — ") || "Walk-In Office Inquiry",
      })),
    ];

    const existingRefs = new Set(
      (
        await prisma.crmLead.findMany({
          where: { sourceRefId: { in: candidates.map((c) => c.sourceRefId) } },
          select: { sourceRefId: true },
        })
      ).map((r) => r.sourceRefId)
    );

    const toCreate = candidates.filter((c) => !existingRefs.has(c.sourceRefId));
    let importedCount = 0;

    for (const item of toCreate) {
      await prisma.crmLead.create({
        data: {
          leadCode: buildLeadCode(),
          ventureKey: item.ventureKey,
          officeKey: item.officeKey,
          leadType: item.leadType,
          name: item.name,
          phone: item.phone,
          email: item.email,
          companyName: item.companyName,
          city: item.city,
          source: item.source,
          sourceRefId: item.sourceRefId,
          stage: item.stage,
          priority: "MEDIUM",
          createdById: user.id,
          assignedToId: item.assignedToId,
          requirements: item.requirements,
        },
      });
      importedCount += 1;
    }

    return res.json({
      success: true,
      importedCount,
      message:
        importedCount > 0
          ? `Imported ${importedCount} new Website & Walk-In leads into CRM!`
          : "All recent Website & Walk-In leads are already synced.",
    });
  } catch (err) {
    console.error("CRM import error:", err);
    return res.status(500).json({ success: false, message: "Failed to import leads" });
  }
});

// =========================================================================
// BULK DELETE JUNK LEADS & CSV LEAD IMPORT
// =========================================================================

// Duplicate /leads/bulk routes removed here (moved above /leads/:id)

router.post("/leads/import-csv", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can import CSV leads" });
    }
    const user = (req as any).user;
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "No rows found in CSV" });
    }

    let importedCount = 0;
    for (const raw of rows.slice(0, 300)) {
      const name = String(raw?.name || "").trim();
      if (!name) continue;
      await prisma.crmLead.create({
        data: {
          leadCode: buildLeadCode(),
          ventureKey: String(raw?.ventureKey || "HOLDING").trim().toUpperCase(),
          officeKey: String(raw?.officeKey || "bhilwara-hq").trim(),
          name,
          phone: String(raw?.phone || "").trim(),
          email: String(raw?.email || "").trim(),
          companyName: String(raw?.companyName || "").trim(),
          city: String(raw?.city || "").trim(),
          source: "CSV_IMPORT",
          stage: "NEW",
          priority: "MEDIUM",
          estimatedValue: Number(raw?.estimatedValue) || 0,
          requirements: String(raw?.requirements || "").trim(),
          assignedToId: user.id,
          createdById: user.id,
        },
      });
      importedCount += 1;
    }

    return res.json({ success: true, importedCount, message: `Imported ${importedCount} leads from CSV!` });
  } catch (err) {
    console.error("CRM CSV import error:", err);
    return res.status(500).json({ success: false, message: "Failed to import CSV leads" });
  }
});

// =========================================================================
// 1-CLICK: MARK WON -> CREATE CLIENT & WORKSPHERE PROJECT + STARTER TASKS
// =========================================================================

router.post("/leads/:id/convert", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) {
      return res.status(403).json({ success: false, message: "Only Admin/CRM Manager can convert leads to projects" });
    }
    const user = (req as any).user;
    const id = String(req.params.id);
    const lead = await prisma.crmLead.findUnique({ where: { id } });
    if (!lead) {
      return res.status(404).json({ success: false, message: "Lead not found" });
    }
    if (lead.convertedProjectId) {
      return res.json({
        success: true,
        alreadyConverted: true,
        projectId: lead.convertedProjectId,
        message: "Lead already converted to a WorkSphere Project.",
      });
    }

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const clientCode = `CLT-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let assigneeId = user.id;
    if (lead.assignedToId) {
      const assignedUser = await prisma.adminUser.findUnique({
        where: { id: lead.assignedToId },
        select: { id: true, status: true },
      });
      if (assignedUser && assignedUser.status === "ACTIVE") {
        assigneeId = assignedUser.id;
      }
    }
    const rawVenture = String(lead.ventureKey || "HOLDING").trim().toUpperCase();
    const portalSlug = rawVenture === "HOLDING" ? "general" : rawVenture.toLowerCase();
    const projectDeadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const taskDeadline1 = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const taskDeadline2 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const { client, project } = await prisma.$transaction(async (tx) => {
      const createdClient = await tx.crmClient.create({
        data: {
          clientCode,
          ventureKey: lead.ventureKey || "HOLDING",
          officeKey: lead.officeKey || "bhilwara-hq",
          name: lead.name,
          companyName: lead.companyName,
          phone: lead.phone,
          email: lead.email,
          city: lead.city,
          notes: lead.requirements,
        },
      });

      const createdProject = await tx.workProject.create({
        data: {
          title: `${lead.companyName || lead.name} (${lead.ventureKey || "HOLDING"})`,
          description: `Converted from CRM Lead ${lead.leadCode}.\nClient: ${lead.name} (${lead.phone || lead.email || "-"})\nScope: ${lead.requirements || "Standard execution"}`,
          portal: portalSlug,
          status: "ACTIVE",
          deadline: projectDeadline,
          managerId: assigneeId,
          createdById: user.id,
        },
      });

      await tx.workTask.createMany({
        data: [
          {
            title: `Kickoff & Client Onboarding: ${lead.name}`,
            description: `Contact ${lead.name} (${lead.phone || lead.email || ""}) and confirm project kickoff requirements.`,
            projectId: createdProject.id,
            assignedToId: assigneeId,
            createdById: user.id,
            ventureKey: portalSlug,
            priority: "HIGH",
            status: "PENDING",
            deadline: taskDeadline1,
          },
          {
            title: `Execution Plan & Site/Resource Setup`,
            description: `Prepare execution schedule and assign team resources for ${createdProject.title}.`,
            projectId: createdProject.id,
            assignedToId: assigneeId,
            createdById: user.id,
            ventureKey: portalSlug,
            priority: "MEDIUM",
            status: "PENDING",
            deadline: taskDeadline2,
          },
        ],
      });

      await tx.crmQuotation.updateMany({
        where: { leadId: lead.id, clientId: null },
        data: { clientId: createdClient.id },
      });

      await tx.crmLead.update({
        where: { id: lead.id },
        data: { stage: "WON", convertedProjectId: createdProject.id },
      });

      return { client: createdClient, project: createdProject };
    });

    return res.status(201).json({
      success: true,
      client,
      project,
      message: `Deal WON! Client (${client.clientCode}) & WorkSphere Project created.`,
    });
  } catch (err) {
    console.error("CRM convert lead error:", err);
    return res.status(500).json({ success: false, message: "Failed to convert lead to project" });
  }
});

// =========================================================================
// CLIENTS MASTER
// =========================================================================

router.get("/clients", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const { ventureKey, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { clientCode: { contains: q, mode: "insensitive" } },
      ];
    }
    const clients = await prisma.crmClient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
    });
    return res.json({ success: true, clients, isManager: isCrmManager(req) });
  } catch (err) {
    console.error("CRM list clients error:", err);
    return res.status(500).json({ success: false, message: "Failed to load clients" });
  }
});

router.post("/clients", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const {
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      clientType = "B2B",
      name,
      companyName = "",
      designation = "",
      phone = "",
      alternatePhone = "",
      email = "",
      gstin = "",
      pan = "",
      address = "",
      city = "",
      state = "Rajasthan",
      creditTerms = "",
      notes = "",
    } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ success: false, message: "Client name is required" });

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const clientCode = `CLT-${ymd}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const client = await prisma.crmClient.create({
      data: {
        clientCode,
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        clientType: String(clientType || "B2B").trim(),
        name: String(name).trim(),
        companyName: String(companyName || "").trim(),
        designation: String(designation || "").trim(),
        phone: String(phone || "").trim(),
        alternatePhone: String(alternatePhone || "").trim(),
        email: String(email || "").trim(),
        gstin: String(gstin || "").trim().toUpperCase(),
        pan: String(pan || "").trim().toUpperCase(),
        address: String(address || "").trim(),
        city: String(city || "").trim(),
        state: String(state || "Rajasthan").trim(),
        creditTerms: String(creditTerms || "").trim(),
        notes: String(notes || "").trim(),
      },
    });
    return res.status(201).json({ success: true, client, message: `Client added (${client.clientCode})` });
  } catch (err) {
    console.error("CRM create client error:", err);
    return res.status(500).json({ success: false, message: "Failed to create client" });
  }
});

router.patch("/clients/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const id = String(req.params.id);
    const existing = await prisma.crmClient.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Client not found" });
    const b = req.body || {};
    const data: any = {};
    if (typeof b.name === "string" && b.name.trim()) data.name = b.name.trim();
    if (typeof b.companyName === "string") data.companyName = b.companyName.trim();
    if (typeof b.designation === "string") data.designation = b.designation.trim();
    if (typeof b.clientType === "string") data.clientType = b.clientType.trim();
    if (typeof b.phone === "string") data.phone = b.phone.trim();
    if (typeof b.alternatePhone === "string") data.alternatePhone = b.alternatePhone.trim();
    if (typeof b.email === "string") data.email = b.email.trim();
    if (typeof b.gstin === "string") data.gstin = b.gstin.trim().toUpperCase();
    if (typeof b.pan === "string") data.pan = b.pan.trim().toUpperCase();
    if (typeof b.address === "string") data.address = b.address.trim();
    if (typeof b.city === "string") data.city = b.city.trim();
    if (typeof b.state === "string") data.state = b.state.trim();
    if (typeof b.creditTerms === "string") data.creditTerms = b.creditTerms.trim();
    if (typeof b.notes === "string") data.notes = b.notes.trim();
    if (typeof b.ventureKey === "string") data.ventureKey = normalizeVentureKey(b.ventureKey);
    if (typeof b.officeKey === "string") data.officeKey = normalizeOfficeKey(b.officeKey);
    const updated = await prisma.crmClient.update({ where: { id }, data });
    return res.json({ success: true, client: updated, message: "Client updated!" });
  } catch (err) {
    console.error("CRM update client error:", err);
    return res.status(500).json({ success: false, message: "Failed to update client" });
  }
});

router.delete("/clients/:id", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) return res.status(403).json({ success: false, message: "Admin/CRM Manager only" });
    await prisma.crmClient.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Client deleted" });
  } catch (err) {
    console.error("CRM delete client error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete client" });
  }
});

// =========================================================================
// QUOTATIONS & BOQ PROPOSALS
// =========================================================================

router.get("/quotations", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const manager = isCrmManager(req);
    const { ventureKey, status, search } = req.query as Record<string, string>;
    const where: any = {};
    if (!manager) where.createdById = user.id;
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (status && status !== "ALL") where.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { quoteNumber: { contains: q, mode: "insensitive" } },
        { clientName: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
      ];
    }
    const quotations = await prisma.crmQuotation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { createdBy: { select: { id: true, name: true } } },
    });
    return res.json({ success: true, quotations, isManager: manager });
  } catch (err) {
    console.error("CRM list quotations error:", err);
    return res.status(500).json({ success: false, message: "Failed to load quotations" });
  }
});

router.post("/quotations", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const {
      ventureKey = "HOLDING",
      officeKey = "bhilwara-hq",
      leadId,
      clientId,
      clientName,
      companyName = "",
      phone = "",
      email = "",
      subject,
      items = [],
      validUntil,
      terms = "",
    } = req.body || {};

    if (!clientName || !String(clientName).trim() || !subject || !String(subject).trim()) {
      return res.status(400).json({ success: false, message: "Client name and quotation subject are required" });
    }

    const cleanItems = (Array.isArray(items) ? items : []).map((it: any) => {
      const qty = Math.max(0.01, Number(it.qty) || 0);
      const rate = Math.max(0, Number(it.rate) || 0);
      const gstPercent = Math.max(0, Math.min(28, Number(it.gstPercent) || 0));
      const base = qty * rate;
      const gstAmt = (base * gstPercent) / 100;
      return {
        title: String(it.title || "Item").trim(),
        hsnCode: String(it.hsnCode || "").trim(),
        qty,
        unit: String(it.unit || "Nos").trim(),
        rate,
        gstPercent,
        amount: Number((base + gstAmt).toFixed(2)),
      };
    });

    const subtotal = cleanItems.reduce((s, it) => s + it.qty * it.rate, 0);
    const discountAmount = Math.max(0, Math.min(Number(req.body?.discountAmount) || 0, subtotal));
    const taxableRatio = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 0;
    const rawGstTotal = cleanItems.reduce((s, it) => s + (it.qty * it.rate * taxableRatio * it.gstPercent) / 100, 0);
    const placeOfSupplyState = String(req.body?.placeOfSupplyState || "Rajasthan").trim();
    const { cgstTotal, sgstTotal, igstTotal } = computeGstSplit(rawGstTotal, placeOfSupplyState);
    const grandTotal = Math.max(0, subtotal - discountAmount + rawGstTotal);

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const quoteNumber = `QT-${ymd}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const quotation = await prisma.crmQuotation.create({
      data: {
        quoteNumber,
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        leadId: leadId ? String(leadId) : null,
        clientId: clientId ? String(clientId) : null,
        clientName: String(clientName).trim(),
        companyName: String(companyName || "").trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim(),
        gstin: String(req.body?.gstin || "").trim().toUpperCase(),
        billingAddress: String(req.body?.billingAddress || "").trim(),
        siteAddress: String(req.body?.siteAddress || "").trim(),
        placeOfSupplyState,
        subject: String(subject).trim(),
        itemsJson: JSON.stringify(cleanItems),
        discountAmount: Number(discountAmount.toFixed(2)),
        subtotal: Number(subtotal.toFixed(2)),
        cgstTotal,
        sgstTotal,
        igstTotal,
        gstTotal: Number(rawGstTotal.toFixed(2)),
        grandTotal: Number(grandTotal.toFixed(2)),
        status: "DRAFT",
        validUntil: parseOptionalDate(validUntil),
        terms: String(terms || "").trim(),
        createdById: user.id,
      },
    });

    if (leadId) {
      await prisma.crmLead.update({
        where: { id: String(leadId) },
        data: { stage: "QUOTED", estimatedValue: Number(grandTotal.toFixed(2)) },
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, quotation, message: `Quotation ${quoteNumber} created!` });
  } catch (err) {
    console.error("CRM create quotation error:", err);
    return res.status(500).json({ success: false, message: "Failed to create quotation" });
  }
});

router.patch("/quotations/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessCrm(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const existing = await prisma.crmQuotation.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Quotation not found" });
    }
    if (!isCrmManager(req) && existing.createdById !== user.id) {
      return res.status(403).json({ success: false, message: "Forbidden: You can only update your own quotations" });
    }

    const b = req.body || {};
    const data: any = {};
    if (b.status !== undefined) {
      if (!["DRAFT", "SENT", "APPROVED", "REJECTED"].includes(b.status)) {
        return res.status(400).json({ success: false, message: "Invalid status" });
      }
      data.status = b.status;
    }
    if (typeof b.clientName === "string" && b.clientName.trim()) data.clientName = b.clientName.trim();
    if (typeof b.companyName === "string") data.companyName = b.companyName.trim();
    if (typeof b.phone === "string") data.phone = b.phone.trim();
    if (typeof b.email === "string") data.email = b.email.trim();
    if (typeof b.gstin === "string") data.gstin = b.gstin.trim().toUpperCase();
    if (typeof b.billingAddress === "string") data.billingAddress = b.billingAddress.trim();
    if (typeof b.siteAddress === "string") data.siteAddress = b.siteAddress.trim();
    if (typeof b.placeOfSupplyState === "string") data.placeOfSupplyState = b.placeOfSupplyState.trim();
    if (typeof b.subject === "string" && b.subject.trim()) data.subject = b.subject.trim();
    if (typeof b.terms === "string") data.terms = b.terms.trim();
    if (b.validUntil !== undefined) data.validUntil = parseOptionalDate(b.validUntil);
    if (Array.isArray(b.items) && b.items.length > 0) {
      const cleanItems = b.items.map((it: any) => {
        const qty = Math.max(0.01, Number(it.qty) || 1);
        const rate = Math.max(0, Number(it.rate) || 0);
        const gstPercent = Math.max(0, Math.min(28, Number(it.gstPercent) || 0));
        const base = qty * rate;
        return {
          title: String(it.title || "Item").trim(),
          hsnCode: String(it.hsnCode || "").trim(),
          qty,
          unit: String(it.unit || "Nos").trim(),
          rate,
          gstPercent,
          amount: Number((base + (base * gstPercent) / 100).toFixed(2)),
        };
      });
      const subtotal = cleanItems.reduce((s: number, it: { qty: number; rate: number }) => s + it.qty * it.rate, 0);
      const rawDiscount = b.discountAmount !== undefined ? Math.max(0, Number(b.discountAmount) || 0) : existing.discountAmount;
      const discountAmount = Math.min(rawDiscount, subtotal);
      const taxableRatio = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 0;
      const gstTotal = cleanItems.reduce((s: number, it: { qty: number; rate: number; gstPercent: number }) => s + (it.qty * it.rate * taxableRatio * it.gstPercent) / 100, 0);
      const { cgstTotal, sgstTotal, igstTotal } = computeGstSplit(gstTotal, data.placeOfSupplyState || existing.placeOfSupplyState);
      data.itemsJson = JSON.stringify(cleanItems);
      data.subtotal = Number(subtotal.toFixed(2));
      data.discountAmount = Number(discountAmount.toFixed(2));
      data.cgstTotal = cgstTotal;
      data.sgstTotal = sgstTotal;
      data.igstTotal = igstTotal;
      data.gstTotal = Number(gstTotal.toFixed(2));
      data.grandTotal = Number(Math.max(0, subtotal - discountAmount + gstTotal).toFixed(2));
      data.revisionNo = (existing.revisionNo || 1) + 1;
    }

    const updated = await prisma.crmQuotation.update({ where: { id }, data });

    // Two-way sync: Approved quotation marks linked lead as WON
    if (updated.status === "APPROVED" && updated.leadId) {
      await prisma.crmLead.update({
        where: { id: updated.leadId },
        data: { stage: "WON", estimatedValue: updated.grandTotal, probability: 100 },
      }).catch(() => {});
    }

    return res.json({ success: true, quotation: updated });
  } catch (err) {
    console.error("CRM update quotation error:", err);
    return res.status(500).json({ success: false, message: "Failed to update quotation" });
  }
});

router.delete("/quotations/:id", async (req: Request, res: Response) => {
  try {
    if (!isCrmManager(req)) return res.status(403).json({ success: false, message: "Admin/CRM Manager only" });
    await prisma.crmQuotation.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Quotation deleted" });
  } catch (err) {
    console.error("CRM delete quotation error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete quotation" });
  }
});

export default router;
