import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser } from "../lib/auth";

const router = Router();

async function cashbookAuthGuard(req: Request, res: Response, next: NextFunction) {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const isStaffPortal = portalHeader === "staff";
    const user = isStaffPortal ? await getStaffSessionUser(req, res) : await getSessionUser(req, res);
    if (!user) return res.status(401).json({ success: false, message: "Unauthorized" });
    (req as any).user = user;
    (req as any).workPortal = isStaffPortal ? "staff" : "admin";
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}

function canUseCashbook(req: Request): boolean {
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, ["cashbook", "erp"]);
}

function isCashbookAdmin(req: Request): boolean {
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, ["cashbook", "erp"]);
}

function getIstDateKey(d = new Date()): string {
  return new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

function normalizeVentureKey(v?: unknown): string {
  const raw = String(v || "").trim().toUpperCase();
  if (!raw || raw === "HOLDING") return "GENERAL";
  return raw;
}

function normalizeOfficeKey(o?: unknown): string {
  const raw = String(o || "").trim().toLowerCase();
  if (!raw || raw === "bhilwara-hq" || raw === "jaipur_hq") return "hq-bhilwara";
  return raw;
}

function buildEntryCode(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `CSH-${Date.now().toString(36).slice(-3).toUpperCase()}${rand}`;
}

router.use(cashbookAuthGuard);

// GET /api/cashbook — Daily / Monthly Money IN & OUT Ledger with live balances
router.get("/", async (req: Request, res: Response) => {
  try {
    if (!canUseCashbook(req)) {
      return res.status(403).json({ success: false, message: "Cashbook access required" });
    }

    const { date, month, fromDate, toDate, entryType, paymentMode, ventureKey, search } =
      req.query as Record<string, string>;

    const where: any = {};
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      where.date = date;
    } else if (fromDate || toDate) {
      where.date = {};
      if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) where.date.gte = fromDate;
      if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) where.date.lte = toDate;
    } else if (month && /^\d{4}-\d{2}$/.test(month)) {
      where.date = { startsWith: month };
    }

    if (entryType === "IN" || entryType === "OUT") where.entryType = entryType;
    if (paymentMode && paymentMode !== "ALL") where.paymentMode = paymentMode.toUpperCase();
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = normalizeVentureKey(ventureKey);
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { partyName: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
        { billRef: { contains: q, mode: "insensitive" } },
        { entryCode: { contains: q, mode: "insensitive" } },
      ];
    }

    const todayKey = getIstDateKey();

    const [entries, allForTotals] = await Promise.all([
      (prisma as any).cashbookEntry.findMany({
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 1000,
      }),
      (prisma as any).cashbookEntry.findMany({
        select: { date: true, entryType: true, amount: true, paymentMode: true, ventureKey: true },
      }),
    ]);

    // Fetch creator names cleanly
    const creatorIds = Array.from(new Set(entries.map((e: any) => e.createdById).filter(Boolean))) as string[];
    const creators = creatorIds.length
      ? await prisma.adminUser.findMany({
          where: { id: { in: creatorIds } },
          select: { id: true, name: true },
        })
      : [];
    const creatorMap = new Map(creators.map((c) => [c.id, c.name]));

    const enrichedEntries = entries.map((e: any) => ({
      ...e,
      createdByName: creatorMap.get(e.createdById) || "Admin",
    }));

    let todayIn = 0;
    let todayOut = 0;
    let totalInAll = 0;
    let totalOutAll = 0;
    let cashBalance = 0;
    let upiBankBalance = 0;

    for (const row of allForTotals) {
      const amt = Number(row.amount) || 0;
      const isIn = row.entryType === "IN";
      if (row.date === todayKey) {
        if (isIn) todayIn += amt;
        else todayOut += amt;
      }
      if (isIn) totalInAll += amt;
      else totalOutAll += amt;

      const delta = isIn ? amt : -amt;
      if (String(row.paymentMode || "CASH").toUpperCase() === "CASH") cashBalance += delta;
      else upiBankBalance += delta;
    }

    let periodIn = 0;
    let periodOut = 0;
    for (const row of entries) {
      const amt = Number(row.amount) || 0;
      if (row.entryType === "IN") periodIn += amt;
      else periodOut += amt;
    }

    return res.json({
      success: true,
      todayKey,
      entries: enrichedEntries,
      summary: {
        todayIn: Number(todayIn.toFixed(2)),
        todayOut: Number(todayOut.toFixed(2)),
        todayNet: Number((todayIn - todayOut).toFixed(2)),
        periodIn: Number(periodIn.toFixed(2)),
        periodOut: Number(periodOut.toFixed(2)),
        periodNet: Number((periodIn - periodOut).toFixed(2)),
        totalInAll: Number(totalInAll.toFixed(2)),
        totalOutAll: Number(totalOutAll.toFixed(2)),
        closingBalance: Number((totalInAll - totalOutAll).toFixed(2)),
        cashBalance: Number(cashBalance.toFixed(2)),
        upiBankBalance: Number(upiBankBalance.toFixed(2)),
      },
      isManager: isCashbookAdmin(req),
    });
  } catch (err) {
    console.error("Cashbook list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load daily cashbook" });
  }
});

// POST /api/cashbook — Quick add Money IN or Money OUT
router.post("/", async (req: Request, res: Response) => {
  try {
    if (!canUseCashbook(req)) {
      return res.status(403).json({ success: false, message: "Cashbook access required" });
    }
    const user = (req as any).user;
    const {
      date,
      entryType = "OUT",
      amount,
      category = "Other",
      paymentMode = "CASH",
      partyName = "",
      description = "",
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      billRef = "",
      receiptUrl = "",
    } = req.body || {};

    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      return res.status(400).json({ success: false, message: "Please enter a valid positive amount" });
    }
    const cleanType = String(entryType).toUpperCase() === "IN" ? "IN" : "OUT";
    const cleanDate = date && /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? String(date) : getIstDateKey();

    const entry = await (prisma as any).cashbookEntry.create({
      data: {
        entryCode: buildEntryCode(),
        date: cleanDate,
        entryType: cleanType,
        amount: Number(numAmt.toFixed(2)),
        category: String(category || "Other").trim(),
        paymentMode: ["CASH", "UPI", "BANK", "CHEQUE"].includes(String(paymentMode).toUpperCase())
          ? String(paymentMode).toUpperCase()
          : "CASH",
        partyName: String(partyName || "").trim(),
        description: String(description || "").trim(),
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        billRef: String(billRef || "").trim(),
        receiptUrl: String(receiptUrl || "").trim(),
        createdById: user.id,
      },
    });

    return res.status(201).json({
      success: true,
      entry: { ...entry, createdByName: user.name || "Admin" },
      message: cleanType === "IN" ? `Money IN (₹${numAmt.toLocaleString("en-IN")}) saved!` : `Money OUT (₹${numAmt.toLocaleString("en-IN")}) saved!`,
    });
  } catch (err) {
    console.error("Cashbook create error:", err);
    return res.status(500).json({ success: false, message: "Failed to save cashbook entry" });
  }
});

// PATCH /api/cashbook/:id — Edit entry
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    if (!isCashbookAdmin(req)) {
      return res.status(403).json({ success: false, message: "Cashbook access required" });
    }
    const id = String(req.params.id);
    const b = req.body || {};
    const data: any = {};

    if (b.date && /^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) data.date = String(b.date);
    if (b.entryType === "IN" || b.entryType === "OUT") data.entryType = b.entryType;
    if (b.amount !== undefined) {
      const n = Number(b.amount);
      if (!Number.isFinite(n) || n <= 0) {
        return res.status(400).json({ success: false, message: "Amount must be positive" });
      }
      data.amount = Number(n.toFixed(2));
    }
    if (typeof b.category === "string") data.category = b.category.trim();
    if (typeof b.paymentMode === "string") {
      const m = b.paymentMode.toUpperCase();
      if (["CASH", "UPI", "BANK", "CHEQUE"].includes(m)) data.paymentMode = m;
    }
    if (typeof b.partyName === "string") data.partyName = b.partyName.trim();
    if (typeof b.description === "string") data.description = b.description.trim();
    if (typeof b.ventureKey === "string") data.ventureKey = normalizeVentureKey(b.ventureKey);
    if (typeof b.officeKey === "string") data.officeKey = normalizeOfficeKey(b.officeKey);
    if (typeof b.billRef === "string") data.billRef = b.billRef.trim();
    if (typeof b.receiptUrl === "string") data.receiptUrl = b.receiptUrl.trim();

    const updated = await (prisma as any).cashbookEntry.update({ where: { id }, data });
    return res.json({ success: true, entry: updated, message: "Cashbook entry updated!" });
  } catch (err) {
    console.error("Cashbook update error:", err);
    return res.status(500).json({ success: false, message: "Failed to update cashbook entry" });
  }
});

// DELETE /api/cashbook/:id
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    if (!isCashbookAdmin(req)) {
      return res.status(403).json({ success: false, message: "Cashbook access required" });
    }
    await (prisma as any).cashbookEntry.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Entry deleted" });
  } catch (err) {
    console.error("Cashbook delete error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete cashbook entry" });
  }
});

export default router;
