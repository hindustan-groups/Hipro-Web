import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser } from "../lib/auth";

const router = Router();

async function ermAuthGuard(req: Request, res: Response, next: NextFunction) {
  try {
    const portalHeader = String(req.headers["x-work-portal"] || "").toLowerCase();
    const isStaffPortal = portalHeader === "staff";
    const user = isStaffPortal
      ? await getStaffSessionUser(req, res)
      : await getSessionUser(req, res);

    if (!user) return res.status(401).json({ success: false, message: "Unauthorized" });
    if (isStaffPortal && user.role === "admin") {
      return res.status(403).json({ success: false, message: "Forbidden — use /admin/work/payroll" });
    }
    (req as any).user = user;
    (req as any).workPortal = isStaffPortal ? "staff" : "admin";
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
}

function isErmManager(req: Request): boolean {
  if ((req as any).workPortal === "staff") return false;
  const user = (req as any).user;
  return user?.role === "admin" || hasPermission(user, "work-manage") || hasPermission(user, "erm");
}

router.use(ermAuthGuard);

// =========================================================================
// SALARY PROFILES (ADMIN / ERM MANAGER)
// =========================================================================

router.get("/profiles", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const staff = await prisma.adminUser.findMany({
      where: { status: "ACTIVE", role: "employee" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        employeeCode: true,
        designation: true,
        department: true,
        salaryProfile: true,
      },
    });
    return res.json({ success: true, staff });
  } catch (err) {
    console.error("ERM profiles error:", err);
    return res.status(500).json({ success: false, message: "Failed to load salary profiles" });
  }
});

router.put("/profiles/:employeeId", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const employeeId = String(req.params.employeeId);
    const { baseSalary = 0, hra = 0, allowances = 0, pfDeduction = 0, tdsDeduction = 0, bankAccount = "", ifscCode = "", upiId = "" } = req.body || {};

    const profile = await prisma.ermSalaryProfile.upsert({
      where: { employeeId },
      update: {
        baseSalary: Number(baseSalary) || 0,
        hra: Number(hra) || 0,
        allowances: Number(allowances) || 0,
        pfDeduction: Number(pfDeduction) || 0,
        tdsDeduction: Number(tdsDeduction) || 0,
        bankAccount: String(bankAccount || "").trim(),
        ifscCode: String(ifscCode || "").trim().toUpperCase(),
        upiId: String(upiId || "").trim(),
      },
      create: {
        employeeId,
        baseSalary: Number(baseSalary) || 0,
        hra: Number(hra) || 0,
        allowances: Number(allowances) || 0,
        pfDeduction: Number(pfDeduction) || 0,
        tdsDeduction: Number(tdsDeduction) || 0,
        bankAccount: String(bankAccount || "").trim(),
        ifscCode: String(ifscCode || "").trim().toUpperCase(),
        upiId: String(upiId || "").trim(),
      },
    });

    return res.json({ success: true, profile, message: "Salary profile saved" });
  } catch (err) {
    console.error("ERM save profile error:", err);
    return res.status(500).json({ success: false, message: "Failed to save salary profile" });
  }
});

// =========================================================================
// PAYSLIPS & MONTHLY PAYROLL GENERATOR
// =========================================================================

router.get("/payslips", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErmManager(req);
    const month = String(req.query.month || "").trim();
    const statusFilter = String(req.query.status || "").trim().toUpperCase();
    const where: any = {};
    if (month && month.toUpperCase() !== "ALL") where.month = month;
    if (!manager) {
      where.employeeId = user.id;
      where.status = { in: ["APPROVED", "PAID"] };
    } else if (statusFilter === "PENDING") {
      where.status = { in: ["DRAFT", "APPROVED"] };
    } else if (["DRAFT", "APPROVED", "PAID"].includes(statusFilter)) {
      where.status = statusFilter;
    }

    const slips = await prisma.ermPayrollSlip.findMany({
      where,
      orderBy: [{ month: "desc" }, { createdAt: "desc" }],
      take: 300,
      include: {
        employee: { select: { id: true, name: true, employeeCode: true, designation: true, department: true } },
      },
    });

    let summary = { pendingTotal: 0, pendingCount: 0, paidTotal: 0, paidCount: 0 };
    if (manager) {
      const allForSummary = await prisma.ermPayrollSlip.findMany({
        select: { netPay: true, status: true },
      });
      for (const s of allForSummary) {
        if (s.status === "PAID") {
          summary.paidTotal += Number(s.netPay) || 0;
          summary.paidCount += 1;
        } else {
          summary.pendingTotal += Number(s.netPay) || 0;
          summary.pendingCount += 1;
        }
      }
    }

    return res.json({ success: true, slips, summary, isManager: manager });
  } catch (err) {
    console.error("ERM payslips error:", err);
    return res.status(500).json({ success: false, message: "Failed to load payslips" });
  }
});

router.post("/payroll/generate", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const month = String(req.body?.month || "").trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ success: false, message: "Valid month (YYYY-MM) is required" });
    }

    const [year, mon] = month.split("-").map(Number);
    const monthStart = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(year, mon, 0, 23, 59, 59, 999));
    const monthStartStr = `${month}-01`;
    const monthEndStr = monthEnd.toISOString().slice(0, 10);

    const [staff, checkIns, leaves, expenses] = await Promise.all([
      prisma.adminUser.findMany({
        where: { status: "ACTIVE", role: "employee" },
        include: { salaryProfile: true },
      }),
      prisma.fieldCheckIn.findMany({
        where: { timestamp: { gte: monthStart, lte: monthEnd } },
        select: { employeeId: true, timestamp: true },
      }),
      prisma.leaveRequest.findMany({
        where: { status: "APPROVED", fromDate: { lte: monthEndStr }, toDate: { gte: monthStartStr } },
        select: { employeeId: true, leaveType: true, fromDate: true, toDate: true },
      }),
      prisma.erpExpense.findMany({
        where: { status: "APPROVED", expenseDate: { gte: monthStart, lte: monthEnd } },
        select: { employeeId: true, amount: true },
      }),
    ]);

    let generatedCount = 0;
    for (const emp of staff) {
      const prof = emp.salaryProfile;
      const grossSalary = prof ? prof.baseSalary + prof.hra + prof.allowances : 0;
      const deductions = prof ? prof.pfDeduction + prof.tdsDeduction : 0;

      const presentSet = new Set(
        checkIns
          .filter((c) => c.employeeId === emp.id)
          .map((c) => new Date(c.timestamp.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10))
      );

      let paidLeaveDays = 0;
      let unpaidLeaveDays = 0;
      for (const lv of leaves.filter((l) => l.employeeId === emp.id)) {
        const s = Math.max(new Date(`${lv.fromDate}T00:00:00Z`).getTime(), monthStart.getTime());
        const e = Math.min(new Date(`${lv.toDate}T23:59:59Z`).getTime(), monthEnd.getTime());
        const days = Math.max(1, Math.round((e - s) / (24 * 60 * 60 * 1000)));
        if (lv.leaveType === "UNPAID") unpaidLeaveDays += days;
        else paidLeaveDays += days;
      }

      const reimbursements = expenses
        .filter((ex) => ex.employeeId === emp.id)
        .reduce((sum, ex) => sum + (Number(ex.amount) || 0), 0);

      const perDay = grossSalary / 30;
      const unpaidCut = unpaidLeaveDays * perDay;
      const netPay = Math.max(0, Math.round(grossSalary + reimbursements - deductions - unpaidCut));

      const slipNumber = `PAY-${month.replace("-", "")}-${emp.id.slice(-4).toUpperCase()}`;

      await prisma.ermPayrollSlip.upsert({
        where: { month_employeeId: { month, employeeId: emp.id } },
        update: {
          presentDays: presentSet.size,
          paidLeaveDays,
          unpaidLeaveDays,
          grossSalary: Math.round(grossSalary),
          reimbursements: Math.round(reimbursements),
          deductions: Math.round(deductions + unpaidCut),
          netPay,
        },
        create: {
          slipNumber,
          month,
          employeeId: emp.id,
          presentDays: presentSet.size,
          paidLeaveDays,
          unpaidLeaveDays,
          grossSalary: Math.round(grossSalary),
          reimbursements: Math.round(reimbursements),
          deductions: Math.round(deductions + unpaidCut),
          netPay,
          status: "DRAFT",
        },
      });
      generatedCount += 1;
    }

    return res.json({ success: true, generatedCount, message: `Generated/Updated payroll for ${generatedCount} staff (${month})` });
  } catch (err) {
    console.error("ERM generate payroll error:", err);
    return res.status(500).json({ success: false, message: "Failed to generate payroll" });
  }
});

// POST /api/erm/payroll/manual — Add or update past/current month attendance & salary entry
router.post("/payroll/manual", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const {
      employeeId,
      month,
      presentDays = 0,
      paidLeaveDays = 0,
      unpaidLeaveDays = 0,
      grossSalary,
      reimbursements = 0,
      deductions,
      netPay,
      status = "DRAFT",
      paidAt,
    } = req.body || {};

    const cleanMonth = String(month || "").trim();
    if (!employeeId || !/^\d{4}-\d{2}$/.test(cleanMonth)) {
      return res.status(400).json({ success: false, message: "Employee and valid month (YYYY-MM) are required" });
    }

    const emp = await prisma.adminUser.findUnique({
      where: { id: String(employeeId) },
      include: { salaryProfile: true },
    });
    if (!emp) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const prof = emp.salaryProfile;
    const resolvedGross =
      grossSalary !== undefined && grossSalary !== ""
        ? Number(grossSalary)
        : prof
        ? prof.baseSalary + prof.hra + prof.allowances
        : 0;
    const baseDed =
      deductions !== undefined && deductions !== ""
        ? Number(deductions)
        : prof
        ? prof.pfDeduction + prof.tdsDeduction
        : 0;
    const pDays = Math.max(0, Number(presentDays) || 0);
    const plDays = Math.max(0, Number(paidLeaveDays) || 0);
    const ulDays = Math.max(0, Number(unpaidLeaveDays) || 0);
    const reimb = Math.max(0, Number(reimbursements) || 0);
    const perDay = resolvedGross / 30;
    const unpaidCut = ulDays * perDay;
    const computedNet = Math.max(0, Math.round(resolvedGross + reimb - baseDed - unpaidCut));
    const finalNet = netPay !== undefined && netPay !== "" ? Math.max(0, Math.round(Number(netPay))) : computedNet;
    const finalStatus = ["DRAFT", "APPROVED", "PAID"].includes(String(status)) ? String(status) : "DRAFT";
    const resolvedPaidAt = finalStatus === "PAID" ? (paidAt ? new Date(paidAt) : new Date()) : null;
    const slipNumber = `PAY-${cleanMonth.replace("-", "")}-${emp.id.slice(-4).toUpperCase()}`;

    const slip = await prisma.ermPayrollSlip.upsert({
      where: { month_employeeId: { month: cleanMonth, employeeId: emp.id } },
      update: {
        presentDays: pDays,
        paidLeaveDays: plDays,
        unpaidLeaveDays: ulDays,
        grossSalary: Math.round(resolvedGross),
        reimbursements: Math.round(reimb),
        deductions: Math.round(baseDed + unpaidCut),
        netPay: finalNet,
        status: finalStatus,
        paidAt: resolvedPaidAt,
      },
      create: {
        slipNumber,
        month: cleanMonth,
        employeeId: emp.id,
        presentDays: pDays,
        paidLeaveDays: plDays,
        unpaidLeaveDays: ulDays,
        grossSalary: Math.round(resolvedGross),
        reimbursements: Math.round(reimb),
        deductions: Math.round(baseDed + unpaidCut),
        netPay: finalNet,
        status: finalStatus,
        paidAt: resolvedPaidAt,
      },
      include: {
        employee: { select: { id: true, name: true, employeeCode: true, designation: true, department: true } },
      },
    });

    return res.json({
      success: true,
      slip,
      message: `Saved ${cleanMonth} payroll entry for ${emp.name} (${finalStatus})`,
    });
  } catch (err) {
    console.error("Manual payroll upsert error:", err);
    return res.status(500).json({ success: false, message: "Failed to save payroll entry" });
  }
});

router.patch("/payslips/:id", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const id = String(req.params.id);
    const { status } = req.body || {};
    if (!["DRAFT", "APPROVED", "PAID"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const updated = await prisma.ermPayrollSlip.update({
      where: { id },
      data: { status, paidAt: status === "PAID" ? new Date() : null },
      include: { employee: { select: { id: true, name: true } } },
    });

    if (status === "PAID" || status === "APPROVED") {
      await prisma.workNotification.create({
        data: {
          userId: updated.employeeId,
          title: `Payslip ${updated.status}: ${updated.month}`,
          message: `Your payslip ${updated.slipNumber} (Net Pay ₹${updated.netPay.toLocaleString("en-IN")}) is ${updated.status}.`,
          relatedEntityType: "ERM_PAYSLIP",
          relatedEntityId: updated.id,
        },
      }).catch(() => {});
    }

    return res.json({ success: true, slip: updated, message: `Payslip marked ${status}` });
  } catch (err) {
    console.error("ERM update payslip error:", err);
    return res.status(500).json({ success: false, message: "Failed to update payslip" });
  }
});

// =========================================================================
// EMPLOYEE KYC & DOCUMENTS VAULT
// =========================================================================

router.get("/documents", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErmManager(req);
    const { employeeId, status, docType } = req.query as Record<string, string>;
    const where: any = {};
    if (!manager) where.employeeId = user.id;
    else if (employeeId && employeeId !== "ALL") where.employeeId = employeeId;
    if (status && status !== "ALL") where.status = status;
    if (docType && docType !== "ALL") where.docType = docType;

    const documents = await prisma.employeeDocument.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 250,
      include: {
        employee: { select: { id: true, name: true, employeeCode: true, designation: true, department: true, photoUrl: true, phone: true, email: true, joiningDate: true } },
        verifiedBy: { select: { id: true, name: true } },
      },
    });
    return res.json({ success: true, documents, isManager: manager });
  } catch (err) {
    console.error("ERM documents list error:", err);
    return res.status(500).json({ success: false, message: "Failed to load documents" });
  }
});

router.post("/documents", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErmManager(req);
    const { employeeId, docType = "AADHAAR_FRONT", docNumber = "", fileName = "", fileUrl } = req.body || {};
    if (!fileUrl || !String(fileUrl).trim()) {
      return res.status(400).json({ success: false, message: "Document file/photo is required" });
    }
    const targetEmpId = manager && employeeId ? String(employeeId) : user.id;
    const doc = await prisma.employeeDocument.create({
      data: {
        employeeId: targetEmpId,
        docType: String(docType || "OTHER").trim(),
        docNumber: String(docNumber || "").trim(),
        fileName: String(fileName || "Document").trim(),
        fileUrl: String(fileUrl).trim(),
        status: manager ? "VERIFIED" : "PENDING",
        verifiedById: manager ? user.id : null,
        verifiedAt: manager ? new Date() : null,
      },
      include: {
        employee: { select: { id: true, name: true, employeeCode: true, designation: true, department: true } },
      },
    });
    return res.status(201).json({ success: true, document: doc, message: "Document uploaded!" });
  } catch (err) {
    console.error("ERM upload document error:", err);
    return res.status(500).json({ success: false, message: "Failed to upload document" });
  }
});

router.patch("/documents/:id/verify", async (req: Request, res: Response) => {
  try {
    if (!isErmManager(req)) return res.status(403).json({ success: false, message: "ERM Manager access required" });
    const user = (req as any).user;
    const id = String(req.params.id);
    const { status = "VERIFIED", remarks = "" } = req.body || {};
    if (!["VERIFIED", "REJECTED"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    const updated = await prisma.employeeDocument.update({
      where: { id },
      data: {
        status,
        remarks: String(remarks || "").trim(),
        verifiedById: user.id,
        verifiedAt: new Date(),
      },
    });
    await prisma.workNotification.create({
      data: {
        userId: updated.employeeId,
        title: `Document ${status}: ${updated.docType}`,
        message: remarks ? `${user.name}: ${remarks}` : `Your ${updated.docType} document was marked ${status}.`,
        relatedEntityType: "EMPLOYEE_DOCUMENT",
        relatedEntityId: updated.id,
      },
    }).catch(() => {});
    return res.json({ success: true, document: updated, message: `Document marked ${status}` });
  } catch (err) {
    console.error("ERM verify document error:", err);
    return res.status(500).json({ success: false, message: "Failed to verify document" });
  }
});

router.delete("/documents/:id", async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const manager = isErmManager(req);
    const id = String(req.params.id);
    const existing = await prisma.employeeDocument.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, message: "Document not found" });
    if (!manager && (existing.employeeId !== user.id || existing.status === "VERIFIED")) {
      return res.status(403).json({ success: false, message: "Cannot delete verified document" });
    }
    await prisma.employeeDocument.delete({ where: { id } });
    return res.json({ success: true, message: "Document deleted" });
  } catch (err) {
    console.error("ERM delete document error:", err);
    return res.status(500).json({ success: false, message: "Failed to delete document" });
  }
});

export default router;
