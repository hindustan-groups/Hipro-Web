/**
 * Targeted Verification Suite: Check-In->Check-Out Sequence, SOP Unlock After Check-Out,
 * Filtered SOP/Work Reports, Direct Messaging, Requirement Replies, Staff CSV Import & Geofence.
 */

import assert from "node:assert/strict";
import { Request, Response } from "express";
import { prisma } from "../lib/db";
import workRouter from "../routes/work";
import adminUsersRouter from "../routes/adminUsers";
import { resolveReverseGeocode } from "../services/workGeolocationService";

// Make prisma client completely in-memory for unit isolation
const store = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  checkIns: [] as any[],
  leaves: [] as any[],
  sopTemplates: [] as any[],
  sopSubmissions: [] as any[],
  workReports: [] as any[],
  messages: [] as any[],
  notifications: [] as any[],
  requirements: [] as any[],
  reqComments: [] as any[],
  hqSettings: null as any,
};

let idSeq = 1;
const nextId = (prefix = "rec") => `${prefix}_${idSeq++}`;

// Patch hqSettings cleanly on mocked Prisma client
(prisma as any).hqSettings = {
  findUnique: async () => store.hqSettings,
  upsert: async ({ create, update }: any) => {
    store.hqSettings = store.hqSettings ? { ...store.hqSettings, ...update } : { id: "singleton", ...create };
    return store.hqSettings;
  },
};

(prisma.adminSession as any) = {
  findUnique: async ({ where }: any) => store.sessions.get(where.id) || null,
  update: async ({ where, data }: any) => {
    const s = store.sessions.get(where.id);
    if (s) Object.assign(s, data);
    return s;
  },
  updateMany: async () => ({ count: 0 }),
  delete: async () => ({}),
  deleteMany: async () => ({ count: 0 }),
};

(prisma.adminUser as any) = {
  findUnique: async ({ where }: any) => {
    if (where.id) return store.users.get(where.id) || null;
    if (where.email) {
      for (const u of store.users.values()) if (u.email === where.email) return u;
    }
    return null;
  },
  findFirst: async ({ where }: any) => {
    for (const u of store.users.values()) {
      if (where?.email?.equals && u.email === where.email.equals) return u;
    }
    return null;
  },
  findMany: async ({ where }: any) => {
    let arr = Array.from(store.users.values());
    if (where?.status) arr = arr.filter((u) => u.status === where.status);
    if (where?.role) arr = arr.filter((u) => u.role === where.role);
    return arr;
  },
  count: async () => store.users.size,
  create: async ({ data }: any) => {
    const created = { id: nextId("usr"), createdAt: new Date(), ...data };
    store.users.set(created.id, created);
    return created;
  },
};

(prisma.fieldCheckIn as any) = {
  findMany: async ({ where, orderBy }: any) => {
    let arr = [...store.checkIns];
    if (where?.employeeId) arr = arr.filter((c) => c.employeeId === where.employeeId);
    if (where?.timestamp?.gte) arr = arr.filter((c) => new Date(c.timestamp) >= new Date(where.timestamp.gte));
    if (where?.timestamp?.lte) arr = arr.filter((c) => new Date(c.timestamp) <= new Date(where.timestamp.lte));
    if (orderBy?.timestamp === "asc") arr.sort((a, b) => +new Date(a.timestamp) - +new Date(b.timestamp));
    if (orderBy?.timestamp === "desc") arr.sort((a, b) => +new Date(b.timestamp) - +new Date(a.timestamp));
    return arr;
  },
  create: async ({ data }: any) => {
    const emp = store.users.get(data.employeeId);
    const created = { id: nextId("ci"), timestamp: new Date(), ...data, employee: emp };
    store.checkIns.push(created);
    return created;
  },
};

(prisma.leaveRequest as any) = {
  findMany: async ({ where }: any) =>
    store.leaves.filter((l) => {
      if (where?.status && l.status !== where.status) return false;
      if (where?.fromDate?.lte && l.fromDate > where.fromDate.lte) return false;
      if (where?.toDate?.gte && l.toDate < where.toDate.gte) return false;
      return true;
    }),
};

(prisma.sopTemplate as any) = {
  findMany: async () => store.sopTemplates,
  findUnique: async ({ where }: any) => store.sopTemplates.find((t) => t.id === where.id) || null,
};

(prisma.sopSubmission as any) = {
  findMany: async ({ where }: any) =>
    store.sopSubmissions.filter((s) => {
      if (where?.date && s.date !== where.date) return false;
      if (where?.employeeId && s.employeeId !== where.employeeId) return false;
      return true;
    }),
};

(prisma.dailyWorkReport as any) = {
  findMany: async ({ where }: any) =>
    store.workReports
      .filter((r) => {
        if (typeof where?.date === "string" && r.date !== where.date) return false;
        if (typeof where?.date === "object" && (r.date < where.date.gte || r.date > where.date.lte)) return false;
        if (where?.employeeId && r.employeeId !== where.employeeId) return false;
        if (where?.workMode && r.workMode !== where.workMode) return false;
        if (where?.status && r.status !== where.status) return false;
        if (where?.OR) {
          const matchesVent = where.OR.some((cond: any) => {
            if (cond.primaryVenture?.equals) return String(r.primaryVenture).toLowerCase() === cond.primaryVenture.equals.toLowerCase();
            if (cond.ventureKey?.equals) return String(r.ventureKey).toLowerCase() === cond.ventureKey.equals.toLowerCase();
            return false;
          });
          if (!matchesVent) return false;
        }
        return true;
      })
      .map((r) => ({ ...r, employee: store.users.get(r.employeeId), reviewedBy: null })),
  upsert: async ({ where, update, create }: any) => {
    const idx = store.workReports.findIndex(
      (r) => r.employeeId === where.employeeId_date.employeeId && r.date === where.employeeId_date.date
    );
    if (idx >= 0) {
      store.workReports[idx] = { ...store.workReports[idx], ...update, updatedAt: new Date() };
      return store.workReports[idx];
    }
    const created = { id: nextId("rep"), createdAt: new Date(), updatedAt: new Date(), ...create };
    store.workReports.push(created);
    return created;
  },
};

(prisma.workDirectMessage as any) = {
  count: async ({ where }: any) =>
    store.messages.filter((m) => m.receiverId === where.receiverId && m.isRead === where.isRead).length,
  findMany: async ({ where }: any) =>
    store.messages
      .filter((m) =>
        (where.OR || []).some(
          (c: any) =>
            (!c.senderId || m.senderId === c.senderId) &&
            (!c.receiverId || m.receiverId === c.receiverId)
        )
      )
      .map((m) => ({
        ...m,
        sender: store.users.get(m.senderId),
        receiver: store.users.get(m.receiverId),
      })),
  create: async ({ data }: any) => {
    const created = { id: nextId("msg"), isRead: false, createdAt: new Date(), ...data };
    store.messages.push(created);
    return { ...created, sender: store.users.get(created.senderId), receiver: store.users.get(created.receiverId) };
  },
  updateMany: async ({ where, data }: any) => {
    let count = 0;
    for (const m of store.messages) {
      if (m.senderId === where.senderId && m.receiverId === where.receiverId && m.isRead === false) {
        Object.assign(m, data);
        count++;
      }
    }
    return { count };
  },
};

(prisma.workRequirement as any) = {
  findUnique: async ({ where }: any) => store.requirements.find((r) => r.id === where.id) || null,
};

(prisma.workRequirementComment as any) = {
  findMany: async ({ where }: any) =>
    store.reqComments
      .filter((c) => c.requirementId === where.requirementId)
      .map((c) => ({ ...c, user: store.users.get(c.userId) })),
  create: async ({ data }: any) => {
    const created = { id: nextId("rc"), createdAt: new Date(), ...data };
    store.reqComments.push(created);
    return { ...created, user: store.users.get(created.userId) };
  },
};

(prisma.workNotification as any) = {
  create: async ({ data }: any) => {
    const n = { id: nextId("notif"), ...data };
    store.notifications.push(n);
    return n;
  },
  count: async () => 0,
};

(prisma.workActivityLog as any) = {
  create: async ({ data }: any) => ({ id: nextId("log"), ...data }),
};

function callRouter(
  router: any,
  method: string,
  url: string,
  opts?: { sessionCookie?: string; staffCookie?: string; portal?: string; body?: any }
): Promise<{ status: number; json: any }> {
  return new Promise((resolve) => {
    const headers: Record<string, string> = {};
    const cookies: string[] = [];
    const reqCookies: Record<string, string> = {};
    if (opts?.sessionCookie) {
      cookies.push(`admin_session=${opts.sessionCookie}`);
      reqCookies.admin_session = opts.sessionCookie;
    }
    if (opts?.staffCookie) {
      cookies.push(`staff_session=${opts.staffCookie}`);
      reqCookies.staff_session = opts.staffCookie;
    }
    if (cookies.length) headers.cookie = cookies.join("; ");
    if (opts?.portal) headers["x-work-portal"] = opts.portal;

    const req = {
      method: method.toUpperCase(),
      url,
      originalUrl: url,
      path: url.split("?")[0],
      headers,
      cookies: reqCookies,
      body: opts?.body || {},
      query: Object.fromEntries(new URLSearchParams(url.split("?")[1] || "")),
    } as unknown as Request;

    const res: any = {
      statusCode: 200,
      headers: {} as Record<string, any>,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: any) {
        resolve({ status: this.statusCode, json: payload });
        return this;
      },
      cookie() {
        return this;
      },
      clearCookie() {
        return this;
      },
      setHeader(k: string, v: any) {
        this.headers[k] = v;
      },
    };

    router.handle(req, res as Response, () => {
      resolve({ status: 404, json: { error: "Not handled" } });
    });
  });
}

async function run() {
  const adminId = "cadmin1000000000000001";
  const emp1Id = "cemp001000000000000001";
  const emp2Id = "cemp002000000000000002";
  const empLeaveId = "cemp003000000000000003";

  store.users.set(adminId, {
    id: adminId,
    name: "Master Admin",
    email: "admin@hindustanprojects.in",
    role: "admin",
    status: "ACTIVE",
    department: "HQ",
    designation: "Director",
    employeeCode: "HP-ADM-001",
    permissions: "[]",
  });
  store.users.set(emp1Id, {
    id: emp1Id,
    name: "Deepika Solanki",
    email: "deepika@hindustanprojects.in",
    phone: "9876543210",
    photoUrl: "",
    role: "employee",
    status: "ACTIVE",
    department: "HR & Admin",
    designation: "Manager",
    employeeCode: "HP-EMP-030",
    permissions: JSON.stringify(["users", "work-manage"]),
  });
  store.users.set(emp2Id, {
    id: emp2Id,
    name: "Rahul Sharma",
    email: "rahul@hindustanprojects.in",
    phone: "9829011223",
    photoUrl: "",
    role: "employee",
    status: "ACTIVE",
    department: "Engineering",
    designation: "Site Engineer",
    employeeCode: "HP-EMP-031",
    permissions: JSON.stringify(["staff-tasks", "staff-sop"]),
  });
  store.users.set(empLeaveId, {
    id: empLeaveId,
    name: "On Leave Staff",
    email: "leave@hindustanprojects.in",
    phone: "9999988888",
    role: "employee",
    status: "ACTIVE",
    department: "Sales",
    designation: "Executive",
    employeeCode: "HP-EMP-032",
    permissions: JSON.stringify(["staff-tasks"]),
  });

  const nowFuture = new Date(Date.now() + 86400000);
  const adminSess = "c" + Date.now().toString(36).padStart(8, "0") + "0001testadminsess1";
  const emp1StaffSess = "c" + Date.now().toString(36).padStart(8, "0") + "0002teststaffsess1";
  const emp1AdminSess = "c" + Date.now().toString(36).padStart(8, "0") + "0003testemp1adms1";
  const emp2StaffSess = "c" + Date.now().toString(36).padStart(8, "0") + "0004teststaffsess2";
  store.sessions.set(adminSess, { id: adminSess, userId: adminId, expiresAt: nowFuture });
  store.sessions.set(emp1StaffSess, { id: emp1StaffSess, userId: emp1Id, expiresAt: nowFuture });
  store.sessions.set(emp1AdminSess, { id: emp1AdminSess, userId: emp1Id, expiresAt: nowFuture });
  store.sessions.set(emp2StaffSess, { id: emp2StaffSess, userId: emp2Id, expiresAt: nowFuture });

  const todayIst = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  store.leaves.push({
    id: "lv_1",
    employeeId: empLeaveId,
    status: "APPROVED",
    fromDate: todayIst,
    toDate: todayIst,
  });

  // 1. Sequence Guard Tests
  const rOutBeforeIn = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_OUT", photo: "data:image/jpeg;base64,ok", latitude: 25.35, longitude: 74.63 },
  });
  assert.equal(rOutBeforeIn.status, 400);
  assert.equal(rOutBeforeIn.json.code, "CHECKIN_REQUIRED_BEFORE_CHECKOUT");
  console.log("[PASS] Check-Out before Check-In blocked cleanly (400)");

  // SOP locked before check-in
  const sopBeforeIn = await callRouter(workRouter, "GET", "/sop/daily", {
    staffCookie: emp2StaffSess,
    portal: "staff",
  });
  assert.equal(sopBeforeIn.status, 200);
  assert.equal(sopBeforeIn.json.windowInfo.canSubmit, false);
  assert.equal(sopBeforeIn.json.windowInfo.windowState, "BEFORE_CHECK_IN");
  console.log("[PASS] Daily SOP locked with BEFORE_CHECK_IN state prior to check-in");

  // Morning Check-In succeeds
  const rIn = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_IN", purpose: "SHIFT_START", photo: "data:image/jpeg;base64,ok", latitude: 25.351, longitude: 74.633 },
  });
  assert.equal(rIn.status, 201);
  assert.equal(rIn.json.todayStatus.isCheckedInNow, true);

  // Duplicate SHIFT_START blocked
  const rDupIn = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_IN", purpose: "SHIFT_START", photo: "data:image/jpeg;base64,ok", latitude: 25.351, longitude: 74.633 },
  });
  assert.equal(rDupIn.status, 400);
  assert.equal(rDupIn.json.code, "ALREADY_CHECKED_IN");

  // Field SITE_VISIT allowed while checked in
  const rSiteVisit = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_IN", purpose: "SITE_VISIT", photo: "data:image/jpeg;base64,ok", latitude: 25.36, longitude: 74.64 },
  });
  assert.equal(rSiteVisit.status, 201);
  console.log("[PASS] Check-In sequence blocks duplicate shift check-in but permits SITE_VISIT");

  // Work Report blocked before Check-Out
  const wrBeforeOut = await callRouter(workRouter, "POST", "/sop/work-reports", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { primaryVenture: "HIPRO", workMode: "FIELD", workSummary: "Attempt early" },
  });
  assert.equal(wrBeforeOut.status, 403);
  assert.equal(wrBeforeOut.json.windowState, "BEFORE_CHECK_OUT");
  console.log("[PASS] Daily Work Report locked until Check-Out completes");

  // Check-Out succeeds
  const rOut = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_OUT", purpose: "SHIFT_END", photo: "data:image/jpeg;base64,ok", latitude: 25.351, longitude: 74.633 },
  });
  assert.equal(rOut.status, 201);
  assert.equal(rOut.json.todayStatus.hasCheckedOut, true);
  assert.equal(rOut.json.todayStatus.isCheckedInNow, false);

  // Double Check-Out blocked
  const rDupOut = await callRouter(workRouter, "POST", "/field-checkins", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { type: "CHECK_OUT", photo: "data:image/jpeg;base64,ok", latitude: 25.351, longitude: 74.633 },
  });
  assert.equal(rDupOut.status, 400);
  assert.equal(rDupOut.json.code, "ALREADY_CHECKED_OUT");
  console.log("[PASS] Double Check-Out without fresh Check-In blocked cleanly");

  // 2. SOP unlocked immediately after Check-Out + structured report + Admin filters
  const wrAfterOut = await callRouter(workRouter, "POST", "/sop/work-reports", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: {
      primaryVenture: "HIPRO",
      workMode: "FIELD",
      workSummary: "Completed Udaipur site inspection & BOQ measurements",
      tomorrowPlan: "Send final quotation to client",
      metrics: { calls: 4, visits: 2, tasksClosed: 3 },
    },
  });
  assert.equal(wrAfterOut.status, 200);
  assert.equal(wrAfterOut.json.report.primaryVenture, "HIPRO");
  assert.equal(wrAfterOut.json.report.workMode, "FIELD");

  const adminFilterReports = await callRouter(
    workRouter,
    "GET",
    `/sop/work-reports?fromDate=${todayIst}&toDate=${todayIst}&ventureKey=HIPRO&workMode=FIELD&search=measurements`,
    { sessionCookie: adminSess }
  );
  assert.equal(adminFilterReports.status, 200);
  assert.equal(adminFilterReports.json.reports.length, 1);
  assert.ok(adminFilterReports.json.missingStaff.some((m: any) => m.id === emp1Id));
  assert.equal(
    adminFilterReports.json.missingStaff.some((m: any) => m.id === empLeaveId),
    false,
    "Leave employee must be excluded from missingStaff"
  );
  console.log("[PASS] SOP unlocked post Check-Out, structured Work Report saved & Leave-aware filters verified");

  // 3. Colleagues + Direct Messaging + Requirement Comments
  const colRes = await callRouter(workRouter, "GET", "/colleagues", {
    staffCookie: emp1StaffSess,
    portal: "staff",
  });
  assert.equal(colRes.status, 200);
  const rahul = colRes.json.colleagues.find((c: any) => c.id === emp2Id);
  assert.equal(rahul.phone, "9829011223");
  assert.equal(rahul.todayStatus, "CHECKED_OUT");
  const leaveEmp = colRes.json.colleagues.find((c: any) => c.id === empLeaveId);
  assert.equal(leaveEmp.todayStatus, "ON_LEAVE");

  const sendMsg = await callRouter(workRouter, "POST", "/messages", {
    staffCookie: emp1StaffSess,
    portal: "staff",
    body: { receiverId: emp2Id, message: "Rahul, please share site photos before 6 PM." },
  });
  assert.equal(sendMsg.status, 201);
  assert.equal(store.notifications.some((n) => n.relatedEntityType === "MESSAGE" && n.relatedEntityId === emp1Id), true);

  const readMsg = await callRouter(workRouter, "PATCH", "/messages/read", {
    staffCookie: emp2StaffSess,
    portal: "staff",
    body: { peerId: emp1Id },
  });
  assert.equal(readMsg.status, 200);
  assert.equal(readMsg.json.updatedCount, 1);

  store.requirements.push({
    id: "req_1",
    reqNumber: "REQ-1001",
    title: "Need laser distance meter",
    requesterId: emp2Id,
    targetUserId: emp1Id,
    targetDepartment: "HR & Admin",
  });
  const postComment = await callRouter(workRouter, "POST", "/requirements/req_1/comments", {
    staffCookie: emp1StaffSess,
    portal: "staff",
    body: { text: "Approved — collect from Bhilwara store room." },
  });
  assert.equal(postComment.status, 201);
  const getComments = await callRouter(workRouter, "GET", "/requirements/req_1/comments", {
    staffCookie: emp2StaffSess,
    portal: "staff",
  });
  assert.equal(getComments.status, 200);
  assert.equal(getComments.json.comments.length, 1);
  console.log("[PASS] Colleagues directory, 1-to-1 Work Messages & Requirement Comments verified");

  // 4. Bulk Staff CSV Import (employee-only + vault guard)
  const importRes = await callRouter(adminUsersRouter, "POST", "/import-csv", {
    sessionCookie: emp1AdminSess,
    body: {
      csvText:
        "name,email,phone,designation,department,permissions\n" +
        "New Hire,newhire@example.com,9811122233,Sales Executive,Sales & Leads,crm\n" +
        "Evil Admin,evil@example.com,9811122244,Hack,IT,security\n" +
        "Duplicate,rahul@hindustanprojects.in,9829011223,Eng,Engineering,staff-tasks\n",
    },
  });
  assert.equal(importRes.status, 200);
  assert.equal(importRes.json.importedCount, 1);
  assert.equal(importRes.json.skippedCount, 2);
  const imported = store.users.get(importRes.json.importedUsers[0].id);
  assert.equal(imported.role, "employee");
  console.log("[PASS] Bulk Staff CSV import enforces employee role, duplicate check & non-admin vault guard");

  // 5. Office Geofence Match
  const geo = await resolveReverseGeocode(25.3510922, 74.6330429, {
    branches: [
      {
        id: "hq-bhilwara",
        name: "Head Office (Bhilwara)",
        city: "Bhilwara",
        latitude: 25.3510922,
        longitude: 74.6330429,
        radiusMeters: 150,
        enabled: true,
      },
    ],
  });
  assert.equal(geo.source, "OFFICE_GEOFENCE");
  assert.equal(geo.matchedBranch?.id, "hq-bhilwara");
  console.log("[PASS] Office geofence exact resolution verified");

  console.log("\nALL WORKSPHERE UX & HR VERIFICATION TESTS PASSED!");
  process.exit(0);
}

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
