import dns from "dns";
// Force IPv4-first DNS order across all sockets (fixes ENETUNREACH on IPv6)
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder("ipv4first");
}

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

// Route imports
import authRouter from "./routes/auth";
import adminUsersRouter from "./routes/adminUsers";
import blogsRouter from "./routes/blogs";
import contactRouter from "./routes/contact";
import dashboardRouter from "./routes/dashboard";
import guaranteesRouter from "./routes/guarantees";
import heroRouter from "./routes/hero";
import jobsRouter from "./routes/jobs";
import newsletterRouter from "./routes/newsletter";
import projectsRouter from "./routes/projects";
import quoteRouter from "./routes/quote";
import servicesRouter from "./routes/services";
import settingsRouter from "./routes/settings";
import statsRouter from "./routes/stats";
import teamRouter from "./routes/team";
import testimonialsRouter from "./routes/testimonials";
import applicationsRouter from "./routes/applications";
import locationsRouter from "./routes/locations";
import aboutRouter from "./routes/about";
import uploadRouter from "./routes/upload";
import leadsRouter from "./routes/leads";
import hbsRouter from "./routes/hbs";
import automailRouter from "./routes/automail";
import crmMailRouter from "./routes/crmMail";
import empanelmentRouter from "./routes/empanelment";
import vendorAuthRouter from "./routes/vendorAuth";
import vendorPortalRouter from "./routes/vendorPortal";
import workRouter from "./routes/work";
import crmRouter from "./routes/crm";
import erpRouter from "./routes/erp";
import ermRouter from "./routes/erm";
import qrHubRouter from "./routes/qrHub";
import excelRouter from "./routes/excel";
import cashbookRouter from "./routes/cashbook";
import externalVendorsRouter from "./routes/externalVendors";
import { securityHeaders } from "./middleware/securityHeaders";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(securityHeaders);
const PORT = process.env.PORT || 5000;

// CORS configuration with explicit allowlist
const defaultAllowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://www.hindustanprojects.in",
  "https://hindustanprojects.in",
  "https://hindbuilding.hindustanprojects.in",
  "https://empanelment.hindustanprojects.in",
  "https://vendor.hindustanprojects.in",
  "https://vender.hindustanprojects.in",
];

const envAllowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
  : [];

const allowedOrigins = Array.from(new Set([...defaultAllowedOrigins, ...envAllowedOrigins]));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, Next.js SSR)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// API route registrations
app.use("/api/auth", authRouter);
app.use("/api/admin-users", adminUsersRouter);
app.use("/api/blogs", blogsRouter);
app.use("/api/contact", contactRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/guarantees", guaranteesRouter);
app.use("/api/hero", heroRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/newsletter", newsletterRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/quote", quoteRouter);
app.use("/api/services", servicesRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/stats", statsRouter);
app.use("/api/team", teamRouter);
app.use("/api/testimonials", testimonialsRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/locations", locationsRouter);
app.use("/api/about", aboutRouter);
app.use("/api/upload", uploadRouter);
app.use("/api/leads", leadsRouter);
app.use("/api/hbs", hbsRouter);
app.use("/api/automail", automailRouter);
app.use("/api/mail", crmMailRouter);
app.use("/api/empanelment", empanelmentRouter);
app.use("/api/vendor/auth", vendorAuthRouter);
app.use("/api/vendor/portal", vendorPortalRouter);
app.use("/api/work", workRouter);
app.use("/api/crm", crmRouter);
app.use("/api/erp", erpRouter);
app.use("/api/erm", ermRouter);
app.use("/api/qr-hub", qrHubRouter);
app.use("/api/excel", excelRouter);
app.use("/api/cashbook", cashbookRouter);
app.use("/api/external/vendors", externalVendorsRouter);

// Health check endpoints (for Render/Railway & Keep-Alive pings)
app.get("/health", (req, res) => {
  res.json({ status: "OK", uptime: process.uptime(), timestamp: new Date() });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", uptime: process.uptime(), timestamp: new Date() });
});

import { startKeepAlive } from "./utils/keep-alive";
import { startAutomationScheduler } from "./services/automationEngine";
import { prisma } from "./lib/db";
import { hashPassword } from "./lib/auth";

async function ensureDefaultAdmin() {
  try {
    const adminCount = await prisma.adminUser.count();
    if (adminCount === 0) {
      const email = process.env.ADMIN_EMAIL?.trim();
      const password = process.env.ADMIN_PASSWORD?.trim();

      if (!email || !password) {
        console.warn("[BOOT] No admin user exists in database and ADMIN_EMAIL / ADMIN_PASSWORD are not configured. Skipping default admin bootstrap.");
        return;
      }

      await prisma.adminUser.create({
        data: {
          email,
          password: hashPassword(password),
          name: process.env.ADMIN_NAME?.trim() || "Admin",
          role: "admin",
          permissions: "[]",
        },
      });
      console.log(`[BOOT] Initialized default super admin account: ${email}`);
    }
  } catch (e) {
    console.error("[BOOT] Could not check/seed default admin user:", e);
  }
}

import { ensureEmpanelmentSchema } from "./lib/ensureEmpanelmentSchema";
import { ensureWorkErpSchema } from "./lib/ensureWorkErpSchema";

app.listen(PORT, async () => {
  console.log(`Standalone Express backend is running on port ${PORT}`);
  await ensureEmpanelmentSchema();
  await ensureWorkErpSchema();
  await ensureDefaultAdmin();
  // Start self-pinging keep-alive service & gentle business automation scheduler
  startKeepAlive();
  startAutomationScheduler();
});
