export interface FormDropdownOption {
  value: string;
  en: string;
  hi: string;
  isActive: boolean;
  sortOrder: number;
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

export function mergeFormConfig(raw: any): EmpanelmentFormConfig {
  const obj = raw && typeof raw === "object" ? raw : {};
  return {
    vendorTypes: Array.isArray(obj.vendorTypes) && obj.vendorTypes.length > 0
      ? obj.vendorTypes
      : DEFAULT_EMPANELMENT_FORM_CONFIG.vendorTypes,
    supplierTypes: Array.isArray(obj.supplierTypes) && obj.supplierTypes.length > 0
      ? obj.supplierTypes
      : DEFAULT_EMPANELMENT_FORM_CONFIG.supplierTypes,
    experienceOptions: Array.isArray(obj.experienceOptions) && obj.experienceOptions.length > 0
      ? obj.experienceOptions
      : DEFAULT_EMPANELMENT_FORM_CONFIG.experienceOptions,
    teamSizeOptions: Array.isArray(obj.teamSizeOptions) && obj.teamSizeOptions.length > 0
      ? obj.teamSizeOptions
      : DEFAULT_EMPANELMENT_FORM_CONFIG.teamSizeOptions,
    projectScaleOptions: Array.isArray(obj.projectScaleOptions) && obj.projectScaleOptions.length > 0
      ? obj.projectScaleOptions
      : DEFAULT_EMPANELMENT_FORM_CONFIG.projectScaleOptions,
    supplierScaleOptions: Array.isArray(obj.supplierScaleOptions) && obj.supplierScaleOptions.length > 0
      ? obj.supplierScaleOptions
      : DEFAULT_EMPANELMENT_FORM_CONFIG.supplierScaleOptions,
    states: Array.isArray(obj.states) && obj.states.length > 0
      ? obj.states
      : DEFAULT_EMPANELMENT_FORM_CONFIG.states,
    defaultState: typeof obj.defaultState === "string" && obj.defaultState.trim()
      ? obj.defaultState.trim()
      : DEFAULT_EMPANELMENT_FORM_CONFIG.defaultState,
    allowCustomCategory: obj.allowCustomCategory !== false,
    allowCustomSupplierType: obj.allowCustomSupplierType !== false,
    allowUploadLater: obj.allowUploadLater !== false,
    allowNoPan: obj.allowNoPan !== false,
    multiSelectSubcategories: obj.multiSelectSubcategories !== false,
  };
}
