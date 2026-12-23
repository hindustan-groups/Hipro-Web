import { prisma } from "../lib/db";
import { getHqSettingsAsync, saveHqSettings } from "./hqSettingsService";

export interface AutomationConfig {
  enabled: boolean;
  autoCaptureLeads: boolean;
  morningAttendanceAlert: boolean;
  eveningSopAlert: boolean;
  crmFollowUpDigest: boolean;
  erpOverdueAndLowStock: boolean;
  monthlyDraftPayroll: boolean;
  lastRunAt?: string | null;
  lastSummary?: string | null;
}

export const DEFAULT_AUTOMATION_CONFIG: AutomationConfig = {
  enabled: true,
  autoCaptureLeads: true,
  morningAttendanceAlert: true,
  eveningSopAlert: true,
  crmFollowUpDigest: true,
  erpOverdueAndLowStock: true,
  monthlyDraftPayroll: false,
  lastRunAt: null,
  lastSummary: null,
};

export async function getAutomationConfig(): Promise<AutomationConfig> {
  const settings = await getHqSettingsAsync();
  const saved = (settings as any)?.automationConfig;
  return {
    ...DEFAULT_AUTOMATION_CONFIG,
    ...(saved && typeof saved === "object" ? saved : {}),
  };
}

export async function saveAutomationConfig(patch: Partial<AutomationConfig>): Promise<AutomationConfig> {
  const current = await getAutomationConfig();
  const next: AutomationConfig = {
    ...current,
    ...patch,
  };
  await saveHqSettings({ automationConfig: next } as any);
  return next;
}

function getIstNow() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000);
}

export async function runBusinessAutomations(opts?: { manual?: boolean }) {
  const cfg = await getAutomationConfig();
  if (!cfg.enabled && !opts?.manual) {
    return { skipped: true, message: "Automations are paused." };
  }

  const results: string[] = [];
  const istNow = getIstNow();
  const todayKey = istNow.toISOString().slice(0, 10);
  const hourIst = istNow.getUTCHours();

  // 1. Auto-capture new website / HBS / office leads into CRM
  if (cfg.autoCaptureLeads) {
    try {
      const systemUser = await prisma.adminUser.findFirst({
        where: { status: "ACTIVE", role: "admin" },
        select: { id: true },
        orderBy: { createdAt: "asc" },
      });
      if (!systemUser) {
        results.push("Leads sync skipped: no active admin found");
      } else {
      const [quotes, contacts, hbsLeads, existingLeads] = await Promise.all([
        prisma.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
        prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
        prisma.hbsLead.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
        prisma.crmLead.findMany({ select: { phone: true, email: true, sourceRefId: true } }),
      ]);
      const seenPhones = new Set(existingLeads.map((l) => String(l.phone || "").replace(/\D/g, "").slice(-10)).filter(Boolean));
      const seenEmails = new Set(existingLeads.map((l) => String(l.email || "").toLowerCase()).filter(Boolean));
      const seenRefs = new Set(existingLeads.map((l) => l.sourceRefId).filter(Boolean));
      let added = 0;

      const tryInsert = async (row: {
        ref: string;
        source: string;
        ventureKey: string;
        name: string;
        phone?: string | null;
        email?: string | null;
        requirements: string;
      }) => {
        if (seenRefs.has(row.ref)) return;
        const p10 = String(row.phone || "").replace(/\D/g, "").slice(-10);
        const em = String(row.email || "").toLowerCase();
        if (p10 && seenPhones.has(p10)) return;
        if (em && seenEmails.has(em)) return;
        await prisma.crmLead.create({
          data: {
            leadCode: `LD-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
            ventureKey: row.ventureKey,
            officeKey: "hq-bhilwara",
            name: row.name || "Website Inquiry",
            phone: row.phone || "",
            email: row.email || "",
            source: row.source,
            sourceRefId: row.ref,
            requirements: row.requirements,
            createdById: systemUser.id,
          },
        });
        seenRefs.add(row.ref);
        if (p10) seenPhones.add(p10);
        if (em) seenEmails.add(em);
        added += 1;
      };

      for (const q of quotes) {
        await tryInsert({
          ref: `QUOTE:${q.id}`,
          source: "QUOTE_REQUEST",
          ventureKey: "HIPRO",
          name: q.name,
          phone: q.phone,
          email: q.email,
          requirements: [q.projectType, q.location, q.description].filter(Boolean).join(" — "),
        });
      }
      for (const c of contacts) {
        await tryInsert({
          ref: `CONTACT:${c.id}`,
          source: "CONTACT_FORM",
          ventureKey: "GENERAL",
          name: c.name,
          phone: c.phone,
          email: c.email,
          requirements: [c.service, c.message].filter(Boolean).join(" — "),
        });
      }
      for (const h of hbsLeads) {
        await tryInsert({
          ref: `HBS:${h.id}`,
          source: "HBS_LEAD",
          ventureKey: "HBS",
          name: h.name,
          phone: h.phone,
          email: h.email,
          requirements: [h.selectedService, h.message].filter(Boolean).join(" — "),
        });
      }
      results.push(`Leads synced: +${added}`);
      }
    } catch (e) {
      results.push(`Leads sync error: ${(e as Error).message}`);
    }
  }

  // 2. Auto-mark overdue ERP invoices + low-stock alert count
  if (cfg.erpOverdueAndLowStock) {
    try {
      const overdue = await prisma.erpInvoice.updateMany({
        where: {
          status: { in: ["UNPAID", "PARTIAL"] },
          dueDate: { lt: new Date() },
        },
        data: { status: "OVERDUE" },
      });
      const allItems = await prisma.erpInventoryItem.findMany({
        select: { currentStock: true, lowStockThreshold: true },
      });
      const lowStock = allItems.filter((i) => i.currentStock <= i.lowStockThreshold).length;
      results.push(`Overdue invoices flagged: ${overdue.count}, Low-stock SKUs: ${lowStock}`);
    } catch (e) {
      results.push(`ERP check error: ${(e as Error).message}`);
    }
  }

  // 3. CRM overdue follow-up digest notification (once daily around 10 AM IST or manual)
  if (cfg.crmFollowUpDigest && (opts?.manual || hourIst === 10)) {
    try {
      const dueLeads = await prisma.crmLead.findMany({
        where: {
          stage: { notIn: ["WON", "LOST"] },
          nextFollowUpAt: { lte: new Date() },
          assignedToId: { not: null },
        },
        select: { assignedToId: true },
      });
      const counts = new Map<string, number>();
      for (const l of dueLeads) {
        if (!l.assignedToId) continue;
        counts.set(l.assignedToId, (counts.get(l.assignedToId) || 0) + 1);
      }
      let notified = 0;
      for (const [userId, count] of counts.entries()) {
        await prisma.workNotification.create({
          data: {
            userId,
            title: `CRM Follow-up Digest (${todayKey})`,
            message: `You have ${count} lead follow-up(s) due or overdue today.`,
            relatedEntityType: "CRM_LEAD",
            relatedEntityId: "",
          },
        }).catch(() => {});
        notified += 1;
      }
      results.push(`CRM digests sent: ${notified}`);
    } catch (e) {
      results.push(`CRM digest error: ${(e as Error).message}`);
    }
  }

  // 4. Morning attendance nudge (10 AM IST or manual)
  if (cfg.morningAttendanceAlert && (opts?.manual || hourIst === 10)) {
    try {
      const dayStart = new Date(`${todayKey}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${todayKey}T23:59:59.999+05:30`);
      const [staff, punches, leaves] = await Promise.all([
        prisma.adminUser.findMany({ where: { status: "ACTIVE", role: "employee" }, select: { id: true } }),
        prisma.fieldCheckIn.findMany({
          where: { type: "CHECK_IN", timestamp: { gte: dayStart, lte: dayEnd } },
          select: { employeeId: true },
        }),
        prisma.leaveRequest.findMany({
          where: { status: "APPROVED", fromDate: { lte: todayKey }, toDate: { gte: todayKey } },
          select: { employeeId: true },
        }),
      ]);
      const punchedSet = new Set(punches.map((p) => p.employeeId));
      const leaveSet = new Set(leaves.map((l) => l.employeeId));
      const missing = staff.filter((s) => !punchedSet.has(s.id) && !leaveSet.has(s.id));
      results.push(`Unpunched staff today: ${missing.length}`);
    } catch (e) {
      results.push(`Attendance check error: ${(e as Error).message}`);
    }
  }

  // 5. Evening SOP reminder (7 PM IST or manual)
  if (cfg.eveningSopAlert && (opts?.manual || hourIst === 19)) {
    try {
      const dayStart = new Date(`${todayKey}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${todayKey}T23:59:59.999+05:30`);
      const [punches, reports] = await Promise.all([
        prisma.fieldCheckIn.findMany({
          where: { type: "CHECK_IN", timestamp: { gte: dayStart, lte: dayEnd } },
          select: { employeeId: true },
        }),
        prisma.dailyWorkReport.findMany({
          where: { date: todayKey },
          select: { employeeId: true },
        }),
      ]);
      const punchedIds = Array.from(new Set(punches.map((p) => p.employeeId)));
      const reportSet = new Set(reports.map((r) => r.employeeId));
      const pendingSop = punchedIds.filter((id) => !reportSet.has(id));
      results.push(`Pending SOP reports today: ${pendingSop.length}`);
    } catch (e) {
      results.push(`SOP check error: ${(e as Error).message}`);
    }
  }

  const summary = results.join(" · ") || "No rules enabled.";
  await saveAutomationConfig({
    lastRunAt: new Date().toISOString(),
    lastSummary: summary,
  });

  return { skipped: false, summary, results, ranAt: new Date().toISOString() };
}

let schedulerStarted = false;
export function startAutomationScheduler() {
  if (schedulerStarted) return;
  if (process.env.DISABLE_AUTOMATIONS === "true" || process.env.NODE_ENV === "test") return;
  schedulerStarted = true;
  // Gentle 60-minute interval inside the backend server
  setInterval(() => {
    runBusinessAutomations({ manual: false }).catch((err) => {
      console.error("[AUTOMATION] Scheduled run failed:", err?.message || err);
    });
  }, 60 * 60 * 1000).unref();
}
