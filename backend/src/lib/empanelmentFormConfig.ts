import { PrismaClient } from "@prisma/client";

export interface FormDropdownOption {
  value: string;
  en: string;
  hi: string;
  isActive: boolean;
  sortOrder: number;
  // Vendor Type conditional behavior flags
  requireFirmName?: boolean;
  showGstin?: boolean;
  isSupplierFlow?: boolean;
  showTeamSize?: boolean;
}

export interface EmpanelmentFormConfig {
  vendorTypes: FormDropdownOption[];
  supplierTypes: FormDropdownOption[];
  experienceOptions: FormDropdownOption[];
  teamSizeOptions: FormDropdownOption[];
  projectScaleOptions: FormDropdownOption[];
  supplierScaleOptions: FormDropdownOption[];
  states: string[];
  defaultState: string;
  allowCustomCategory: boolean;
  allowCustomSupplierType: boolean;
  allowUploadLater: boolean;
  allowNoPan: boolean;
  multiSelectSubcategories: boolean;
}

export const DEFAULT_EMPANELMENT_FORM_CONFIG: EmpanelmentFormConfig = {
  vendorTypes: [
    {
      value: "INDIVIDUAL_WORKER",
      en: "Individual / Only Worker",
      hi: "मैं अकेला वर्कर / कारीगर हूँ",
      isActive: true,
      sortOrder: 1,
      requireFirmName: false,
      showGstin: false,
      isSupplierFlow: false,
      showTeamSize: true,
    },
    {
      value: "RUN_SMALL_TEAM",
      en: "Contractor with Team",
      hi: "मैं टीम के साथ काम करता हूँ (ठेकेदार)",
      isActive: true,
      sortOrder: 2,
      requireFirmName: false,
      showGstin: false,
      isSupplierFlow: false,
      showTeamSize: true,
    },
    {
      value: "OWN_BUSINESS",
      en: "I Own a Business / Firm",
      hi: "मेरा खुद का बिजनेस / फर्म है",
      isActive: true,
      sortOrder: 3,
      requireFirmName: true,
      showGstin: true,
      isSupplierFlow: false,
      showTeamSize: true,
    },
    {
      value: "SUPPLIER",
      en: "Material / Equipment Supplier",
      hi: "मैं सामग्री / मटेरियल सप्लायर हूँ (Supplier)",
      isActive: true,
      sortOrder: 4,
      requireFirmName: true,
      showGstin: true,
      isSupplierFlow: true,
      showTeamSize: false,
    },
  ],
  supplierTypes: [
    {
      value: "Manufacturer",
      en: "Manufacturer / Factory / Plant",
      hi: "निर्माता / फैक्ट्री / प्लांट (Manufacturer)",
      isActive: true,
      sortOrder: 1,
    },
    {
      value: "Authorized Dealer / Distributor",
      en: "Authorized Dealer / Distributor",
      hi: "अधिकृत डीलर / डिस्ट्रीब्यूटर (Dealer)",
      isActive: true,
      sortOrder: 2,
    },
    {
      value: "Wholesaler / Stockist",
      en: "Wholesaler / Bulk Stockist",
      hi: "थोक विक्रेता / स्टॉकिस्ट (Wholesaler)",
      isActive: true,
      sortOrder: 3,
    },
    {
      value: "Retail Shop / Hardware Store",
      en: "Retail Shop / Building Material & Hardware Store",
      hi: "रिटेल दुकान / बिल्डिंग मटेरियल एवं हार्डवेयर स्टोर",
      isActive: true,
      sortOrder: 4,
    },
    {
      value: "Machinery & Equipment Supplier",
      en: "Machinery / Tools / Rental Supplier",
      hi: "मशीनरी / उपकरण / किराया सप्लायर",
      isActive: true,
      sortOrder: 5,
    },
  ],
  experienceOptions: [
    { value: "Less than 1 Year", en: "Less than 1 Year", hi: "1 साल से कम", isActive: true, sortOrder: 1 },
    { value: "1–3 Years", en: "1–3 Years", hi: "1–3 साल", isActive: true, sortOrder: 2 },
    { value: "3–5 Years", en: "3–5 Years", hi: "3–5 साल", isActive: true, sortOrder: 3 },
    { value: "5–10 Years", en: "5–10 Years", hi: "5–10 साल", isActive: true, sortOrder: 4 },
    { value: "10+ Years", en: "10+ Years", hi: "10+ साल", isActive: true, sortOrder: 5 },
  ],
  teamSizeOptions: [
    { value: "1-5", en: "1–5 Workers", hi: "1–5 कारीगर/वर्कर", isActive: true, sortOrder: 1 },
    { value: "6-15", en: "6–15 Workers", hi: "6–15 कारीगर/वर्कर", isActive: true, sortOrder: 2 },
    { value: "16-50", en: "16–50 Workers", hi: "16–50 कारीगर/वर्कर", isActive: true, sortOrder: 3 },
    { value: "50+", en: "50+ Workers", hi: "50+ कारीगर/वर्कर", isActive: true, sortOrder: 4 },
  ],
  projectScaleOptions: [
    { value: "Day to Day", en: "Day to Day", hi: "रोज़मर्रा के छोटे काम (Day to Day)", isActive: true, sortOrder: 1 },
    { value: "Small", en: "Small", hi: "छोटे प्रोजेक्ट (Small)", isActive: true, sortOrder: 2 },
    { value: "Medium", en: "Medium", hi: "मध्यम प्रोजेक्ट (Medium)", isActive: true, sortOrder: 3 },
    { value: "Large", en: "Large", hi: "बड़े प्रोजेक्ट (Large)", isActive: true, sortOrder: 4 },
  ],
  supplierScaleOptions: [
    { value: "Daily / Retail Site Supply", en: "Daily / Retail Site Supply", hi: "दैनिक / रिटेल साइट सप्लाई", isActive: true, sortOrder: 1 },
    { value: "Small Local Orders", en: "Small Local Orders", hi: "छोटे स्थानीय ऑर्डर", isActive: true, sortOrder: 2 },
    { value: "Medium Bulk Supply", en: "Medium Bulk Supply", hi: "मध्यम थोक सप्लाई", isActive: true, sortOrder: 3 },
    { value: "Large Bulk / Project Contracts", en: "Large Bulk / Project Contracts", hi: "बड़े थोक / प्रोजेक्ट कॉन्ट्रैक्ट", isActive: true, sortOrder: 4 },
  ],
  states: [
    "Rajasthan",
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Delhi",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jammu & Kashmir",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Ladakh",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
    "Chandigarh",
    "Dadra & Nagar Haveli and Daman & Diu",
    "Puducherry",
    "Other",
  ],
  defaultState: "Rajasthan",
  allowCustomCategory: true,
  allowCustomSupplierType: true,
  allowUploadLater: true,
  allowNoPan: true,
  multiSelectSubcategories: true,
};

let formConfigCache: { data: EmpanelmentFormConfig; expiresAt: number } | null = null;
const FORM_CONFIG_CACHE_TTL_MS = 60 * 1000;

export function invalidateFormConfigCache(): void {
  formConfigCache = null;
}

function sanitizeOptionList(
  rawList: any,
  fallbackList: FormDropdownOption[],
  isVendorType = false
): FormDropdownOption[] {
  if (!Array.isArray(rawList)) {
    return fallbackList.map((item) => ({ ...item }));
  }

  const seen = new Set<string>();
  const cleaned: FormDropdownOption[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== "object") continue;
    const value = typeof item.value === "string" ? item.value.trim() : "";
    const en = typeof item.en === "string" ? item.en.trim() : value;
    const hi = typeof item.hi === "string" && item.hi.trim() ? item.hi.trim() : en;
    if (!value || !en) continue;
    const dedupKey = value.toLowerCase();
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const opt: FormDropdownOption = {
      value,
      en,
      hi,
      isActive: item.isActive !== false,
      sortOrder:
        typeof item.sortOrder === "number" && !isNaN(item.sortOrder)
          ? Math.max(0, Math.floor(item.sortOrder))
          : i + 1,
    };

    if (isVendorType) {
      opt.requireFirmName = Boolean(item.requireFirmName);
      opt.showGstin = Boolean(item.showGstin);
      opt.isSupplierFlow = Boolean(item.isSupplierFlow);
      opt.showTeamSize = item.showTeamSize !== undefined ? Boolean(item.showTeamSize) : !opt.isSupplierFlow;
    }

    cleaned.push(opt);
  }

  if (cleaned.length === 0) {
    return fallbackList.map((item) => ({ ...item }));
  }

  cleaned.sort((a, b) => a.sortOrder - b.sortOrder);
  return cleaned;
}

export function sanitizeEmpanelmentFormConfig(raw: any): EmpanelmentFormConfig {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }

  const obj = parsed && typeof parsed === "object" ? parsed : {};
  const statesRaw = Array.isArray(obj.states)
    ? obj.states
        .map((s: any) => (typeof s === "string" ? s.trim() : ""))
        .filter((s: string) => s.length > 0)
    : DEFAULT_EMPANELMENT_FORM_CONFIG.states;
  const states = statesRaw.length > 0 ? Array.from(new Set<string>(statesRaw)) : [...DEFAULT_EMPANELMENT_FORM_CONFIG.states];
  const defaultState =
    typeof obj.defaultState === "string" && states.includes(obj.defaultState.trim())
      ? obj.defaultState.trim()
      : states[0] || "Rajasthan";

  return {
    vendorTypes: sanitizeOptionList(obj.vendorTypes, DEFAULT_EMPANELMENT_FORM_CONFIG.vendorTypes, true),
    supplierTypes: sanitizeOptionList(obj.supplierTypes, DEFAULT_EMPANELMENT_FORM_CONFIG.supplierTypes),
    experienceOptions: sanitizeOptionList(obj.experienceOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.experienceOptions),
    teamSizeOptions: sanitizeOptionList(obj.teamSizeOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.teamSizeOptions),
    projectScaleOptions: sanitizeOptionList(obj.projectScaleOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.projectScaleOptions),
    supplierScaleOptions: sanitizeOptionList(obj.supplierScaleOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.supplierScaleOptions),
    states,
    defaultState,
    allowCustomCategory: obj.allowCustomCategory !== false,
    allowCustomSupplierType: obj.allowCustomSupplierType !== false,
    allowUploadLater: obj.allowUploadLater !== false,
    allowNoPan: obj.allowNoPan !== false,
    multiSelectSubcategories: obj.multiSelectSubcategories !== false,
  };
}

export function filterActiveFormConfig(fullConfig: EmpanelmentFormConfig): EmpanelmentFormConfig {
  const onlyActive = (list: FormDropdownOption[], fallback: FormDropdownOption[]) => {
    const active = list.filter((item) => item.isActive !== false);
    return active.length > 0 ? active : fallback.filter((item) => item.isActive !== false);
  };

  return {
    ...fullConfig,
    vendorTypes: onlyActive(fullConfig.vendorTypes, DEFAULT_EMPANELMENT_FORM_CONFIG.vendorTypes),
    supplierTypes: onlyActive(fullConfig.supplierTypes, DEFAULT_EMPANELMENT_FORM_CONFIG.supplierTypes),
    experienceOptions: onlyActive(fullConfig.experienceOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.experienceOptions),
    teamSizeOptions: onlyActive(fullConfig.teamSizeOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.teamSizeOptions),
    projectScaleOptions: onlyActive(fullConfig.projectScaleOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.projectScaleOptions),
    supplierScaleOptions: onlyActive(fullConfig.supplierScaleOptions, DEFAULT_EMPANELMENT_FORM_CONFIG.supplierScaleOptions),
  };
}

export async function getAdminEmpanelmentFormConfig(
  prisma: PrismaClient | any
): Promise<EmpanelmentFormConfig> {
  try {
    if (prisma?.empanelmentContent?.findUnique) {
      const content = await prisma.empanelmentContent.findUnique({
        where: { id: "singleton" },
        select: { registrationFormConfig: true },
      });
      if (content?.registrationFormConfig) {
        return sanitizeEmpanelmentFormConfig(content.registrationFormConfig);
      }
    }
  } catch {
    // Resilient fallback if column/DB isn't initialized yet
  }
  return sanitizeEmpanelmentFormConfig(null);
}

export async function getPublicEmpanelmentFormConfig(
  prisma: PrismaClient | any
): Promise<EmpanelmentFormConfig> {
  if (formConfigCache && formConfigCache.expiresAt > Date.now()) {
    return formConfigCache.data;
  }

  const full = await getAdminEmpanelmentFormConfig(prisma);
  const filtered = filterActiveFormConfig(full);
  formConfigCache = {
    data: filtered,
    expiresAt: Date.now() + FORM_CONFIG_CACHE_TTL_MS,
  };
  return filtered;
}

export async function updateAdminEmpanelmentFormConfig(
  prisma: PrismaClient | any,
  rawConfig: any
): Promise<EmpanelmentFormConfig> {
  const sanitized = sanitizeEmpanelmentFormConfig(rawConfig);
  const serialized = JSON.stringify(sanitized);

  await prisma.empanelmentContent.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      registrationFormConfig: serialized,
    },
    update: {
      registrationFormConfig: serialized,
    },
  });

  invalidateFormConfigCache();
  return sanitized;
}
