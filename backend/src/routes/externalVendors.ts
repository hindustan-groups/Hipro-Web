import { Router, Request, Response } from "express";
import { randomBytes } from "crypto";
import { prisma } from "../lib/db";
import {
  externalVendorApiLimiter,
  requireExternalVendorSecret,
} from "../middleware/externalApiAuth";

const router = Router();

// Protect all external vendor endpoints with rate limiting + single API Secret
router.use(externalVendorApiLimiter);
router.use(requireExternalVendorSecret);

/**
 * Full safe projection for verified vendors (includes contact, work area,
 * strength/teamSize, experience, turnover, GST/MSME, and certificates).
 * Excludes sensitive banking (accountNumber/ifscCode), Aadhaar/PAN numbers, and internal admin remarks.
 */
const VERIFIED_VENDOR_SELECT = {
  id: true,
  trackingId: true,
  status: true,
  currentStage: true,
  tier: true,
  category: true,
  categoryId: true,
  primaryRole: true,
  specialization: true,
  skillsDetails: true,
  teamSize: true,
  companyName: true,
  entityType: true,
  supplierType: true,
  establishmentYear: true,
  ownerName: true,
  ownerContact: true,
  contactName: true,
  designation: true,
  email: true,
  phone: true,
  phoneVerified: true,
  experienceYears: true,
  projectScale: true,
  address: true,
  city: true,
  district: true,
  state: true,
  pincode: true,
  gstin: true,
  isGstVerified: true,
  msmeUdyamNo: true,
  turnoverBracket: true,
  turnoverYear1: true,
  turnoverYear2: true,
  turnoverYear3: true,
  largestOrderValue: true,
  existingEmpanelments: true,
  gstCertificateUrl: true,
  msmeDocUrl: true,
  workExperienceDocUrl: true,
  eligibilityScore: true,
  ceoSigned: true,
  ceoSignedDate: true,
  digitalCertificateUrl: true,
  passportPhotoUrl: true,
  signatoryName: true,
  submittedAt: true,
  approvedAt: true,
  updatedAt: true,
  primaryCategory: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  subcategories: {
    select: {
      subcategory: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
} as const;

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

function strOrNull(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * List all verified (APPROVED) vendors with full profile details.
 * GET /api/external/vendors
 */
router.get("/", async (req: Request, res: Response) => {
  try {
    const { category, tier, city, state, search, page, limit } = req.query;

    const take = Math.min(200, Math.max(1, Number(limit) || 50));
    const currentPage = Math.max(1, Number(page) || 1);
    const skip = (currentPage - 1) * take;

    // Strictly locked to APPROVED (verified) vendors only
    const where: any = {
      status: "APPROVED",
    };

    if (category && category !== "ALL") {
      where.category = String(category);
    }
    if (tier && tier !== "ALL") {
      where.tier = String(tier);
    }
    if (city && typeof city === "string" && city.trim()) {
      where.city = { contains: city.trim(), mode: "insensitive" };
    }
    if (state && typeof state === "string" && state.trim()) {
      where.state = { contains: state.trim(), mode: "insensitive" };
    }
    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      where.OR = [
        { trackingId: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { contactName: { contains: q, mode: "insensitive" } },
        { specialization: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, vendors] = await Promise.all([
      prisma.vendorApplication.count({ where }),
      prisma.vendorApplication.findMany({
        where,
        orderBy: { approvedAt: "desc" },
        select: VERIFIED_VENDOR_SELECT,
        skip,
        take,
      }),
    ]);

    return res.json({
      success: true,
      total,
      page: currentPage,
      limit: take,
      count: vendors.length,
      vendors,
    });
  } catch (err: any) {
    console.error("[EXTERNAL_VENDORS_LIST_ERROR]", err);
    return res.status(500).json({
      success: false,
      error: "Failed to fetch verified vendors.",
    });
  }
});

/**
 * Register a new vendor from an external website/app (Secret-only, no OTP/2FA).
 * POST /api/external/vendors/register
 */
router.post("/register", async (req: Request, res: Response) => {
  try {
    const data = req.body || {};

    const contactName = strOrNull(data.contactName) || strOrNull(data.name) || "";
    const companyName = strOrNull(data.companyName) || contactName;
    const rawPhone = strOrNull(data.phone) || strOrNull(data.mobile) || "";
    const phone = normalizePhone(rawPhone) || rawPhone;

    if (!contactName || !phone || phone.length < 10) {
      return res.status(400).json({
        success: false,
        error: "contactName and a valid 10-digit phone number are required.",
      });
    }

    const existing = await prisma.vendorApplication.findFirst({
      where: {
        phone,
        status: { not: "DRAFT" },
      },
      select: {
        id: true,
        trackingId: true,
        status: true,
        companyName: true,
      },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: "A vendor with this phone number is already registered.",
        existing,
      });
    }

    const email =
      strOrNull(data.email) || `${phone}@vendor.hindustanprojects.in`;
    const rawPan = strOrNull(data.pan)?.toUpperCase() || "NOT_PROVIDED";
    const trackingId = `HP-EMP-${randomBytes(3).toString("hex").toUpperCase()}`;

    const projectScale = Array.isArray(data.projectScale)
      ? data.projectScale.filter(Boolean).join(", ")
      : strOrNull(data.projectScale);

    const application = await prisma.vendorApplication.create({
      data: {
        trackingId,
        status: "SUBMITTED",
        currentStage: "External Registration (Pending Verification)",
        tier: "PROVISIONAL",
        companyName,
        contactName,
        phone,
        phoneVerified: false,
        email,
        entityType: strOrNull(data.entityType) || "PROPRIETORSHIP",
        supplierType: strOrNull(data.supplierType),
        establishmentYear: strOrNull(data.establishmentYear),
        ownerName: strOrNull(data.ownerName),
        ownerContact: strOrNull(data.ownerContact),
        designation: strOrNull(data.designation),
        category: strOrNull(data.category),
        categoryId: strOrNull(data.categoryId),
        primaryRole: strOrNull(data.primaryRole),
        specialization: strOrNull(data.specialization),
        skillsDetails: strOrNull(data.skillsDetails),
        teamSize: strOrNull(data.teamSize) || strOrNull(data.workforceCount),
        experienceYears: strOrNull(data.experienceYears),
        projectScale,
        address: strOrNull(data.address) || "",
        city: strOrNull(data.city) || strOrNull(data.district) || "Bhilwara",
        district: strOrNull(data.district) || "",
        state: strOrNull(data.state) || "Rajasthan",
        pincode: strOrNull(data.pincode) || "311001",
        gstin: strOrNull(data.gstin)?.toUpperCase() || null,
        isGstVerified: false,
        pan: rawPan,
        msmeUdyamNo: strOrNull(data.msmeUdyamNo),
        turnoverBracket:
          strOrNull(data.turnoverBracket) || strOrNull(data.annualTurnover),
        turnoverYear1: strOrNull(data.turnoverYear1) || "",
        turnoverYear2: strOrNull(data.turnoverYear2) || "",
        turnoverYear3: strOrNull(data.turnoverYear3) || "",
        largestOrderValue: strOrNull(data.largestOrderValue) || "",
        existingEmpanelments: strOrNull(data.existingEmpanelments) || "",
        gstCertificateUrl: strOrNull(data.gstCertificateUrl),
        msmeDocUrl: strOrNull(data.msmeDocUrl),
        workExperienceDocUrl:
          strOrNull(data.workExperienceDocUrl) || strOrNull(data.pastWorkDocUrl),
        passportPhotoUrl: strOrNull(data.passportPhotoUrl),
        signatoryName: strOrNull(data.signatoryName) || contactName,
        ipAddress: req.ip || req.socket.remoteAddress || "",
      },
      select: VERIFIED_VENDOR_SELECT,
    });

    return res.status(201).json({
      success: true,
      message: "Vendor registered successfully (pending verification).",
      vendor: application,
    });
  } catch (err: any) {
    console.error("[EXTERNAL_VENDOR_REGISTER_ERROR]", err);
    return res.status(500).json({
      success: false,
      error: "Failed to register vendor.",
    });
  }
});

/**
 * Get a single verified (APPROVED) vendor by trackingId.
 * GET /api/external/vendors/:trackingId
 */
router.get("/:trackingId", async (req: Request, res: Response) => {
  try {
    const trackingId = String(req.params.trackingId || "")
      .trim()
      .toUpperCase();

    if (!trackingId) {
      return res.status(400).json({
        success: false,
        error: "trackingId is required.",
      });
    }

    const vendor = await prisma.vendorApplication.findFirst({
      where: {
        trackingId,
        status: "APPROVED",
      },
      select: VERIFIED_VENDOR_SELECT,
    });

    if (!vendor) {
      return res.status(404).json({
        success: false,
        error: "Verified vendor not found.",
      });
    }

    return res.json({
      success: true,
      vendor,
    });
  } catch (err: any) {
    console.error("[EXTERNAL_VENDOR_DETAIL_ERROR]", err);
    return res.status(500).json({
      success: false,
      error: "Failed to fetch verified vendor details.",
    });
  }
});

export default router;
