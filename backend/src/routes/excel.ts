import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import ExcelJS from "exceljs";
import { parse as parseCsvSync } from "csv-parse/sync";
import { prisma } from "../lib/db";
import { hasPermission } from "../middleware/authGuard";
import { getSessionUser, getStaffSessionUser } from "../lib/auth";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const SUPPORTED_MODULES = [
  "leads",
  "clients",
  "quotations",
  "office-entries",
  "inventory",
  "assets",
  "vendors",
  "purchase-orders",
  "expenses",
  "invoices",
  "payslips",
  "cashbook",
] as const;

type ExcelModule = (typeof SUPPORTED_MODULES)[number];

async function excelAuthGuard(req: Request, res: Response, next: NextFunction) {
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

function canAccessModule(user: any, mod: ExcelModule, forImport: boolean): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (["leads", "clients", "quotations"].includes(mod)) {
    return hasPermission(user, ["crm", "leads", "quotes", "contacts", "marketing-ops"]);
  }
  if (mod === "office-entries") {
    return hasPermission(user, ["office-entry", "crm", "work-manage", "work"]);
  }
  if (["inventory", "assets", "vendors", "purchase-orders", "invoices"].includes(mod)) {
    if (forImport && ["assets", "vendors"].includes(mod)) return hasPermission(user, ["erp"]);
    return hasPermission(user, ["erp", "freshinbasket", "snaptech"]);
  }
  if (mod === "expenses") {
    return !forImport;
  }
  if (mod === "payslips") {
    return !forImport && hasPermission(user, ["erm"]);
  }
  if (mod === "cashbook") {
    return !forImport && hasPermission(user, ["cashbook", "erp"]);
  }
  return false;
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

function shortCode(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

function styleWorksheet(
  ws: ExcelJS.Worksheet,
  columns: Array<{ header: string; key: string; width: number; numFmt?: string }>,
  rows: Array<Record<string, any>>,
  titleText?: string
) {
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11, name: "Calibri" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "medium", color: { argb: "FF4F46E5" } },
      left: { style: "thin", color: { argb: "FF334155" } },
      right: { style: "thin", color: { argb: "FF334155" } },
    };
  });

  rows.forEach((data, idx) => {
    const r = ws.addRow(data);
    r.height = 22;
    const isEven = idx % 2 === 1;
    r.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const col = columns[colNumber - 1];
      cell.font = { size: 10, name: "Calibri", color: { argb: "FF0F172A" } };
      if (isEven) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      }
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFF1F5F9" } },
        right: { style: "thin", color: { argb: "FFF1F5F9" } },
      };
      if (col?.numFmt) cell.numFmt = col.numFmt;
      cell.alignment = { vertical: "middle", wrapText: false };
    });
  });

  if (titleText) {
    ws.properties.defaultRowHeight = 20;
  }
}

function getTemplateSpec(mod: ExcelModule) {
  const specs: Record<
    string,
    {
      sheetName: string;
      columns: Array<{ header: string; key: string; width: number; numFmt?: string }>;
      samples: Array<Record<string, any>>;
      notes: string[];
    }
  > = {
    leads: {
      sheetName: "CRM Leads",
      columns: [
        { header: "Name", key: "name", width: 22 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Alt Phone", key: "alternatePhone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "Company", key: "companyName", width: 24 },
        { header: "Designation", key: "designation", width: 18 },
        { header: "Lead Type", key: "leadType", width: 20 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "PAN", key: "pan", width: 14 },
        { header: "City", key: "city", width: 15 },
        { header: "State", key: "state", width: 15 },
        { header: "Venture", key: "ventureKey", width: 14 },
        { header: "Stage", key: "stage", width: 16 },
        { header: "Est Value", key: "estimatedValue", width: 15, numFmt: "#,##0.00" },
        { header: "Requirements", key: "requirements", width: 34 },
      ],
      samples: [
        {
          name: "Ramesh Verma",
          phone: "9829012345",
          alternatePhone: "",
          email: "ramesh@vermabuilders.in",
          companyName: "Verma Builders Pvt Ltd",
          designation: "Director",
          leadType: "BUILDER_DEVELOPER",
          gstin: "08ABCDE1234F1Z5",
          pan: "ABCDE1234F",
          city: "Bhilwara",
          state: "Rajasthan",
          ventureKey: "HIPRO",
          stage: "NEW",
          estimatedValue: 250000,
          requirements: "Terrace waterproofing 4500 sqft",
        },
        {
          name: "Ankit Jain",
          phone: "9928011223",
          alternatePhone: "",
          email: "ankit@jaintraders.in",
          companyName: "Jain Traders",
          designation: "Owner",
          leadType: "B2B_CORPORATE",
          gstin: "",
          pan: "",
          city: "Udaipur",
          state: "Rajasthan",
          ventureKey: "SNAPTECH",
          stage: "CONTACTED",
          estimatedValue: 45000,
          requirements: "Website + Billing ERP",
        },
      ],
      notes: [
        "Required column: Name",
        "Valid Lead Types: B2C_HOMEOWNER, B2B_CORPORATE, BUILDER_DEVELOPER, ARCHITECT_PMC, CONTRACTOR, DEALER_DISTRIBUTOR, GOVT_PSU",
        "Valid Stages: NEW, CONTACTED, MEETING_SITE_VISIT, QUOTED, NEGOTIATION, WON, LOST",
        "Duplicate rows matching an existing 10-digit Phone or Email are automatically skipped.",
      ],
    },
    clients: {
      sheetName: "CRM Clients",
      columns: [
        { header: "Name", key: "name", width: 22 },
        { header: "Company", key: "companyName", width: 24 },
        { header: "Client Type", key: "clientType", width: 20 },
        { header: "Designation", key: "designation", width: 16 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "PAN", key: "pan", width: 14 },
        { header: "City", key: "city", width: 15 },
        { header: "State", key: "state", width: 15 },
        { header: "Address", key: "address", width: 32 },
        { header: "Venture", key: "ventureKey", width: 14 },
        { header: "Credit Terms", key: "creditTerms", width: 16 },
      ],
      samples: [
        {
          name: "Mahesh Agarwal",
          companyName: "Agarwal Infra Corp",
          clientType: "B2B_CORPORATE",
          designation: "MD",
          phone: "9829098765",
          email: "info@agarwalinfra.in",
          gstin: "08AABCA1234D1Z2",
          pan: "AABCA1234D",
          city: "Bhilwara",
          state: "Rajasthan",
          address: "Pur Road, Bhilwara",
          ventureKey: "HIPRO",
          creditTerms: "Net 15",
        },
      ],
      notes: [
        "Required column: Name",
        "Duplicate clients matching an existing Phone or GSTIN are skipped safely.",
      ],
    },
    inventory: {
      sheetName: "Inventory Stock",
      columns: [
        { header: "Name", key: "name", width: 26 },
        { header: "Category", key: "category", width: 18 },
        { header: "Unit", key: "unit", width: 10 },
        { header: "Current Stock", key: "currentStock", width: 14, numFmt: "#,##0.##" },
        { header: "Low Stock Alert", key: "lowStockThreshold", width: 15, numFmt: "#,##0.##" },
        { header: "Unit Cost", key: "unitCost", width: 14, numFmt: "#,##0.00" },
        { header: "Selling Price", key: "sellingPrice", width: 14, numFmt: "#,##0.00" },
        { header: "GST %", key: "gstPercent", width: 10, numFmt: "0.##" },
        { header: "HSN Code", key: "hsnCode", width: 14 },
        { header: "Supplier", key: "supplierName", width: 22 },
        { header: "Venture", key: "ventureKey", width: 14 },
        { header: "Office", key: "officeKey", width: 16 },
      ],
      samples: [
        {
          name: "Dr. Fixit LW+ 20L Drum",
          category: "CHEMICAL",
          unit: "Drum",
          currentStock: 12,
          lowStockThreshold: 4,
          unitCost: 2450,
          sellingPrice: 3100,
          gstPercent: 18,
          hsnCode: "3824",
          supplierName: "Shree Cement Depot",
          ventureKey: "HBS",
          officeKey: "hq-bhilwara",
        },
      ],
      notes: [
        "Required column: Name",
        "Valid Categories: MATERIAL, CHEMICAL, HARDWARE, IT_EQUIPMENT, GROCERY_PACK, PACKAGING, OFFICE_SUPPLY, SPARE_PARTS, OTHER",
        "If an item with the same Name, Venture, and Office exists, it is skipped to prevent double stock.",
      ],
    },
    vendors: {
      sheetName: "Vendors",
      columns: [
        { header: "Name", key: "name", width: 26 },
        { header: "Contact Person", key: "contactPerson", width: 20 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "City", key: "city", width: 16 },
        { header: "Address", key: "address", width: 30 },
        { header: "Category", key: "category", width: 16 },
        { header: "Venture", key: "ventureKey", width: 14 },
      ],
      samples: [
        {
          name: "Mewar Chemicals & Paints",
          contactPerson: "Suresh Sharma",
          phone: "9414012345",
          email: "sales@mewarchem.in",
          gstin: "08AAACW1234F1Z1",
          city: "Bhilwara",
          address: "RIICO Industrial Area",
          category: "MATERIAL",
          ventureKey: "GENERAL",
        },
      ],
      notes: [
        "Required column: Name",
        "Duplicate vendors matching GSTIN, Phone, or Name are skipped automatically.",
      ],
    },
    assets: {
      sheetName: "Assets",
      columns: [
        { header: "Name", key: "name", width: 26 },
        { header: "Category", key: "category", width: 18 },
        { header: "Serial No", key: "serialNo", width: 18 },
        { header: "Purchase Value", key: "purchaseValue", width: 15, numFmt: "#,##0.00" },
        { header: "Condition", key: "condition", width: 14 },
        { header: "Venture", key: "ventureKey", width: 14 },
        { header: "Office", key: "officeKey", width: 16 },
        { header: "Notes", key: "notes", width: 30 },
      ],
      samples: [
        {
          name: "Dell Latitude 5440",
          category: "IT_EQUIPMENT",
          serialNo: "DL5440-8821",
          purchaseValue: 62000,
          condition: "GOOD",
          ventureKey: "GENERAL",
          officeKey: "hq-bhilwara",
          notes: "Assigned to site office",
        },
      ],
      notes: ["Required column: Name"],
    },
    "office-entries": {
      sheetName: "Office Entries",
      columns: [
        { header: "Visitor Name", key: "visitorName", width: 22 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 22 },
        { header: "Company", key: "companyName", width: 22 },
        { header: "Entry Type", key: "entryType", width: 18 },
        { header: "Purpose", key: "purpose", width: 30 },
        { header: "Vehicle No", key: "vehicleNo", width: 16 },
        { header: "Venture", key: "ventureKey", width: 14 },
        { header: "Office", key: "officeKey", width: 16 },
      ],
      samples: [
        {
          visitorName: "Rajesh Mehta",
          phone: "9828111222",
          email: "",
          companyName: "Mehta Textiles",
          entryType: "CLIENT_MEETING",
          purpose: "Roof leakage quotation discussion",
          vehicleNo: "RJ06-AB-1234",
          ventureKey: "HIPRO",
          officeKey: "hq-bhilwara",
        },
      ],
      notes: [
        "Required column: Visitor Name",
        "Valid Entry Types: CLIENT_MEETING, WALK_IN_LEAD, VENDOR_DELIVERY, INTERVIEW, COURIER, OTHER",
      ],
    },
  };
  return specs[mod];
}

async function parseUploadedRows(file: Express.Multer.File): Promise<Array<Record<string, string>>> {
  const lowerName = (file.originalname || "").toLowerCase();
  if (lowerName.endsWith(".csv") || file.mimetype === "text/csv") {
    const raw = file.buffer.toString("utf8").replace(/^\uFEFF/, "");
    const records = parseCsvSync(raw, { columns: true, skip_empty_lines: true, trim: true }) as Array<Record<string, any>>;
    return records.map((r) => {
      const out: Record<string, string> = {};
      Object.entries(r).forEach(([k, v]) => {
        out[k.trim().toLowerCase()] = String(v ?? "").trim();
      });
      return out;
    });
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file.buffer as any);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  const headerMap: string[] = [];
  const rows: Array<Record<string, string>> = [];

  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) {
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headerMap[colNumber] = String(cell.text || cell.value || "").trim().toLowerCase();
      });
      return;
    }
    const obj: Record<string, string> = {};
    let hasValue = false;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const key = headerMap[colNumber];
      if (!key) return;
      const val =
        cell.value && typeof cell.value === "object" && "result" in cell.value
          ? String((cell.value as any).result ?? "")
          : String(cell.text || cell.value || "").trim();
      if (val) hasValue = true;
      obj[key] = val;
    });
    if (hasValue) rows.push(obj);
  });

  return rows;
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    const exact = row[k.toLowerCase()];
    if (exact !== undefined && exact !== "") return exact.trim();
  }
  const entries = Object.entries(row);
  for (const k of keys) {
    const needle = k.toLowerCase();
    const match = entries.find(([hk, hv]) => hv && hk.includes(needle));
    if (match) return match[1].trim();
  }
  return "";
}

router.use(excelAuthGuard);

// GET /api/excel/:module/template
router.get("/:module/template", async (req: Request, res: Response) => {
  try {
    const mod = String(req.params.module) as ExcelModule;
    if (!SUPPORTED_MODULES.includes(mod)) {
      return res.status(404).json({ success: false, message: "Unknown Excel module" });
    }
    if (!canAccessModule((req as any).user, mod, true)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    const spec = getTemplateSpec(mod);
    if (!spec) {
      return res.status(400).json({ success: false, message: `Import template is not enabled for ${mod}` });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = "Hindustan Projects WorkSphere";
    wb.created = new Date();
    const ws = wb.addWorksheet(spec.sheetName);
    styleWorksheet(ws, spec.columns, spec.samples);

    const help = wb.addWorksheet("Instructions");
    help.columns = [{ header: "Import Instructions", key: "line", width: 90 }];
    help.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    help.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4F46E5" } };
    spec.notes.forEach((n) => help.addRow({ line: `• ${n}` }));
    help.addRow({ line: "• Delete or replace sample rows on the first sheet before importing your real data." });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${mod}-import-template.xlsx"`);
    await wb.xlsx.write(res);
    return res.end();
  } catch (err) {
    console.error("Excel template error:", err);
    return res.status(500).json({ success: false, message: "Failed to generate Excel template" });
  }
});

// GET /api/excel/:module/export
router.get("/:module/export", async (req: Request, res: Response) => {
  try {
    const mod = String(req.params.module) as ExcelModule;
    if (!SUPPORTED_MODULES.includes(mod)) {
      return res.status(404).json({ success: false, message: "Unknown Excel module" });
    }
    const user = (req as any).user;
    if (!canAccessModule(user, mod, false)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = "Hindustan Projects WorkSphere";
    wb.created = new Date();
    const today = new Date().toISOString().slice(0, 10);

    let wsName = mod.toUpperCase();
    let columns: Array<{ header: string; key: string; width: number; numFmt?: string }> = [];
    let rows: Array<Record<string, any>> = [];
    let totalRow: Record<string, any> | null = null;

    if (mod === "leads") {
      wsName = "CRM Leads";
      const data = await prisma.crmLead.findMany({
        orderBy: { updatedAt: "desc" },
        take: 2000,
        include: { assignedTo: { select: { name: true } } },
      });
      columns = [
        { header: "Code", key: "code", width: 14 },
        { header: "Name", key: "name", width: 22 },
        { header: "Company", key: "company", width: 22 },
        { header: "Lead Type", key: "leadType", width: 18 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "City", key: "city", width: 14 },
        { header: "State", key: "state", width: 14 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Source", key: "source", width: 14 },
        { header: "Stage", key: "stage", width: 16 },
        { header: "Est Value (₹)", key: "val", width: 16, numFmt: "₹#,##0.00" },
        { header: "Assignee", key: "assignee", width: 18 },
        { header: "Next Follow-up", key: "nextFu", width: 15, numFmt: "yyyy-mm-dd" },
        { header: "Requirements", key: "req", width: 32 },
      ];
      rows = data.map((l) => ({
        code: l.leadCode,
        name: l.name,
        company: l.companyName,
        leadType: (l as any).leadType || "B2C_HOMEOWNER",
        phone: l.phone,
        email: l.email,
        gstin: (l as any).gstin || "",
        city: l.city,
        state: (l as any).state || "",
        venture: l.ventureKey,
        source: l.source,
        stage: l.stage,
        val: Number(l.estimatedValue) || 0,
        assignee: l.assignedTo?.name || "Unassigned",
        nextFu: l.nextFollowUpAt ? l.nextFollowUpAt.toISOString().slice(0, 10) : "",
        req: l.requirements,
      }));
      totalRow = { code: "TOTAL", name: `${data.length} leads`, val: rows.reduce((s, r) => s + r.val, 0) };
    } else if (mod === "clients") {
      wsName = "CRM Clients";
      const data = await prisma.crmClient.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
      columns = [
        { header: "Code", key: "code", width: 14 },
        { header: "Name", key: "name", width: 22 },
        { header: "Company", key: "company", width: 24 },
        { header: "Type", key: "type", width: 18 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "PAN", key: "pan", width: 14 },
        { header: "City", key: "city", width: 14 },
        { header: "State", key: "state", width: 14 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Address", key: "addr", width: 32 },
      ];
      rows = data.map((c) => ({
        code: c.clientCode,
        name: c.name,
        company: c.companyName,
        type: (c as any).clientType || "B2C_HOMEOWNER",
        phone: c.phone,
        email: c.email,
        gstin: c.gstin,
        pan: (c as any).pan || "",
        city: c.city,
        state: (c as any).state || "",
        venture: c.ventureKey,
        addr: c.address,
      }));
    } else if (mod === "quotations") {
      wsName = "Quotations";
      const data = await prisma.crmQuotation.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
      columns = [
        { header: "Quote #", key: "num", width: 20 },
        { header: "Rev", key: "rev", width: 6 },
        { header: "Date", key: "date", width: 13 },
        { header: "Client", key: "client", width: 22 },
        { header: "Company", key: "company", width: 22 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Subject", key: "subject", width: 28 },
        { header: "Subtotal (₹)", key: "sub", width: 15, numFmt: "₹#,##0.00" },
        { header: "Discount (₹)", key: "disc", width: 14, numFmt: "₹#,##0.00" },
        { header: "GST (₹)", key: "gst", width: 14, numFmt: "₹#,##0.00" },
        { header: "Grand Total (₹)", key: "total", width: 16, numFmt: "₹#,##0.00" },
        { header: "Status", key: "status", width: 13 },
      ];
      rows = data.map((q) => ({
        num: q.quoteNumber,
        rev: (q as any).revisionNo || 1,
        date: q.createdAt.toISOString().slice(0, 10),
        client: q.clientName,
        company: q.companyName,
        gstin: (q as any).gstin || "",
        venture: q.ventureKey,
        subject: q.subject,
        sub: Number(q.subtotal) || 0,
        disc: Number((q as any).discountAmount) || 0,
        gst: Number(q.gstTotal) || 0,
        total: Number(q.grandTotal) || 0,
        status: q.status,
      }));
      totalRow = { num: "TOTAL", total: rows.reduce((s, r) => s + r.total, 0), gst: rows.reduce((s, r) => s + r.gst, 0) };
    } else if (mod === "office-entries") {
      wsName = "Office Entries";
      const data = await prisma.officeEntry.findMany({
        orderBy: { checkInAt: "desc" },
        take: 2000,
        include: { whomToMeet: { select: { name: true } } },
      });
      columns = [
        { header: "Pass Code", key: "pass", width: 15 },
        { header: "Visitor", key: "visitor", width: 22 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Company", key: "company", width: 22 },
        { header: "Office", key: "office", width: 15 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Type", key: "type", width: 18 },
        { header: "Whom To Meet", key: "meet", width: 18 },
        { header: "Purpose", key: "purpose", width: 28 },
        { header: "Status", key: "status", width: 14 },
        { header: "Check In", key: "inAt", width: 20 },
        { header: "Check Out", key: "outAt", width: 20 },
      ];
      rows = data.map((e) => ({
        pass: e.passCode,
        visitor: e.visitorName,
        phone: e.phone,
        company: e.companyName,
        office: e.officeKey,
        venture: e.ventureKey,
        type: e.entryType,
        meet: e.whomToMeet?.name || "Reception",
        purpose: e.purpose,
        status: e.status,
        inAt: e.checkInAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
        outAt: e.checkOutAt ? e.checkOutAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "-",
      }));
    } else if (mod === "inventory") {
      wsName = "Inventory";
      const data = await prisma.erpInventoryItem.findMany({ orderBy: { name: "asc" }, take: 3000 });
      columns = [
        { header: "SKU", key: "sku", width: 14 },
        { header: "Name", key: "name", width: 26 },
        { header: "Category", key: "cat", width: 16 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Office", key: "office", width: 15 },
        { header: "Stock", key: "stock", width: 12, numFmt: "#,##0.##" },
        { header: "Unit", key: "unit", width: 10 },
        { header: "Low Alert", key: "low", width: 10, numFmt: "#,##0.##" },
        { header: "Unit Cost (₹)", key: "cost", width: 14, numFmt: "₹#,##0.00" },
        { header: "Value (₹)", key: "val", width: 16, numFmt: "₹#,##0.00" },
        { header: "GST %", key: "gst", width: 8 },
        { header: "HSN", key: "hsn", width: 12 },
        { header: "Supplier", key: "sup", width: 20 },
      ];
      rows = data.map((i) => ({
        sku: i.sku,
        name: i.name,
        cat: i.category,
        venture: i.ventureKey,
        office: i.officeKey,
        stock: Number(i.currentStock) || 0,
        unit: i.unit,
        low: Number(i.lowStockThreshold) || 0,
        cost: Number(i.unitCost) || 0,
        val: (Number(i.currentStock) || 0) * (Number(i.unitCost) || 0),
        gst: Number((i as any).gstPercent) || 0,
        hsn: i.hsnCode,
        sup: i.supplierName,
      }));
      totalRow = { sku: "TOTAL", val: rows.reduce((s, r) => s + r.val, 0) };
    } else if (mod === "assets") {
      wsName = "Assets";
      const data = await prisma.erpAsset.findMany({
        orderBy: { createdAt: "desc" },
        take: 2000,
        include: { assignedTo: { select: { name: true } } },
      });
      columns = [
        { header: "Code", key: "code", width: 14 },
        { header: "Name", key: "name", width: 24 },
        { header: "Category", key: "cat", width: 16 },
        { header: "Serial No", key: "sn", width: 18 },
        { header: "Value (₹)", key: "val", width: 15, numFmt: "₹#,##0.00" },
        { header: "Condition", key: "cond", width: 12 },
        { header: "Status", key: "status", width: 13 },
        { header: "Assigned To", key: "who", width: 18 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Office", key: "office", width: 15 },
      ];
      rows = data.map((a) => ({
        code: a.assetCode,
        name: a.name,
        cat: a.category,
        sn: a.serialNo,
        val: Number(a.purchaseValue) || 0,
        cond: a.condition,
        status: a.status,
        who: a.assignedTo?.name || "In Store",
        venture: a.ventureKey,
        office: a.officeKey,
      }));
      totalRow = { code: "TOTAL", val: rows.reduce((s, r) => s + r.val, 0) };
    } else if (mod === "vendors") {
      wsName = "Vendors";
      const data = await prisma.erpVendor.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
      columns = [
        { header: "Code", key: "code", width: 14 },
        { header: "Vendor Name", key: "name", width: 26 },
        { header: "Contact Person", key: "person", width: 20 },
        { header: "Phone", key: "phone", width: 16 },
        { header: "Email", key: "email", width: 24 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "City", key: "city", width: 15 },
        { header: "Category", key: "cat", width: 15 },
        { header: "Venture", key: "venture", width: 12 },
      ];
      rows = data.map((v) => ({
        code: v.vendorCode,
        name: v.name,
        person: v.contactPerson,
        phone: v.phone,
        email: v.email,
        gstin: v.gstin,
        city: v.city,
        cat: v.category,
        venture: v.ventureKey,
      }));
    } else if (mod === "purchase-orders") {
      wsName = "Purchase Orders";
      const data = await prisma.erpPurchaseOrder.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
      columns = [
        { header: "PO #", key: "num", width: 20 },
        { header: "Bill #", key: "bill", width: 16 },
        { header: "Vendor", key: "vendor", width: 24 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Subtotal (₹)", key: "sub", width: 15, numFmt: "₹#,##0.00" },
        { header: "GST (₹)", key: "gst", width: 14, numFmt: "₹#,##0.00" },
        { header: "Grand Total (₹)", key: "total", width: 16, numFmt: "₹#,##0.00" },
        { header: "Paid (₹)", key: "paid", width: 14, numFmt: "₹#,##0.00" },
        { header: "PO Status", key: "status", width: 13 },
        { header: "Bill Status", key: "pStatus", width: 13 },
      ];
      rows = data.map((p) => ({
        num: p.poNumber,
        bill: (p as any).billNumber || "",
        vendor: p.vendorName,
        venture: p.ventureKey,
        sub: Number(p.subtotal) || 0,
        gst: Number(p.gstTotal) || 0,
        total: Number(p.grandTotal) || 0,
        paid: Number((p as any).paidAmount) || 0,
        status: p.status,
        pStatus: (p as any).paymentStatus || "UNPAID",
      }));
      totalRow = { num: "TOTAL", total: rows.reduce((s, r) => s + r.total, 0), paid: rows.reduce((s, r) => s + r.paid, 0) };
    } else if (mod === "expenses") {
      wsName = "Expenses";
      const isMgr = user.role === "admin" || hasPermission(user, "erp");
      const data = await prisma.erpExpense.findMany({
        where: isMgr ? {} : { employeeId: user.id },
        orderBy: { expenseDate: "desc" },
        take: 2000,
        include: { employee: { select: { name: true } } },
      });
      columns = [
        { header: "Code", key: "code", width: 14 },
        { header: "Date", key: "date", width: 13 },
        { header: "Entry Type", key: "type", width: 14 },
        { header: "Staff", key: "staff", width: 20 },
        { header: "Title", key: "title", width: 28 },
        { header: "Category", key: "cat", width: 16 },
        { header: "Mode", key: "mode", width: 12 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Amount (₹)", key: "amt", width: 15, numFmt: "₹#,##0.00" },
        { header: "Status", key: "status", width: 13 },
      ];
      rows = data.map((e) => ({
        code: e.expenseCode,
        date: e.expenseDate.toISOString().slice(0, 10),
        type: (e as any).entryType || "CLAIM",
        staff: e.employee?.name || "-",
        title: e.title,
        cat: e.category,
        mode: (e as any).paymentMode || "CASH",
        venture: e.ventureKey,
        amt: Number(e.amount) || 0,
        status: e.status,
      }));
      totalRow = { code: "TOTAL", amt: rows.reduce((s, r) => s + r.amt, 0) };
    } else if (mod === "invoices") {
      wsName = "Invoices";
      const data = await prisma.erpInvoice.findMany({ orderBy: { createdAt: "desc" }, take: 2000 });
      columns = [
        { header: "Invoice #", key: "num", width: 20 },
        { header: "Type", key: "type", width: 14 },
        { header: "Date", key: "date", width: 13 },
        { header: "Client", key: "client", width: 22 },
        { header: "Company", key: "company", width: 22 },
        { header: "GSTIN", key: "gstin", width: 18 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Subtotal (₹)", key: "sub", width: 15, numFmt: "₹#,##0.00" },
        { header: "Discount (₹)", key: "disc", width: 13, numFmt: "₹#,##0.00" },
        { header: "GST (₹)", key: "gst", width: 14, numFmt: "₹#,##0.00" },
        { header: "Grand Total (₹)", key: "total", width: 16, numFmt: "₹#,##0.00" },
        { header: "Paid (₹)", key: "paid", width: 14, numFmt: "₹#,##0.00" },
        { header: "Balance (₹)", key: "bal", width: 14, numFmt: "₹#,##0.00" },
        { header: "Status", key: "status", width: 13 },
      ];
      rows = data.map((i) => ({
        num: i.invoiceNumber,
        type: (i as any).docType || "TAX_INVOICE",
        date: i.createdAt.toISOString().slice(0, 10),
        client: i.clientName,
        company: i.companyName,
        gstin: i.gstin,
        venture: i.ventureKey,
        sub: Number(i.subtotal) || 0,
        disc: Number((i as any).discountAmount) || 0,
        gst: Number(i.gstTotal) || 0,
        total: Number(i.grandTotal) || 0,
        paid: Number(i.paidAmount) || 0,
        bal: Math.max(0, (Number(i.grandTotal) || 0) - (Number(i.paidAmount) || 0)),
        status: i.status,
      }));
      totalRow = {
        num: "TOTAL",
        total: rows.reduce((s, r) => s + r.total, 0),
        paid: rows.reduce((s, r) => s + r.paid, 0),
        bal: rows.reduce((s, r) => s + r.bal, 0),
      };
    } else if (mod === "payslips") {
      wsName = "Payroll";
      const data = await prisma.ermPayrollSlip.findMany({
        orderBy: [{ month: "desc" }, { createdAt: "desc" }],
        take: 2000,
        include: { employee: { select: { name: true, employeeCode: true } } },
      });
      columns = [
        { header: "Slip #", key: "num", width: 22 },
        { header: "Month", key: "month", width: 12 },
        { header: "Emp Code", key: "code", width: 14 },
        { header: "Employee", key: "name", width: 22 },
        { header: "Present", key: "present", width: 10 },
        { header: "Paid Leave", key: "pl", width: 12 },
        { header: "Unpaid", key: "ul", width: 10 },
        { header: "Gross (₹)", key: "gross", width: 14, numFmt: "₹#,##0.00" },
        { header: "Reimb (₹)", key: "reimb", width: 13, numFmt: "₹#,##0.00" },
        { header: "Deductions (₹)", key: "ded", width: 15, numFmt: "₹#,##0.00" },
        { header: "Net Pay (₹)", key: "net", width: 15, numFmt: "₹#,##0.00" },
        { header: "Status", key: "status", width: 12 },
      ];
      rows = data.map((s) => ({
        num: s.slipNumber,
        month: s.month,
        code: s.employee?.employeeCode || "",
        name: s.employee?.name || "",
        present: s.presentDays,
        pl: s.paidLeaveDays,
        ul: s.unpaidLeaveDays,
        gross: Number(s.grossSalary) || 0,
        reimb: Number(s.reimbursements) || 0,
        ded: Number(s.deductions) || 0,
        net: Number(s.netPay) || 0,
        status: s.status,
      }));
      totalRow = { num: "TOTAL", net: rows.reduce((s, r) => s + r.net, 0) };
    } else if (mod === "cashbook") {
      wsName = "Daily Cashbook";
      const data = await (prisma as any).cashbookEntry.findMany({
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 3000,
      });
      columns = [
        { header: "Code", key: "code", width: 15 },
        { header: "Date", key: "date", width: 13 },
        { header: "Type", key: "type", width: 12 },
        { header: "Category", key: "cat", width: 20 },
        { header: "Party Name", key: "party", width: 22 },
        { header: "Description", key: "desc", width: 32 },
        { header: "Mode", key: "mode", width: 12 },
        { header: "Venture", key: "venture", width: 12 },
        { header: "Bill / Ref #", key: "ref", width: 15 },
        { header: "Money IN (₹)", key: "inAmt", width: 16, numFmt: "₹#,##0.00" },
        { header: "Money OUT (₹)", key: "outAmt", width: 16, numFmt: "₹#,##0.00" },
      ];
      rows = data.map((e: any) => ({
        code: e.entryCode,
        date: e.date,
        type: e.entryType === "IN" ? "AAYA (IN)" : "GAYA (OUT)",
        cat: e.category,
        party: e.partyName,
        desc: e.description,
        mode: e.paymentMode,
        venture: e.ventureKey,
        ref: e.billRef,
        inAmt: e.entryType === "IN" ? Number(e.amount) || 0 : 0,
        outAmt: e.entryType === "OUT" ? Number(e.amount) || 0 : 0,
      }));
      const totalIn = rows.reduce((s, r) => s + r.inAmt, 0);
      const totalOut = rows.reduce((s, r) => s + r.outAmt, 0);
      totalRow = { code: "NET BALANCE", desc: `Closing Balance: ₹${(totalIn - totalOut).toLocaleString("en-IN")}`, inAmt: totalIn, outAmt: totalOut };
    }

    const ws = wb.addWorksheet(wsName);
    styleWorksheet(ws, columns, rows);
    if (totalRow) {
      const tr = ws.addRow(totalRow);
      tr.height = 24;
      tr.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const col = columns[colNumber - 1];
        cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E7FF" } };
        if (col?.numFmt) cell.numFmt = col.numFmt;
        cell.border = { top: { style: "medium", color: { argb: "FF4F46E5" } } };
      });
    }

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${mod}-${today}.xlsx"`);
    await wb.xlsx.write(res);
    return res.end();
  } catch (err) {
    console.error("Excel export error:", err);
    return res.status(500).json({ success: false, message: "Failed to export Excel workbook" });
  }
});

// POST /api/excel/:module/import (accepts .xlsx or .csv)
router.post("/:module/import", upload.single("file"), async (req: Request, res: Response) => {
  try {
    const mod = String(req.params.module) as ExcelModule;
    if (!SUPPORTED_MODULES.includes(mod)) {
      return res.status(404).json({ success: false, message: "Unknown Excel module" });
    }
    const user = (req as any).user;
    if (!canAccessModule(user, mod, true)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please upload an .xlsx or .csv file" });
    }

    const rows = await parseUploadedRows(req.file);
    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "File contains no data rows" });
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    if (mod === "leads") {
      const existing = await prisma.crmLead.findMany({ select: { phone: true, email: true } });
      const seenPhones = new Set(existing.map((l) => String(l.phone || "").replace(/\D/g, "").slice(-10)).filter(Boolean));
      const seenEmails = new Set(existing.map((l) => String(l.email || "").toLowerCase()).filter(Boolean));
      const validStages = new Set(["NEW", "CONTACTED", "MEETING_SITE_VISIT", "QUOTED", "NEGOTIATION", "WON", "LOST"]);
      for (const [idx, r] of rows.entries()) {
        const name = pick(r, ["name", "client", "lead"]);
        if (!name) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Name`);
          continue;
        }
        const phone = pick(r, ["phone", "mobile"]);
        const email = pick(r, ["email"]).toLowerCase();
        const p10 = phone.replace(/\D/g, "").slice(-10);
        if ((p10 && seenPhones.has(p10)) || (email && seenEmails.has(email))) {
          skipped += 1;
          continue;
        }
        const stageRaw = pick(r, ["stage"]).toUpperCase();
        await prisma.crmLead.create({
          data: {
            leadCode: shortCode("LD"),
            ventureKey: normalizeVentureKey(pick(r, ["venture"])),
            officeKey: normalizeOfficeKey(pick(r, ["office"])),
            leadType: pick(r, ["lead type", "type"]) || "B2C_HOMEOWNER",
            name,
            phone,
            alternatePhone: pick(r, ["alt phone", "alternate"]),
            email,
            companyName: pick(r, ["company", "firm"]),
            designation: pick(r, ["designation"]),
            gstin: pick(r, ["gstin", "gst"]).toUpperCase(),
            pan: pick(r, ["pan"]).toUpperCase(),
            city: pick(r, ["city"]),
            state: pick(r, ["state"]) || "Rajasthan",
            source: "CSV_IMPORT",
            stage: validStages.has(stageRaw) ? stageRaw : "NEW",
            estimatedValue: Number(pick(r, ["est value", "value", "amount"])) || 0,
            requirements: pick(r, ["requirements", "notes", "requirement"]),
            createdById: user.id,
            assignedToId: user.id,
          },
        });
        if (p10) seenPhones.add(p10);
        if (email) seenEmails.add(email);
        imported += 1;
      }
    } else if (mod === "clients") {
      const existing = await prisma.crmClient.findMany({ select: { phone: true, gstin: true } });
      const seenPhones = new Set(existing.map((c) => String(c.phone || "").replace(/\D/g, "").slice(-10)).filter(Boolean));
      const seenGst = new Set(existing.map((c) => String(c.gstin || "").toUpperCase()).filter(Boolean));
      for (const [idx, r] of rows.entries()) {
        const name = pick(r, ["name", "contact"]);
        if (!name) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Name`);
          continue;
        }
        const phone = pick(r, ["phone", "mobile"]);
        const gstin = pick(r, ["gstin", "gst"]).toUpperCase();
        const p10 = phone.replace(/\D/g, "").slice(-10);
        if ((p10 && seenPhones.has(p10)) || (gstin && seenGst.has(gstin))) {
          skipped += 1;
          continue;
        }
        await prisma.crmClient.create({
          data: {
            clientCode: shortCode("CL"),
            ventureKey: normalizeVentureKey(pick(r, ["venture"])),
            clientType: pick(r, ["client type", "type"]) || "B2C_HOMEOWNER",
            name,
            companyName: pick(r, ["company", "firm"]),
            designation: pick(r, ["designation"]),
            phone,
            email: pick(r, ["email"]).toLowerCase(),
            gstin,
            pan: pick(r, ["pan"]).toUpperCase(),
            city: pick(r, ["city"]) || "Bhilwara",
            state: pick(r, ["state"]) || "Rajasthan",
            address: pick(r, ["address"]),
            creditTerms: pick(r, ["credit"]),
          },
        });
        if (p10) seenPhones.add(p10);
        if (gstin) seenGst.add(gstin);
        imported += 1;
      }
    } else if (mod === "inventory") {
      const existing = await prisma.erpInventoryItem.findMany({ select: { name: true, officeKey: true, ventureKey: true } });
      const seenKeys = new Set(existing.map((i) => `${i.name.toLowerCase()}|${i.officeKey}|${i.ventureKey}`));
      for (const [idx, r] of rows.entries()) {
        const name = pick(r, ["name", "item", "product"]);
        if (!name) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Name`);
          continue;
        }
        const ventureKey = normalizeVentureKey(pick(r, ["venture"]));
        const officeKey = normalizeOfficeKey(pick(r, ["office"]));
        const dupKey = `${name.toLowerCase()}|${officeKey}|${ventureKey}`;
        if (seenKeys.has(dupKey)) {
          skipped += 1;
          continue;
        }
        const qty = Math.max(0, Number(pick(r, ["current stock", "stock", "qty"])) || 0);
        const item = await prisma.erpInventoryItem.create({
          data: {
            sku: shortCode("INV"),
            ventureKey,
            officeKey,
            name,
            category: pick(r, ["category"]).toUpperCase() || "MATERIAL",
            unit: pick(r, ["unit"]) || "Nos",
            currentStock: qty,
            lowStockThreshold: Math.max(0, Number(pick(r, ["low stock", "alert", "threshold"])) || 5),
            unitCost: Math.max(0, Number(pick(r, ["unit cost", "cost"])) || 0),
            sellingPrice: Math.max(0, Number(pick(r, ["selling price", "mrp", "price"])) || 0),
            gstPercent: Math.max(0, Number(pick(r, ["gst"])) || 18),
            hsnCode: pick(r, ["hsn"]),
            supplierName: pick(r, ["supplier", "vendor"]),
          },
        });
        if (qty > 0) {
          await prisma.erpStockMovement.create({
            data: { itemId: item.id, type: "IN", quantity: qty, reference: "EXCEL_IMPORT", loggedById: user.id },
          });
        }
        seenKeys.add(dupKey);
        imported += 1;
      }
    } else if (mod === "vendors") {
      const existing = await prisma.erpVendor.findMany({ select: { name: true, phone: true, gstin: true } });
      const seenNames = new Set(existing.map((v) => v.name.toLowerCase()));
      const seenPhones = new Set(existing.map((v) => String(v.phone || "").replace(/\D/g, "").slice(-10)).filter(Boolean));
      const seenGst = new Set(existing.map((v) => String(v.gstin || "").toUpperCase()).filter(Boolean));
      for (const [idx, r] of rows.entries()) {
        const name = pick(r, ["name", "vendor", "company"]);
        if (!name) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Name`);
          continue;
        }
        const phone = pick(r, ["phone", "mobile"]);
        const gstin = pick(r, ["gstin", "gst"]).toUpperCase();
        const p10 = phone.replace(/\D/g, "").slice(-10);
        if (seenNames.has(name.toLowerCase()) || (p10 && seenPhones.has(p10)) || (gstin && seenGst.has(gstin))) {
          skipped += 1;
          continue;
        }
        await prisma.erpVendor.create({
          data: {
            vendorCode: shortCode("VND"),
            ventureKey: normalizeVentureKey(pick(r, ["venture"])),
            name,
            contactPerson: pick(r, ["contact person", "contact"]),
            phone,
            email: pick(r, ["email"]).toLowerCase(),
            gstin,
            city: pick(r, ["city"]) || "Bhilwara",
            address: pick(r, ["address"]),
            category: pick(r, ["category"]).toUpperCase() || "MATERIAL",
          },
        });
        seenNames.add(name.toLowerCase());
        if (p10) seenPhones.add(p10);
        if (gstin) seenGst.add(gstin);
        imported += 1;
      }
    } else if (mod === "assets") {
      for (const [idx, r] of rows.entries()) {
        const name = pick(r, ["name", "asset"]);
        if (!name) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Name`);
          continue;
        }
        await prisma.erpAsset.create({
          data: {
            assetCode: shortCode("AST"),
            ventureKey: normalizeVentureKey(pick(r, ["venture"])),
            officeKey: normalizeOfficeKey(pick(r, ["office"])),
            name,
            category: pick(r, ["category"]).toUpperCase() || "IT_EQUIPMENT",
            serialNo: pick(r, ["serial"]),
            purchaseValue: Math.max(0, Number(pick(r, ["value", "cost"])) || 0),
            condition: pick(r, ["condition"]).toUpperCase() || "GOOD",
            notes: pick(r, ["notes"]),
            status: "AVAILABLE",
          },
        });
        imported += 1;
      }
    } else if (mod === "office-entries") {
      for (const [idx, r] of rows.entries()) {
        const visitorName = pick(r, ["visitor name", "visitor", "name"]);
        if (!visitorName) {
          skipped += 1;
          errors.push(`Row ${idx + 2}: missing Visitor Name`);
          continue;
        }
        await prisma.officeEntry.create({
          data: {
            passCode: shortCode("VIS"),
            visitorName,
            phone: pick(r, ["phone", "mobile"]),
            email: pick(r, ["email"]).toLowerCase(),
            companyName: pick(r, ["company", "firm"]),
            entryType: pick(r, ["entry type", "type"]).toUpperCase() || "CLIENT_MEETING",
            purpose: pick(r, ["purpose", "notes"]),
            vehicleNo: pick(r, ["vehicle"]),
            ventureKey: normalizeVentureKey(pick(r, ["venture"])),
            officeKey: normalizeOfficeKey(pick(r, ["office"])),
            status: "CHECKED_OUT",
            checkInAt: new Date(),
            checkOutAt: new Date(),
            loggedById: user.id,
          },
        });
        imported += 1;
      }
    } else {
      return res.status(400).json({ success: false, message: `Bulk import is not enabled for ${mod}` });
    }

    return res.json({
      success: true,
      imported,
      skipped,
      errors: errors.slice(0, 10),
      message: `Imported ${imported} row(s)${skipped > 0 ? `, skipped ${skipped}` : ""}!`,
    });
  } catch (err) {
    console.error("Excel import error:", err);
    return res.status(500).json({ success: false, message: "Failed to import Excel/CSV file" });
  }
});

export default router;
