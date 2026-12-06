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
  return user?.role === "admin" || hasPermission(user, "work-manage") || hasPermission(user, "erp");
}

function canAccessErp(req: Request): boolean {
  if (isErpManager(req)) return true;
  const user = (req as any).user;
  return (
    hasPermission(user, "erp") ||
    hasPermission(user, "freshinbasket") ||
    hasPermission(user, "snaptech") ||
    hasPermission(user, "work-manage")
  );
}

function buildCode(prefix: string) {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${rand}`;
}

router.use(erpAuthGuard);

// =========================================================================
// INVENTORY & STOCK MOVEMENTS
// =========================================================================

router.get("/inventory", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "ERP access restricted" });
    const { ventureKey, officeKey, lowStockOnly, search } = req.query as Record<string, string>;
    const where: any = {};
    if (ventureKey && ventureKey !== "ALL") where.ventureKey = ventureKey;
    if (officeKey && officeKey !== "ALL") where.officeKey = officeKey;
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { supplierName: { contains: q, mode: "insensitive" } },
      ];
    }

    let items = await prisma.erpInventoryItem.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 250,
    });

    const lowStockCount = items.filter((i) => i.currentStock <= i.lowStockThreshold).length;
    const totalStockValue = items.reduce((s, i) => s + i.currentStock * i.unitCost, 0);

    if (lowStockOnly === "true") {
      items = items.filter((i) => i.currentStock <= i.lowStockThreshold);
    }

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
      ventureKey = "HOLDING",
      officeKey = "bhilwara-hq",
      name,
      category = "MATERIAL",
      unit = "Nos",
      currentStock = 0,
      lowStockThreshold = 5,
      unitCost = 0,
      supplierName = "",
      notes = "",
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Item name is required" });
    }

    const qty = Number(currentStock) || 0;
    const item = await prisma.erpInventoryItem.create({
      data: {
        sku: buildCode("INV"),
        ventureKey: String(ventureKey || "HOLDING").trim(),
        officeKey: String(officeKey || "bhilwara-hq").trim(),
        name: String(name).trim(),
        category: String(category || "MATERIAL").trim(),
        unit: String(unit || "Nos").trim(),
        currentStock: qty,
        lowStockThreshold: Number(lowStockThreshold) || 0,
        unitCost: Number(unitCost) || 0,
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

router.post("/inventory/:id/move", async (req: Request, res: Response) => {
  try {
    if (!canAccessErp(req)) return res.status(403).json({ success: false, message: "Forbidden" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const { type = "IN", quantity, reference = "", notes = "" } = req.body || {};

    const qty = Number(quantity);
    if (!["IN", "OUT", "ADJUST"].includes(type) || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: "Valid movement type and positive quantity required" });
    }

    const existing = await prisma.erpInventoryItem.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Inventory item not found" });

    const nextStock =
      type === "IN"
        ? existing.currentStock + qty
        : type === "OUT"
        ? Math.max(0, existing.currentStock - qty)
        : qty;

    const [updated] = await prisma.$transaction([
      prisma.erpInventoryItem.update({
        where: { id },
        data: { currentStock: nextStock },
      }),
      prisma.erpStockMovement.create({
        data: {
          itemId: id,
          type,
          quantity: qty,
          reference: String(reference || "").trim(),
          notes: String(notes || "").trim(),
          loggedById: user.id,
        },
      }),
    ]);

    return res.json({ success: true, item: updated, message: `Stock updated to ${updated.currentStock} ${updated.unit}` });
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
    const { status, assignedToId, notes } = req.body || {};
    const data: any = {};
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

router.post("/expenses", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { ventureKey = "HOLDING", officeKey = "bhilwara-hq", category = "TRAVEL", title, amount, expenseDate, receiptNote = "" } = req.body || {};
    const numAmount = Number(amount);
    if (!title || !String(title).trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Expense title and positive amount required" });
    }

    const expense = await prisma.erpExpense.create({
      data: {
        expenseCode: buildCode("EXP"),
        ventureKey: String(ventureKey || "HOLDING").trim(),
        officeKey: String(officeKey || "bhilwara-hq").trim(),
        employeeId: user.id,
        category: String(category || "TRAVEL").trim(),
        title: String(title).trim(),
        amount: numAmount,
        expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
        receiptNote: String(receiptNote || "").trim(),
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
    const { ventureKey = "HOLDING", officeKey = "bhilwara-hq", clientName, companyName = "", phone = "", email = "", gstin = "", subject, items = [], dueDate } = req.body || {};

    if (!clientName || !String(clientName).trim() || !subject || !String(subject).trim()) {
      return res.status(400).json({ success: false, message: "Client name and subject required" });
    }

    const cleanItems = (Array.isArray(items) ? items : []).map((it: any) => {
      const qty = Number(it.qty) || 0;
      const rate = Number(it.rate) || 0;
      const gstPercent = Number(it.gstPercent) || 0;
      const base = qty * rate;
      const gstAmt = (base * gstPercent) / 100;
      return {
        title: String(it.title || "Item").trim(),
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

    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    const ymd = ist.toISOString().slice(0, 10).replace(/-/g, "");
    const invoiceNumber = `INV-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const invoice = await prisma.erpInvoice.create({
      data: {
        invoiceNumber,
        ventureKey: String(ventureKey || "HOLDING").trim(),
        officeKey: String(officeKey || "bhilwara-hq").trim(),
        clientName: String(clientName).trim(),
        companyName: String(companyName || "").trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim(),
        gstin: String(gstin || "").trim(),
        subject: String(subject).trim(),
        itemsJson: JSON.stringify(cleanItems),
        subtotal: Number(subtotal.toFixed(2)),
        gstTotal: Number(gstTotal.toFixed(2)),
        grandTotal: Number(grandTotal.toFixed(2)),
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

    const addPayment = Number(req.body?.addPayment) || 0;
    const paidAmount = Math.min(existing.grandTotal, existing.paidAmount + addPayment);
    const status =
      paidAmount >= existing.grandTotal
        ? "PAID"
        : paidAmount > 0
        ? "PARTIAL"
        : req.body?.status || existing.status;

    const updated = await prisma.erpInvoice.update({
      where: { id },
      data: { paidAmount: Number(paidAmount.toFixed(2)), status },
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

export default router;
