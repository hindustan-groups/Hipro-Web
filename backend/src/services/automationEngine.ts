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
  lastAttendanceAlertDate?: string | null;
  lastSopAlertDate?: string | null;
  lastCrmDigestDate?: string | null;
  lastErpAlertDate?: string | null;
  lastPayrollDraftMonth?: string | null;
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
  lastAttendanceAlertDate: null,
  lastSopAlertDate: null,
  lastCrmDigestDate: null,
  lastErpAlertDate: null,
  lastPayrollDraftMonth: null,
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

async function getActiveAdmins(): Promise<Array<{ id: string }>> {
  return prisma.adminUser.findMany({
    where: { status: "ACTIVE", role: "admin" },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
}

async function notifyUsers(
  userIds: string[],
  title: string,
  message: string,
  relatedEntityType: string,
  relatedEntityId = ""
) {
  let sent = 0;
  for (const userId of Array.from(new Set(userIds.filter(Boolean)))) {
    await prisma.workNotification
      .create({
        data: { userId, title, message, relatedEntityType, relatedEntityId },
      })
      .then(() => {
        sent += 1;
      })
      .catch(() => {});
  }
  return sent;
}

export async function runBusinessAutomations(opts?: { manual?: boolean }) {
  const cfg = await getAutomationConfig();
  if (!cfg.enabled && !opts?.manual) {
    return { skipped: true, message: "Automations are paused." };
  }

  const results: string[] = [];
  const statePatch: Partial<AutomationConfig> = {};
  const istNow = getIstNow();
  const todayKey = istNow.toISOString().slice(0, 10);
  const currentMonth = todayKey.slice(0, 7);
  const hourIst = istNow.getUTCHours();
  const dayOfMonth = istNow.getUTCDate();
  const admins = await getActiveAdmins();
  const adminIds = admins.map((a) => a.id);

  // 1. Auto-capture new website / HBS / Office Walk-In leads into CRM
  if (cfg.autoCaptureLeads) {
    try {
      const systemUser = admins[0];
      if (!systemUser) {
        results.push("Leads sync skipped: no active admin found");
      } else {
        const [quotes, contacts, hbsLeads, officeEntries, existingLeads] = await Promise.all([
          prisma.quoteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 150 }),
          prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 150 }),
          prisma.hbsLead.findMany({ orderBy: { createdAt: "desc" }, take: 150 }),
          prisma.officeEntry.findMany({
            where: { entryType: { in: ["WALK_IN_LEAD", "CLIENT_MEETING"] } },
            orderBy: { checkInAt: "desc" },
            take: 150,
          }),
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
          officeKey?: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          companyName?: string | null;
          assignedToId?: string | null;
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
              officeKey: row.officeKey || "hq-bhilwara",
              name: row.name || "Website Inquiry",
              companyName: row.companyName || "",
              phone: row.phone || "",
              email: row.email || "",
              source: row.source,
              sourceRefId: row.ref,
              assignedToId: row.assignedToId || null,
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
        for (const oe of officeEntries) {
          await tryInsert({
            ref: `OFFICE:${oe.id}`,
            source: "IN_OFFICE",
            ventureKey: oe.ventureKey || "GENERAL",
            officeKey: oe.officeKey || "hq-bhilwara",
            name: oe.visitorName,
            phone: oe.phone,
            email: oe.email,
            companyName: oe.companyName,
            assignedToId: oe.whomToMeetId,
            requirements: [oe.entryType, oe.purpose].filter(Boolean).join(" — "),
          });
        }
        results.push(`Leads synced: +${added}`);
      }
    } catch (e) {
      results.push(`Leads sync error: ${(e as Error).message}`);
    }
  }

  // 2. Auto-mark overdue ERP invoices + low-stock, due-soon invoice, vendor PO bill & warranty alerts
  if (cfg.erpOverdueAndLowStock) {
    try {
      const now = new Date();
      const threeDaysLater = new Date(now.getTime() + 3 * 86400000);
      const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000);

      const [overdue, dueSoonCount, allItems, overduePos, expiringAssets] = await Promise.all([
        prisma.erpInvoice.updateMany({
          where: { status: { in: ["UNPAID", "PARTIAL"] }, dueDate: { lt: now } },
          data: { status: "OVERDUE" },
        }),
        prisma.erpInvoice.count({
          where: { status: { in: ["UNPAID", "PARTIAL"] }, dueDate: { gte: now, lte: threeDaysLater } },
        }),
        prisma.erpInventoryItem.findMany({
          select: { name: true, currentStock: true, lowStockThreshold: true },
        }),
        prisma.erpPurchaseOrder.count({
          where: { paymentStatus: { in: ["UNPAID", "PARTIAL"] }, dueDate: { lt: now } },
        }),
        prisma.erpAsset.count({
          where: { warrantyUntil: { gte: now, lte: thirtyDaysLater } },
        }),
      ]);

      const lowStockItems = allItems.filter((i) => i.currentStock <= i.lowStockThreshold);
      const summaryLine = `Overdue invoices: ${overdue.count}, Due in 3d: ${dueSoonCount}, Low-stock SKUs: ${lowStockItems.length}, Overdue PO bills: ${overduePos}, Expiring warranties (30d): ${expiringAssets}`;
      results.push(summaryLine);

      const shouldNotifyErp = opts?.manual || (hourIst === 10 && cfg.lastErpAlertDate !== todayKey);
      if (shouldNotifyErp && (overdue.count > 0 || dueSoonCount > 0 || lowStockItems.length > 0 || overduePos > 0 || expiringAssets > 0)) {
        await notifyUsers(adminIds, `ERP Daily Alerts (${todayKey})`, summaryLine, "ERP_ALERT");
        statePatch.lastErpAlertDate = todayKey;
      }
    } catch (e) {
      results.push(`ERP check error: ${(e as Error).message}`);
    }
  }

  // 3. CRM overdue follow-up digest + 48h untouched NEW lead escalation (deduped daily)
  const shouldRunCrmDigest = cfg.crmFollowUpDigest && (opts?.manual || (hourIst === 10 && cfg.lastCrmDigestDate !== todayKey));
  if (shouldRunCrmDigest) {
    try {
      const twoDaysAgo = new Date(Date.now() - 48 * 3600000);
      const [dueLeads, untouchedNewCount] = await Promise.all([
        prisma.crmLead.findMany({
          where: {
            stage: { notIn: ["WON", "LOST"] },
            nextFollowUpAt: { lte: new Date() },
            assignedToId: { not: null },
          },
          select: { assignedToId: true },
        }),
        prisma.crmLead.count({
          where: {
            stage: "NEW",
            createdAt: { lt: twoDaysAgo },
            followUps: { none: {} },
          },
        }),
      ]);
      const counts = new Map<string, number>();
      for (const l of dueLeads) {
        if (!l.assignedToId) continue;
        counts.set(l.assignedToId, (counts.get(l.assignedToId) || 0) + 1);
      }
      let notified = 0;
      for (const [userId, count] of counts.entries()) {
        notified += await notifyUsers(
          [userId],
          `CRM Follow-up Digest (${todayKey})`,
          `You have ${count} lead follow-up(s) due or overdue today.`,
          "CRM_LEAD"
        );
      }
      if (untouchedNewCount > 0) {
        await notifyUsers(
          adminIds,
          `Untouched CRM Leads Alert (${todayKey})`,
          `${untouchedNewCount} NEW lead(s) have had zero follow-ups for more than 48 hours.`,
          "CRM_LEAD"
        );
      }
      statePatch.lastCrmDigestDate = todayKey;
      results.push(`CRM digests sent: ${notified}, 48h untouched: ${untouchedNewCount}`);
    } catch (e) {
      results.push(`CRM digest error: ${(e as Error).message}`);
    }
  }

  // 4. Morning attendance nudge (10 AM IST, deduped daily)
  const shouldRunMorning = cfg.morningAttendanceAlert && (opts?.manual || (hourIst === 10 && cfg.lastAttendanceAlertDate !== todayKey));
  if (shouldRunMorning) {
    try {
      const dayStart = new Date(`${todayKey}T00:00:00.000+05:30`);
      const dayEnd = new Date(`${todayKey}T23:59:59.999+05:30`);
      const [staff, punches, leaves] = await Promise.all([
        prisma.adminUser.findMany({ where: { status: "ACTIVE", role: "employee" }, select: { id: true, name: true } }),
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
      if (missing.length > 0) {
        await notifyUsers(
          missing.map((s) => s.id),
          `Check-In Reminder (${todayKey})`,
          "Good morning! You have not checked in yet today. Please mark your attendance.",
          "ATTENDANCE"
        );
        await notifyUsers(
          adminIds,
          `Morning Attendance Summary (${todayKey})`,
          `${missing.length} staff member(s) not checked in yet: ${missing.map((s) => s.name).join(", ")}.`,
          "ATTENDANCE"
        );
      }
      statePatch.lastAttendanceAlertDate = todayKey;
      results.push(`Unpunched staff notified: ${missing.length}`);
    } catch (e) {
      results.push(`Attendance check error: ${(e as Error).message}`);
    }
  }

  // 5. Evening SOP reminder (7 PM IST, deduped daily)
  const shouldRunEvening = cfg.eveningSopAlert && (opts?.manual || (hourIst === 19 && cfg.lastSopAlertDate !== todayKey));
  if (shouldRunEvening) {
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
      const pendingSopIds = punchedIds.filter((id) => !reportSet.has(id));
      if (pendingSopIds.length > 0) {
        await notifyUsers(
          pendingSopIds,
          `Daily SOP Reminder (${todayKey})`,
          "Please complete your Check-Out and submit today's Daily Work Report / SOP.",
          "DAILY_SOP"
        );
        await notifyUsers(
          adminIds,
          `Evening SOP Summary (${todayKey})`,
          `${pendingSopIds.length} checked-in employee(s) have not submitted today's SOP report yet.`,
          "DAILY_SOP"
        );
      }
      statePatch.lastSopAlertDate = todayKey;
      results.push(`Pending SOP staff notified: ${pendingSopIds.length}`);
    } catch (e) {
      results.push(`SOP check error: ${(e as Error).message}`);
    }
  }

  // 6. Monthly Draft Payroll Preview (1st of month or manual run — never overwrites APPROVED/PAID)
  const shouldRunPayroll =
    cfg.monthlyDraftPayroll && (opts?.manual || (dayOfMonth === 1 && cfg.lastPayrollDraftMonth !== currentMonth));
  if (shouldRunPayroll) {
    try {
      const staff = await prisma.adminUser.findMany({
        where: { status: "ACTIVE", role: "employee" },
        include: { salaryProfile: true },
      });
      let createdDrafts = 0;
      for (const emp of staff) {
        const existingSlip = await prisma.ermPayrollSlip.findUnique({
          where: { month_employeeId: { month: currentMonth, employeeId: emp.id } },
          select: { status: true },
        });
        if (existingSlip && ["APPROVED", "PAID"].includes(existingSlip.status)) continue;
        if (existingSlip) continue;

        const prof = emp.salaryProfile;
        const gross = prof ? prof.baseSalary + prof.hra + prof.allowances : 0;
        const ded = prof ? prof.pfDeduction + prof.tdsDeduction : 0;
        const empKey = (emp.employeeCode || emp.id.slice(-8)).replace(/[^A-Z0-9]/gi, "").toUpperCase();
        await prisma.ermPayrollSlip.create({
          data: {
            slipNumber: `PAY-${currentMonth.replace("-", "")}-${empKey}`,
            month: currentMonth,
            employeeId: emp.id,
            presentDays: 0,
            paidLeaveDays: 0,
            unpaidLeaveDays: 0,
            grossSalary: Math.round(gross),
            reimbursements: 0,
            deductions: Math.round(ded),
            netPay: Math.max(0, Math.round(gross - ded)),
            status: "DRAFT",
          },
        });
        createdDrafts += 1;
      }
      if (createdDrafts > 0) {
        await notifyUsers(
          adminIds,
          `Monthly Draft Payroll Ready (${currentMonth})`,
          `Created ${createdDrafts} DRAFT payslip(s) for ${currentMonth}. Review and generate final attendance calculation in Payroll.`,
          "ERM_PAYSLIP"
        );
      }
      statePatch.lastPayrollDraftMonth = currentMonth;
      results.push(`Draft payroll slips created: ${createdDrafts}`);
    } catch (e) {
      results.push(`Draft payroll error: ${(e as Error).message}`);
    }
  }

  const summary = results.join(" · ") || "No rules enabled.";
  await saveAutomationConfig({
    ...statePatch,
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
