import { Router, Request, Response } from "express";
import QRCode from "qrcode";
import { prisma } from "../lib/db";
import { requirePermission } from "../middleware/authGuard";

const router = Router();
const qrHubAdminGuard = requirePermission(["qr-hub", "hq-settings", "settings"]);

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `firm-${Date.now()}`;
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

let schemaEnsured = false;
let seededOnce = false;
let publicHubCache: { data: any; ts: number } | null = null;
const publicFirmCache = new Map<string, { data: any; ts: number }>();
const CACHE_TTL_MS = 60_000;

function invalidatePublicCache() {
  publicHubCache = null;
  publicFirmCache.clear();
}

async function ensureQrHubSchema() {
  if (schemaEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "QrHubSettings" (
        "id" TEXT NOT NULL DEFAULT 'default',
        "groupName" TEXT NOT NULL DEFAULT 'Hindustan Projects Group',
        "groupTagline" TEXT NOT NULL DEFAULT 'Infrastructure, Technology & Everyday Essentials — All In One Place',
        "groupLogo" TEXT NOT NULL DEFAULT '',
        "coverImage" TEXT NOT NULL DEFAULT '',
        "accentColor" TEXT NOT NULL DEFAULT '#1B365D',
        "publicPath" TEXT NOT NULL DEFAULT '/connect',
        "showGroupContacts" BOOLEAN NOT NULL DEFAULT false,
        "groupEmail" TEXT NOT NULL DEFAULT '',
        "groupPhone" TEXT NOT NULL DEFAULT '',
        "groupWebsite" TEXT NOT NULL DEFAULT '',
        "groupViewCount" INTEGER NOT NULL DEFAULT 0,
        "groupShareCount" INTEGER NOT NULL DEFAULT 0,
        "groupSharedViewCount" INTEGER NOT NULL DEFAULT 0,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "QrHubSettings_pkey" PRIMARY KEY ("id")
      );
      CREATE TABLE IF NOT EXISTS "QrHubFirm" (
        "id" TEXT NOT NULL,
        "slug" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "tagline" TEXT NOT NULL DEFAULT '',
        "category" TEXT NOT NULL DEFAULT 'Company',
        "about" TEXT NOT NULL DEFAULT '',
        "logo" TEXT NOT NULL DEFAULT '',
        "coverImage" TEXT NOT NULL DEFAULT '',
        "accentColor" TEXT NOT NULL DEFAULT '#1B365D',
        "androidAppUrl" TEXT NOT NULL DEFAULT '',
        "iosAppUrl" TEXT NOT NULL DEFAULT '',
        "appName" TEXT NOT NULL DEFAULT '',
        "googleReviewUrl" TEXT NOT NULL DEFAULT '',
        "reviewTemplates" JSONB NOT NULL DEFAULT '[]',
        "showSaveContact" BOOLEAN NOT NULL DEFAULT true,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "viewCount" INTEGER NOT NULL DEFAULT 0,
        "shareCount" INTEGER NOT NULL DEFAULT 0,
        "sharedViewCount" INTEGER NOT NULL DEFAULT 0,
        "reviewClickCount" INTEGER NOT NULL DEFAULT 0,
        "appClickCount" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "QrHubFirm_pkey" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "QrHubFirm_slug_key" ON "QrHubFirm"("slug");
      CREATE INDEX IF NOT EXISTS "QrHubFirm_isActive_sortOrder_idx" ON "QrHubFirm"("isActive", "sortOrder");
      CREATE TABLE IF NOT EXISTS "QrHubContact" (
        "id" TEXT NOT NULL,
        "firmId" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'General',
        "name" TEXT NOT NULL DEFAULT '',
        "role" TEXT NOT NULL DEFAULT '',
        "email" TEXT NOT NULL DEFAULT '',
        "phone" TEXT NOT NULL DEFAULT '',
        "whatsapp" TEXT NOT NULL DEFAULT '',
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        CONSTRAINT "QrHubContact_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "QrHubContact_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "QrHubFirm"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
      CREATE INDEX IF NOT EXISTS "QrHubContact_firmId_sortOrder_idx" ON "QrHubContact"("firmId", "sortOrder");
      CREATE TABLE IF NOT EXISTS "QrHubLink" (
        "id" TEXT NOT NULL,
        "firmId" TEXT NOT NULL,
        "platform" TEXT NOT NULL DEFAULT 'website',
        "label" TEXT NOT NULL,
        "url" TEXT NOT NULL,
        "category" TEXT NOT NULL DEFAULT 'Social',
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "clickCount" INTEGER NOT NULL DEFAULT 0,
        CONSTRAINT "QrHubLink_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "QrHubLink_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "QrHubFirm"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
      CREATE INDEX IF NOT EXISTS "QrHubLink_firmId_sortOrder_idx" ON "QrHubLink"("firmId", "sortOrder");
      CREATE TABLE IF NOT EXISTS "QrHubLocation" (
        "id" TEXT NOT NULL,
        "firmId" TEXT NOT NULL,
        "label" TEXT NOT NULL DEFAULT 'Head Office',
        "address" TEXT NOT NULL DEFAULT '',
        "timings" TEXT NOT NULL DEFAULT '',
        "mapUrl" TEXT NOT NULL DEFAULT '',
        "mapEmbedUrl" TEXT NOT NULL DEFAULT '',
        "officeImages" JSONB NOT NULL DEFAULT '[]',
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        CONSTRAINT "QrHubLocation_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "QrHubLocation_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "QrHubFirm"("id") ON DELETE CASCADE ON UPDATE CASCADE
      );
      CREATE INDEX IF NOT EXISTS "QrHubLocation_firmId_sortOrder_idx" ON "QrHubLocation"("firmId", "sortOrder");
      ALTER TABLE "QrHubSettings" ADD COLUMN IF NOT EXISTS "groupViewCount" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "QrHubSettings" ADD COLUMN IF NOT EXISTS "groupShareCount" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "QrHubSettings" ADD COLUMN IF NOT EXISTS "groupSharedViewCount" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "QrHubFirm" ADD COLUMN IF NOT EXISTS "shareCount" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "QrHubFirm" ADD COLUMN IF NOT EXISTS "sharedViewCount" INTEGER NOT NULL DEFAULT 0;
    `);
    schemaEnsured = true;
  } catch (err) {
    console.error("[qr-hub] ensureQrHubSchema error:", err);
  }
}

async function ensureSettings() {
  await ensureQrHubSchema();
  let settings = await prisma.qrHubSettings.findUnique({ where: { id: "default" } });
  if (!settings) {
    settings = await prisma.qrHubSettings.create({
      data: { id: "default" },
    });
  }
  return settings;
}

async function seedQrHubIfEmpty() {
  if (seededOnce) return;
  await ensureSettings();
  const count = await prisma.qrHubFirm.count();
  if (count > 0) {
    seededOnce = true;
    return;
  }

  await prisma.qrHubFirm.create({
    data: {
      slug: "hipro",
      name: "HiPRO (Hindustan Projects)",
      tagline: "Turnkey Civil, Industrial & Infrastructure Construction",
      category: "Infrastructure & Construction",
      about:
        "Hindustan Projects (HiPRO) delivers industrial civil works, commercial buildings, and turnkey infrastructure across India with strict quality, safety, and on-time execution.",
      accentColor: "#1B365D",
      googleReviewUrl: "",
      reviewTemplates: [
        "Excellent civil engineering and turnkey project execution by Hindustan Projects (HiPRO). Very professional team and timely delivery!",
        "Had a great experience working with HiPRO. Transparent communication, strong site safety, and top-notch construction quality.",
        "Highly recommend Hindustan Projects for industrial and commercial construction projects.",
      ],
      sortOrder: 1,
      isActive: true,
      contacts: {
        create: [
          {
            category: "Sales & Projects",
            name: "Project Inquiry Desk",
            role: "New Tenders & Quotes",
            email: "projects@hipro.in",
            phone: "+91 98000 00001",
            whatsapp: "919800000001",
            sortOrder: 1,
            isActive: true,
          },
          {
            category: "Support",
            name: "Client Support",
            role: "Project Coordination",
            email: "support@hipro.in",
            phone: "+91 98000 00002",
            whatsapp: "919800000002",
            sortOrder: 2,
            isActive: true,
          },
          {
            category: "HR",
            name: "HR & Careers",
            role: "Hiring & Vendor Desk",
            email: "hr@hipro.in",
            phone: "+91 98000 00003",
            whatsapp: "",
            sortOrder: 3,
            isActive: true,
          },
        ],
      },
      links: {
        create: [
          { platform: "website", label: "Official Website", url: "https://hindustanprojects.in", category: "Website", sortOrder: 1 },
          { platform: "linkedin", label: "LinkedIn Profile", url: "https://linkedin.com", category: "Social", sortOrder: 2 },
          { platform: "instagram", label: "Instagram Updates", url: "https://instagram.com", category: "Social", sortOrder: 3 },
        ],
      },
      locations: {
        create: [
          {
            label: "Head Office",
            address: "Hindustan Projects HQ, Business Park, India",
            timings: "Mon - Sat: 9:30 AM - 6:30 PM",
            mapUrl: "https://maps.google.com",
            mapEmbedUrl: "",
            officeImages: [],
            sortOrder: 1,
            isActive: true,
          },
        ],
      },
    },
  });

  await prisma.qrHubFirm.create({
    data: {
      slug: "snaptech",
      name: "SnapTech",
      tagline: "Smart Software, Automation & Digital Products",
      category: "Technology & Software",
      about:
        "SnapTech builds scalable web platforms, mobile apps, enterprise automation, and digital growth systems for modern businesses.",
      accentColor: "#0F766E",
      appName: "SnapTech App",
      androidAppUrl: "",
      iosAppUrl: "",
      googleReviewUrl: "",
      reviewTemplates: [
        "SnapTech delivered our digital platform ahead of schedule. Super responsive support and clean execution!",
        "Great tech partner for web, mobile apps, and business automation. Highly recommended!",
      ],
      sortOrder: 2,
      isActive: true,
      contacts: {
        create: [
          {
            category: "Support",
            name: "Tech Support Desk",
            role: "24x7 Ticket & Client Care",
            email: "support@snaptech.in",
            phone: "+91 98000 00011",
            whatsapp: "919800000011",
            sortOrder: 1,
            isActive: true,
          },
          {
            category: "HR",
            name: "Talent & HR",
            role: "Careers & Internships",
            email: "hr@snaptech.in",
            phone: "",
            whatsapp: "",
            sortOrder: 2,
            isActive: true,
          },
        ],
      },
      links: {
        create: [
          { platform: "website", label: "Visit SnapTech Website", url: "https://snaptech.in", category: "Website", sortOrder: 1 },
          { platform: "instagram", label: "Follow on Instagram", url: "https://instagram.com", category: "Social", sortOrder: 2 },
          { platform: "linkedin", label: "Connect on LinkedIn", url: "https://linkedin.com", category: "Social", sortOrder: 3 },
        ],
      },
      locations: {
        create: [
          {
            label: "Tech Studio",
            address: "SnapTech Innovation Hub",
            timings: "Mon - Fri: 10:00 AM - 7:00 PM",
            mapUrl: "https://maps.google.com",
            mapEmbedUrl: "",
            officeImages: [],
            sortOrder: 1,
            isActive: true,
          },
        ],
      },
    },
  });

  await prisma.qrHubFirm.create({
    data: {
      slug: "freshin-basket",
      name: "Freshin Basket",
      tagline: "Farm-Fresh Groceries & Daily Essentials Delivered Fast",
      category: "Retail & Quick Commerce",
      about:
        "Freshin Basket brings fresh fruits, vegetables, dairy, and daily household essentials straight from trusted farms and brands to your doorstep.",
      accentColor: "#15803D",
      appName: "Freshin Basket App",
      androidAppUrl: "https://play.google.com/store",
      iosAppUrl: "https://apps.apple.com",
      googleReviewUrl: "",
      reviewTemplates: [
        "Super fresh vegetables and quick delivery from Freshin Basket! My go-to daily grocery app.",
        "Great quality, hygienic packaging, and very helpful customer support on Freshin Basket.",
      ],
      sortOrder: 3,
      isActive: true,
      contacts: {
        create: [
          {
            category: "Support",
            name: "Customer Care",
            role: "Orders & Delivery Support",
            email: "care@freshinbasket.com",
            phone: "+91 98000 00021",
            whatsapp: "919800000021",
            sortOrder: 1,
            isActive: true,
          },
          {
            category: "Sales",
            name: "Partner & Bulk Supply",
            role: "Vendor Onboarding",
            email: "partners@freshinbasket.com",
            phone: "+91 98000 00022",
            whatsapp: "919800000022",
            sortOrder: 2,
            isActive: true,
          },
        ],
      },
      links: {
        create: [
          { platform: "website", label: "Order Online", url: "https://freshinbasket.com", category: "Website", sortOrder: 1 },
          { platform: "instagram", label: "Freshin Basket Instagram", url: "https://instagram.com", category: "Social", sortOrder: 2 },
        ],
      },
      locations: {
        create: [
          {
            label: "Central Store & Hub",
            address: "Freshin Basket Fulfillment Center",
            timings: "Daily: 7:00 AM - 10:00 PM",
            mapUrl: "https://maps.google.com",
            mapEmbedUrl: "",
            officeImages: [],
            sortOrder: 1,
            isActive: true,
          },
        ],
      },
    },
  });
}

// ---------------------------------------------------------------------------
// PUBLIC ENDPOINTS
// ---------------------------------------------------------------------------

// GET /api/qr-hub/public — Group settings + active firms
router.get("/public", async (req: Request, res: Response) => {
  try {
    const isPreview = req.query.preview === "1";
    const isSharedRef = req.query.ref === "share";

    const trackGroupView = () => {
      if (isPreview) return;
      void prisma.qrHubSettings
        .update({
          where: { id: "default" },
          data: {
            groupViewCount: { increment: 1 },
            ...(isSharedRef ? { groupSharedViewCount: { increment: 1 } } : {}),
          },
        })
        .catch(() => {});
    };

    if (publicHubCache && Date.now() - publicHubCache.ts < CACHE_TTL_MS) {
      trackGroupView();
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      return res.json({ success: true, data: publicHubCache.data });
    }
    await seedQrHubIfEmpty();
    const settings = await ensureSettings();
    const firms = await prisma.qrHubFirm.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        tagline: true,
        category: true,
        logo: true,
        accentColor: true,
      },
    });
    trackGroupView();
    const payload = { settings, firms };
    publicHubCache = { data: payload, ts: Date.now() };
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    return res.json({ success: true, data: payload });
  } catch (err) {
    console.error("[qr-hub/public]", err);
    return res.status(500).json({ success: false, error: "Failed to load QR Hub" });
  }
});

// GET /api/qr-hub/public/firms/:slug — Full firm profile
router.get("/public/firms/:slug", async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const isPreview = req.query.preview === "1";
    const isSharedRef = req.query.ref === "share";

    const trackFirmView = (firmId: string) => {
      if (isPreview) return;
      void prisma.qrHubFirm
        .update({
          where: { id: firmId },
          data: {
            viewCount: { increment: 1 },
            ...(isSharedRef ? { sharedViewCount: { increment: 1 } } : {}),
          },
        })
        .catch(() => {});
    };

    const cached = !isPreview ? publicFirmCache.get(slug) : undefined;
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      trackFirmView(cached.data.firm.id);
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      return res.json({ success: true, data: cached.data });
    }

    await seedQrHubIfEmpty();
    const [firm, settings] = await Promise.all([
      prisma.qrHubFirm.findUnique({
        where: { slug },
        include: {
          contacts: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }] },
          links: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }] },
          locations: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }] },
        },
      }),
      ensureSettings(),
    ]);

    if (!firm || (!firm.isActive && !isPreview)) {
      return res.status(404).json({ success: false, error: "Firm not found" });
    }

    trackFirmView(firm.id);

    const payload = { settings, firm };
    if (firm.isActive) {
      publicFirmCache.set(slug, { data: payload, ts: Date.now() });
    }
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    return res.json({ success: true, data: payload });
  } catch (err) {
    console.error("[qr-hub/public/firms/:slug]", err);
    return res.status(500).json({ success: false, error: "Failed to load firm" });
  }
});

// POST /api/qr-hub/public/track — Track link / review / app / share clicks
router.post("/public/track", async (req: Request, res: Response) => {
  try {
    const { type, firmId, linkId, scope } = req.body || {};
    if (type === "link" && typeof linkId === "string") {
      await prisma.qrHubLink.update({
        where: { id: linkId },
        data: { clickCount: { increment: 1 } },
      }).catch(() => {});
    } else if (type === "review" && typeof firmId === "string") {
      await prisma.qrHubFirm.update({
        where: { id: firmId },
        data: { reviewClickCount: { increment: 1 } },
      }).catch(() => {});
    } else if (type === "app" && typeof firmId === "string") {
      await prisma.qrHubFirm.update({
        where: { id: firmId },
        data: { appClickCount: { increment: 1 } },
      }).catch(() => {});
    } else if (type === "share") {
      if (typeof firmId === "string" && firmId) {
        await prisma.qrHubFirm.update({
          where: { id: firmId },
          data: { shareCount: { increment: 1 } },
        }).catch(() => {});
      } else if (scope === "group") {
        await prisma.qrHubSettings.update({
          where: { id: "default" },
          data: { groupShareCount: { increment: 1 } },
        }).catch(() => {});
      }
    }
    return res.json({ success: true });
  } catch {
    return res.json({ success: true });
  }
});

// GET /api/qr-hub/public/firms/:slug/vcard — Download .vcf contact card
router.get("/public/firms/:slug/vcard", async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const firm = await prisma.qrHubFirm.findUnique({
      where: { slug },
      include: {
        contacts: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        links: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        locations: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      },
    });
    if (!firm) return res.status(404).send("Not found");

    const website = firm.links.find((l) => l.platform === "website")?.url || firm.links[0]?.url || "";
    const loc = firm.locations[0];

    const seenPhones = new Set<string>();
    const seenEmails = new Set<string>();
    const contactLines: string[] = [];

    for (const c of firm.contacts) {
      if (c.phone && !seenPhones.has(c.phone.trim())) {
        seenPhones.add(c.phone.trim());
        contactLines.push(`TEL;TYPE=WORK,VOICE:${c.phone.trim()}`);
      }
      if (c.whatsapp) {
        const waDigits = c.whatsapp.trim();
        const waFormatted = waDigits.startsWith("+") ? waDigits : `+${waDigits}`;
        if (!seenPhones.has(waFormatted)) {
          seenPhones.add(waFormatted);
          contactLines.push(`TEL;TYPE=CELL:${waFormatted}`);
        }
      }
      if (c.email && !seenEmails.has(c.email.trim().toLowerCase())) {
        seenEmails.add(c.email.trim().toLowerCase());
        contactLines.push(`EMAIL;TYPE=WORK:${c.email.trim()}`);
      }
    }

    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${firm.name}`,
      `ORG:${firm.name}`,
      firm.tagline ? `NOTE:${firm.tagline}` : "",
      ...contactLines,
      website ? `URL:${website}` : "",
      loc?.address ? `ADR;TYPE=WORK:;;${loc.address.replace(/\r?\n/g, ", ")};;;;` : "",
      "END:VCARD",
    ].filter(Boolean);

    res.setHeader("Content-Type", "text/vcard; charset=utf-8");
    res.setHeader("Content-Disposition", `inline; filename="${firm.slug}.vcf"`);
    return res.send(lines.join("\r\n"));
  } catch {
    return res.status(500).send("Failed to generate vCard");
  }
});

// GET /api/qr-hub/public/qr — Generate QR Code SVG or PNG
router.get("/public/qr", async (req: Request, res: Response) => {
  try {
    const url = String(req.query.url || "").trim();
    const format = String(req.query.format || "png").toLowerCase();
    const size = Math.min(1200, Math.max(128, Number(req.query.size) || 512));

    if (!url || (!url.startsWith("http://") && !url.startsWith("https://"))) {
      return res.status(400).json({ success: false, error: "Valid http(s) url is required" });
    }

    if (format === "svg") {
      const svg = await QRCode.toString(url, {
        type: "svg",
        width: size,
        margin: 2,
        errorCorrectionLevel: "M",
      });
      res.setHeader("Content-Type", "image/svg+xml");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.send(svg);
    }

    const buffer = await QRCode.toBuffer(url, {
      type: "png",
      width: size,
      margin: 2,
      errorCorrectionLevel: "M",
    });
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.send(buffer);
  } catch (err) {
    console.error("[qr-hub/public/qr]", err);
    return res.status(500).json({ success: false, error: "QR generation failed" });
  }
});

// ---------------------------------------------------------------------------
// ADMIN ENDPOINTS
// ---------------------------------------------------------------------------

router.use("/admin", (req: Request, res: Response, next) => {
  if (req.method !== "GET") {
    res.on("finish", () => {
      if (res.statusCode < 400) invalidatePublicCache();
    });
  }
  next();
});

// GET /api/qr-hub/admin — Full settings + all firms + analytics
router.get("/admin", qrHubAdminGuard, async (_req: Request, res: Response) => {
  try {
    await seedQrHubIfEmpty();
    const settings = await ensureSettings();
    const firms = await prisma.qrHubFirm.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: {
        contacts: { orderBy: { sortOrder: "asc" } },
        links: { orderBy: { sortOrder: "asc" } },
        locations: { orderBy: { sortOrder: "asc" } },
      },
    });
    return res.json({ success: true, data: { settings, firms } });
  } catch (err) {
    console.error("[qr-hub/admin]", err);
    return res.status(500).json({ success: false, error: "Failed to load QR Hub admin data" });
  }
});

// PATCH /api/qr-hub/admin/settings
router.patch("/admin/settings", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const b = req.body || {};
    const updated = await prisma.qrHubSettings.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        groupName: String(b.groupName || "Hindustan Projects Group"),
        groupTagline: String(b.groupTagline || ""),
        groupLogo: String(b.groupLogo || ""),
        coverImage: String(b.coverImage || ""),
        accentColor: String(b.accentColor || "#1B365D"),
        publicPath: String(b.publicPath || "/connect"),
        showGroupContacts: Boolean(b.showGroupContacts),
        groupEmail: String(b.groupEmail || ""),
        groupPhone: String(b.groupPhone || ""),
        groupWebsite: String(b.groupWebsite || ""),
      },
      update: {
        ...(b.groupName !== undefined ? { groupName: String(b.groupName) } : {}),
        ...(b.groupTagline !== undefined ? { groupTagline: String(b.groupTagline) } : {}),
        ...(b.groupLogo !== undefined ? { groupLogo: String(b.groupLogo) } : {}),
        ...(b.coverImage !== undefined ? { coverImage: String(b.coverImage) } : {}),
        ...(b.accentColor !== undefined ? { accentColor: String(b.accentColor) } : {}),
        ...(b.publicPath !== undefined ? { publicPath: String(b.publicPath) } : {}),
        ...(b.showGroupContacts !== undefined ? { showGroupContacts: Boolean(b.showGroupContacts) } : {}),
        ...(b.groupEmail !== undefined ? { groupEmail: String(b.groupEmail) } : {}),
        ...(b.groupPhone !== undefined ? { groupPhone: String(b.groupPhone) } : {}),
        ...(b.groupWebsite !== undefined ? { groupWebsite: String(b.groupWebsite) } : {}),
      },
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error("[qr-hub/admin/settings]", err);
    return res.status(500).json({ success: false, error: "Failed to update settings" });
  }
});

// POST /api/qr-hub/admin/firms
router.post("/admin/firms", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const b = req.body || {};
    const name = String(b.name || "").trim();
    if (!name) return res.status(400).json({ success: false, error: "Firm name is required" });

    let baseSlug = slugify(String(b.slug || name));
    let slug = baseSlug;
    let counter = 2;
    while (await prisma.qrHubFirm.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter++}`;
    }

    const maxOrder = await prisma.qrHubFirm.aggregate({ _max: { sortOrder: true } });
    const created = await prisma.qrHubFirm.create({
      data: {
        slug,
        name,
        tagline: String(b.tagline || ""),
        category: String(b.category || "Company"),
        about: String(b.about || ""),
        logo: String(b.logo || ""),
        coverImage: String(b.coverImage || ""),
        accentColor: String(b.accentColor || "#1B365D"),
        androidAppUrl: String(b.androidAppUrl || ""),
        iosAppUrl: String(b.iosAppUrl || ""),
        appName: String(b.appName || ""),
        googleReviewUrl: String(b.googleReviewUrl || ""),
        reviewTemplates: normalizeStringArray(b.reviewTemplates),
        showSaveContact: b.showSaveContact !== undefined ? Boolean(b.showSaveContact) : true,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      },
      include: { contacts: true, links: true, locations: true },
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    console.error("[qr-hub/admin/firms POST]", err);
    return res.status(500).json({ success: false, error: "Failed to create firm" });
  }
});

// PATCH /api/qr-hub/admin/firms/:id
router.patch("/admin/firms/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const b = req.body || {};

    let nextSlug: string | undefined;
    if (b.slug !== undefined) {
      const candidate = slugify(String(b.slug));
      const conflict = await prisma.qrHubFirm.findFirst({
        where: { slug: candidate, NOT: { id } },
      });
      if (conflict) {
        return res.status(409).json({ success: false, error: `Slug "${candidate}" is already in use` });
      }
      nextSlug = candidate;
    }

    const updated = await prisma.qrHubFirm.update({
      where: { id },
      data: {
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(b.name !== undefined ? { name: String(b.name).trim() } : {}),
        ...(b.tagline !== undefined ? { tagline: String(b.tagline) } : {}),
        ...(b.category !== undefined ? { category: String(b.category) } : {}),
        ...(b.about !== undefined ? { about: String(b.about) } : {}),
        ...(b.logo !== undefined ? { logo: String(b.logo) } : {}),
        ...(b.coverImage !== undefined ? { coverImage: String(b.coverImage) } : {}),
        ...(b.accentColor !== undefined ? { accentColor: String(b.accentColor) } : {}),
        ...(b.androidAppUrl !== undefined ? { androidAppUrl: String(b.androidAppUrl) } : {}),
        ...(b.iosAppUrl !== undefined ? { iosAppUrl: String(b.iosAppUrl) } : {}),
        ...(b.appName !== undefined ? { appName: String(b.appName) } : {}),
        ...(b.googleReviewUrl !== undefined ? { googleReviewUrl: String(b.googleReviewUrl) } : {}),
        ...(b.reviewTemplates !== undefined ? { reviewTemplates: normalizeStringArray(b.reviewTemplates) } : {}),
        ...(b.showSaveContact !== undefined ? { showSaveContact: Boolean(b.showSaveContact) } : {}),
        ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {}),
        ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
      },
      include: {
        contacts: { orderBy: { sortOrder: "asc" } },
        links: { orderBy: { sortOrder: "asc" } },
        locations: { orderBy: { sortOrder: "asc" } },
      },
    });
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error("[qr-hub/admin/firms PATCH]", err);
    return res.status(500).json({ success: false, error: "Failed to update firm" });
  }
});

// DELETE /api/qr-hub/admin/firms/:id
router.delete("/admin/firms/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    await prisma.qrHubFirm.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true });
  } catch (err) {
    console.error("[qr-hub/admin/firms DELETE]", err);
    return res.status(500).json({ success: false, error: "Failed to delete firm" });
  }
});

// POST /api/qr-hub/admin/firms/reorder
router.post("/admin/firms/reorder", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    await prisma.$transaction(
      ids.map((id, idx) =>
        prisma.qrHubFirm.update({ where: { id }, data: { sortOrder: idx + 1 } })
      )
    );
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to reorder firms" });
  }
});

// --- CONTACTS CRUD ---
router.post("/admin/firms/:firmId/contacts", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const firmId = String(req.params.firmId);
    const b = req.body || {};
    const maxOrder = await prisma.qrHubContact.aggregate({
      where: { firmId },
      _max: { sortOrder: true },
    });
    const created = await prisma.qrHubContact.create({
      data: {
        firmId,
        category: String(b.category || "General").trim(),
        name: String(b.name || "").trim(),
        role: String(b.role || "").trim(),
        email: String(b.email || "").trim(),
        phone: String(b.phone || "").trim(),
        whatsapp: String(b.whatsapp || "").trim(),
        sortOrder: (maxOrder._max?.sortOrder ?? 0) + 1,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      },
    });
    return res.status(201).json({ success: true, data: created });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to create contact" });
  }
});

router.patch("/admin/contacts/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const b = req.body || {};
    const updated = await prisma.qrHubContact.update({
      where: { id: String(req.params.id) },
      data: {
        ...(b.category !== undefined ? { category: String(b.category).trim() } : {}),
        ...(b.name !== undefined ? { name: String(b.name).trim() } : {}),
        ...(b.role !== undefined ? { role: String(b.role).trim() } : {}),
        ...(b.email !== undefined ? { email: String(b.email).trim() } : {}),
        ...(b.phone !== undefined ? { phone: String(b.phone).trim() } : {}),
        ...(b.whatsapp !== undefined ? { whatsapp: String(b.whatsapp).trim() } : {}),
        ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {}),
        ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
      },
    });
    return res.json({ success: true, data: updated });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to update contact" });
  }
});

router.delete("/admin/contacts/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    await prisma.qrHubContact.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to delete contact" });
  }
});

// --- LINKS CRUD ---
router.post("/admin/firms/:firmId/links", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const firmId = String(req.params.firmId);
    const b = req.body || {};
    const label = String(b.label || "").trim();
    const url = String(b.url || "").trim();
    if (!label || !url) {
      return res.status(400).json({ success: false, error: "Label and URL are required" });
    }
    const maxOrder = await prisma.qrHubLink.aggregate({
      where: { firmId },
      _max: { sortOrder: true },
    });
    const created = await prisma.qrHubLink.create({
      data: {
        firmId,
        platform: String(b.platform || "website"),
        label,
        url,
        category: String(b.category || "Social"),
        sortOrder: (maxOrder._max?.sortOrder ?? 0) + 1,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      },
    });
    return res.status(201).json({ success: true, data: created });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to create link" });
  }
});

router.patch("/admin/links/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const b = req.body || {};
    const updated = await prisma.qrHubLink.update({
      where: { id: String(req.params.id) },
      data: {
        ...(b.platform !== undefined ? { platform: String(b.platform) } : {}),
        ...(b.label !== undefined ? { label: String(b.label).trim() } : {}),
        ...(b.url !== undefined ? { url: String(b.url).trim() } : {}),
        ...(b.category !== undefined ? { category: String(b.category) } : {}),
        ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {}),
        ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
      },
    });
    return res.json({ success: true, data: updated });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to update link" });
  }
});

router.delete("/admin/links/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    await prisma.qrHubLink.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to delete link" });
  }
});

// --- LOCATIONS CRUD ---
router.post("/admin/firms/:firmId/locations", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const firmId = String(req.params.firmId);
    const b = req.body || {};
    const maxOrder = await prisma.qrHubLocation.aggregate({
      where: { firmId },
      _max: { sortOrder: true },
    });
    const created = await prisma.qrHubLocation.create({
      data: {
        firmId,
        label: String(b.label || "Head Office").trim(),
        address: String(b.address || "").trim(),
        timings: String(b.timings || "").trim(),
        mapUrl: String(b.mapUrl || "").trim(),
        mapEmbedUrl: String(b.mapEmbedUrl || "").trim(),
        officeImages: normalizeStringArray(b.officeImages),
        sortOrder: (maxOrder._max?.sortOrder ?? 0) + 1,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : true,
      },
    });
    return res.status(201).json({ success: true, data: created });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to create location" });
  }
});

router.patch("/admin/locations/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    const b = req.body || {};
    const updated = await prisma.qrHubLocation.update({
      where: { id: String(req.params.id) },
      data: {
        ...(b.label !== undefined ? { label: String(b.label).trim() } : {}),
        ...(b.address !== undefined ? { address: String(b.address).trim() } : {}),
        ...(b.timings !== undefined ? { timings: String(b.timings).trim() } : {}),
        ...(b.mapUrl !== undefined ? { mapUrl: String(b.mapUrl).trim() } : {}),
        ...(b.mapEmbedUrl !== undefined ? { mapEmbedUrl: String(b.mapEmbedUrl).trim() } : {}),
        ...(b.officeImages !== undefined ? { officeImages: normalizeStringArray(b.officeImages) } : {}),
        ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {}),
        ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
      },
    });
    return res.json({ success: true, data: updated });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to update location" });
  }
});

router.delete("/admin/locations/:id", qrHubAdminGuard, async (req: Request, res: Response) => {
  try {
    await prisma.qrHubLocation.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: "Failed to delete location" });
  }
});

export default router;
