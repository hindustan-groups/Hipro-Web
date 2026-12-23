import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser } from "../lib/auth";

const router = Router();

async function erpAuthGuard(req: Request, res: Response, next: NextFunction) {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const isStaffPortal = portalHeader === "staff";
    const user = isStaffPortal
      ? await getStaffSessionUser(req, res)
      : await getSessionUser(req, res);

    if (!user) return res.status(401).json({ success: false, message: "Unauthorized" });
    if (isStaffPortal && user.role === "admin") {
      return res.status(403).json({ success: false, message: "Forbidden — use /admin/work/erp" });
    }
    (req as any).user = user;
    (req as any).workPortal = isStaffPortal ? "staff" : "admin";
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}

function isErpManager(req: Request): boolean {
  if ((req as any).workPortal === "staff") return false;
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, "erp");
}

function canAccessErp(req: Request): boolean {
  if (isErpManager(req)) return true;
  const user = (req as any).user;
  return (
    hasPermission(user, "erp") ||
    hasPermission(user, "freshinbasket") ||
    hasPermission(user, "snaptech")
  );
}

function buildCode(prefix: string) {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${rand}`;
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

function computeGstBreakdown(
  items: Array<{ qty: number; rate: number; gstPercent: number }>,
  discountAmount = 0,
  placeOfSupplyState = "Rajasthan"
) {
  const subtotal = items.reduce((s, it) => s + it.qty * it.rate, 0);
  const safeDiscount = Math.max(0, Math.min(Number(discountAmount) || 0, subtotal));
  const taxableRatio = subtotal > 0 ? (subtotal - safeDiscount) / subtotal : 0;
  const gstTotal = items.reduce(
    (s, it) => s + it.qty * it.rate * taxableRatio * ((it.gstPercent || 0) / 100),
    0
  );
  const isInterState =
    Boolean(placeOfSupplyState) && placeOfSupplyState.trim().toLowerCase() !== "rajasthan";
  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount: Number(safeDiscount.toFixed(2)),
    gstTotal: Number(gstTotal.toFixed(2)),
    cgstTotal: isInterState ? 0 : Number((gstTotal / 2).toFixed(2)),
    sgstTotal: isInterState ? 0 : Number((gstTotal / 2).toFixed(2)),
    igstTotal: isInterState ? Number(gstTotal.toFixed(2)) : 0,
    grandTotal: Number((subtotal - safeDiscount + gstTotal).toFixed(2)),
  };
}

router.use(erpAuthGuard);

// =========================================================================
// INVENTORY & STOCK MOVEMENTS
// =========================================================================

router.get("/inventory", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "ERP access restricted" });
    const { ventureKey, officeKey, category, lowStockOnly, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = normalizeVentureKey(ventureKey);
    if (officeKey && officeKey !== "ALL") where.officeKey = normalizeOfficeKey(officeKey);
    if (category && category !== "ALL") where.category = category;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { supplierName: { contains: q, mode: "insensitive" } },
        { batchNo: { contains: q, mode: "insensitive" } },
      ];
    }

    const rawItems = await prisma.erpInventoryItem.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 500,
    });

    const items =
      lowStockOnly === "true"
        ? rawItems.filter((i) => i.currentStock <= i.lowStockThreshold)
        : rawItems;

    const lowStockCount = items.filter((i) => i.currentStock <= i.lowStockThreshold).length;
    const totalStockValue = items.reduce((s, i) => s + i.currentStock * i.unitCost, 0);

    return res.json({
      success: true,
      items,
      summary: { totalItems: items.length, lowStockCount, totalStockValue },
      isManager: isErpManager(req),
    });
  } catch (err) {
    console.error("ERP inventory list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load inventory" });
  }
});

router.post("/inventory", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const {
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      name,
      category = "MATERIAL",
      unit = "Nos",
      currentStock = 0,
      lowStockThreshold = 5,
      unitCost = 0,
      sellingPrice = 0,
      gstPercent = 18,
      taxInclusive = false,
      batchNo = "",
      expiryDate,
      preferredVendorId = "",
      hsnCode = "",
      barcode = "",
      imageUrl = "",
      supplierName = "",
      notes = "",
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Item name is required" });
    }

    const qty = Math.max(0, Number(currentStock) || 0);
    const item = await prisma.erpInventoryItem.create({
      data: {
        sku: buildCode("INV"),
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        name: String(name).trim(),
        category: String(category || "MATERIAL").trim(),
        unit: String(unit || "Nos").trim(),
        currentStock: qty,
        lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 0),
        unitCost: Math.max(0, Number(unitCost) || 0),
        sellingPrice: Math.max(0, Number(sellingPrice) || 0),
        gstPercent: Math.max(0, Number(gstPercent) || 0),
        taxInclusive: Boolean(taxInclusive),
        batchNo: String(batchNo || "").trim(),
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        preferredVendorId: preferredVendorId ? String(preferredVendorId).trim() : null,
        hsnCode: String(hsnCode || "").trim(),
        barcode: String(barcode || "").trim(),
        imageUrl: String(imageUrl || "").trim(),
        supplierName: String(supplierName || "").trim(),
        notes: String(notes || "").trim(),
      },
    });

    if (qty > 0) {
      await prisma.erpStockMovement.create({
        data: {
          itemId: item.id,
          type: "IN",
          quantity: qty,
          reference: "OPENING_STOCK",
          notes: "Initial stock entry",
          loggedById: user.id,
        },
      });
    }

    return res.status(201).json({ success: true, item, message: `Item added (${item.sku})` });
  } catch (err) {
    console.error("ERP create inventory error:", err);
    return res.status(500).json({ success: false, message: "Failed to add inventory item" });
  }
});

router.patch("/inventory/:id", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const id = String(req.params.id);
    const b = req.body || {};
    const data: any = {};
    if (typeof b.name === "string" && b.name.trim()) data.name = b.name.trim();
    if (typeof b.category === "string") data.category = b.category.trim();
    if (typeof b.unit === "string") data.unit = b.unit.trim();
    if (typeof b.ventureKey === "string") data.ventureKey = normalizeVentureKey(b.ventureKey);
    if (typeof b.officeKey === "string") data.officeKey = normalizeOfficeKey(b.officeKey);
    if (b.lowStockThreshold !== undefined) data.lowStockThreshold = Math.max(0, Number(b.lowStockThreshold) || 0);
    if (b.unitCost !== undefined) data.unitCost = Math.max(0, Number(b.unitCost) || 0);
    if (b.sellingPrice !== undefined) data.sellingPrice = Math.max(0, Number(b.sellingPrice) || 0);
    if (b.gstPercent !== undefined) data.gstPercent = Math.max(0, Number(b.gstPercent) || 0);
    if (b.taxInclusive !== undefined) data.taxInclusive = Boolean(b.taxInclusive);
    if (typeof b.batchNo === "string") data.batchNo = b.batchNo.trim();
    if (b.expiryDate !== undefined) data.expiryDate = b.expiryDate ? new Date(b.expiryDate) : null;
    if (b.preferredVendorId !== undefined) data.preferredVendorId = b.preferredVendorId ? String(b.preferredVendorId).trim() : null;
    if (typeof b.hsnCode === "string") data.hsnCode = b.hsnCode.trim();
    if (typeof b.barcode === "string") data.barcode = b.barcode.trim();
    if (typeof b.imageUrl === "string") data.imageUrl = b.imageUrl.trim();
    if (typeof b.supplierName === "string") data.supplierName = b.supplierName.trim();
    if (typeof b.notes === "string") data.notes = b.notes.trim();

    const updated = await prisma.erpInventoryItem.update({ where: { id }, data });
    return res.json({ success: true, item: updated, message: `Updated ${updated.name}` });
  } catch (err) {
    console.error("ERP update inventory error:", err);
    return res.status(500).json({ success: false, message: "Failed to update inventory item" });
  }
});

router.post("/inventory/:id/move", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const {
      type = "IN",
      quantity,
      reference = "",
      notes = "",
      fromOfficeKey = "",
      toOfficeKey = "",
      projectId = "",
    } = req.body || {};

    const qty = Number(quantity);
    if (!["IN", "OUT", "ADJUST", "TRANSFER"].includes(type) || !Number.isFinite(qty) || (type === "ADJUST" ? qty < 0 : qty <= 0)) {
      return res.status(400).json({ success: false, message: "Valid movement type and non-negative quantity required" });
    }

    const existing = await prisma.erpInventoryItem.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Inventory item not found" });

    if ((type === "OUT" || type === "TRANSFER") && qty > existing.currentStock) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock: only ${existing.currentStock} ${existing.unit} available`,
      });
    }

    const nextStock =
      type === "IN"
        ? existing.currentStock + qty
        : type === "OUT"
        ? existing.currentStock - qty
        : type === "TRANSFER"
        ? existing.currentStock - qty
        : qty;

    const cleanFrom = normalizeOfficeKey(fromOfficeKey || existing.officeKey);
    const cleanTo = toOfficeKey ? normalizeOfficeKey(toOfficeKey) : null;

    const [updated] = await prisma.$transaction(async (tx) => {
      const srcUpdated = await tx.erpInventoryItem.update({
        where: { id },
        data: { currentStock: nextStock },
      });
      await tx.erpStockMovement.create({
        data: {
          itemId: id,
          type,
          quantity: qty,
          fromOfficeKey: type === "TRANSFER" ? cleanFrom : "",
          toOfficeKey: type === "TRANSFER" ? (cleanTo || "") : "",
          projectId: projectId ? String(projectId).trim() : null,
          reference: String(reference || "").trim(),
          notes: String(notes || "").trim(),
          loggedById: user.id,
        },
      });
      if (type === "TRANSFER" && cleanTo && cleanTo !== cleanFrom) {
        const destItem = await tx.erpInventoryItem.findFirst({
          where: { name: existing.name, officeKey: cleanTo, ventureKey: existing.ventureKey },
        });
        if (destItem) {
          await tx.erpInventoryItem.update({
            where: { id: destItem.id },
            data: { currentStock: { increment: qty } },
          });
        } else {
          await tx.erpInventoryItem.create({
            data: {
              sku: buildCode("INV"),
              ventureKey: existing.ventureKey,
              officeKey: cleanTo,
              name: existing.name,
              category: existing.category,
              unit: existing.unit,
              currentStock: qty,
              lowStockThreshold: existing.lowStockThreshold,
              unitCost: existing.unitCost,
              sellingPrice: existing.sellingPrice,
              gstPercent: existing.gstPercent,
              taxInclusive: existing.taxInclusive,
              batchNo: existing.batchNo,
              hsnCode: existing.hsnCode,
              barcode: existing.barcode,
              supplierName: existing.supplierName,
              notes: `Transferred from ${cleanFrom}`,
            },
          });
        }
      }
      return [srcUpdated];
    });

    return res.json({
      success: true,
      item: updated,
      message:
        type === "TRANSFER" && cleanTo
          ? `Transferred ${qty} ${updated.unit} to ${cleanTo}`
          : `Stock updated to ${updated.currentStock} ${updated.unit}`,
    });
  } catch (err) {
    console.error("ERP stock move error:", err);
    return res.status(500).json({ success: false, message: "Failed to update stock" });
  }
});

router.delete("/inventory/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    await prisma.erpInventoryItem.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Item deleted" });
  } catch (err) {
    console.error("ERP delete inventory error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete item" });
  }
});

router.get("/movements", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const movements = await prisma.erpStockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        item: { select: { id: true, sku: true, name: true, unit: true, ventureKey: true } },
        loggedBy: { select: { id: true, name: true } },
      },
    });
    return res.json({ success: true, movements });
  } catch (err) {
    console.error("ERP movements error:", err);
    return res.status(500).json({ success: false, message: "Failed to load stock movements" });
  }
});

// =========================================================================
// COMPANY & STAFF ASSETS REGISTER (ERM)
// =========================================================================

router.get("/assets", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const { ventureKey, officeKey, status, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (officeKey && officeKey !== "ALL") where.officeKey = officeKey;
    if (status && status !== "ALL") where.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { assetCode: { contains: q, mode: "insensitive" } },
        { serialNo: { contains: q, mode: "insensitive" } },
      ];
    }

    const assets = await prisma.erpAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
      include: { assignedTo: { select: { id: true, name: true, department: true } } },
    });
    return res.json({ success: true, assets, isManager: isErpManager(req) });
  } catch (err) {
    console.error("ERP assets list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load assets" });
  }
});

router.post("/assets", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const {
      ventureKey = "HOLDING",
      officeKey = "bhilwara-hq",
      name,
      category = "IT_EQUIPMENT",
      serialNo = "",
      purchaseValue = 0,
      condition = "GOOD",
      warrantyUntil,
      imageUrl = "",
      assignedToId,
      notes = "",
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Asset name is required" });
    }

    const hasAssignee = Boolean(assignedToId && String(assignedToId).trim());
    const asset = await prisma.erpAsset.create({
      data: {
        assetCode: buildCode("AST"),
        ventureKey: String(ventureKey || "HOLDING").trim(),
        officeKey: String(officeKey || "bhilwara-hq").trim(),
        name: String(name).trim(),
        category: String(category || "IT_EQUIPMENT").trim(),
        serialNo: String(serialNo || "").trim(),
        purchaseValue: Number(purchaseValue) || 0,
        condition: String(condition || "GOOD").trim(),
        warrantyUntil: warrantyUntil ? new Date(warrantyUntil) : null,
        imageUrl: String(imageUrl || "").trim(),
        status: hasAssignee ? "ASSIGNED" : "AVAILABLE",
        assignedToId: hasAssignee ? String(assignedToId) : null,
        assignedAt: hasAssignee ? new Date() : null,
        notes: String(notes || "").trim(),
      },
      include: { assignedTo: { select: { id: true, name: true, department: true } } },
    });

    return res.status(201).json({ success: true, asset, message: `Asset registered (${asset.assetCode})` });
  } catch (err) {
    console.error("ERP create asset error:", err);
    return res.status(500).json({ success: false, message: "Failed to register asset" });
  }
});

router.patch("/assets/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const id = String(req.params.id);
    const { status, assignedToId, notes, name, category, serialNo, purchaseValue, condition, warrantyUntil, imageUrl, ventureKey, officeKey } = req.body || {};
    const data: any = {};
    if (typeof name === "string" && name.trim()) data.name = name.trim();
    if (typeof category === "string") data.category = category.trim();
    if (typeof serialNo === "string") data.serialNo = serialNo.trim();
    if (purchaseValue !== undefined) data.purchaseValue = Number(purchaseValue) || 0;
    if (typeof condition === "string") data.condition = condition.trim();
    if (warrantyUntil !== undefined) data.warrantyUntil = warrantyUntil ? new Date(warrantyUntil) : null;
    if (typeof imageUrl === "string") data.imageUrl = imageUrl.trim();
    if (typeof ventureKey === "string") data.ventureKey = ventureKey.trim();
    if (typeof officeKey === "string") data.officeKey = officeKey.trim();
    if (typeof notes === "string") data.notes = notes.trim();
    if (assignedToId !== undefined) {
      data.assignedToId = assignedToId ? String(assignedToId) : null;
      data.assignedAt = assignedToId ? new Date() : null;
      data.status = assignedToId ? "ASSIGNED" : status || "AVAILABLE";
    } else if (status) {
      data.status = status;
      if (status === "AVAILABLE") {
        data.assignedToId = null;
        data.assignedAt = null;
      }
    }
    const updated = await prisma.erpAsset.update({
      where: { id },
      data,
      include: { assignedTo: { select: { id: true, name: true, department: true } } },
    });
    return res.json({ success: true, asset: updated });
  } catch (err) {
    console.error("ERP update asset error:", err);
    return res.status(500).json({ success: false, message: "Failed to update asset" });
  }
});

router.delete("/assets/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    await prisma.erpAsset.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Asset deleted" });
  } catch (err) {
    console.error("ERP delete asset error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete asset" });
  }
});

// =========================================================================
// STAFF EXPENSE CLAIMS & APPROVALS
// =========================================================================

router.get("/expenses", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErpManager(req);
    const { ventureKey, status, search } = req.query as Record<string, string>;
    const where: any = {};
    if (!manager) where.employeeId = user.id;
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (status && status !== "ALL") where.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { expenseCode: { contains: q, mode: "insensitive" } },
      ];
    }

    const expenses = await prisma.erpExpense.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
      include: {
        employee: { select: { id: true, name: true, department: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
    });
    return res.json({ success: true, expenses, isManager: manager });
  } catch (err) {
    console.error("ERP expenses list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load expenses" });
  }
});

router.get("/expenses/imprest-summary", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErpManager(req);
    const where: any = manager ? {} : { employeeId: user.id };
    const all = await prisma.erpExpense.findMany({
      where,
      select: { employeeId: true, entryType: true, amount: true, status: true, employee: { select: { id: true, name: true } } },
    });
    let totalAdvances = 0;
    let totalClaims = 0;
    let totalOverheads = 0;
    const byStaff = new Map<string, { employeeId: string; name: string; advances: number; claims: number; netBalance: number }>();
    for (const ex of all) {
      if (ex.status === "REJECTED") continue;
      const amt = Number(ex.amount) || 0;
      const type = String(ex.entryType || "CLAIM").toUpperCase();
      if (type === "OVERHEAD") {
        totalOverheads += amt;
        continue;
      }
      const cur = byStaff.get(ex.employeeId) || {
        employeeId: ex.employeeId,
        name: ex.employee?.name || "Staff",
        advances: 0,
        claims: 0,
        netBalance: 0,
      };
      if (type === "ADVANCE") {
        totalAdvances += amt;
        cur.advances += amt;
      } else {
        totalClaims += amt;
        cur.claims += amt;
      }
      cur.netBalance = Number((cur.advances - cur.claims).toFixed(2));
      byStaff.set(ex.employeeId, cur);
    }
    return res.json({
      success: true,
      summary: {
        totalAdvances: Number(totalAdvances.toFixed(2)),
        totalClaims: Number(totalClaims.toFixed(2)),
        totalOverheads: Number(totalOverheads.toFixed(2)),
        staffBalances: Array.from(byStaff.values()),
      },
    });
  } catch (err) {
    console.error("Imprest summary error:", err);
    return res.status(500).json({ success: false, message: "Failed to load imprest summary" });
  }
});

router.post("/expenses", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const {
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      entryType = "CLAIM",
      paymentMode = "CASH",
      category = "TRAVEL",
      title,
      amount,
      expenseDate,
      receiptNote = "",
      receiptUrl = "",
    } = req.body || {};
    const numAmount = Number(amount);
    if (!title || !String(title).trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Expense title and positive amount required" });
    }
    const cleanType = ["CLAIM", "ADVANCE", "OVERHEAD"].includes(String(entryType).toUpperCase())
      ? String(entryType).toUpperCase()
      : "CLAIM";

    const expense = await prisma.erpExpense.create({
      data: {
        expenseCode: buildCode("EXP"),
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        entryType: cleanType,
        paymentMode: String(paymentMode || "CASH").trim().toUpperCase(),
        employeeId: user.id,
        category: String(category || "TRAVEL").trim(),
        title: String(title).trim(),
        amount: numAmount,
        expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
        receiptNote: String(receiptNote || "").trim(),
        receiptUrl: String(receiptUrl || "").trim(),
        status: "PENDING",
      },
      include: { employee: { select: { id: true, name: true, department: true } } },
    });

    return res.status(201).json({ success: true, expense, message: `Expense submitted (${expense.expenseCode})` });
  } catch (err) {
    console.error("ERP create expense error:", err);
    return res.status(500).json({ success: false, message: "Failed to submit expense" });
  }
});

router.patch("/expenses/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const { status, reviewNote = "" } = req.body || {};
    if (!["APPROVED", "REJECTED", "PAID"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const updated = await prisma.erpExpense.update({
      where: { id },
      data: { status, reviewedById: user.id, reviewedAt: new Date(), reviewNote: String(reviewNote || "").trim() },
      include: { employee: { select: { id: true, name: true } } },
    });

    await prisma.workNotification.create({
      data: {
        userId: updated.employeeId,
        title: `Expense ${updated.status}: ${updated.expenseCode}`,
        message: `${updated.title} (₹${updated.amount.toLocaleString("en-IN")}) marked ${updated.status}.`,
        relatedEntityType: "ERP_EXPENSE",
        relatedEntityId: updated.id,
      },
    }).catch(() => {});

    return res.json({ success: true, expense: updated, message: `Expense marked ${status}` });
  } catch (err) {
    console.error("ERP update expense error:", err);
    return res.status(500).json({ success: false, message: "Failed to update expense" });
  }
});

router.delete("/expenses/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErpManager(req);
    const id = String(req.params.id);
    const existing = await prisma.erpExpense.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Expense not found" });
    if (!manager && (existing.employeeId !== user.id || existing.status !== "PENDING")) {
      return res.status(403).json({ success: false, message: "Cannot delete this expense" });
    }
    await prisma.erpExpense.delete({ where: { id } });
    return res.json({ success: true, message: "Expense deleted" });
  } catch (err) {
    console.error("ERP delete expense error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete expense" });
  }
});

// =========================================================================
// CLIENT INVOICES & PAYMENT TRACKING
// =========================================================================

router.get("/invoices", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    const { ventureKey, status, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (status && status !== "ALL") where.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { invoiceNumber: { contains: q, mode: "insensitive" } },
        { clientName: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
      ];
    }

    const invoices = await prisma.erpInvoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
    });
    return res.json({ success: true, invoices });
  } catch (err) {
    console.error("ERP invoices list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load invoices" });
  }
});

router.post("/invoices", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    const user = (req as any).user;
    const {
      ventureKey = "GENERAL",
      officeKey = "hq-bhilwara",
      docType = "TAX_INVOICE",
      clientId = "",
      quotationId = "",
      clientName,
      companyName = "",
      phone = "",
      email = "",
      gstin = "",
      placeOfSupplyState = "Rajasthan",
      discountAmount = 0,
      notes = "",
      subject,
      items = [],
      dueDate,
    } = req.body || {};

    if (!clientName || !String(clientName).trim() || !subject || !String(subject).trim()) {
      return res.status(400).json({ success: false, message: "Client name and subject required" });
    }

    const cleanItems = (Array.isArray(items) ? items : []).map((it: any) => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const rate = Math.max(0, Number(it.rate) || 0);
      const gstPercent = Math.max(0, Number(it.gstPercent) || 0);
      const base = qty * rate;
      const gstAmt = (base * gstPercent) / 100;
      return {
        inventoryItemId: it.inventoryItemId ? String(it.inventoryItemId) : undefined,
        title: String(it.title || "Item").trim(),
        qty,
        unit: String(it.unit || "Nos").trim(),
        rate,
        gstPercent,
        amount: Number((base + gstAmt).toFixed(2)),
      };
    });

    const tax = computeGstBreakdown(cleanItems, Number(discountAmount) || 0, String(placeOfSupplyState || "Rajasthan"));

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const cleanDocType = ["TAX_INVOICE", "PROFORMA", "CHALLAN"].includes(String(docType).toUpperCase())
      ? String(docType).toUpperCase()
      : "TAX_INVOICE";
    const prefix = cleanDocType === "PROFORMA" ? "PI" : cleanDocType === "CHALLAN" ? "DC" : "INV";
    const invoiceNumber = `${prefix}-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const invoice = await prisma.erpInvoice.create({
      data: {
        invoiceNumber,
        docType: cleanDocType,
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        clientId: clientId ? String(clientId) : null,
        quotationId: quotationId ? String(quotationId) : null,
        clientName: String(clientName).trim(),
        companyName: String(companyName || "").trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim(),
        gstin: String(gstin || "").trim().toUpperCase(),
        placeOfSupplyState: String(placeOfSupplyState || "Rajasthan").trim(),
        subject: String(subject).trim(),
        notes: String(notes || "").trim(),
        itemsJson: JSON.stringify(cleanItems),
        subtotal: tax.subtotal,
        discountAmount: tax.discountAmount,
        gstTotal: tax.gstTotal,
        cgstTotal: tax.cgstTotal,
        sgstTotal: tax.sgstTotal,
        igstTotal: tax.igstTotal,
        grandTotal: tax.grandTotal,
        paidAmount: 0,
        status: "UNPAID",
        dueDate: dueDate ? new Date(dueDate) : null,
        createdById: user.id,
      },
    });

    return res.status(201).json({ success: true, invoice, message: `Invoice ${invoiceNumber} created!` });
  } catch (err) {
    console.error("ERP create invoice error:", err);
    return res.status(500).json({ success: false, message: "Failed to create invoice" });
  }
});

router.patch("/invoices/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    const id = String(req.params.id);
    const existing = await prisma.erpInvoice.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Invoice not found" });

    const b = req.body || {};
    const data: any = {};

    let effectiveGrandTotal = existing.grandTotal;
    if (Array.isArray(b.items)) {
      const cleanItems = b.items.map((it: any) => {
        const qty = Math.max(0, Number(it.qty) || 0);
        const rate = Math.max(0, Number(it.rate) || 0);
        const gstPercent = Math.max(0, Number(it.gstPercent) || 0);
        const base = qty * rate;
        return {
          inventoryItemId: it.inventoryItemId ? String(it.inventoryItemId) : undefined,
          title: String(it.title || "Item").trim(),
          qty,
          unit: String(it.unit || "Nos").trim(),
          rate,
          gstPercent,
          amount: Number((base + (base * gstPercent) / 100).toFixed(2)),
        };
      });
      const tax = computeGstBreakdown(
        cleanItems,
        b.discountAmount !== undefined ? Number(b.discountAmount) || 0 : existing.discountAmount || 0,
        String(b.placeOfSupplyState || existing.placeOfSupplyState || "Rajasthan")
      );
      data.itemsJson = JSON.stringify(cleanItems);
      data.subtotal = tax.subtotal;
      data.discountAmount = tax.discountAmount;
      data.gstTotal = tax.gstTotal;
      data.cgstTotal = tax.cgstTotal;
      data.sgstTotal = tax.sgstTotal;
      data.igstTotal = tax.igstTotal;
      data.grandTotal = tax.grandTotal;
      effectiveGrandTotal = tax.grandTotal;
    }

    if (typeof b.clientName === "string" && b.clientName.trim()) data.clientName = b.clientName.trim();
    if (typeof b.companyName === "string") data.companyName = b.companyName.trim();
    if (typeof b.phone === "string") data.phone = b.phone.trim();
    if (typeof b.email === "string") data.email = b.email.trim();
    if (typeof b.gstin === "string") data.gstin = b.gstin.trim().toUpperCase();
    if (typeof b.subject === "string" && b.subject.trim()) data.subject = b.subject.trim();
    if (typeof b.notes === "string") data.notes = b.notes.trim();
    if (b.dueDate !== undefined) data.dueDate = b.dueDate ? new Date(b.dueDate) : null;
    if (typeof b.placeOfSupplyState === "string") data.placeOfSupplyState = b.placeOfSupplyState.trim();

    let paidAmount = existing.paidAmount;
    if (b.addPayment !== undefined && b.addPayment !== "") {
      const addPayment = Number(b.addPayment);
      if (!Number.isFinite(addPayment) || addPayment <= 0) {
        return res.status(400).json({ success: false, message: "Payment amount must be a positive number" });
      }
      paidAmount = Math.min(effectiveGrandTotal, existing.paidAmount + addPayment);
      let history: any[] = [];
      try {
        history = JSON.parse(existing.paymentsJson || "[]");
        if (!Array.isArray(history)) history = [];
      } catch {
        history = [];
      }
      history.push({
        amount: Number(addPayment.toFixed(2)),
        mode: String(b.paymentMode || "BANK").trim().toUpperCase(),
        reference: String(b.paymentReference || "").trim(),
        date: new Date().toISOString(),
        recordedBy: (req as any).user?.name || "Admin",
      });
      data.paymentsJson = JSON.stringify(history);
    }
    const status =
      paidAmount >= effectiveGrandTotal
        ? "PAID"
        : paidAmount > 0
        ? "PARTIAL"
        : b.status || existing.status;

    data.paidAmount = Number(paidAmount.toFixed(2));
    data.status = status;

    const updated = await prisma.erpInvoice.update({
      where: { id },
      data,
    });
    return res.json({ success: true, invoice: updated, message: `Invoice updated (${updated.status})` });
  } catch (err) {
    console.error("ERP update invoice error:", err);
    return res.status(500).json({ success: false, message: "Failed to update invoice" });
  }
});

router.delete("/invoices/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    await prisma.erpInvoice.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Invoice deleted" });
  } catch (err) {
    console.error("ERP delete invoice error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete invoice" });
  }
});

// 1-Click Automation: Convert Quotation -> Tax Invoice
router.post("/invoices/from-quotation/:quotationId", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Admin/ERP Manager only" });
    const user = (req as any).user;
    const quotationId = String(req.params.quotationId);
    const quote = await prisma.crmQuotation.findUnique({ where: { id: quotationId } });
    if (!quote) return res.status(404).json({ success: false, message: "Quotation not found" });

    const existingInv = await prisma.erpInvoice.findFirst({
      where: {
        OR: [{ quotationId: quote.id }, { subject: { contains: `[${quote.quoteNumber}]` } }],
      },
    });
    if (existingInv) {
      return res.status(409).json({
        success: false,
        message: `Invoice ${existingInv.invoiceNumber} has already been generated for ${quote.quoteNumber}.`,
      });
    }

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const invoiceNumber = `INV-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const invoice = await prisma.erpInvoice.create({
      data: {
        invoiceNumber,
        docType: "TAX_INVOICE",
        ventureKey: normalizeVentureKey(quote.ventureKey),
        officeKey: normalizeOfficeKey(quote.officeKey),
        clientId: quote.clientId || null,
        quotationId: quote.id,
        clientName: quote.clientName,
        companyName: quote.companyName,
        phone: quote.phone,
        email: quote.email,
        gstin: (quote as any).gstin || "",
        placeOfSupplyState: (quote as any).placeOfSupplyState || "Rajasthan",
        discountAmount: Number((quote as any).discountAmount || 0),
        cgstTotal: Number((quote as any).cgstTotal || 0),
        sgstTotal: Number((quote as any).sgstTotal || 0),
        igstTotal: Number((quote as any).igstTotal || 0),
        subject: `${quote.subject} [${quote.quoteNumber}]`,
        itemsJson: quote.itemsJson,
        subtotal: quote.subtotal,
        gstTotal: quote.gstTotal,
        grandTotal: quote.grandTotal,
        paidAmount: 0,
        status: "UNPAID",
        dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        createdById: user.id,
      },
    });

    await prisma.crmQuotation.update({ where: { id: quote.id }, data: { status: "APPROVED" } }).catch(() => {});
    return res.status(201).json({ success: true, invoice, message: `Invoice ${invoiceNumber} generated from ${quote.quoteNumber}!` });
  } catch (err) {
    console.error("Quote to invoice error:", err);
    return res.status(500).json({ success: false, message: "Failed to convert quotation to invoice" });
  }
});

// =========================================================================
// VENDORS & PURCHASE ORDERS (PO -> AUTO INVENTORY STOCK IN)
// =========================================================================

router.get("/vendors", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const { ventureKey, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { vendorCode: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ];
    }
    const vendors = await prisma.erpVendor.findMany({ where, orderBy: { createdAt: "desc" }, take: 250 });
    return res.json({ success: true, vendors, isManager: isErpManager(req) });
  } catch (err) {
    console.error("ERP vendors error:", err);
    return res.status(500).json({ success: false, message: "Failed to load vendors" });
  }
});

router.post("/vendors", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const { ventureKey = "GENERAL", name, contactPerson = "", phone = "", email = "", gstin = "", city = "Bhilwara", address = "", category = "MATERIAL", notes = "" } = req.body || {};
    if (!name || !String(name).trim()) return res.status(400).json({ success: false, message: "Vendor name required" });

    const vendor = await prisma.erpVendor.create({
      data: {
        vendorCode: buildCode("VND"),
        ventureKey: normalizeVentureKey(ventureKey),
        name: String(name).trim(),
        contactPerson: String(contactPerson || "").trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim(),
        gstin: String(gstin || "").trim().toUpperCase(),
        city: String(city || "Bhilwara").trim(),
        address: String(address || "").trim(),
        category: String(category || "MATERIAL").trim(),
        notes: String(notes || "").trim(),
      },
    });
    return res.status(201).json({ success: true, vendor, message: `Vendor added (${vendor.vendorCode})` });
  } catch (err) {
    console.error("ERP create vendor error:", err);
    return res.status(500).json({ success: false, message: "Failed to add vendor" });
  }
});

router.patch("/vendors/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const id = String(req.params.id);
    const b = req.body || {};
    const data: any = {};
    if (typeof b.name === "string" && b.name.trim()) data.name = b.name.trim();
    if (typeof b.ventureKey === "string") data.ventureKey = normalizeVentureKey(b.ventureKey);
    if (typeof b.contactPerson === "string") data.contactPerson = b.contactPerson.trim();
    if (typeof b.phone === "string") data.phone = b.phone.trim();
    if (typeof b.email === "string") data.email = b.email.trim();
    if (typeof b.gstin === "string") data.gstin = b.gstin.trim().toUpperCase();
    if (typeof b.city === "string") data.city = b.city.trim();
    if (typeof b.address === "string") data.address = b.address.trim();
    if (typeof b.category === "string") data.category = b.category.trim();
    if (typeof b.notes === "string") data.notes = b.notes.trim();
    const vendor = await prisma.erpVendor.update({ where: { id }, data });
    return res.json({ success: true, vendor, message: `Updated ${vendor.name}` });
  } catch (err) {
    console.error("ERP update vendor error:", err);
    return res.status(500).json({ success: false, message: "Failed to update vendor" });
  }
});

router.post("/vendors/sync-empanelment", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const approved = await (prisma as any).vendorApplication.findMany({
      where: { status: { in: ["APPROVED", "EMPANELLED"] } },
      take: 250,
    });
    const existing = await prisma.erpVendor.findMany({ select: { name: true, phone: true, gstin: true } });
    let added = 0;
    for (const app of approved) {
      const name = String(app.companyName || app.contactPerson || "").trim();
      const phone = String(app.phone || "").trim();
      const gstin = String(app.gstNumber || app.gstin || "").trim().toUpperCase();
      if (!name) continue;
      const dup = existing.some(
        (v) =>
          (gstin && v.gstin && v.gstin.toUpperCase() === gstin) ||
          (phone && v.phone && v.phone === phone) ||
          v.name.toLowerCase() === name.toLowerCase()
      );
      if (dup) continue;
      await prisma.erpVendor.create({
        data: {
          vendorCode: buildCode("VND"),
          ventureKey: "GENERAL",
          name,
          contactPerson: String(app.contactPerson || "").trim(),
          phone,
          email: String(app.email || "").trim(),
          gstin,
          city: String(app.city || "Bhilwara").trim(),
          address: String(app.address || "").trim(),
          category: String(app.category || "MATERIAL").trim().toUpperCase(),
          notes: "Synced from Vendor Empanelment",
        },
      });
      existing.push({ name, phone, gstin });
      added += 1;
    }
    return res.json({ success: true, added, message: `Synced ${added} approved vendor(s) from Empanelment!` });
  } catch (err) {
    console.error("Vendor empanelment sync error:", err);
    return res.status(500).json({ success: false, message: "Failed to sync approved vendors" });
  }
});

router.delete("/vendors/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    await prisma.erpVendor.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "Vendor deleted" });
  } catch (err) {
    console.error("ERP delete vendor error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete vendor" });
  }
});

router.get("/purchase-orders", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const { ventureKey, officeKey, status, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (officeKey && officeKey !== "ALL") where.officeKey = officeKey;
    if (status && status !== "ALL") where.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { poNumber: { contains: q, mode: "insensitive" } },
        { vendorName: { contains: q, mode: "insensitive" } },
        { notes: { contains: q, mode: "insensitive" } },
      ];
    }
    const pos = await prisma.erpPurchaseOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { vendor: { select: { id: true, name: true, phone: true } } },
    });
    return res.json({ success: true, purchaseOrders: pos, isManager: isErpManager(req) });
  } catch (err) {
    console.error("ERP PO list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load purchase orders" });
  }
});

router.post("/purchase-orders", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const user = (req as any).user;
    const { ventureKey = "GENERAL", officeKey = "hq-bhilwara", vendorId, vendorName, items = [], expectedDate, billNumber = "", dueDate, notes = "" } = req.body || {};
    if (!vendorName || !String(vendorName).trim()) {
      return res.status(400).json({ success: false, message: "Vendor name is required" });
    }

    const cleanItems = (Array.isArray(items) ? items : []).map((it: any) => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const rate = Math.max(0, Number(it.rate) || 0);
      const gstPercent = Math.max(0, Number(it.gstPercent) || 0);
      const base = qty * rate;
      const gstAmt = (base * gstPercent) / 100;
      return {
        inventoryItemId: it.inventoryItemId ? String(it.inventoryItemId) : undefined,
        title: String(it.title || "Material").trim(),
        qty,
        unit: String(it.unit || "Nos").trim(),
        rate,
        gstPercent,
        amount: Number((base + gstAmt).toFixed(2)),
      };
    });

    const subtotal = cleanItems.reduce((s, it) => s + it.qty * it.rate, 0);
    const gstTotal = cleanItems.reduce((s, it) => s + (it.qty * it.rate * it.gstPercent) / 100, 0);
    const grandTotal = subtotal + gstTotal;
    const avgGstPercent = subtotal > 0 ? Number(((gstTotal / subtotal) * 100).toFixed(2)) : 0;

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const poNumber = `PO-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const po = await prisma.erpPurchaseOrder.create({
      data: {
        poNumber,
        billNumber: String(billNumber || "").trim(),
        ventureKey: normalizeVentureKey(ventureKey),
        officeKey: normalizeOfficeKey(officeKey),
        vendorId: vendorId ? String(vendorId) : null,
        vendorName: String(vendorName).trim(),
        itemsJson: JSON.stringify(cleanItems),
        subtotal: Number(subtotal.toFixed(2)),
        gstPercent: avgGstPercent,
        gstTotal: Number(gstTotal.toFixed(2)),
        grandTotal: Number(grandTotal.toFixed(2)),
        paidAmount: 0,
        paymentStatus: "UNPAID",
        dueDate: dueDate ? new Date(dueDate) : null,
        status: "ORDERED",
        expectedDate: expectedDate ? new Date(expectedDate) : null,
        notes: String(notes || "").trim(),
        createdById: user.id,
      },
    });
    return res.status(201).json({ success: true, purchaseOrder: po, message: `PO ${poNumber} created!` });
  } catch (err) {
    console.error("ERP create PO error:", err);
    return res.status(500).json({ success: false, message: "Failed to create purchase order" });
  }
});

router.patch("/purchase-orders/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const { status, billNumber, dueDate, paidAmount, addPayment } = req.body || {};
    const existing = await prisma.erpPurchaseOrder.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "PO not found" });
    const nextStatus = status || existing.status;
    if (!["DRAFT", "ORDERED", "RECEIVED", "CANCELLED"].includes(nextStatus)) {
      return res.status(400).json({ success: false, message: "Invalid PO status" });
    }
    if (existing.status === "RECEIVED" && nextStatus !== "RECEIVED") {
      return res.status(400).json({ success: false, message: "Received PO cannot be reverted because stock was already credited" });
    }
    if (existing.status === "CANCELLED" && nextStatus === "RECEIVED") {
      return res.status(400).json({ success: false, message: "Cancelled PO cannot be marked Received" });
    }

    const updateData: any = {
      status: nextStatus,
      receivedAt: nextStatus === "RECEIVED" ? (existing.receivedAt || new Date()) : existing.receivedAt,
    };
    if (billNumber !== undefined) updateData.billNumber = String(billNumber || "").trim();
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (addPayment !== undefined && Number(addPayment) > 0) {
      const nextPaid = Math.min(existing.grandTotal, Number(existing.paidAmount || 0) + Number(addPayment));
      updateData.paidAmount = Number(nextPaid.toFixed(2));
      updateData.paymentStatus = nextPaid >= existing.grandTotal ? "PAID" : "PARTIAL";
    } else if (paidAmount !== undefined) {
      const nextPaid = Math.max(0, Math.min(existing.grandTotal, Number(paidAmount) || 0));
      updateData.paidAmount = Number(nextPaid.toFixed(2));
      updateData.paymentStatus = nextPaid >= existing.grandTotal ? "PAID" : nextPaid > 0 ? "PARTIAL" : "UNPAID";
    }

    let stockAddedCount = 0;
    const updated = await prisma.$transaction(async (tx) => {
      const po = await tx.erpPurchaseOrder.update({
        where: { id },
        data: updateData,
      });

      // Automation: When PO transitions to RECEIVED once, auto-increment linked inventory items & update latest unitCost!
      if (nextStatus === "RECEIVED" && existing.status !== "RECEIVED") {
        let items: any[] = [];
        try {
          items = JSON.parse(existing.itemsJson || "[]");
        } catch {
          items = [];
        }
        for (const it of items) {
          if (it.inventoryItemId && Number(it.qty) > 0) {
            const invItem = await tx.erpInventoryItem.findUnique({ where: { id: String(it.inventoryItemId) }, select: { id: true, unitCost: true } });
            if (!invItem) continue;
            await tx.erpInventoryItem.update({
              where: { id: invItem.id },
              data: {
                currentStock: { increment: Number(it.qty) },
                unitCost: Number(it.rate) > 0 ? Number(it.rate) : invItem.unitCost,
              },
            });
            await tx.erpStockMovement.create({
              data: {
                itemId: invItem.id,
                type: "IN",
                quantity: Number(it.qty),
                reference: `PO:${existing.poNumber}`,
                notes: `Auto stock-in from ${existing.vendorName}`,
                loggedById: user.id,
              },
            });
            stockAddedCount += 1;
          }
        }
      }
      return po;
    });

    return res.json({
      success: true,
      purchaseOrder: updated,
      message: stockAddedCount > 0 ? `PO Received & ${stockAddedCount} inventory item(s) auto-stocked!` : `PO marked ${nextStatus}`,
    });
  } catch (err) {
    console.error("ERP update PO error:", err);
    return res.status(500).json({ success: false, message: "Failed to update PO" });
  }
});

router.delete("/purchase-orders/:id", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "ERP Manager only" });
    await prisma.erpPurchaseOrder.delete({ where: { id: String(req.params.id) } });
    return res.json({ success: true, message: "PO deleted" });
  } catch (err) {
    console.error("ERP delete PO error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete PO" });
  }
});

router.get("/automation-alerts", async (req: Request, res: Response) => {
  try {
    if (!isErpManager(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const [allItems, unpaidInvoices, pendingExpenses, overdueFollowUps, pendingReports] = await Promise.all([
      prisma.erpInventoryItem.findMany({ select: { currentStock: true, lowStockThreshold: true } }),
      prisma.erpInvoice.count({ where: { status: { in: ["UNPAID", "PARTIAL", "OVERDUE"] } } }),
      prisma.erpExpense.count({ where: { status: "PENDING" } }),
      prisma.crmLead.count({ where: { nextFollowUpAt: { lt: new Date() }, stage: { notIn: ["WON", "LOST"] } } }),
      prisma.dailyWorkReport.count({ where: { status: "SUBMITTED" } }),
    ]);
    const lowStockCount = allItems.filter((i) => i.currentStock <= i.lowStockThreshold).length;
    return res.json({
      success: true,
      alerts: { lowStockCount, unpaidInvoices, pendingExpenses, overdueFollowUps, pendingReports },
    });
  } catch (err) {
    console.error("Automation alerts error:", err);
    return res.status(500).json({ success: false, message: "Failed to load alerts" });
  }
});

export default router;
