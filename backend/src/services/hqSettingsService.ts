import fs from "fs";
import path from "path";
import { findAll, updateOne, insertOne } from "../lib/db";
import type { Settings } from "../lib/types";

export type PortalKey = "hipro" | "hbs" | "vendor";

export interface PortalControlState {
  webEnabled: boolean;
  adminEnabled: boolean;
  notice: string;
}

export interface MasterHqSettings {
  holdingName: string;
  holdingCin: string;
  holdingGst: string;
  headOffice: string;
  centralEmail: string;
  supportPhone: string;
  emergencyHelpline: string;
  portalRouting: {
    hiproDomain: string;
    hbsDomain: string;
    vendorDomain: string;
  };
  maintenanceMode: {
    hipro: boolean;
    hbs: boolean;
    vendor: boolean;
    maintenanceNotice: string;
  };
  portalControls: {
    hipro: PortalControlState;
    hbs: PortalControlState;
    vendor: PortalControlState;
  };
  brandAssets: {
    logoUrl: string;
    faviconUrl: string;
    letterheadHeader: string;
    officialDisclaimer: string;
  };
  adminSecretKey?: string;
  customDepartments?: string[];
  workActivityAutoCleanup7Days?: boolean;
  workAttendanceConfig?: {
    shiftStart: string;
    shiftEnd: string;
    lunchStart?: string;
    lunchEnd?: string;
    graceMinutes: number;
    halfDayHours: number;
    fullDayHours: number;
    weeklyOffDays: number[];
    holidays: Array<{ date: string; name: string }>;
    minLeaveNoticeDays?: number;
    allowEmergencyLeave?: boolean;
    employeeWeeklyOffOverrides?: Record<string, number[]>;
    employeeShiftOverrides?: Record<
      string,
      {
        shiftStart: string;
        shiftEnd: string;
        lunchStart: string;
        lunchEnd: string;
        graceMinutes: number;
      }
    >;
    employeeLeaveAllowed?: Record<string, boolean>;
    employeeFlexibleMode?: Record<string, boolean>;
    manualAbsentOverrides?: Record<string, Record<string, string | boolean>>;
  };
  ventures?: Array<{
    id: string;
    name: string;
    code: string;
    category: string;
    enabled: boolean;
    marketingLeadId?: string;
    description?: string;
  }>;
  officeBranches?: Array<{
    id: string;
    name: string;
    city: string;
    area?: string;
    ventureCode?: string;
    latitude?: number;
    longitude?: number;
    radiusMeters?: number;
    fullAddress?: string;
    enabled: boolean;
  }>;
  workSites?: Array<{
    id: string;
    name: string;
    clientName?: string;
    city: string;
    area?: string;
    fullAddress?: string;
    latitude: number;
    longitude: number;
    radiusMeters?: number;
    enabled: boolean;
  }>;
  workFeatureControls?: {
    dailySopEnabled: boolean;
    noticeBoardEnabled: boolean;
    fieldGpsEnabled: boolean;
    leaveSystemEnabled: boolean;
    marketingTrackingEnabled: boolean;
    strictGpsAccuracy?: boolean;
    maxGpsAccuracyMeters?: number;
  };
  employeeAssignments?: Record<
    string,
    {
      officeId?: string;
      ventureIds?: string[];
      marketingVentures?: string[];
    }
  >;
  updatedAt?: string;
}

const HQ_SETTINGS_FILE_PATHS = [
  path.resolve(process.cwd(), "hq_settings.json"),
  path.resolve(process.cwd(), "backend/hq_settings.json"),
  path.resolve(__dirname, "../../hq_settings.json"),
];

let cachedHqSettings: MasterHqSettings | null = null;

export function getDefaultHqSettings(): MasterHqSettings {
  return {
    holdingName: "Hindustan Projects Group",
    holdingCin: "U45201RJ2020PTC068942",
    holdingGst: "08AABCH1234F1Z8",
    headOffice: "Near Circuit House, Subhash Nagar, Bhilwara, Rajasthan 311001",
    centralEmail: "info@hindustanprojects.in",
    supportPhone: "+91 94141 12345",
    emergencyHelpline: "+91 1482 234567",
    portalRouting: {
      hiproDomain: "https://www.hindustanprojects.in",
      hbsDomain: "https://hindbuilding.hindustanprojects.in",
      vendorDomain: "https://empanelment.hindustanprojects.in",
    },
    maintenanceMode: {
      hipro: false,
      hbs: false,
      vendor: false,
      maintenanceNotice: "This portal is currently undergoing scheduled infrastructure maintenance. Normal operations will resume shortly.",
    },
    portalControls: {
      hipro: {
        webEnabled: true,
        adminEnabled: true,
        notice: "Hindustan Projects corporate portal is currently undergoing scheduled maintenance. Normal operations will resume shortly.",
      },
      hbs: {
        webEnabled: true,
        adminEnabled: true,
        notice: "Hind Building Solutions (HBS) portal is temporarily offline for scheduled maintenance. Please check back shortly.",
      },
      vendor: {
        webEnabled: true,
        adminEnabled: true,
        notice: "Vendor & Contractor Empanelment Portal is temporarily paused by Master HQ. Normal operations will resume shortly.",
      },
    },
    brandAssets: {
      logoUrl: "/logo.jpg",
      faviconUrl: "/favicon.ico",
      letterheadHeader: "Hindustan Projects Group · Architectural Engineering, Turnkey Construction & Civil Infrastructure",
      officialDisclaimer: "Confidentiality Notice: This digital transmission and any accompanying credentials are confidential and legally privileged. Strictly governed by Hindustan Projects Group central corporate governance protocols.",
    },
    adminSecretKey: process.env.ADMIN_SECRET_KEY || "hp-admin-gateway-key-2026",
    customDepartments: [
      "General",
      "Engineering",
      "Operations",
      "Procurement",
      "Marketing & CMS",
      "Sales & Leads",
      "Finance & Billing",
      "IT & Digital",
      "HR & Admin",
    ],
    workAttendanceConfig: {
      shiftStart: "09:30",
      shiftEnd: "18:30",
      lunchStart: "13:30",
      lunchEnd: "14:15",
      graceMinutes: 15,
      halfDayHours: 4.5,
      fullDayHours: 8,
      weeklyOffDays: [0],
      holidays: [],
      minLeaveNoticeDays: 1,
      allowEmergencyLeave: true,
    },
    ventures: [
      { id: "general", name: "Holding HQ / General", code: "general", category: "Corporate", enabled: true, description: "Central HQ, HR, Finance & Admin operations" },
      { id: "hipro", name: "HiPRO Civil", code: "hipro", category: "Construction", enabled: true, description: "Civil infrastructure & turnkey engineering" },
      { id: "hbs", name: "Hind Building (HBS)", code: "hbs", category: "Waterproofing", enabled: true, description: "Waterproofing, structural repair & diagnostics" },
      { id: "vendor", name: "Vendor Procurement", code: "vendor", category: "Procurement", enabled: true, description: "Empanelment, tenders & work orders" },
      { id: "snaptech", name: "SnapTech", code: "snaptech", category: "Technology", enabled: true, description: "IT, software, digital & tech services" },
      { id: "freshinbasket", name: "Fresh In Basket", code: "freshinbasket", category: "E-Commerce", enabled: true, description: "Fresh produce, store & dispatch operations" },
    ],
    officeBranches: [
      {
        id: "hq-bhilwara",
        name: "Head Office (Bhilwara)",
        city: "Bhilwara",
        area: "Opp. Mukherji Park, Bhopal Ganj",
        fullAddress: "Opposite Mukherji Park, Above Bhagwati Coffee House, Bhopal Ganj, Bhilwara, Rajasthan 311001",
        latitude: 25.3510922,
        longitude: 74.6330429,
        radiusMeters: 150,
        enabled: true,
      },
      { id: "jaipur-branch", name: "Jaipur Branch", city: "Jaipur", radiusMeters: 150, enabled: true },
      { id: "udaipur-site", name: "Udaipur Office", city: "Udaipur", radiusMeters: 150, enabled: true },
    ],
    workSites: [],
    workFeatureControls: {
      dailySopEnabled: true,
      noticeBoardEnabled: true,
      fieldGpsEnabled: true,
      leaveSystemEnabled: true,
      marketingTrackingEnabled: true,
      strictGpsAccuracy: false,
      maxGpsAccuracyMeters: 150,
    },
    employeeAssignments: {},
    updatedAt: new Date().toISOString(),
  };
}

function mergePortalControls(
  defaults: MasterHqSettings,
  incomingPortalControls: any,
  incomingMaintenanceMode: any
): MasterHqSettings["portalControls"] {
  const keys: PortalKey[] = ["hipro", "hbs", "vendor"];
  const result = { ...defaults.portalControls };

  for (const key of keys) {
    const def = defaults.portalControls[key];
    const inc = incomingPortalControls?.[key];
    const hasExplicitWeb = typeof inc?.webEnabled === "boolean";
    const hasMaint = typeof incomingMaintenanceMode?.[key] === "boolean";

    result[key] = {
      webEnabled: hasExplicitWeb ? inc.webEnabled : hasMaint ? !incomingMaintenanceMode[key] : def.webEnabled,
      adminEnabled: typeof inc?.adminEnabled === "boolean" ? inc.adminEnabled : def.adminEnabled,
      notice:
        typeof inc?.notice === "string" && inc.notice.trim()
          ? inc.notice.trim()
          : typeof incomingMaintenanceMode?.maintenanceNotice === "string" && incomingMaintenanceMode.maintenanceNotice.trim()
          ? incomingMaintenanceMode.maintenanceNotice.trim()
          : def.notice,
    };
  }

  return result;
}

export function getHqSettingsFromFile(): MasterHqSettings {
  const defaults = getDefaultHqSettings();
  for (const p of HQ_SETTINGS_FILE_PATHS) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, "utf-8");
        const parsed = JSON.parse(raw);
        const maintenanceMode = { ...defaults.maintenanceMode, ...(parsed.maintenanceMode || {}) };
        const portalControls = mergePortalControls(defaults, parsed.portalControls, parsed.maintenanceMode);
        return {
          ...defaults,
          ...parsed,
          portalRouting: { ...defaults.portalRouting, ...(parsed.portalRouting || {}) },
          maintenanceMode: {
            ...maintenanceMode,
            hipro: !portalControls.hipro.webEnabled,
            hbs: !portalControls.hbs.webEnabled,
            vendor: !portalControls.vendor.webEnabled,
          },
          portalControls,
          brandAssets: { ...defaults.brandAssets, ...(parsed.brandAssets || {}) },
        };
      }
    } catch (e) {
      console.warn(`[HQ SETTINGS] Failed to parse file at ${p}:`, e);
    }
  }
  return defaults;
}

export async function getHqSettingsAsync(): Promise<MasterHqSettings> {
  const defaults = getDefaultHqSettings();
  try {
    const data = await findAll<Settings>("settings");
    if (data.length > 0 && data[0].pageContent) {
      try {
        const parsedContent = JSON.parse(data[0].pageContent);
        if (parsedContent?.hqSettings) {
          const hqRaw = parsedContent.hqSettings;
          const maintenanceMode = { ...defaults.maintenanceMode, ...(hqRaw.maintenanceMode || {}) };
          const portalControls = mergePortalControls(defaults, hqRaw.portalControls, hqRaw.maintenanceMode);
          const merged: MasterHqSettings = {
            ...defaults,
            ...hqRaw,
            headOffice: data[0].companyAddress || hqRaw.headOffice || defaults.headOffice,
            centralEmail: data[0].companyEmail || hqRaw.centralEmail || defaults.centralEmail,
            supportPhone: data[0].companyPhone || hqRaw.supportPhone || defaults.supportPhone,
            portalRouting: { ...defaults.portalRouting, ...(hqRaw.portalRouting || {}) },
            maintenanceMode: {
              ...maintenanceMode,
              hipro: !portalControls.hipro.webEnabled,
              hbs: !portalControls.hbs.webEnabled,
              vendor: !portalControls.vendor.webEnabled,
            },
            portalControls,
            brandAssets: { ...defaults.brandAssets, ...(hqRaw.brandAssets || {}) },
          };
          cachedHqSettings = merged;
          return merged;
        }
      } catch {
        // Fallback to file if JSON parse fails
      }
    }

    // Fallback to file
    const fileSettings = getHqSettingsFromFile();
    cachedHqSettings = fileSettings;
    return fileSettings;
  } catch (err) {
    console.error("[HQ SETTINGS] DB lookup failed, using fallback:", err);
    return cachedHqSettings || getHqSettingsFromFile();
  }
}

export async function saveHqSettings(incoming: Partial<MasterHqSettings>): Promise<MasterHqSettings> {
  const current = await getHqSettingsAsync();
  const defaults = getDefaultHqSettings();
  const nextMaint = {
    ...current.maintenanceMode,
    ...(incoming.maintenanceMode || {}),
  };
  const nextControls = mergePortalControls(
    { ...defaults, portalControls: current.portalControls },
    incoming.portalControls,
    incoming.portalControls ? undefined : incoming.maintenanceMode
  );

  const merged: MasterHqSettings = {
    ...current,
    ...incoming,
    portalRouting: {
      ...current.portalRouting,
      ...(incoming.portalRouting || {}),
    },
    maintenanceMode: {
      ...nextMaint,
      hipro: !nextControls.hipro.webEnabled,
      hbs: !nextControls.hbs.webEnabled,
      vendor: !nextControls.vendor.webEnabled,
    },
    portalControls: nextControls,
    brandAssets: {
      ...current.brandAssets,
      ...(incoming.brandAssets || {}),
    },
    updatedAt: new Date().toISOString(),
  };

  // 1. Persist to PostgreSQL Database Settings record
  try {
    const data = await findAll<Settings>("settings");
    let existingContent: Record<string, any> = {};
    let settingsId = "global";

    if (data.length > 0) {
      settingsId = data[0].id || "global";
      if (data[0].pageContent) {
        try {
          existingContent = JSON.parse(data[0].pageContent);
        } catch {
          existingContent = {};
        }
      }
    }

    existingContent.hqSettings = merged;

    const payloadToDb: Partial<Settings> = {
      companyEmail: merged.centralEmail,
      companyPhone: merged.supportPhone,
      companyAddress: merged.headOffice,
      pageContent: JSON.stringify(existingContent),
    };

    if (data.length === 0) {
      await insertOne<Settings>("settings", {
        id: settingsId,
        cloudinaryCloudName: "",
        cloudinaryUploadPreset: "",
        ...payloadToDb,
      });
    } else {
      await updateOne<Settings>("settings", settingsId, payloadToDb);
    }
    console.log("[HQ SETTINGS] Saved permanently to database settings table.");
  } catch (dbErr) {
    console.error("[HQ SETTINGS] Failed to persist to database:", dbErr);
  }

  // 2. Persist to local JSON file backups
  for (const p of HQ_SETTINGS_FILE_PATHS) {
    try {
      fs.writeFileSync(p, JSON.stringify(merged, null, 2), "utf-8");
    } catch {
      // Ignore write errors to optional backup locations
    }
  }

  // 3. Update memory cache
  cachedHqSettings = merged;
  return merged;
}

export async function pingDomainUrl(targetUrl: string): Promise<{
  online: boolean;
  statusCode: number;
  statusText: string;
  latencyMs: number;
  url: string;
  timestamp: string;
}> {
  const start = Date.now();
  let cleanUrl = (targetUrl || "").trim();
  if (!cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
    cleanUrl = "https://" + cleanUrl;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(cleanUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "HindustanProjects-MasterHQ-HealthRadar/2.0",
        Accept: "*/*",
      },
    });
    clearTimeout(timeout);
    const latencyMs = Date.now() - start;

    return {
      online: res.status < 500,
      statusCode: res.status,
      statusText: res.statusText || (res.ok ? "OK" : `HTTP ${res.status}`),
      latencyMs,
      url: cleanUrl,
      timestamp: new Date().toISOString(),
    };
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    const isTimeout = err.name === "AbortError";
    return {
      online: false,
      statusCode: 0,
      statusText: isTimeout ? "Timeout (>6000ms)" : err.message || "Connection Refused / Offline",
      latencyMs,
      url: cleanUrl,
      timestamp: new Date().toISOString(),
    };
  }
}

export async function togglePortalControl(
  portal: PortalKey,
  target: "web" | "admin",
  enabled: boolean,
  notice?: string
): Promise<MasterHqSettings> {
  const current = await getHqSettingsAsync();
  const prevPortal = current.portalControls[portal];
  const updatedPortal: PortalControlState = {
    ...prevPortal,
    webEnabled: target === "web" ? enabled : prevPortal.webEnabled,
    adminEnabled: target === "admin" ? enabled : prevPortal.adminEnabled,
    notice: typeof notice === "string" && notice.trim() ? notice.trim() : prevPortal.notice,
  };

  return saveHqSettings({
    portalControls: {
      ...current.portalControls,
      [portal]: updatedPortal,
    },
  });
}

export async function getPortalControlStatus(portal: PortalKey): Promise<PortalControlState> {
  try {
    const hq = await getHqSettingsAsync();
    return hq.portalControls[portal];
  } catch {
    return getDefaultHqSettings().portalControls[portal];
  }
}
