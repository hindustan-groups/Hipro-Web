import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

// Load backend/.env without requiring external dotenv package in CI builds
const envPath = path.resolve(__dirname, "../../.env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const prisma = new PrismaClient();

async function safeQuery<T>(label: string, fn: () => Promise<T[]>): Promise<T[]> {
  try {
    return await fn();
  } catch (err: any) {
    console.warn(`  [warn] Skipped ${label}: ${err?.message || "query failed"}`);
    return [];
  }
}

async function run() {
  const startedAt = new Date();
  console.log("=== HiPRO Full Local Database Backup ===");
  console.log(`Started at: ${startedAt.toISOString()}`);

  const tables: Record<string, () => Promise<any[]>> = {
    adminUsers: () => prisma.adminUser.findMany(),
    ermSalaryProfiles: () => prisma.ermSalaryProfile.findMany(),
    ermPayrollSlips: () => prisma.ermPayrollSlip.findMany(),
    employeeDocuments: () => prisma.employeeDocument.findMany(),

    workProjects: () => prisma.workProject.findMany(),
    workTasks: () => prisma.workTask.findMany(),
    workSubtasks: () => prisma.workSubtask.findMany(),
    workTaskComments: () => prisma.workTaskComment.findMany(),
    workRequirements: () => prisma.workRequirement.findMany(),
    workActivityLogs: () => prisma.workActivityLog.findMany(),
    workNotifications: () => prisma.workNotification.findMany(),
    dailyWorkReports: () => prisma.dailyWorkReport.findMany(),
    sopTemplates: () => prisma.sopTemplate.findMany(),
    sopSubmissions: () => prisma.sopSubmission.findMany(),
    fieldCheckIns: () => prisma.fieldCheckIn.findMany(),
    siteVisits: () => prisma.siteVisit.findMany(),
    officeEntries: () => prisma.officeEntry.findMany(),
    leaveRequests: () => prisma.leaveRequest.findMany(),
    workNotices: () => prisma.workNotice.findMany(),

    crmLeads: () => prisma.crmLead.findMany(),
    crmFollowUps: () => prisma.crmFollowUp.findMany(),
    crmClients: () => prisma.crmClient.findMany(),
    crmQuotations: () => prisma.crmQuotation.findMany(),
    quoteRequests: () => prisma.quoteRequest.findMany(),
    contactMessages: () => prisma.contactMessage.findMany(),
    hbsLeads: () => prisma.hbsLead.findMany(),
    newsletterSubscribers: () => prisma.newsletterSubscriber.findMany(),

    erpInventoryItems: () => prisma.erpInventoryItem.findMany(),
    erpStockMovements: () => prisma.erpStockMovement.findMany(),
    erpAssets: () => prisma.erpAsset.findMany(),
    erpExpenses: () => prisma.erpExpense.findMany(),
    erpInvoices: () => prisma.erpInvoice.findMany(),
    erpVendors: () => prisma.erpVendor.findMany(),
    erpPurchaseOrders: () => prisma.erpPurchaseOrder.findMany(),

    settings: () => prisma.settings.findMany(),
    stats: () => prisma.stats.findMany(),
    heroSlides: () => prisma.heroSlide.findMany(),
    teamMembers: () => prisma.teamMember.findMany(),
    guarantees: () => prisma.guarantee.findMany(),
    testimonials: () => prisma.testimonial.findMany(),
    aboutPageContent: () => prisma.aboutPageContent.findMany(),
    projects: () => prisma.project.findMany(),
    services: () => prisma.service.findMany(),
    blogs: () => prisma.blogPost.findMany(),
    jobPostings: () => prisma.jobPosting.findMany(),
    jobApplications: () => prisma.jobApplication.findMany(),
    hbsContent: () => prisma.hbsContent.findMany(),
    hbsServices: () => prisma.hbsService.findMany(),
    hbsProjects: () => prisma.hbsProject.findMany(),
    hbsTestimonials: () => prisma.hbsTestimonial.findMany(),
    empanelmentContent: () => prisma.empanelmentContent.findMany(),

    vendorCategories: () => prisma.vendorCategory.findMany(),
    vendorSubcategories: () => prisma.vendorSubcategory.findMany(),
    vendorApplications: () => prisma.vendorApplication.findMany(),
    vendorApplicationSubcategories: () => prisma.vendorApplicationSubcategory.findMany(),
    vendorAccounts: () => prisma.vendorAccount.findMany(),
    vendorActivityLogs: () => prisma.vendorActivityLog.findMany(),
    empanelmentTenders: () => prisma.empanelmentTender.findMany(),
    vendorBids: () => prisma.vendorBid.findMany(),
    siteGatePasses: () => prisma.siteGatePass.findMany(),
    vendorWorkOrders: () => prisma.vendorWorkOrder.findMany(),
    vendorInvoices: () => prisma.vendorInvoice.findMany(),
    empanelmentTickets: () => prisma.empanelmentTicket.findMany(),
    vendorNotifications: () => prisma.vendorNotification.findMany(),

    automailContacts: () => prisma.automailContact.findMany(),
    automailCampaigns: () => prisma.automailCampaign.findMany(),
    automailSendLogs: () => prisma.automailSendLog.findMany(),
    automailDailyStats: () => prisma.automailDailyStat.findMany(),
    automailSettings: () => prisma.automailSetting.findMany(),
  };

  const data: Record<string, any[]> = {};
  const recordCounts: Record<string, number> = {};
  let totalRecords = 0;

  for (const [name, fn] of Object.entries(tables)) {
    const rows = await safeQuery(name, fn);
    data[name] = rows;
    recordCounts[name] = rows.length;
    totalRecords += rows.length;
  }

  const outDir = path.resolve(__dirname, "../../../backups");
  fs.mkdirSync(outDir, { recursive: true });

  const stamp = startedAt.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const outFile = path.join(outDir, `hipro_local_full_backup_${stamp}.json`);

  const payload = {
    generatedAt: startedAt.toISOString(),
    source: "local-backup-script",
    tableCount: Object.keys(tables).length,
    totalRecords,
    recordCounts,
    data,
  };

  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), "utf8");
  const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);

  console.log(`Backup written: ${outFile}`);
  console.log(`Tables exported: ${Object.keys(tables).length}`);
  console.log(`Total rows: ${totalRecords}`);
  console.log(`File size: ${sizeKb} KB`);
}

run()
  .catch((err) => {
    console.error("Local backup failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
