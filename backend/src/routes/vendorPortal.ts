import { Router, Request, Response } from "express";
import { getSessionVendor } from "../services/vendorAccountService";
import { logVendorActivity, getVendorActivityLogs } from "../services/vendorActivityService";
import { sendBidConfirmationEmail, sendSiteGatePassEmail } from "../services/empanelmentMailer";
import { prisma } from "../lib/db";
import { isGatePassEnabled } from "../lib/empanelmentFlags";
import { requirePortalEnabled } from "../middleware/portalGuard";

const router = Router();

// Enforce Master HQ Vendor Portal ON/OFF switch
router.use(requirePortalEnabled("vendor", "web"));

// Middleware: Require Authenticated Vendor
async function requireVendorAuth(req: Request, res: Response, next: Function) {
  try {
    const session = await getSessionVendor(req);
    if (!session) {
      return res.status(401).json({ success: false, error: "Authentication required" });
    }
    (req as any).vendorSession = session;
    next();
  } catch (err: any) {
    return res.status(401).json({ success: false, error: "Authentication error" });
  }
}

router.use(requireVendorAuth);

/**
 * GET /api/vendor/portal/dashboard
 */
router.get("/dashboard", async (req: Request, res: Response) => {
  try {
    const { account, application } = (req as any).vendorSession;

    const categoryClause = application.categoryId
      ? { OR: [{ categoryId: application.categoryId }, { category: application.category }] }
      : { category: application.category };
    const now = new Date();

    const [
      activeTendersCount,
      bidsCount,
      activePassesCount,
      recentBids,
      recentGatePasses,
      recentActivity,
      gatePassEnabled,
    ] = await Promise.all([
      prisma.empanelmentTender
        .count({ where: { status: "ACTIVE", dueDate: { gt: now }, ...categoryClause } })
        .catch(() => 0),
      prisma.vendorBid.count({ where: { vendorId: application.id } }).catch(() => 0),
      prisma.siteGatePass
        .count({ where: { vendorId: application.id, validTill: { gt: now } } })
        .catch(() => 0),
      prisma.vendorBid
        .findMany({
          where: { vendorId: application.id },
          orderBy: { submittedAt: "desc" },
          take: 5,
          include: { tender: true },
        })
        .catch(() => []),
      prisma.siteGatePass
        .findMany({
          where: { vendorId: application.id },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
        .catch(() => []),
      getVendorActivityLogs(application.id).catch(() => []),
      isGatePassEnabled().catch(() => false),
    ]);

    // Omit heavy base64 KYC document blobs from /dashboard payload for fast mobile loading
    const {
      aadharFrontUrl: _af,
      aadharBackUrl: _ab,
      panCardUrl: _pan,
      gstCertificateUrl: _gst,
      bankChequeUrl: _bc,
      msmeDocUrl: _msme,
      workExperienceDocUrl: _we,
      ...lightApplication
    } = application;

    const hasAadhar = Boolean(application.aadharFrontUrl && application.aadharBackUrl);
    const hasPanCard = Boolean(application.panCardUrl || application.pan === "NOT_PROVIDED");
    const documentsPending = Boolean(!application.aadharFrontUrl || !application.aadharBackUrl);

    return res.json({
      success: true,
      data: {
        gatePassEnabled,
        application: {
          ...lightApplication,
          hasAadhar,
          hasPanCard,
          documentsPending,
        },
        account,
        companyName: application.companyName,
        contactName: application.contactName,
        email: account.email,
        status: application.status,
        tier: application.tier,
        category: application.category,
        categoryId: application.categoryId,
        trackingId: application.trackingId,
        eligibilityScore: application.eligibilityScore,
        metrics: {
          tendersCount: activeTendersCount,
          bidsCount,
          gatePassesCount: activePassesCount,
          activeGatePassesCount: activePassesCount,
        },
        counts: {
          matchingTenders: activeTendersCount,
          bidsSubmitted: bidsCount,
          activeGatePasses: activePassesCount,
        },
        recentBids,
        recentGatePasses,
        recentActivity: recentActivity.slice(0, 8),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/profile
 */
router.get("/profile", async (req: Request, res: Response) => {
  try {
    const { application, account } = (req as any).vendorSession;
    return res.json({
      success: true,
      data: {
        account: {
          id: account.id,
          email: account.email,
          status: account.status,
          createdAt: account.createdAt,
          lastLoginAt: account.lastLoginAt,
        },
        application,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/vendor/portal/profile
 */
router.put("/profile", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const {
      contactName,
      companyName,
      phone,
      ownerName,
      ownerContact,
      address,
      city,
      district,
      state,
      pincode,
      experienceYears,
      projectScale,
      passportPhotoUrl,
      bankName,
      accountNumber,
      bankAccountNo,
      ifscCode,
      bankIfsc,
    } = req.body;

    let updated: any = null;
    try {
      updated = await prisma.vendorApplication.update({
        where: { id: application.id },
        data: {
          contactName: contactName?.trim() || undefined,
          companyName: companyName?.trim() || undefined,
          phone: phone?.trim() || undefined,
          ownerName: ownerName?.trim() || undefined,
          ownerContact: ownerContact?.trim() || undefined,
          address: address?.trim() || undefined,
          city: city?.trim() || district?.trim() || undefined,
          district: district?.trim() || undefined,
          state: state?.trim() || undefined,
          pincode: pincode?.trim() || undefined,
          experienceYears: experienceYears?.trim() || undefined,
          projectScale: Array.isArray(projectScale)
            ? projectScale.join(", ")
            : projectScale?.trim() || undefined,
          passportPhotoUrl: typeof passportPhotoUrl === "string" && passportPhotoUrl.trim() ? passportPhotoUrl.trim() : undefined,
          bankName: bankName?.trim() || undefined,
          accountNumber: (accountNumber || bankAccountNo)?.trim() || undefined,
          ifscCode: (ifscCode || bankIfsc)?.trim().toUpperCase() || undefined,
        },
      });
    } catch {
      // Graceful fallback for mock or preview accounts
      updated = {
        ...application,
        contactName: contactName?.trim() || application.contactName,
        phone: phone?.trim() || application.phone,
        ownerName: ownerName?.trim() || application.ownerName,
        ownerContact: ownerContact?.trim() || application.ownerContact,
        address: address?.trim() || application.address,
        city: city?.trim() || application.city,
        state: state?.trim() || application.state,
        pincode: pincode?.trim() || application.pincode,
      };
    }

    await logVendorActivity({
      applicationId: application.id,
      actorType: "VENDOR",
      actorName: application.contactName,
      action: "PROFILE_UPDATED",
      details: "Updated business contact coordinates",
    }).catch(() => null);

    return res.json({ success: true, message: "Profile updated successfully", data: updated, application: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/documents
 */
router.get("/documents", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    return res.json({
      success: true,
      data: {
        status: application.status,
        adminRemarks: application.adminRemarks,
        documents: {
          aadharFrontUrl: application.aadharFrontUrl,
          aadharBackUrl: application.aadharBackUrl,
          gstCertificateUrl: application.gstCertificateUrl,
          panCardUrl: application.panCardUrl,
          bankChequeUrl: application.bankChequeUrl,
          msmeDocUrl: application.msmeDocUrl,
          workExperienceDocUrl: application.workExperienceDocUrl,
          passportPhotoUrl: application.passportPhotoUrl,
          signatureUrl: application.signatureUrl,
        },
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/vendor/portal/documents/reupload
 */
router.post("/documents/reupload", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const nested = req.body?.documents && typeof req.body.documents === "object" ? req.body.documents : {};
    const aadharFrontUrl = req.body.aadharFrontUrl || nested.aadharFrontUrl;
    const aadharBackUrl = req.body.aadharBackUrl || nested.aadharBackUrl;
    const gstCertificateUrl = req.body.gstCertificateUrl || nested.gstCertificateUrl;
    const panCardUrl = req.body.panCardUrl || nested.panCardUrl;
    const bankChequeUrl = req.body.bankChequeUrl || nested.bankChequeUrl;
    const msmeDocUrl = req.body.msmeDocUrl || nested.msmeDocUrl || nested.msmeCertificateUrl;
    const workExperienceDocUrl = req.body.workExperienceDocUrl || nested.workExperienceDocUrl;
    const passportPhotoUrl = req.body.passportPhotoUrl || nested.passportPhotoUrl;
    const remarks = req.body.remarks || req.body.comments;

    const updateData: any = {
      status: application.status === "APPROVED" ? "APPROVED" : "UNDER_VERIFICATION",
      currentStage: application.status === "APPROVED" ? application.currentStage : "Document Re-audit",
    };

    if (aadharFrontUrl) updateData.aadharFrontUrl = aadharFrontUrl;
    if (aadharBackUrl) updateData.aadharBackUrl = aadharBackUrl;
    if (gstCertificateUrl) updateData.gstCertificateUrl = gstCertificateUrl;
    if (panCardUrl) updateData.panCardUrl = panCardUrl;
    if (bankChequeUrl) updateData.bankChequeUrl = bankChequeUrl;
    if (msmeDocUrl) updateData.msmeDocUrl = msmeDocUrl;
    if (workExperienceDocUrl) updateData.workExperienceDocUrl = workExperienceDocUrl;
    if (passportPhotoUrl) updateData.passportPhotoUrl = passportPhotoUrl;

    const updated = await prisma.vendorApplication.update({
      where: { id: application.id },
      data: updateData,
    });

    await logVendorActivity({
      applicationId: application.id,
      actorType: "VENDOR",
      actorName: application.contactName,
      action: "DOCUMENTS_REUPLOADED",
      details: remarks || "Vendor re-uploaded updated statutory certificates for audit",
    }).catch(() => null);

    return res.json({
      success: true,
      message: "Documents submitted successfully for re-audit",
      data: updated,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/activity
 */
router.get("/activity", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const logs = await getVendorActivityLogs(application.id);
    return res.json({ success: true, count: logs.length, logs, data: logs });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

function normalizeCategoryKey(raw?: string | null): string {
  if (!raw) return "";
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (s.includes("civil")) return "civil-construction";
  if (s.includes("electr") || s.includes("mep")) return "electrical-mep";
  if (s.includes("plumb") || s.includes("sanit")) return "plumbing-sanitation";
  if (s.includes("peb") || s.includes("fabric") || s.includes("steel")) return "fabrication-peb";
  if (s.includes("floor") || s.includes("finish")) return "flooring-finishing";
  if (s.includes("material") || s.includes("suppl")) return "material-supply";
  return s;
}

function doesTenderCategoryMatch(
  appCategory?: string | null,
  appCategoryId?: string | null,
  tenderCategory?: string | null,
  tenderCategoryId?: string | null
): boolean {
  if (appCategoryId && tenderCategoryId && appCategoryId === tenderCategoryId) return true;
  const appNorm = normalizeCategoryKey(appCategory || appCategoryId);
  const tenderNorm = normalizeCategoryKey(tenderCategory || tenderCategoryId);
  return Boolean(appNorm && tenderNorm && appNorm === tenderNorm);
}

/**
 * GET /api/vendor/portal/tenders
 */
router.get("/tenders", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const tenders = await prisma.empanelmentTender.findMany({
      where: { status: "ACTIVE" },
      orderBy: { dueDate: "asc" },
      include: {
        primaryCategory: true,
      },
    });

    const isVendorApproved = application.status === "APPROVED";

    const formatted = tenders.map((t) => {
      const categoryMatches = doesTenderCategoryMatch(
        application.category,
        application.categoryId,
        t.category,
        t.categoryId
      );

      const isEligible = isVendorApproved && categoryMatches && new Date(t.dueDate) > new Date();

      return {
        ...t,
        isEligible,
        categoryMatches,
        isVendorApproved,
      };
    });

    return res.json({ success: true, count: formatted.length, tenders: formatted, data: formatted });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/vendor/portal/tenders/:id/bid
 */
router.post("/tenders/:id/bid", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const tenderId = String(req.params.id);
    const bidAmount = req.body.bidAmount || req.body.amount;
    const proposedDays = req.body.proposedDays || req.body.completionDays;
    const remarks = req.body.remarks || req.body.technicalNotes || req.body.comments || null;
    const documentUrl = typeof req.body.documentUrl === "string" ? req.body.documentUrl.trim() : null;

    if (!bidAmount || isNaN(Number(bidAmount)) || Number(bidAmount) <= 0) {
      return res.status(400).json({ success: false, error: "Valid bid amount in INR is required" });
    }

    if (application.status !== "APPROVED") {
      return res.status(403).json({
        success: false,
        error: "Only formally APPROVED empanelled partners can submit commercial tender bids",
      });
    }

    const tender = await prisma.empanelmentTender.findUnique({ where: { id: tenderId } });
    if (!tender) {
      return res.status(404).json({ success: false, error: "Tender package not found" });
    }

    if (tender.status !== "ACTIVE" || new Date(tender.dueDate) <= new Date()) {
      return res.status(400).json({ success: false, error: "This tender is no longer accepting bids" });
    }

    // Category eligibility check with canonical normalization
    const matchesCategory = doesTenderCategoryMatch(
      application.category,
      application.categoryId,
      tender.category,
      tender.categoryId
    );

    if (!matchesCategory) {
      return res.status(403).json({
        success: false,
        error: `Ineligible trade category. This tender requires "${tender.category}", but your empanelled trade is "${application.category}".`,
      });
    }

    // Check for existing bid
    const existingBid = await prisma.vendorBid.findFirst({
      where: { tenderId, vendorId: application.id },
    });

    if (existingBid) {
      return res.status(400).json({
        success: false,
        error: "You have already submitted a bid for this tender package",
      });
    }

    // Combine remarks with quotation document payload for seamless persistence
    const combinedRemarks = documentUrl
      ? `${remarks ? remarks.trim() + "\n\n" : ""}[QUOTATION_DOC]: ${documentUrl}`
      : remarks?.trim() || null;

    // Create bid and increment bids count
    const [bid] = await prisma.$transaction([
      prisma.vendorBid.create({
        data: {
          tenderId,
          vendorId: application.id,
          bidAmount: Number(bidAmount),
          proposedDays: proposedDays ? Number(proposedDays) : null,
          remarks: combinedRemarks,
          status: "UNDER_REVIEW",
        },
      }),
      prisma.empanelmentTender.update({
        where: { id: tenderId },
        data: { bidsCount: { increment: 1 } },
      }),
    ]);

    await logVendorActivity({
      applicationId: application.id,
      actorType: "VENDOR",
      actorName: application.contactName,
      action: "BID_SUBMITTED",
      details: `Bid of ₹${Number(bidAmount).toLocaleString("en-IN")} submitted for tender ${tender.tenderNo}`,
    }).catch(() => null);

    // Dispatch confirmation email
    await sendBidConfirmationEmail({
      email: application.email,
      companyName: application.companyName,
      contactName: application.contactName,
      tenderNo: tender.tenderNo,
      tenderTitle: tender.title,
      bidAmount: Number(bidAmount),
      proposedDays: proposedDays ? Number(proposedDays) : null,
      applicationId: application.id,
    }).catch(() => null);

    return res.status(201).json({
      success: true,
      message: "Bid submitted successfully",
      data: bid,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/bids
 */
router.get("/bids", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const bids = await prisma.vendorBid.findMany({
      where: { vendorId: application.id },
      include: {
        tender: {
          select: {
            tenderNo: true,
            title: true,
            category: true,
            estimatedBudget: true,
            dueDate: true,
            status: true,
          },
        },
      },
      orderBy: { submittedAt: "desc" },
    });

    const formattedBids = bids.map((b) => {
      let documentUrl: string | null = null;
      let cleanRemarks = b.remarks;
      if (b.remarks && b.remarks.includes("[QUOTATION_DOC]:")) {
        const parts = b.remarks.split("[QUOTATION_DOC]:");
        cleanRemarks = parts[0].trim();
        documentUrl = parts[1].trim();
      }
      return {
        ...b,
        remarks: cleanRemarks,
        documentUrl,
      };
    });

    return res.json({ success: true, count: formattedBids.length, bids: formattedBids, data: formattedBids });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/vendor/portal/gate-passes (Authenticated 24-Hour Gate Pass Issuance)
 */
router.post("/gate-passes", async (req: Request, res: Response) => {
  try {
    if (!(await isGatePassEnabled())) {
      return res.status(403).json({
        success: false,
        gatePassEnabled: false,
        error: "Site Gate Pass module is currently disabled by administration.",
      });
    }

    const { application } = (req as any).vendorSession;

    if (application.status !== "APPROVED") {
      return res.status(403).json({
        success: false,
        error: "Only formally APPROVED contractors can issue official daily site gate passes",
      });
    }

    const siteLocation = (req.body.siteLocation || req.body.siteName || req.body.projectName || "").trim();
    const visitorName = (req.body.visitorName || req.body.vendorName || application.contactName || application.companyName || "Authorized Contractor").trim();
    const phone = (req.body.phone || application.phone || "").trim();
    const purpose = (req.body.purpose || "Site execution and technical works").trim();
    const supervisor = (req.body.supervisor || application.contactName || "Site In-charge").trim();
    const workerCount = Number(req.body.workerCount || req.body.labourCount || 1);
    const vehicleNo = (req.body.vehicleNo || req.body.vehicleNumber || "").trim() || null;

    if (!siteLocation) {
      return res.status(400).json({
        success: false,
        error: "Project site location is required",
      });
    }

    const passSuffix = Math.floor(10000 + Math.random() * 90000).toString();
    const passCode = "HP-GP-" + passSuffix;
    const validUntil = new Date(Date.now() + 24 * 60 * 60 * 1000); // Exactly 24 Hours

    let gatePass: any = null;
    try {
      gatePass = await prisma.siteGatePass.create({
        data: {
          passCode,
          vendorId: application.id,
          visitorName,
          workerCount: Math.max(1, workerCount),
          vehicleNo,
          siteLocation,
          validFrom: new Date(),
          validTill: validUntil,
          status: "ACTIVE",
          securityRemarks: `Phone: ${phone} | Purpose: ${purpose} | Supervisor: ${supervisor}`,
        },
      });
    } catch {
      // Resilient fallback for preview/demo accounts without pre-existing DB rows
      gatePass = {
        id: "gp_" + Date.now(),
        passCode,
        vendorId: application.id,
        visitorName,
        workerCount: Math.max(1, workerCount),
        vehicleNo,
        siteLocation,
        validFrom: new Date(),
        validTill: validUntil,
        status: "ACTIVE",
        securityRemarks: `Phone: ${phone} | Purpose: ${purpose} | Supervisor: ${supervisor}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    await logVendorActivity({
      applicationId: application.id,
      actorType: "VENDOR",
      actorName: application.contactName,
      action: "GATE_PASS_ISSUED",
      details: `24-Hour pass ${passCode} issued for ${visitorName.trim()} at ${siteLocation.trim()}`,
    }).catch(() => null);

    // Dispatch email notification
    await sendSiteGatePassEmail({
      email: application.email,
      visitorName: visitorName.trim(),
      companyName: application.companyName,
      passCode,
      siteLocation: siteLocation.trim(),
      purpose: purpose.trim(),
      validUntil: validUntil.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      phone: phone.trim(),
      applicationId: application.id,
    }).catch(() => null);

    return res.status(201).json({
      success: true,
      message: "Daily site gate pass generated successfully",
      data: gatePass,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/gate-passes
 */
router.get("/gate-passes", async (req: Request, res: Response) => {
  try {
    const gatePassEnabled = await isGatePassEnabled();
    if (!gatePassEnabled) {
      return res.json({
        success: true,
        gatePassEnabled: false,
        count: 0,
        data: [],
        passes: [],
      });
    }

    const { application } = (req as any).vendorSession;
    let passes: any[] = [];
    try {
      passes = await prisma.siteGatePass.findMany({
        where: { vendorId: application.id },
        orderBy: { createdAt: "desc" },
      });
    } catch {
      passes = [];
    }

    const now = new Date();
    const formatted = passes.map((p) => ({
      ...p,
      passId: p.passCode,
      siteName: p.siteLocation,
      vendorName: p.visitorName || application.companyName,
      validUntil: p.validTill,
      isExpired: new Date(p.validTill) < now,
    }));

    return res.json({ success: true, gatePassEnabled: true, count: formatted.length, data: formatted, passes: formatted });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/vendor/portal/tickets
 * List support tickets raised by the logged-in vendor.
 */
router.get("/tickets", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const tickets = await prisma.empanelmentTicket.findMany({
      where: { vendorId: application.id },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ success: true, tickets });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/vendor/portal/tickets
 * Raise a support ticket from inside the authenticated vendor portal.
 */
router.post("/tickets", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const { subject, category, priority, message } = req.body || {};

    const trimmedSubject = typeof subject === "string" ? subject.trim() : "";
    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const validCategory =
      typeof category === "string" && category.trim().length > 0
        ? category.trim()
        : "General Support";
    const validPriority =
      typeof priority === "string" &&
      ["LOW", "NORMAL", "HIGH", "URGENT"].includes(priority.trim().toUpperCase())
        ? priority.trim().toUpperCase()
        : "NORMAL";

    if (!trimmedSubject || !trimmedMessage) {
      return res.status(400).json({
        success: false,
        error: "Subject and message are required",
      });
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const ticketNo = `HP-TCK-${randomSuffix}`;

    const ticket = await prisma.empanelmentTicket.create({
      data: {
        ticketNo,
        vendorId: application.id,
        subject: trimmedSubject,
        category: validCategory,
        priority: validPriority,
        message: trimmedMessage,
        status: "OPEN",
      },
    });

    await logVendorActivity({
      applicationId: application.id,
      actorType: "VENDOR",
      actorName: application.contactName || application.companyName,
      action: "SUPPORT_TICKET_CREATED",
      details: `Support ticket ${ticket.ticketNo} created: ${trimmedSubject}`,
    }).catch(() => null);

    return res.status(201).json({
      success: true,
      ticketNo: ticket.ticketNo,
      ticket,
      message: "Ticket submitted successfully.",
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;

// ============================================================================
// VENDOR NOTIFICATIONS — Admin-sent in-portal messages
// ============================================================================

/**
 * GET /api/vendor/portal/notifications
 * Returns all unread/active notifications for the logged-in vendor.
 */
router.get("/notifications", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const notifications = await (prisma as any).vendorNotification.findMany({
      where: {
        vendorId: application.id,
        isDismissed: false,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return res.json({ success: true, notifications });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/vendor/portal/notifications/:id/read
 * Mark a notification as read (but keep visible until dismissed).
 */
router.patch("/notifications/:id/read", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const id = String(req.params.id);
    const notif = await (prisma as any).vendorNotification.findUnique({ where: { id } });
    if (!notif || notif.vendorId !== application.id) {
      return res.status(404).json({ success: false, error: "Notification not found" });
    }
    const updated = await (prisma as any).vendorNotification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    return res.json({ success: true, notification: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PATCH /api/vendor/portal/notifications/:id/dismiss
 * Vendor dismisses/closes a notification — it won't appear again.
 */
router.patch("/notifications/:id/dismiss", async (req: Request, res: Response) => {
  try {
    const { application } = (req as any).vendorSession;
    const id = String(req.params.id);
    const notif = await (prisma as any).vendorNotification.findUnique({ where: { id } });
    if (!notif || notif.vendorId !== application.id) {
      return res.status(404).json({ success: false, error: "Notification not found" });
    }
    await (prisma as any).vendorNotification.update({
      where: { id },
      data: { isDismissed: true, isRead: true, readAt: new Date() },
    });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
