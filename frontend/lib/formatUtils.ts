"use client";

export const CRM_LEAD_TYPES = [
  { key: "B2C_HOMEOWNER", label: "B2C / Individual" },
  { key: "B2B_CORPORATE", label: "B2B Corporate" },
  { key: "BUILDER_DEVELOPER", label: "Builder / Developer" },
  { key: "ARCHITECT_PMC", label: "Architect / PMC" },
  { key: "CONTRACTOR", label: "Contractor" },
  { key: "DEALER_DISTRIBUTOR", label: "Dealer / Distributor" },
  { key: "GOVT_PSU", label: "Govt / PSU" },
];

export const INDIAN_STATES = [
  "Rajasthan",
  "Gujarat",
  "Maharashtra",
  "Delhi",
  "Madhya Pradesh",
  "Uttar Pradesh",
  "Haryana",
  "Punjab",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "West Bengal",
  "Other",
];

/**
 * Normalizes 10-digit Indian phone numbers with country code 91 for WhatsApp wa.me links.
 */
export function buildWhatsAppUrl(phone?: string | null, text?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return text
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${normalized}`;
}

export function getLeadTypeLabel(key?: string | null): string {
  return CRM_LEAD_TYPES.find((t) => t.key === key)?.label || "B2C / Individual";
}
