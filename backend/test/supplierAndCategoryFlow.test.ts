/**
 * backend/test/supplierAndCategoryFlow.test.ts
 *
 * Runtime verification for:
 * 1. findOrCreateMasterCategory helper (reuses existing/reactivates inactive/creates new active)
 * 2. POST /api/empanelment/apply with SUPPLIER entityType, supplierType & "Other" (__OTHER__) custom role
 * 3. GET /api/empanelment/admin/applications?category=UNASSIGNED&entityType=SUPPLIER
 * 4. PATCH /api/empanelment/admin/applications/:id/status creating a new Master Category from "Other"
 *    and updating supplierType + entityType cleanly.
 *
 * ZERO DATABASE CONNECTIONS — Runs with in-memory Prisma mocks.
 */

import http from "node:http";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import { prisma } from "../src/lib/db";
import empanelmentRouter from "../src/routes/empanelment";
import {
  findOrCreateMasterCategory,
  invalidatePublicCategoryCache,
} from "../src/services/vendorCategoryService";
import {
  DEFAULT_EMPANELMENT_FORM_CONFIG,
  invalidateFormConfigCache,
} from "../src/lib/empanelmentFormConfig";

console.log("==================================================================");
console.log("Supplier & Dynamic Category Flow Runtime Test Suite");
console.log("==================================================================");

const app = express();
app.use(cookieParser());
app.use(express.json());
app.use("/api/empanelment", empanelmentRouter);

let server: http.Server;
let port: number;

function makeRequest(
  method: string,
  path: string,
  body?: any,
  cookies?: Record<string, string>
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const cookieHeader = cookies
      ? Object.entries(cookies)
          .map(([k, v]) => `${k}=${v}`)
          .join("; ")
      : undefined;

    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          ...(payload
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(payload),
              }
            : {}),
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          let parsed: any = null;
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode || 500, body: parsed });
        });
      }
    );

    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function generateTestCuid(timestampMs: number = Date.now()): string {
  const base36Time = timestampMs.toString(36).padStart(8, "0");
  return `c${base36Time}0001supp6testcuid`;
}

const VALID_ADMIN_SESSION_ID = generateTestCuid(Date.now() - 3600000);
const authCookies = { admin_session: VALID_ADMIN_SESSION_ID };

async function runTests() {
  let categories: any[] = [
    {
      id: "cat-material-id",
      slug: "material-supply",
      name: "Material Supply",
      nameHindi: "सामग्री आपूर्ति",
      isActive: true,
      sortOrder: 6,
    },
    {
      id: "cat-inactive-id",
      slug: "solar-works",
      name: "Solar Works",
      nameHindi: null,
      isActive: false,
      sortOrder: 7,
    },
  ];
  let applications: any[] = [];
  let appSubcategories: any[] = [];
  let mockContentSingleton: any = { id: "singleton", registrationFormConfig: null };

  invalidatePublicCategoryCache();
  invalidateFormConfigCache();

  // Wire Prisma in-memory mocks
  (prisma.adminSession as any).findUnique = async ({ where }: any) => {
    if (where.id === VALID_ADMIN_SESSION_ID) {
      return {
        id: VALID_ADMIN_SESSION_ID,
        userId: "admin-user-1",
        expiresAt: new Date(Date.now() + 86400000),
      };
    }
    return null;
  };

  (prisma.adminUser as any).findUnique = async ({ where }: any) => {
    if (where.id === "admin-user-1") {
      return {
        id: "admin-user-1",
        email: "admin@hindustanprojects.in",
        role: "admin",
        permissions: ["empanelment"],
        isActive: true,
      };
    }
    return null;
  };

  (prisma.vendorCategory as any).findFirst = async ({ where }: any) => {
    return (
      categories.find((c) => {
        if (where?.OR) {
          return where.OR.some((cond: any) => {
            if (cond.id && c.id === cond.id) return true;
            if (cond.slug && c.slug === cond.slug) return true;
            if (cond.name?.equals && c.name.toLowerCase() === cond.name.equals.toLowerCase()) return true;
            return false;
          });
        }
        if (where?.slug && c.slug === where.slug) return true;
        if (where?.name?.equals && c.name.toLowerCase() === where.name.equals.toLowerCase()) return true;
        return false;
      }) || null
    );
  };

  (prisma.vendorCategory as any).findUnique = async ({ where }: any) => {
    if (where?.id) return categories.find((c) => c.id === where.id) || null;
    if (where?.slug) return categories.find((c) => c.slug === where.slug) || null;
    return null;
  };

  (prisma.vendorCategory as any).count = async () => categories.length;

  (prisma.vendorCategory as any).create = async ({ data }: any) => {
    const created = { id: `cat-${categories.length + 1}`, ...data };
    categories.push(created);
    return created;
  };

  (prisma.vendorCategory as any).update = async ({ where, data }: any) => {
    const idx = categories.findIndex((c) => c.id === where.id);
    if (idx === -1) throw new Error("Category not found");
    categories[idx] = { ...categories[idx], ...data };
    return categories[idx];
  };

  (prisma.vendorSubcategory as any).findMany = async () => [];
  (prisma.vendorSubcategory as any).findFirst = async () => null;

  (prisma.vendorApplication as any).findFirst = async () => null;
  (prisma.vendorApplication as any).count = async () => applications.length;
  (prisma.vendorApplication as any).create = async ({ data }: any) => {
    const created = {
      id: `app-${applications.length + 1}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      submittedAt: new Date(),
      approvedAt: null,
      primaryCategory: categories.find((c) => c.id === data.categoryId) || null,
      subcategories: [],
      ...data,
    };
    applications.push(created);
    return created;
  };

  (prisma.vendorApplication as any).findUnique = async ({ where }: any) => {
    return (
      applications.find(
        (a) =>
          (where.id && a.id === where.id) ||
          (where.trackingId && a.trackingId === where.trackingId)
      ) || null
    );
  };

  (prisma.vendorApplication as any).findMany = async ({ where }: any) => {
    return applications.filter((a) => {
      if (where?.status && a.status !== where.status) return false;
      if (where?.entityType && a.entityType !== where.entityType) return false;
      if (where?.AND) {
        for (const clause of where.AND) {
          if (clause.OR) {
            const matched = clause.OR.some((cond: any) => {
              if ("category" in cond) return a.category === cond.category;
              return false;
            });
            if (!matched) return false;
          }
        }
      }
      return true;
    });
  };

  (prisma.vendorApplication as any).update = async ({ where, data }: any) => {
    const idx = applications.findIndex((a) => a.id === where.id);
    if (idx === -1) throw new Error("Application not found");
    const next = { ...applications[idx], ...data, updatedAt: new Date() };
    next.primaryCategory = categories.find((c) => c.id === next.categoryId) || null;
    applications[idx] = next;
    return next;
  };

  (prisma.vendorApplicationSubcategory as any).deleteMany = async ({ where }: any) => {
    appSubcategories = appSubcategories.filter((s) => s.applicationId !== where.applicationId);
    return { count: 0 };
  };
  (prisma.vendorApplicationSubcategory as any).createMany = async () => ({ count: 0 });
  (prisma.vendorAccount as any).findUnique = async () => null;
  (prisma.vendorActivityLog as any).create = async ({ data }: any) => ({ id: "log-1", ...data });
  (prisma.empanelmentContent as any).findUnique = async () => mockContentSingleton;
  (prisma.empanelmentContent as any).upsert = async ({ create, update }: any) => {
    mockContentSingleton = { ...mockContentSingleton, ...(update || create) };
    return mockContentSingleton;
  };

  // 1. Test findOrCreateMasterCategory directly
  const reused = await findOrCreateMasterCategory(prisma as any, { name: "Material Supply" });
  assert.equal(reused.categoryId, "cat-material-id", "Should reuse existing active category");
  assert.equal(reused.createdNew, false);

  const reactivated = await findOrCreateMasterCategory(prisma as any, {
    name: "Solar Works",
    nameHindi: "सोलर कार्य",
  });
  assert.equal(reactivated.categoryId, "cat-inactive-id", "Should reactivate inactive category with matching name/slug");
  assert.equal(reactivated.record.isActive, true, "Reactivated category must be active");
  assert.equal(reactivated.createdNew, false);

  const createdCat = await findOrCreateMasterCategory(prisma as any, {
    name: "Waterproofing & Chemical Treatment",
    nameHindi: "वाटरप्रूफिंग कार्य",
  });
  assert.equal(createdCat.createdNew, true);
  assert.equal(createdCat.record.isActive, true);
  assert.equal(createdCat.record.slug, "waterproofing-chemical-treatment");
  console.log("[PASS] 1. findOrCreateMasterCategory reuses active, reactivates inactive, and creates new categories");

  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      port = (server.address() as any).port;
      resolve();
    });
  });

  try {
    // 2. Submit a SUPPLIER choosing "Other" (__OTHER__) custom work
    const applyRes = await makeRequest("POST", "/api/empanelment/apply", {
      entityType: "SUPPLIER",
      supplierType: "Authorized Dealer / Distributor",
      companyName: "Shree Balaji Sanitary & Solar Emporium",
      contactName: "Suresh Agarwal",
      phone: "9829012345",
      email: "balaji@example.com",
      address: "MI Road, Jaipur",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      pan: "ABCDE1234F",
      category: "",
      primaryRole: "Solar Water Heater & Borewell Pump Dealer",
      skillsDetails: "Jaquar, Supreme PVC, Kirloskar Pumps",
      experienceYears: "5-10 years",
      projectScale: "Bulk Regional / Multi-Site Supply",
      uploadLater: true,
      termsAgreed: true,
    });

    assert.equal(applyRes.status, 201, `Expected 201 Created, got ${applyRes.status}: ${JSON.stringify(applyRes.body)}`);
    assert.equal(applications.length, 1);
    const savedApp = applications[0];
    assert.equal(savedApp.entityType, "SUPPLIER");
    assert.equal(savedApp.supplierType, "Authorized Dealer / Distributor");
    assert.equal(savedApp.category, null);
    assert.equal(savedApp.primaryRole, "Solar Water Heater & Borewell Pump Dealer");
    assert.equal(savedApp.skillsDetails, "Jaquar, Supreme PVC, Kirloskar Pumps");
    console.log("[PASS] 2. POST /apply persists SUPPLIER entityType, supplierType, items, and custom primaryRole when Other chosen");

    // 3. Admin filter by category=UNASSIGNED & entityType=SUPPLIER
    const listRes = await makeRequest(
      "GET",
      "/api/empanelment/admin/applications?category=UNASSIGNED&entityType=SUPPLIER",
      undefined,
      authCookies
    );
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.applications.length, 1);
    assert.equal(listRes.body.applications[0].id, savedApp.id);
    console.log("[PASS] 3. GET /admin/applications filters UNASSIGNED & SUPPLIER applications accurately");

    // 4. Admin Review approves while creating a brand-new Master Category from "Other"
    const patchRes = await makeRequest(
      "PATCH",
      `/api/empanelment/admin/applications/${savedApp.id}/status`,
      {
        status: "APPROVED",
        tier: "CLASS_B",
        category: "Solar Heating & Pumping Systems",
        createNewCategory: true,
        newCategoryHindi: "सोलर हीटिंग एवं पंपिंग सिस्टम",
        newCategoryAudience: "SUPPLIER",
        supplierType: "Authorized Dealer / Distributor",
        entityType: "SUPPLIER",
      },
      authCookies
    );

    assert.equal(patchRes.status, 200, `Expected 200 OK, got ${patchRes.status}: ${JSON.stringify(patchRes.body)}`);
    const newMaster = categories.find((c) => c.name === "Solar Heating & Pumping Systems");
    assert.ok(newMaster, "New Master Category should be created in DB");
    assert.equal(newMaster.audience, "SUPPLIER");
    assert.equal(patchRes.body.application.category, "Solar Heating & Pumping Systems");
    assert.equal(patchRes.body.application.categoryId, newMaster.id);
    assert.equal(patchRes.body.application.status, "APPROVED");
    assert.equal(patchRes.body.application.supplierType, "Authorized Dealer / Distributor");
    console.log("[PASS] 4. PATCH /admin/applications/:id/status creates new Master Category from 'Other' & assigns cleanly");

    // 5. Dynamic Form Config (Admin PUT + Public GET active filtering + Custom Team Size on /apply)
    const customConfig = {
      ...DEFAULT_EMPANELMENT_FORM_CONFIG,
      supplierTypes: [
        ...DEFAULT_EMPANELMENT_FORM_CONFIG.supplierTypes,
        {
          value: "RMC Plant",
          en: "RMC Concrete Plant",
          hi: "रेडी-मिक्स कंक्रीट प्लांट (RMC)",
          isActive: true,
          sortOrder: 6,
        },
        {
          value: "Hidden Legacy Supplier",
          en: "Hidden Legacy Supplier",
          hi: "छिपा विकल्प",
          isActive: false,
          sortOrder: 7,
        },
      ],
      teamSizeOptions: [
        ...DEFAULT_EMPANELMENT_FORM_CONFIG.teamSizeOptions,
        { value: "100+", en: "100+ Mega Crew", hi: "100+ वर्कर", isActive: true, sortOrder: 5 },
      ],
    };

    const putCfgRes = await makeRequest(
      "PUT",
      "/api/empanelment/admin/form-config",
      { config: customConfig },
      authCookies
    );
    assert.equal(putCfgRes.status, 200, `Expected 200 OK, got ${putCfgRes.status}`);

    const adminCfgRes = await makeRequest("GET", "/api/empanelment/admin/form-config", undefined, authCookies);
    assert.equal(adminCfgRes.status, 200);
    assert.ok(
      adminCfgRes.body.config.supplierTypes.some((s: any) => s.value === "Hidden Legacy Supplier"),
      "Admin GET /admin/form-config must include inactive options for management"
    );

    const pubCfgRes = await makeRequest("GET", "/api/empanelment/form-config");
    assert.equal(pubCfgRes.status, 200);
    assert.ok(
      pubCfgRes.body.config.supplierTypes.some((s: any) => s.value === "RMC Plant"),
      "Public /form-config must expose Admin-added active supplier type"
    );
    assert.ok(
      !pubCfgRes.body.config.supplierTypes.some((s: any) => s.value === "Hidden Legacy Supplier"),
      "Public /form-config must exclude inactive options"
    );

    const customTeamApply = await makeRequest("POST", "/api/empanelment/apply", {
      entityType: "OWN_BUSINESS",
      companyName: "Mega Infra Crew Pvt Ltd",
      contactName: "Vikram Singh",
      phone: "9829099887",
      address: "Vaishali Nagar",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302021",
      pan: "ABCDE1234F",
      category: "",
      teamSize: "100+",
      projectScale: ["Large"],
      uploadLater: true,
      termsAgreed: true,
    });
    assert.equal(customTeamApply.status, 201);
    assert.equal(applications[1].teamSize, "100+", "POST /apply must accept Admin-configured dynamic teamSize bracket");
    console.log("[PASS] 5. Admin /form-config CRUD, public active filtering & dynamic teamSize submission verified");

    console.log("==================================================================");
    console.log("ALL 5 RUNTIME SUPPLIER & DYNAMIC FORM CONFIG TESTS PASSED!");
    console.log("==================================================================");
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
