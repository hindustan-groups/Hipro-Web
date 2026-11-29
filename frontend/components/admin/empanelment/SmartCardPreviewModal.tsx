"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Printer,
  Download,
  ShieldCheck,
  RotateCw,
  Check,
  ChevronDown,
  Layers,
} from "lucide-react";

export interface SmartCardVendor {
  companyName?: string;
  contactName?: string;
  trackingId?: string;
  tier?: string;
  category?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  pinCode?: string | null;
  postalCode?: string | null;
  approvedAt?: string | null;
  createdAt?: string | null;
  pan?: string | null;
  gstin?: string | null;
  passportPhotoUrl?: string | null;
}

interface SmartCardPreviewModalProps {
  vendor: SmartCardVendor | null;
  isOpen: boolean;
  onClose: () => void;
}

// =========================================================================
// CARD SHARED PROPS INTERFACE
// =========================================================================
const CANONICAL_HOST = "https://www.hindustanprojects.in";

interface CardRenderProps {
  companyName: string;
  contactName: string;
  trackingId: string;
  category: string;
  city: string;
  state: string;
  locationDisplay: string;
  currentTier: { label: string; code: string; bg: string; text: string; border: string };
  issueDate: string;
  validThru: string;
  qrUrl: string;
  officialWebsite: string;
  officialPortal: string;
  officialAddress: string;
  officialHelpline: string;
  officialEmail: string;
  phone?: string | null;
  pan?: string | null;
  gstin?: string | null;
  passportPhotoUrl?: string | null;
  isPrint?: boolean;
}

// =========================================================================
// VECTOR SMART SIM CHIP & NFC CONTACTLESS SYMBOL (Prints Sharp on All Devices)
// =========================================================================
function EmvSmartChip({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 32 24"
      className={`${className} shrink-0 rounded-[3px] overflow-hidden shadow-xs`}
      style={style}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Outer Gold Base */}
      <rect width="32" height="24" rx="3" fill="#D97706" />
      <rect x="0.5" y="0.5" width="31" height="23" rx="2.5" fill="#F59E0B" stroke="#FDE68A" strokeWidth="1" />
      <rect x="2" y="2" width="28" height="20" rx="2" fill="#FBBF24" />

      {/* Center Island Contact Pad */}
      <rect x="9" y="5" width="14" height="14" rx="2" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />

      {/* Circuit Isolation Lines (Real SIM Chip Traces) */}
      <line x1="0" y1="12" x2="9" y2="12" stroke="#92400E" strokeWidth="1.2" />
      <line x1="23" y1="12" x2="32" y2="12" stroke="#92400E" strokeWidth="1.2" />

      <line x1="16" y1="2" x2="16" y2="5" stroke="#92400E" strokeWidth="1.2" />
      <line x1="16" y1="19" x2="16" y2="22" stroke="#92400E" strokeWidth="1.2" />

      <line x1="9" y1="9" x2="23" y2="9" stroke="#92400E" strokeWidth="0.8" />
      <line x1="9" y1="15" x2="23" y2="15" stroke="#92400E" strokeWidth="0.8" />
      <line x1="16" y1="5" x2="16" y2="19" stroke="#92400E" strokeWidth="0.8" />
    </svg>
  );
}

function ContactlessNfc({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`${className} shrink-0 text-amber-400`}
      style={style}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M4 11.5C5.5 10 5.5 6 4 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7 13.5C9.5 11 9.5 5 7 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 15C13.5 12 13.5 4 10 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// =========================================================================
// UNIFIED FRONT CARD COMPONENT (Used on Screen, Both-Sides & Print)
// =========================================================================
function UnifiedCardFront({
  companyName,
  contactName,
  trackingId,
  category,
  city,
  state,
  locationDisplay,
  currentTier,
  issueDate,
  validThru,
  qrUrl,
  officialWebsite,
  passportPhotoUrl,
  isPrint = false,
}: CardRenderProps) {
  return (
    <div
      className={`w-full h-full rounded-2xl bg-white text-slate-900 border border-slate-300 shadow-xl overflow-hidden flex flex-col justify-between select-none relative ${
        isPrint ? "print-exact-front" : ""
      }`}
      style={{
        containerType: "inline-size",
        aspectRatio: "85.6 / 53.98",
      }}
    >
      {/* Top Header Banner — Exact match to reference image */}
      <div
        className="bg-[#0F2C59] flex items-center justify-between text-white shrink-0 relative z-10 border-b border-[#D9232A]"
        style={{
          height: "13cqw",
          padding: "0 2.5cqw",
          borderBottomWidth: "0.45cqw",
        }}
      >
        <div className="flex items-center min-w-0" style={{ gap: "1.5cqw" }}>
          {/* Official HiPRO Logo in crisp white pill */}
          <div
            className="rounded-md bg-white border border-slate-200 flex items-center justify-center shadow-xs shrink-0"
            style={{
              height: "8.5cqw",
              padding: "0.8cqw 1.2cqw",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hipro-logo.jpg"
              alt="HiPRO Official Logo"
              className="h-full w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <div
              className="font-black tracking-wider leading-none whitespace-nowrap"
              style={{ fontSize: "2.8cqw" }}
            >
              HINDUSTAN <span className="text-[#D9232A]">PROJECTS</span>
            </div>
            <p
              className="tracking-wide text-sky-200 uppercase font-semibold leading-none whitespace-nowrap"
              style={{ fontSize: "1.25cqw", marginTop: "0.35cqw" }}
            >
              EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL
            </p>
          </div>
        </div>

        {/* Gold Smart Chip & Contactless NFC */}
        <div className="flex items-center shrink-0" style={{ gap: "1.2cqw" }}>
          <ContactlessNfc className="shrink-0 text-amber-300" style={{ width: "2.6cqw", height: "2.6cqw" }} />
          <EmvSmartChip className="shrink-0" style={{ width: "7.8cqw", height: "5.6cqw" }} />
        </div>
      </div>

      {/* Main Body: 3-Zone Layout Matching Reference Mockup */}
      <div
        className="flex-1 flex items-stretch justify-between relative z-10 bg-white overflow-hidden"
        style={{ padding: "1.6cqw 2.2cqw", gap: "1.8cqw" }}
      >
        {/* Subtle Watermark in background */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center select-none opacity-[0.035]"
          style={{ width: "36cqw", height: "36cqw" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/hipro-logo.jpg"
            alt="Watermark"
            className="w-full h-auto object-contain mix-blend-multiply"
          />
        </div>

        {/* ======================================================== */}
        {/* 1. LEFT COLUMN: Passport Photo + Holder Signature Box    */}
        {/* ======================================================== */}
        <div
          className="shrink-0 flex flex-col justify-between z-10"
          style={{ width: "22.5cqw" }}
        >
          {/* Passport Photo Frame (Standard 3:4 portrait) */}
          <div
            className="w-full aspect-[3/4] bg-slate-100 overflow-hidden shadow-sm relative"
            style={{
              borderRadius: "1.2cqw",
              border: "0.35cqw solid #0F2C59",
            }}
          >
            {passportPhotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={passportPhotoUrl}
                alt={contactName}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 gap-0.5">
                <svg viewBox="0 0 48 56" className="text-slate-400" style={{ width: "9cqw", height: "9cqw" }} fill="currentColor">
                  <circle cx="24" cy="16" r="11" />
                  <path d="M0 56c0-13.255 10.745-24 24-24s24 10.745 24 24" />
                </svg>
                <span className="font-bold text-slate-400 uppercase tracking-wider" style={{ fontSize: "1.1cqw" }}>
                  PHOTO
                </span>
              </div>
            )}
          </div>

          {/* Verified Holder Signature Strip (Matches image) */}
          <div
            className="w-full bg-[#F0F4F8] text-center shadow-2xs flex flex-col justify-center"
            style={{
              marginTop: "0.6cqw",
              height: "5.8cqw",
              borderRadius: "0.8cqw",
              border: "0.15cqw solid #CBD5E1",
              padding: "0.2cqw 0.5cqw",
            }}
          >
            <span
              className="block font-serif italic font-bold text-[#0F2C59] leading-tight truncate"
              style={{ fontSize: "2cqw" }}
            >
              {contactName}
            </span>
            <span
              className="block font-mono text-slate-500 uppercase font-black tracking-wider leading-none whitespace-nowrap"
              style={{ fontSize: "0.95cqw", marginTop: "0.2cqw" }}
            >
              VERIFIED HOLDER
            </span>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. CENTER COLUMN: Credential Details (5 Rows)            */}
        {/* ======================================================== */}
        <div
          className="flex-1 min-w-0 flex flex-col justify-between z-10 text-left"
          style={{ padding: "0 0.8cqw" }}
        >
          {/* Row 1: Empanelment No Pill */}
          <div
            className="bg-[#0F2C59] text-white flex items-center justify-between shadow-2xs border border-[#0B2545] whitespace-nowrap"
            style={{
              height: "5.5cqw",
              borderRadius: "0.9cqw",
              padding: "0 1.6cqw",
            }}
          >
            <span
              className="text-sky-200 font-mono font-bold tracking-wider uppercase whitespace-nowrap shrink-0"
              style={{ fontSize: "1.3cqw" }}
            >
              EMPANELMENT NO:
            </span>
            <span
              className="font-mono font-black text-amber-300 tracking-wider whitespace-nowrap shrink-0"
              style={{ fontSize: "2.3cqw" }}
            >
              {trackingId}
            </span>
          </div>

          {/* Row 2: Firm / Company Name */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.15cqw" }}
            >
              FIRM / COMPANY NAME
            </span>
            <h3
              className="font-black text-[#0F2C59] leading-tight truncate"
              style={{ fontSize: "2.3cqw", marginTop: "0.2cqw" }}
            >
              {companyName}
            </h3>
          </div>

          {/* Row 3: Authorized Person */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.15cqw" }}
            >
              AUTHORIZED PERSON / धारक
            </span>
            <p
              className="font-bold text-slate-900 leading-tight truncate"
              style={{ fontSize: "2.05cqw", marginTop: "0.2cqw" }}
            >
              {contactName}
            </p>
          </div>

          {/* Row 4: Trade Category (ONLY Category, no class code) */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.15cqw" }}
            >
              TRADE CATEGORY
            </span>
            <p
              className="font-extrabold text-[#D9232A] leading-tight truncate"
              style={{ fontSize: "2.05cqw", marginTop: "0.2cqw" }}
            >
              {category}
            </p>
          </div>

          {/* Row 5: Location (Only City & Pin code) */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.15cqw" }}
            >
              LOCATION
            </span>
            <p
              className="font-bold text-slate-800 leading-tight truncate"
              style={{ fontSize: "1.8cqw", marginTop: "0.2cqw" }}
            >
              📍 {locationDisplay}
            </p>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 3. RIGHT COLUMN: Hologram Seal + Live QR Code            */}
        {/* ======================================================== */}
        <div
          className="shrink-0 flex flex-col items-center justify-between z-10"
          style={{ width: "14.5cqw" }}
        >
          {/* Circular Hologram Seal (Matches image) */}
          <div
            className="rounded-full shadow-xs shrink-0 flex items-center justify-center relative"
            style={{
              width: "9.2cqw",
              height: "9.2cqw",
              padding: "0.25cqw",
              background: "linear-gradient(135deg, #F59E0B 0%, #D9232A 50%, #0F2C59 100%)",
            }}
          >
            <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center p-0.5 leading-none text-center shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hipro-logo.jpg"
                alt="HiPRO Seal"
                style={{ width: "4.8cqw", height: "auto", maxHeight: "4cqw" }}
                className="object-contain"
              />
              <span
                className="font-black text-[#D9232A] tracking-wider uppercase font-sans"
                style={{ fontSize: "0.8cqw", marginTop: "0.2cqw", lineHeight: 1 }}
              >
                VERIFIED
              </span>
            </div>
          </div>

          {/* Verification QR Code (Matches image) */}
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Verification QR"
              className="rounded bg-white p-0.5 shadow-2xs border border-slate-300"
              style={{ width: "10.5cqw", height: "10.5cqw" }}
            />
            <span
              className="font-mono text-slate-600 font-extrabold uppercase tracking-wider whitespace-nowrap"
              style={{ fontSize: "0.95cqw", marginTop: "0.3cqw" }}
            >
              SCAN TO VERIFY
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Footer Bar — Matches image exactly, strictly 1 line */}
      <div
        className="bg-[#0F2C59] border-t border-[#D9232A] flex items-center justify-between text-white shrink-0 relative z-10 font-mono whitespace-nowrap overflow-hidden"
        style={{
          height: "6cqw",
          padding: "0 2.5cqw",
          borderTopWidth: "0.35cqw",
          fontSize: "1.3cqw",
        }}
      >
        <div className="flex items-center gap-[0.8cqw] text-slate-200 font-medium whitespace-nowrap shrink-0">
          <span className="text-sky-300">🛡️</span>
          <span>ISO 7810 ID-1 • PROPERTY OF HINDUSTAN PROJECTS</span>
        </div>
        <div className="flex items-center gap-[1cqw] whitespace-nowrap shrink-0">
          <span className="text-slate-500">|</span>
          <span className="font-bold text-amber-300 flex items-center gap-[0.5cqw]">
            <span>🌐</span> {officialWebsite}
          </span>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// UNIFIED BACK CARD COMPONENT (Used on Screen, Both-Sides & Print)
// =========================================================================
function UnifiedCardBack({
  trackingId,
  issueDate,
  validThru,
  officialWebsite,
  officialAddress,
  officialHelpline,
  officialEmail,
  phone,
  pan,
  gstin,
  isPrint = false,
}: CardRenderProps) {
  const vendorMeta = [
    phone ? `Mob: ${phone}` : null,
    pan && pan !== "N/A" ? `PAN: ${pan}` : null,
    gstin ? `GST: ${gstin}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  return (
    <div
      className={`w-full h-full rounded-2xl bg-white text-slate-900 border border-slate-300 shadow-xl overflow-hidden flex flex-col justify-between select-none relative ${
        isPrint ? "print-exact-back" : ""
      }`}
      style={{
        containerType: "inline-size",
        aspectRatio: "85.6 / 53.98",
      }}
    >
      {/* Top Navy Trim with Red Accent */}
      <div
        className="bg-[#0F2C59] w-full shrink-0 border-b border-[#D9232A]"
        style={{ height: "2cqw", borderBottomWidth: "0.4cqw" }}
      />

      {/* HiCo Magnetic Stripe */}
      <div
        className="bg-[#1E293B] w-full shrink-0 flex items-center relative"
        style={{ height: "8cqw", padding: "0 3cqw" }}
      >
        <div
          className="w-full bg-slate-700/60 rounded-xs"
          style={{ height: "1.8cqw" }}
        />
      </div>

      {/* Cardholder Notice & Contact Meta */}
      <div
        className="flex items-center justify-between border-b border-slate-100 whitespace-nowrap overflow-hidden text-slate-500"
        style={{ padding: "0.6cqw 3cqw", fontSize: "1.2cqw" }}
      >
        <span className="truncate">Official property of Hindustan Projects. Verify online via QR.</span>
        {vendorMeta && (
          <span className="font-mono font-bold text-[#0F2C59] shrink-0 ml-2">
            {vendorMeta}
          </span>
        )}
      </div>

      {/* Signature, Terms, and Validity */}
      <div className="my-auto" style={{ padding: "0.5cqw 3cqw" }}>
        {/* Signature Strip & Verified ID Badge */}
        <div className="flex items-center" style={{ gap: "2cqw" }}>
          <div
            className="flex-1 bg-slate-100 rounded border border-slate-300 flex items-center justify-between shadow-inner"
            style={{ height: "7.5cqw", padding: "0 2cqw" }}
          >
            <span
              className="font-serif italic font-bold text-[#0F2C59]"
              style={{ fontSize: "2.6cqw" }}
            >
              Hindustan Projects
            </span>
            <span
              className="font-mono text-slate-500 uppercase font-bold"
              style={{ fontSize: "1.1cqw" }}
            >
              Authorized Signatory
            </span>
          </div>
          <div
            className="rounded bg-[#0F2C59] text-white border border-[#D9232A] flex flex-col items-center justify-center shrink-0 shadow-2xs"
            style={{ height: "7.5cqw", padding: "0 2cqw" }}
          >
            <span
              className="text-sky-200 font-mono font-bold tracking-wider leading-none"
              style={{ fontSize: "1.1cqw" }}
            >
              VERIFIED ID
            </span>
            <span
              className="font-mono font-black text-amber-300 tracking-wider leading-none"
              style={{ fontSize: "2.1cqw", marginTop: "0.3cqw" }}
            >
              {trackingId}
            </span>
          </div>
        </div>

        {/* Official Terms of Empanelment */}
        <div
          className="text-slate-600 leading-tight"
          style={{ fontSize: "1.2cqw", marginTop: "0.8cqw", display: "flex", flexDirection: "column", gap: "0.3cqw" }}
        >
          <p>• Valid for Hindustan Projects commercial bidding, civil execution &amp; site entry.</p>
          <p>• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.</p>
          <p>• Scan front QR or visit {officialWebsite} for real-time status verification.</p>
        </div>

        {/* Official Empanelment Validity & Active Status Strip */}
        <div
          className="bg-amber-50/90 rounded border border-amber-200 flex items-center justify-between font-mono shrink-0"
          style={{
            marginTop: "0.8cqw",
            padding: "0.6cqw 2cqw",
            fontSize: "1.3cqw",
          }}
        >
          <div className="flex items-center text-slate-700" style={{ gap: "0.8cqw" }}>
            <span className="font-bold text-[#0F2C59]">ISSUED:</span>
            <span className="font-semibold text-slate-800">{issueDate}</span>
          </div>
          <div className="w-[1px] bg-amber-300" style={{ height: "2.2cqw" }} />
          <div className="flex items-center text-slate-700" style={{ gap: "0.8cqw" }}>
            <span className="font-bold text-[#D9232A]">VALID THRU:</span>
            <span className="font-black text-[#D9232A]">{validThru}</span>
          </div>
          <div className="w-[1px] bg-amber-300" style={{ height: "2.2cqw" }} />
          <div className="flex items-center text-emerald-700 font-bold" style={{ gap: "0.5cqw" }}>
            <span>✔</span> ACTIVE
          </div>
        </div>
      </div>

      {/* Official HQ Address, Website & Barcode Section */}
      <div
        className="border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0"
        style={{ padding: "0.8cqw 3cqw", gap: "2cqw" }}
      >
        {/* Left: Barcode */}
        <div
          className="bg-white rounded flex flex-col items-center border border-slate-300 shrink-0"
          style={{ width: "32cqw", padding: "0.4cqw 1cqw" }}
        >
          <div
            className="w-full flex items-center justify-between overflow-hidden"
            style={{ height: "3.5cqw" }}
          >
            {Array.from({ length: 32 }).map((_, idx) => (
              <span
                key={idx}
                className="h-full bg-black"
                style={{
                  width: idx % 3 === 0 ? "2px" : idx % 5 === 0 ? "3px" : "1px",
                  marginRight: "1px",
                }}
              />
            ))}
          </div>
          <span
            className="font-mono font-bold text-black tracking-widest leading-none"
            style={{ fontSize: "1.3cqw", marginTop: "0.3cqw" }}
          >
            *{trackingId}*
          </span>
          <span
            className="text-slate-500 font-mono leading-none"
            style={{ fontSize: "0.95cqw" }}
          >
            ISO 7810 ID-1 CR-80
          </span>
        </div>

        {/* Right: Company Coordinates */}
        <div
          className="text-right text-slate-600 min-w-0"
          style={{ fontSize: "1.2cqw", display: "flex", flexDirection: "column", gap: "0.2cqw" }}
        >
          <p className="font-black text-[#0F2C59] leading-tight" style={{ fontSize: "1.5cqw" }}>
            HINDUSTAN PROJECTS
          </p>
          <p className="truncate leading-tight">📍 {officialAddress}</p>
          <p className="font-mono font-bold text-[#D9232A] leading-tight">🌐 {officialWebsite}</p>
          <p className="leading-tight">📞 {officialHelpline} • ✉️ {officialEmail}</p>
        </div>
      </div>

      {/* Dual Color Edge Ribbon */}
      <div className="flex w-full shrink-0" style={{ height: "1.5cqw" }}>
        <div className="bg-[#0F2C59] flex-1" />
        <div className="bg-[#D9232A] w-1/3" />
      </div>
    </div>
  );
}

// =========================================================================
// MAIN MODAL COMPONENT
// =========================================================================
export default function SmartCardPreviewModal({
  vendor,
  isOpen,
  onClose,
}: SmartCardPreviewModalProps) {
  const [activeSide, setActiveSide] = useState<"front" | "back">("front");
  const [showBothSides, setShowBothSides] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState("");
  const [cmsMeta, setCmsMeta] = useState({
    phone: "+91 98765 43210",
    email: "procurement@hindustanprojects.in",
    address: "Opp. Mukherji Park, Above Bhagwati Coffee House, Bhopal Ganj, Bhilwara - 311001, Rajasthan, India",
  });

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/empanelment/content", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.content) {
          setCmsMeta((prev) => ({
            phone: json.content.phone || prev.phone,
            email: json.content.email || prev.email,
            address: json.content.address || prev.address,
          }));
        }
      })
      .catch(() => {});
  }, [isOpen]);

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveSide("front");
      setShowBothSides(false);
      setDownloadSuccess("");
    }
  }, [isOpen]);

  if (!isOpen || !vendor) return null;

  const trackingId = vendor.trackingId || "PENDING";
  const companyName = vendor.companyName || vendor.contactName || "Registered Partner";
  const contactName = vendor.contactName || "Authorized Signatory";
  const category = vendor.category || "General Trade";
  const city = vendor.city || "";
  const state = vendor.state || "";

  // Official Company Meta
  const officialWebsite = "www.hindustanprojects.in";
  const officialPortal = "hindustanprojects.in/empanelment";
  const officialAddress = cmsMeta.address;
  const officialHelpline = cmsMeta.phone;
  const officialEmail = cmsMeta.email;

  const tierKey = (vendor.tier || "TIER_C").toUpperCase();
  const tierConfig: Record<
    string,
    { label: string; code: string; bg: string; text: string; border: string }
  > = {
    TIER_A: {
      label: "CLASS A • MEGA INFRASTRUCTURE",
      code: "CLASS-A",
      bg: "bg-[#0F2C59]",
      text: "text-amber-300",
      border: "border-amber-400",
    },
    CLASS_A: {
      label: "CLASS A • MEGA INFRASTRUCTURE",
      code: "CLASS-A",
      bg: "bg-[#0F2C59]",
      text: "text-amber-300",
      border: "border-amber-400",
    },
    TIER_B: {
      label: "CLASS B • CORE CIVIL & MEP",
      code: "CLASS-B",
      bg: "bg-[#0F2C59]",
      text: "text-sky-200",
      border: "border-sky-300",
    },
    CLASS_B: {
      label: "CLASS B • CORE CIVIL & MEP",
      code: "CLASS-B",
      bg: "bg-[#0F2C59]",
      text: "text-sky-200",
      border: "border-sky-300",
    },
    TIER_C: {
      label: "CLASS C • SPECIALIZED TRADE",
      code: "CLASS-C",
      bg: "bg-[#D9232A]",
      text: "text-white",
      border: "border-red-600",
    },
    CLASS_C: {
      label: "CLASS C • SPECIALIZED TRADE",
      code: "CLASS-C",
      bg: "bg-[#D9232A]",
      text: "text-white",
      border: "border-red-600",
    },
    TIER_D: {
      label: "CLASS D • REGISTERED SUPPLIER",
      code: "CLASS-D",
      bg: "bg-slate-800",
      text: "text-slate-100",
      border: "border-slate-600",
    },
    CLASS_D: {
      label: "CLASS D • REGISTERED SUPPLIER",
      code: "CLASS-D",
      bg: "bg-slate-800",
      text: "text-slate-100",
      border: "border-slate-600",
    },
  };

  const currentTier = tierConfig[tierKey] || tierConfig.TIER_C;

  const baseIssueDate = vendor.approvedAt
    ? new Date(vendor.approvedAt)
    : vendor.createdAt
    ? new Date(vendor.createdAt)
    : new Date();
  const issueDate = baseIssueDate
    .toLocaleDateString("en-IN", { month: "short", year: "numeric" })
    .toUpperCase();

  const expiryDateObj = new Date(baseIssueDate);
  expiryDateObj.setFullYear(expiryDateObj.getFullYear() + 2);
  const validThru = expiryDateObj
    .toLocaleDateString("en-IN", { month: "short", year: "numeric" })
    .toUpperCase();

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    `${CANONICAL_HOST}/empanelment/verify-partner?id=${encodeURIComponent(trackingId)}`
  )}`;

  const pin = (vendor as any).pincode || (vendor as any).pinCode || (vendor as any).postalCode || "";
  const locationDisplay =
    (city && pin ? `${city} - ${pin}` : null) ||
    (city && state ? `${city}, ${state}` : null) ||
    city ||
    state ||
    "BHILWARA, Rajasthan";

  const cardProps: CardRenderProps = {
    companyName,
    contactName,
    trackingId,
    category,
    city,
    state,
    locationDisplay,
    currentTier,
    issueDate,
    validThru,
    qrUrl,
    officialWebsite,
    officialPortal,
    officialAddress,
    officialHelpline,
    officialEmail,
    phone: vendor.phone || null,
    pan: vendor.pan || null,
    gstin: vendor.gstin || null,
    passportPhotoUrl: vendor.passportPhotoUrl || null,
  };

  const handlePrint = () => {
    const printElement = document.getElementById("hipro-smartcard-print-sheet");
    if (!printElement) {
      window.print();
      return;
    }

    let iframe = document.getElementById("hipro-print-iframe") as HTMLIFrameElement;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "hipro-print-iframe";
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "none";
      iframe.style.opacity = "0";
      iframe.style.pointerEvents = "none";
      document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    // Capture all existing styles and stylesheet links from parent document
    const styleTags = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
      .map((el) => el.outerHTML)
      .join("\n");

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Hindustan Projects - Smart Partner Card - ${trackingId}</title>
          ${styleTags}
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm;
            }
            html, body {
              width: 100% !important;
              height: auto !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              display: flex !important;
              flex-direction: column !important;
              align-items: center !important;
              justify-content: flex-start !important;
              padding-top: 5mm !important;
            }
            .print-exact-front, .print-exact-back {
              box-shadow: none !important;
            }
          </style>
        </head>
        <body>
          <div style="width: 185mm; margin: 0 auto; text-align: center;">
            ${printElement.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      }
    }, 250);
  };

  // Helper to load image for high-res canvas
  const loadImg = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to load image: " + src));
      img.src = src;
    });
  };

  // High-Resolution 300 DPI Canvas Rendering & Download Functionality
  const handleDownload = async (type: "front" | "back" | "both") => {
    setIsDownloading(true);
    setDownloadMenuOpen(false);

    try {
      const cardWidth = 1012; // 85.6mm at 300 DPI
      const cardHeight = 638; // 54mm at 300 DPI

      // Preload HiPRO logo, QR code, and Vendor Passport Photo
      const [logoImg, qrImg, photoImg] = await Promise.all([
        loadImg("/hipro-logo.jpg").catch(() => null),
        loadImg(qrUrl).catch(() => null),
        vendor.passportPhotoUrl ? loadImg(vendor.passportPhotoUrl).catch(() => null) : Promise.resolve(null),
      ]);

      // Draw FRONT side matching the exact HTML card
      const drawFront = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(dx, dy, cardWidth, cardHeight, 36);
        ctx.clip();

        // Card Base
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(dx, dy, cardWidth, cardHeight);

        // Top Header Banner
        const bannerHeight = 126;
        const bannerGrad = ctx.createLinearGradient(dx, dy, dx + cardWidth, dy + bannerHeight);
        bannerGrad.addColorStop(0, "#0F2C59");
        bannerGrad.addColorStop(0.7, "#0B2545");
        bannerGrad.addColorStop(1, "#091D36");
        ctx.fillStyle = bannerGrad;
        ctx.fillRect(dx, dy, cardWidth, bannerHeight);

        // Crimson Red Accent Line
        ctx.fillStyle = "#D9232A";
        ctx.fillRect(dx, dy + bannerHeight - 6, cardWidth, 6);

        // HiPRO Brand Logo
        const logoX = dx + 44;
        const logoY = dy + 22;
        const logoW = 86;
        const logoH = 82;

        if (logoImg) {
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(logoX, logoY, logoW, logoH, 12);
          ctx.fill();
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.drawImage(logoImg, logoX + 6, logoY + 6, logoW - 12, logoH - 12);
        }

        // Header Title: HINDUSTAN PROJECTS
        const textOffsetX = logoImg ? logoX + logoW + 20 : logoX + 64;
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "900 25px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.letterSpacing = "2px";
        ctx.fillText("HINDUSTAN", textOffsetX, dy + 56);

        ctx.fillStyle = "#D9232A";
        ctx.fillText("PROJECTS", textOffsetX + 172, dy + 56);

        // Subtitle
        ctx.fillStyle = "#93C5FD";
        ctx.font = "700 12px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.fillText("EPC & INFRASTRUCTURE • VERIFIED CREDENTIAL", textOffsetX, dy + 82);

        // Gold Smart Microchip (Right Header)
        const chipX = dx + cardWidth - 146;
        const chipY = dy + 28;
        const chipW = 96;
        const chipH = 74;

        const chipGrad = ctx.createLinearGradient(chipX, chipY, chipX + chipW, chipY + chipH);
        chipGrad.addColorStop(0, "#FDE68A");
        chipGrad.addColorStop(0.5, "#D97706");
        chipGrad.addColorStop(1, "#FEF3C7");
        ctx.fillStyle = chipGrad;
        ctx.beginPath();
        ctx.roundRect(chipX, chipY, chipW, chipH, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Chip circuit traces
        ctx.strokeStyle = "rgba(120, 53, 15, 0.5)";
        ctx.lineWidth = 2;
        ctx.strokeRect(chipX + 22, chipY + 14, 52, 46);
        ctx.beginPath();
        ctx.moveTo(chipX, chipY + 37);
        ctx.lineTo(chipX + 22, chipY + 37);
        ctx.moveTo(chipX + 74, chipY + 37);
        ctx.lineTo(chipX + chipW, chipY + 37);
        ctx.stroke();

        // Contactless / NFC waves
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(chipX - 26, chipY + 37, 14, -0.6, 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(chipX - 26, chipY + 37, 22, -0.6, 0.6);
        ctx.stroke();

        // --- MIDDLE SECTION: EXACT 3-ZONE LAYOUT MATCHING USER REFERENCE ---
        // Subtle Background Watermark
        if (logoImg) {
          ctx.save();
          ctx.globalAlpha = 0.035;
          const logoWmW = 260;
          const logoWmH = 260;
          ctx.drawImage(logoImg, dx + cardWidth / 2 - logoWmW / 2, dy + cardHeight / 2 - logoWmH / 2, logoWmW, logoWmH);
          ctx.restore();
        }

        // ========================================================
        // 1. LEFT COLUMN: Passport Photo + Holder Signature Box
        // ========================================================
        const pX = dx + 38;
        const pW = 204;
        const pH = 272; // Standard 3:4 portrait aspect ratio
        const pY = dy + 144;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(pX, pY, pW, pH, 12);
        ctx.fillStyle = "#F1F5F9";
        ctx.fill();
        ctx.clip();

        if (photoImg) {
          const scale = Math.max(pW / photoImg.width, pH / photoImg.height);
          const drawW = photoImg.width * scale;
          const drawH = photoImg.height * scale;
          const offsetX = pX + (pW - drawW) / 2;
          const offsetY = pY; // top-aligned so face is visible
          ctx.drawImage(photoImg, offsetX, offsetY, drawW, drawH);
        } else {
          ctx.fillStyle = "#CBD5E1";
          ctx.beginPath();
          ctx.arc(pX + pW / 2, pY + 100, 52, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#94A3B8";
          ctx.beginPath();
          ctx.ellipse(pX + pW / 2, pY + 240, 76, 60, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#64748B";
          ctx.font = "700 16px -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("PHOTO", pX + pW / 2, pY + pH - 16);
        }
        ctx.restore();

        // Navy Border around photo
        ctx.strokeStyle = "#0F2C59";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(pX, pY, pW, pH, 12);
        ctx.stroke();

        // Verified Holder Signature Strip (Under Photo)
        const signBoxY = pY + pH + 12;
        const signBoxH = 66;
        ctx.fillStyle = "#F0F4F8";
        ctx.beginPath();
        ctx.roundRect(pX, signBoxY, pW, signBoxH, 8);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#0F2C59";
        ctx.font = "italic bold 19px Georgia, serif";
        ctx.textAlign = "center";
        const signText = contactName.length > 18 ? contactName.substring(0, 16) + "..." : contactName;
        ctx.fillText(signText, pX + pW / 2, signBoxY + 30);

        ctx.fillStyle = "#64748B";
        ctx.font = "800 10.5px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.fillText("VERIFIED HOLDER", pX + pW / 2, signBoxY + 52);
        ctx.letterSpacing = "0px";
        ctx.textAlign = "left";

        // ========================================================
        // 2. CENTER COLUMN: Credential Details (5 Structured Rows)
        // ========================================================
        const cX = dx + 266;
        const cW = 512;

        // Row 1: Empanelment No Pill
        const pillY = dy + 144;
        const pillH = 50;
        ctx.fillStyle = "#0F2C59";
        ctx.beginPath();
        ctx.roundRect(cX, pillY, cW, pillH, 8);
        ctx.fill();
        ctx.strokeStyle = "#0B2545";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#93C5FD";
        ctx.font = "700 12px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.fillText("EMP NO:", cX + 18, pillY + 31);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "900 20px -apple-system, monospace";
        ctx.letterSpacing = "2px";
        ctx.textAlign = "right";
        ctx.fillText(trackingId, cX + cW - 18, pillY + 33);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Row 2: Firm / Company Name (Slightly smaller)
        const r2Y = dy + 220;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("FIRM / COMPANY NAME", cX, r2Y);

        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 21px -apple-system, sans-serif";
        const compDisplay = companyName.length > 32 ? companyName.substring(0, 30) + "..." : companyName;
        ctx.fillText(compDisplay, cX, r2Y + 27);

        // Row 3: Authorized Person (Slightly smaller)
        const r3Y = dy + 296;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("AUTHORIZED PERSON / धारक", cX, r3Y);

        ctx.fillStyle = "#1E293B";
        ctx.font = "800 19px -apple-system, sans-serif";
        ctx.fillText(contactName, cX, r3Y + 25);

        // Row 4: Trade Category (ONLY category, no tier code)
        const r4Y = dy + 370;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("TRADE CATEGORY", cX, r4Y);

        ctx.fillStyle = "#D9232A";
        ctx.font = "900 19px -apple-system, sans-serif";
        ctx.fillText(category, cX, r4Y + 25);

        // Row 5: Location (Only City & Pincode)
        const r5Y = dy + 444;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("LOCATION", cX, r5Y);

        ctx.fillStyle = "#1E293B";
        ctx.font = "700 14px -apple-system, monospace";
        ctx.fillText(`📍 ${locationDisplay}`, cX, r5Y + 24);

        // ========================================================
        // 3. RIGHT COLUMN: Hologram Seal (Top) + QR Code (Bottom)
        // ========================================================
        const rX = dx + cardWidth - 192;
        const rW = 154;
        const rMidX = rX + rW / 2;

        // Circular Hologram Security Seal (Top)
        const sealY = dy + 214;
        ctx.save();
        ctx.beginPath();
        ctx.arc(rMidX, sealY, 52, 0, Math.PI * 2);
        const sealGrad = ctx.createLinearGradient(rMidX - 52, sealY - 52, rMidX + 52, sealY + 52);
        sealGrad.addColorStop(0, "#F59E0B");
        sealGrad.addColorStop(0.3, "#D9232A");
        sealGrad.addColorStop(0.7, "#0F2C59");
        sealGrad.addColorStop(1, "#10B981");
        ctx.fillStyle = sealGrad;
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 2;
        ctx.stroke();

        if (logoImg) {
          ctx.beginPath();
          ctx.arc(rMidX, sealY, 42, 0, Math.PI * 2);
          ctx.fillStyle = "#FFFFFF";
          ctx.fill();
          ctx.drawImage(logoImg, rMidX - 24, sealY - 24, 48, 30);
          ctx.fillStyle = "#D9232A";
          ctx.font = "900 9px -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("VERIFIED", rMidX, sealY + 20);
          ctx.textAlign = "left";
        }
        ctx.restore();

        // Live Verification QR Code (Bottom)
        if (qrImg) {
          const qrSize = 136;
          const qrX = rMidX - qrSize / 2;
          const qrY = dy + 304;

          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(qrX, qrY, qrSize, qrSize, 10);
          ctx.fill();
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrSize - 16, qrSize - 16);

          ctx.fillStyle = "#475569";
          ctx.font = "900 12px -apple-system, monospace";
          ctx.letterSpacing = "1.5px";
          ctx.textAlign = "center";
          ctx.fillText("SCAN TO VERIFY", rMidX, qrY + qrSize + 22);
          ctx.textAlign = "left";
          ctx.letterSpacing = "0px";
        }

        // ========================================================
        // 4. BOTTOM FOOTER BAR: ISO Standard Compliance & Website
        // ========================================================
        const footY = dy + cardHeight - 50;
        ctx.fillStyle = "#0F2C59";
        ctx.fillRect(dx, footY, cardWidth, 50);

        ctx.fillStyle = "#D9232A";
        ctx.fillRect(dx, footY, cardWidth, 3);

        ctx.fillStyle = "#CBD5E1";
        ctx.font = "600 12.5px -apple-system, monospace";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("🛡️ ISO 7810 ID-1 • PROPERTY OF HINDUSTAN PROJECTS", dx + 38, footY + 31);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "800 13.5px -apple-system, monospace";
        ctx.textAlign = "right";
        ctx.fillText(`|  🌐 ${officialWebsite}`, dx + cardWidth - 38, footY + 31);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        ctx.restore();
      };

      // Draw BACK side matching the exact HTML card
      const drawBack = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(dx, dy, cardWidth, cardHeight, 36);
        ctx.clip();

        // Card Base
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(dx, dy, cardWidth, cardHeight);

        // Top Brand Navy Trim with Red Accent
        ctx.fillStyle = "#0F2C59";
        ctx.fillRect(dx, dy, cardWidth, 22);
        ctx.fillStyle = "#D9232A";
        ctx.fillRect(dx, dy + 22, cardWidth, 4);

        // HiCo Magnetic Stripe
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(dx, dy + 32, cardWidth, 76);
        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.fillRect(dx, dy + 62, cardWidth, 16);

        // Notice & Vendor Contact Metadata Strip
        ctx.fillStyle = "#64748B";
        ctx.font = "600 12px -apple-system, sans-serif";
        ctx.fillText(
          "Official property of Hindustan Projects. Verify online via QR.",
          dx + 44,
          dy + 136
        );

        const vendorMetaCanvas = [
          vendor.phone ? `Mob: ${vendor.phone}` : null,
          vendor.pan && vendor.pan !== "N/A" ? `PAN: ${vendor.pan}` : null,
          vendor.gstin ? `GST: ${vendor.gstin}` : null,
        ]
          .filter(Boolean)
          .join(" • ");
        if (vendorMetaCanvas) {
          ctx.fillStyle = "#0F2C59";
          ctx.font = "700 12.5px -apple-system, monospace";
          ctx.textAlign = "right";
          ctx.fillText(vendorMetaCanvas, dx + cardWidth - 44, dy + 136);
          ctx.textAlign = "left";
        }

        // Thin Separator Line
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx + 44, dy + 148);
        ctx.lineTo(dx + cardWidth - 44, dy + 148);
        ctx.stroke();

        // Signature Panel (Left) & Verified ID Box (Right)
        const sigW = 600;
        const sigH = 70;
        const sigY = dy + 162;

        ctx.fillStyle = "#F8FAFC";
        ctx.beginPath();
        ctx.roundRect(dx + 44, sigY, sigW, sigH, 8);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Signature textured lines
        ctx.strokeStyle = "#E2E8F0";
        for (let i = 172; i < 222; i += 9) {
          ctx.beginPath();
          ctx.moveTo(dx + 54, dy + i);
          ctx.lineTo(dx + 44 + sigW - 10, dy + i);
          ctx.stroke();
        }

        // Official Authorized Signature
        ctx.fillStyle = "#0F2C59";
        ctx.font = "italic bold 23px Georgia, serif";
        ctx.fillText("Hindustan Projects", dx + 64, sigY + 36);

        ctx.fillStyle = "#64748B";
        ctx.font = "700 10.5px -apple-system, monospace";
        ctx.letterSpacing = "1px";
        ctx.fillText("AUTHORIZED SIGNATORY", dx + 64, sigY + 56);
        ctx.letterSpacing = "0px";

        // Verified Partner Box (Right of signature)
        const verX = dx + 44 + sigW + 20;
        const verW = cardWidth - 44 - verX;
        ctx.fillStyle = "#0F2C59";
        ctx.beginPath();
        ctx.roundRect(verX, sigY, verW, sigH, 8);
        ctx.fill();
        ctx.strokeStyle = "#D9232A";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#93C5FD";
        ctx.font = "800 11px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.textAlign = "center";
        ctx.fillText("VERIFIED ID", verX + verW / 2, sigY + 28);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "900 18px -apple-system, monospace";
        ctx.letterSpacing = "1px";
        ctx.fillText(trackingId, verX + verW / 2, sigY + 54);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Terms of Empanelment (Matching UnifiedCardBack)
        const termsY = sigY + sigH + 24;
        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 13px -apple-system, sans-serif";
        ctx.fillText("TERMS & CONDITIONS OF VENDOR EMPANELMENT:", dx + 44, termsY);

        ctx.fillStyle = "#334155";
        ctx.font = "600 12px -apple-system, sans-serif";
        const terms = [
          "• Valid for Hindustan Projects commercial bidding, civil execution & site entry.",
          "• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.",
          `• Scan front QR or visit ${officialWebsite} for real-time status verification.`,
        ];
        terms.forEach((t, i) => {
          ctx.fillText(t, dx + 44, termsY + 22 + i * 18);
        });

        // Official Empanelment Validity Strip (Between Terms & Barcode)
        const valStripY = termsY + 64;
        const valStripH = 30;
        ctx.fillStyle = "#FFFBEB";
        ctx.beginPath();
        ctx.roundRect(dx + 44, valStripY, cardWidth - 88, valStripH, 6);
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = "bold 11px -apple-system, monospace";
        ctx.fillStyle = "#0F2C59";
        ctx.fillText("ISSUED: " + issueDate, dx + 60, valStripY + 20);

        ctx.fillStyle = "#D9232A";
        ctx.fillText("VALID THRU: " + validThru, dx + 320, valStripY + 20);

        ctx.fillStyle = "#047857";
        ctx.fillText("✔ ACTIVE CREDENTIAL", dx + cardWidth - 230, valStripY + 20);

        // Bottom Section Separator
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx + 44, dy + 402);
        ctx.lineTo(dx + cardWidth - 44, dy + 402);
        ctx.stroke();

        // Barcode Graphic (Left)
        const barX = dx + 44;
        const barY = dy + 412;
        const barW = 380;
        const barH = 148;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 8);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#000000";
        let currX = barX + 16;
        for (let b = 0; b < 48; b++) {
          const w = b % 4 === 0 || b % 7 === 0 ? 5 : b % 3 === 0 ? 3 : 2;
          ctx.fillRect(currX, barY + 14, w, 62);
          currX += w + (b % 2 === 0 ? 4 : 5);
          if (currX > barX + barW - 20) break;
        }

        ctx.font = "bold 15px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.textAlign = "center";
        ctx.fillText(`*${trackingId}*`, barX + barW / 2, barY + 104);

        ctx.fillStyle = "#64748B";
        ctx.font = "700 11px -apple-system, monospace";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("ISO 7810 ID-1 CR-80 COMPLIANT", barX + barW / 2, barY + 128);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Corporate HQ Coordinates (Right)
        const infoX = dx + 460;
        const infoY = dy + 424;
        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 18px -apple-system, sans-serif";
        ctx.fillText("HINDUSTAN PROJECTS", infoX, infoY);

        ctx.fillStyle = "#334155";
        ctx.font = "600 12.5px -apple-system, sans-serif";
        const addrLine = officialAddress.length > 58 ? officialAddress.substring(0, 55) + "..." : officialAddress;
        ctx.fillText(`📍 Office: ${addrLine}`, infoX, infoY + 28);

        ctx.fillStyle = "#D9232A";
        ctx.font = "700 13px -apple-system, monospace";
        ctx.fillText(`🌐 ${officialWebsite}`, infoX, infoY + 54);

        ctx.fillStyle = "#334155";
        ctx.font = "600 12px -apple-system, sans-serif";
        ctx.fillText(`📞 Helpline: ${officialHelpline}`, infoX, infoY + 80);
        ctx.fillText(`✉️ Email: ${officialEmail}`, infoX, infoY + 104);

        // Bottom Edge Band
        ctx.fillStyle = "#0F2C59";
        ctx.fillRect(dx, dy + cardHeight - 8, cardWidth * 0.7, 8);
        ctx.fillStyle = "#D9232A";
        ctx.fillRect(dx + cardWidth * 0.7, dy + cardHeight - 8, cardWidth * 0.3, 8);

        ctx.restore();
      };

      // Create high-res off-screen canvas
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not create canvas 2D context");

      if (type === "front") {
        canvas.width = cardWidth;
        canvas.height = cardHeight;
        drawFront(ctx, 0, 0);
      } else if (type === "back") {
        canvas.width = cardWidth;
        canvas.height = cardHeight;
        drawBack(ctx, 0, 0);
      } else {
        // Dual side sheet (Front on top, Back on bottom with print guidelines)
        const sheetPadding = 60;
        const gap = 50;
        canvas.width = cardWidth + sheetPadding * 2;
        canvas.height = cardHeight * 2 + sheetPadding * 2 + gap + 100;

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Sheet Header
        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 24px -apple-system, sans-serif";
        ctx.fillText("HINDUSTAN PROJECTS — PVC SMART PARTNER CARD SPECIFICATION", sheetPadding, 48);

        ctx.fillStyle = "#D9232A";
        ctx.font = "700 13px -apple-system, monospace";
        ctx.fillText(`CR-80 ISO 7810 COMPLIANT (85.60 × 53.98 MM) • ${officialWebsite}`, sheetPadding, 74);

        // Front Card
        drawFront(ctx, sheetPadding, 100);

        // Back Card
        drawBack(ctx, sheetPadding, 100 + cardHeight + gap);

        // Footer Cut Guidelines
        ctx.fillStyle = "#64748B";
        ctx.font = "500 13px -apple-system, sans-serif";
        ctx.fillText(
          `Official Corporate Address: ${officialAddress} | Support: ${officialHelpline}`,
          sheetPadding,
          canvas.height - 30
        );
      }

      // Trigger download
      const dataUrl = canvas.toDataURL("image/png", 1.0);
      const link = document.createElement("a");
      const filename =
        type === "front"
          ? `HindustanProjects-Card-Front-${trackingId}.png`
          : type === "back"
          ? `HindustanProjects-Card-Back-${trackingId}.png`
          : `HindustanProjects-SmartCard-DualSheet-${trackingId}.png`;

      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadSuccess(
        `Downloaded ${type.toUpperCase()} high-res card (300 DPI) successfully!`
      );
      setTimeout(() => setDownloadSuccess(""), 4000);
    } catch (err) {
      console.error("Card download failed:", err);
      alert("Failed to generate image. Please try again or use the Print option.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="hipro-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm auto;
          }
          html,
          body {
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          body * {
            visibility: hidden !important;
          }
          .hipro-modal-overlay {
            position: static !important;
            inset: auto !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important;
          }
          .hipro-smartcard-print-root,
          .hipro-smartcard-print-root * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .hipro-smartcard-print-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 auto !important;
            padding: 0 !important;
            display: block !important;
            background: #ffffff !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
            page-break-before: avoid !important;
            break-before: avoid !important;
          }
          .print-exact-front,
          .print-exact-back {
            box-shadow: none !important;
          }
          .print\:hidden {
            display: none !important;
          }
        }
      `}</style>
      {/* ============================================================ */}
      {/* PRINTABLE SHEET: FRONT & BACK CARDS IN ONE SINGLE ROW        */}
      {/* Exact ISO 7810 ID-1 standard dimensions (85.60 × 53.98 mm)   */}
      {/* Side-by-side on 1 Single Page (Zero spillover)               */}
      {/* ============================================================ */}
      <div
        id="hipro-smartcard-print-sheet"
        className="hidden print:block hipro-smartcard-print-root bg-white text-black"
      >
        <div style={{ width: "182mm", margin: "0 auto" }} className="text-center space-y-2">
          {/* Print Sheet Header */}
          <div className="border-b-2 border-[#0F2C59] pb-1 flex items-center justify-between text-left">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hipro-logo.jpg" alt="HiPRO Logo" className="h-6 w-auto object-contain bg-white rounded p-0.5" />
              <div>
                <h1 className="text-[12px] font-black uppercase tracking-wider text-[#0F2C59] leading-tight">
                  HINDUSTAN <span className="text-[#D9232A]">PROJECTS</span>
                </h1>
                <p className="text-[7px] text-slate-600 font-mono leading-tight">
                  OFFICIAL SMART PARTNER CARD (ISO 7810 ID-1 CR-80)
                </p>
              </div>
            </div>
            <div className="text-right font-mono text-[9px] font-bold text-slate-700">
              ID: {trackingId}
            </div>
          </div>

          {/* EXACT 85.6mm × 53.98mm FRONT & BACK CARDS IN ONE SINGLE ROW (SIDE-BY-SIDE) */}
          <div className="flex flex-row items-center justify-center gap-2 pt-1">
            {/* Front Card Print */}
            <div
              className="shrink-0 border border-dashed border-[#0F2C59] rounded-2xl relative overflow-hidden"
              style={{ width: "85.6mm", height: "53.98mm" }}
            >
              <UnifiedCardFront {...cardProps} isPrint />
            </div>

            {/* Vertical Fold / Cut Line Indicator */}
            <div className="flex flex-col items-center justify-center h-[53.98mm] px-1 select-none">
              <div className="flex-1 border-l border-dashed border-slate-400" />
              <span className="text-[6.5px] font-mono text-slate-500 font-bold uppercase tracking-wider py-1">
                ✂ FOLD &amp; CUT ✂
              </span>
              <div className="flex-1 border-l border-dashed border-slate-400" />
            </div>

            {/* Back Card Print */}
            <div
              className="shrink-0 border border-dashed border-[#0F2C59] rounded-2xl relative overflow-hidden"
              style={{ width: "85.6mm", height: "53.98mm" }}
            >
              <UnifiedCardBack {...cardProps} isPrint />
            </div>
          </div>

          <div className="pt-1 space-y-0.5">
            <p className="text-[7.5px] font-bold text-slate-800 font-mono">
              ★ PRINT AT 100% SCALE (ACTUAL SIZE / DO NOT SCALE)
            </p>
            <p className="text-[6.5px] text-slate-500">
              Dimensions: 85.60 mm × 53.98 mm (CR-80). Cut along outer dashed lines for exact thermal card tray or pouch lamination fit.
            </p>
          </div>
        </div>
      </div>

      {/* Screen Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity print:hidden"
        onClick={onClose}
      />

      {/* ============================================================ */}
      {/* MAIN MODAL CONTAINER                                         */}
      {/* ============================================================ */}
      <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-xs flex flex-col max-h-[94vh] print:hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0F2C59] p-1 flex items-center justify-center shadow-md border border-[#0B2545]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hipro-logo.jpg" alt="HiPRO Logo" className="h-full w-auto object-contain rounded-xl" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black text-[#0F2C59] tracking-tight">
                  Official PVC Smart Partner Card
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-red-50 text-[#D9232A] border border-red-200">
                  Verified
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Standard CR-80 (85.60 × 53.98 mm) contractor smart identity
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar: Clean Single Side Controller (NO duplicate rows) */}
        <div className="px-5 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
            <button
              onClick={() => {
                setActiveSide("front");
                setShowBothSides(false);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeSide === "front" && !showBothSides
                  ? "bg-[#0F2C59] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Front Side
            </button>
            <button
              onClick={() => {
                setActiveSide("back");
                setShowBothSides(false);
              }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                activeSide === "back" && !showBothSides
                  ? "bg-[#0F2C59] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Back Side
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Both Sides Toggle */}
            <button
              onClick={() => setShowBothSides(!showBothSides)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                showBothSides
                  ? "bg-[#0F2C59] text-white border-[#0F2C59]"
                  : "bg-white text-slate-700 hover:bg-slate-100 border-slate-200"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{showBothSides ? "Single Card" : "Both Sides"}</span>
            </button>

            {/* Quick Flip Button */}
            {!showBothSides && (
              <button
                onClick={() => setActiveSide(activeSide === "front" ? "back" : "front")}
                className="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-[#D9232A] font-bold text-xs border border-red-200 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Flip ↷</span>
              </button>
            )}
          </div>
        </div>

        {/* ============================================================ */}
        {/* CARD VIEWING STAGE                                           */}
        {/* ============================================================ */}
        <div className="p-4 sm:p-6 bg-slate-100/70 flex-1 overflow-y-auto flex flex-col items-center justify-center min-h-[300px]">
          {/* Download Success Banner */}
          {downloadSuccess && (
            <div className="mb-4 w-full p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-2 animate-in fade-in">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{downloadSuccess}</span>
            </div>
          )}

          {!showBothSides ? (
            /* Single Interactive 3D Card */
            <div className="w-full max-w-[450px] flex flex-col items-center">
              <div
                className="w-full aspect-[85.6/53.98] cursor-pointer relative"
                style={{ perspective: "1400px" }}
                onClick={() => setActiveSide(activeSide === "front" ? "back" : "front")}
                title="Click card to flip 360°"
              >
                <div
                  className="w-full h-full relative transition-transform duration-700 rounded-2xl"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: activeSide === "back" ? "rotateY(180deg)" : "rotateY(0deg)",
                  }}
                >
                  {/* Front Side */}
                  <div
                    className="absolute inset-0 w-full h-full"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <UnifiedCardFront {...cardProps} />
                  </div>

                  {/* Back Side */}
                  <div
                    className="absolute inset-0 w-full h-full"
                    style={{
                      backfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                  >
                    <UnifiedCardBack {...cardProps} />
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 mt-3 text-center flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5 text-[#D9232A] animate-spin-slow" />
                <span>Card par click karein ya &quot;Flip&quot; dabayein (Front aur Back dekhne ke liye).</span>
              </p>
            </div>
          ) : (
            /* Both Sides View (Clean Stacked) */
            <div className="w-full max-w-[450px] space-y-4 animate-in fade-in">
              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-slate-700">Front Side (Obverse)</p>
                <div className="w-full aspect-[85.6/53.98]">
                  <UnifiedCardFront {...cardProps} />
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[10.5px] font-bold text-slate-700">Back Side (Reverse)</p>
                <div className="w-full aspect-[85.6/53.98]">
                  <UnifiedCardBack {...cardProps} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* FOOTER ACTIONS                                               */}
        {/* ============================================================ */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500">
            Standard ISO 7810 ID-1 PVC dimensions (85.60 × 53.98 mm).
          </p>

          <div className="flex items-center justify-end gap-2 relative">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-slate-600 hover:text-slate-900 font-bold text-xs transition-colors cursor-pointer"
            >
              Close
            </button>

            {/* Download Dropdown */}
            <div className="relative">
              <button
                onClick={() => setDownloadMenuOpen(!downloadMenuOpen)}
                disabled={isDownloading}
                className="px-4 py-2.5 rounded-2xl bg-[#D9232A] hover:bg-[#B91C1C] text-white font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloading ? "Generating..." : "Download HD"}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 bottom-full mb-2 w-54 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-20 space-y-1 animate-in fade-in">
                  <button
                    onClick={() => handleDownload("front")}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Download Front (PNG)</span>
                    <span className="text-[10px] text-slate-400 font-mono">300 DPI</span>
                  </button>
                  <button
                    onClick={() => handleDownload("back")}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Download Back (PNG)</span>
                    <span className="text-[10px] text-slate-400 font-mono">300 DPI</span>
                  </button>
                  <div className="h-[1px] bg-slate-100 my-1" />
                  <button
                    onClick={() => handleDownload("both")}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#D9232A] bg-red-50 hover:bg-red-100 flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Both Sides Sheet (PNG)</span>
                    <span className="text-[10px] text-[#D9232A] font-mono">Ready Print</span>
                  </button>
                </div>
              )}
            </div>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="px-5 py-2.5 rounded-2xl bg-[#0F2C59] hover:bg-[#0B2545] text-white font-black text-xs shadow-md flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>Print PVC Card</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
