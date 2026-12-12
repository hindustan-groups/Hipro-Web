import { Router, Request, Response } from "express";
import { prisma } from "../lib/db";
import {
  externalVendorApiLimiter,
  requireExternalVendor2FA,
} from "../middleware/externalApiAuth";

const router = Router();

// Protect all external vendor endpoints with rate limiting + 2FA (API Key + HMAC Signature)
router.use(externalVendorApiLimiter);
router.use(requireExternalVendor2FA);

/**
 * Safe projection for verified vendors.
 * Excludes sensitive banking, tax-document, Aadhaar/PAN, and internal audit fields.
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
  largestOrderValue: true,
  existingEmpanelments: true,
  eligibilityScore: true,
  ceoSigned: true,
  ceoSignedDate: true,
  digitalCertificateUrl: true,
  passportPhotoUrl: true,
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

/**
 * List all verified (APPROVED) vendors for external partner/hiring apps.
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
