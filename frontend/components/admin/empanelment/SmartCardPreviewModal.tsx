"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
          height: "13.2cqw",
          padding: "0 2.5cqw",
          borderBottomWidth: "0.45cqw",
        }}
      >
        <div className="flex items-center min-w-0" style={{ gap: "1.5cqw" }}>
          {/* Official HiPRO Logo in crisp white pill */}
          <div
            className="rounded-md bg-white border border-slate-200 flex items-center justify-center shadow-xs shrink-0"
            style={{
              height: "8.8cqw",
              padding: "0.7cqw 1.2cqw",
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
              style={{ fontSize: "3.2cqw" }}
            >
              HINDUSTAN <span className="text-[#D9232A]">PROJECTS</span>
            </div>
            <p
              className="tracking-wide text-sky-200 uppercase font-semibold leading-none whitespace-nowrap"
              style={{ fontSize: "1.4cqw", marginTop: "0.35cqw" }}
            >
              EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL
            </p>
          </div>
        </div>

        {/* Gold Smart Chip & Contactless NFC */}
        <div className="flex items-center shrink-0" style={{ gap: "1.2cqw" }}>
          <ContactlessNfc className="shrink-0 text-amber-300" style={{ width: "3cqw", height: "3cqw" }} />
          <EmvSmartChip className="shrink-0" style={{ width: "8.4cqw", height: "6cqw" }} />
        </div>
      </div>

      {/* Main Body: 3-Zone Layout Matching Reference Mockup */}
      <div
        className="flex-1 flex items-stretch justify-between relative z-10 bg-white overflow-hidden"
        style={{ padding: "1.5cqw 2.2cqw", gap: "1.8cqw" }}
      >
        {/* Subtle Watermark in background */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center select-none opacity-[0.025]"
          style={{ width: "24cqw", height: "24cqw" }}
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
          style={{ width: "22cqw" }}
        >
          {/* Passport Photo Frame (Standard 3:4 portrait) */}
          <div
            className="w-full aspect-[3/4] bg-slate-100 overflow-hidden shadow-sm relative"
            style={{
              borderRadius: "1.2cqw",
              border: "0.4cqw solid #0F2C59",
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
                <svg viewBox="0 0 48 56" className="text-slate-400" style={{ width: "10cqw", height: "10cqw" }} fill="currentColor">
                  <circle cx="24" cy="16" r="11" />
                  <path d="M0 56c0-13.255 10.745-24 24-24s24 10.745 24 24" />
                </svg>
                <span className="font-bold text-slate-400 uppercase tracking-wider" style={{ fontSize: "1.2cqw" }}>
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
              height: "6.4cqw",
              borderRadius: "0.9cqw",
              border: "0.18cqw solid #CBD5E1",
              padding: "0.25cqw 0.6cqw",
            }}
          >
            <span
              className="block font-serif italic font-bold text-[#0F2C59] leading-tight truncate"
              style={{ fontSize: "2.35cqw" }}
            >
              {contactName}
            </span>
            <span
              className="block font-mono text-slate-500 uppercase font-black tracking-wider leading-none whitespace-nowrap"
              style={{ fontSize: "1.1cqw", marginTop: "0.25cqw" }}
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
          style={{ padding: "0 0.6cqw" }}
        >
          {/* Row 1: Empanelment No Pill */}
          <div
            className="bg-[#0F2C59] text-white flex items-center justify-between shadow-2xs border border-[#0B2545] whitespace-nowrap"
            style={{
              height: "6.2cqw",
              borderRadius: "1.4cqw",
              padding: "0 1.8cqw",
            }}
          >
            <span
              className="text-sky-200 font-mono font-bold tracking-wider uppercase whitespace-nowrap shrink-0"
              style={{ fontSize: "1.55cqw" }}
            >
              EMP NO:
            </span>
            <span
              className="font-mono font-black text-amber-300 tracking-wider whitespace-nowrap shrink-0"
              style={{ fontSize: "2.75cqw" }}
            >
              {trackingId}
            </span>
          </div>

          {/* Row 2: Firm / Company Name */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.35cqw" }}
            >
              FIRM / COMPANY NAME
            </span>
            <h3
              className="font-black text-[#0F2C59] leading-tight truncate"
              style={{ fontSize: "2.95cqw", marginTop: "0.25cqw" }}
            >
              {companyName}
            </h3>
          </div>

          {/* Row 3: Authorized Person */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.35cqw" }}
            >
              AUTHORIZED PERSON / धारक
            </span>
            <p
              className="font-bold text-slate-900 leading-tight truncate"
              style={{ fontSize: "2.55cqw", marginTop: "0.25cqw" }}
            >
              {contactName}
            </p>
          </div>

          {/* Row 4: Trade Category (ONLY Category, no class code) */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.35cqw" }}
            >
              TRADE CATEGORY
            </span>
            <p
              className="font-extrabold text-[#D9232A] leading-tight truncate"
              style={{ fontSize: "2.55cqw", marginTop: "0.25cqw" }}
            >
              {category}
            </p>
          </div>

          {/* Row 5: Location (Only City & Pin code) */}
          <div className="min-w-0">
            <span
              className="text-slate-400 font-bold uppercase tracking-wider block leading-none"
              style={{ fontSize: "1.35cqw" }}
            >
              LOCATION
            </span>
            <p
              className="font-bold text-slate-800 leading-tight truncate"
              style={{ fontSize: "2.2cqw", marginTop: "0.25cqw" }}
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
          style={{ width: "16.2cqw" }}
        >
          {/* Circular Hologram Seal (Bold reference size) */}
          <div
            className="rounded-full shadow-xs shrink-0 flex items-center justify-center relative"
            style={{
              width: "12.5cqw",
              height: "12.5cqw",
              padding: "0.35cqw",
              background: "linear-gradient(135deg, #F59E0B 0%, #D9232A 50%, #0F2C59 100%)",
            }}
          >
            <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center p-0.5 leading-none text-center shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hipro-logo.jpg"
                alt="HiPRO Seal"
                style={{ width: "6.5cqw", height: "auto", maxHeight: "5.2cqw" }}
                className="object-contain"
              />
              <span
                className="font-black text-[#D9232A] tracking-wider uppercase font-sans"
                style={{ fontSize: "1.1cqw", marginTop: "0.25cqw", lineHeight: 1 }}
              >
                VERIFIED
              </span>
            </div>
          </div>

          {/* Verification QR Code (Bold reference size) */}
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt="Verification QR"
              className="rounded bg-white p-0.5 shadow-2xs border border-slate-300"
              style={{ width: "12.8cqw", height: "12.8cqw" }}
            />
            <span
              className="font-mono text-slate-700 font-extrabold uppercase tracking-wider whitespace-nowrap"
              style={{ fontSize: "1.15cqw", marginTop: "0.35cqw" }}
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
          height: "6.2cqw",
          padding: "0 2.5cqw",
          borderTopWidth: "0.4cqw",
          fontSize: "1.5cqw",
        }}
      >
        <div
          className="flex items-center text-slate-200 font-medium whitespace-nowrap shrink-0"
          style={{ gap: "0.8cqw" }}
        >
          <span className="text-sky-300">🛡️</span>
          <span>ISO 7810 ID-1 • PROPERTY OF HINDUSTAN PROJECTS</span>
        </div>
        <div
          className="flex items-center whitespace-nowrap shrink-0"
          style={{ gap: "1cqw" }}
        >
          <span className="text-slate-500">|</span>
          <span
            className="font-bold text-amber-300 flex items-center"
            style={{ gap: "0.5cqw" }}
          >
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
        style={{ height: "2.1cqw", borderBottomWidth: "0.45cqw" }}
      />

      {/* HiCo Magnetic Stripe */}
      <div
        className="bg-[#1E293B] w-full shrink-0 flex items-center relative"
        style={{ height: "8cqw", padding: "0 2.8cqw" }}
      >
        <div
          className="w-full bg-slate-700/60 rounded-xs"
          style={{ height: "1.8cqw" }}
        />
      </div>

      {/* Cardholder Notice & Contact Meta */}
      <div
        className="flex items-center justify-between border-b border-slate-100 whitespace-nowrap overflow-hidden text-slate-600"
        style={{ padding: "0.9cqw 2.8cqw", fontSize: "1.48cqw" }}
      >
        <span className="truncate font-medium">Official property of Hindustan Projects. Verify online via QR.</span>
        {vendorMeta && (
          <span className="font-mono font-bold text-[#0F2C59] shrink-0 ml-2">
            {vendorMeta}
          </span>
        )}
      </div>

      {/* Signature, Terms, and Validity */}
      <div className="my-auto" style={{ padding: "0.6cqw 2.8cqw" }}>
        {/* Signature Strip & Verified ID Badge */}
        <div className="flex items-center" style={{ gap: "2cqw" }}>
          <div
            className="flex-1 bg-slate-100 rounded border border-slate-300 flex items-center justify-between shadow-inner"
            style={{ height: "8.2cqw", padding: "0 2.2cqw" }}
          >
            <span
              className="font-serif italic font-bold text-[#0F2C59]"
              style={{ fontSize: "3.0cqw" }}
            >
              Hindustan Projects
            </span>
            <span
              className="font-mono text-slate-600 uppercase font-bold"
              style={{ fontSize: "1.28cqw" }}
            >
              Authorized Signatory
            </span>
          </div>
          <div
            className="rounded bg-[#0F2C59] text-white border border-[#D9232A] flex flex-col items-center justify-center shrink-0 shadow-2xs"
            style={{ height: "8.2cqw", padding: "0 2.2cqw" }}
          >
            <span
              className="text-sky-200 font-mono font-bold tracking-wider leading-none"
              style={{ fontSize: "1.28cqw" }}
            >
              VERIFIED ID
            </span>
            <span
              className="font-mono font-black text-amber-300 tracking-wider leading-none"
              style={{ fontSize: "2.35cqw", marginTop: "0.35cqw" }}
            >
              {trackingId}
            </span>
          </div>
        </div>

        {/* Official Terms of Empanelment */}
        <div
          className="text-slate-700 font-medium leading-tight"
          style={{ fontSize: "1.46cqw", marginTop: "1.0cqw", display: "flex", flexDirection: "column", gap: "0.35cqw" }}
        >
          <p>• Valid for Hindustan Projects commercial bidding, civil execution &amp; site entry.</p>
          <p>• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.</p>
          <p>• Scan front QR or visit {officialWebsite} for real-time status verification.</p>
        </div>

        {/* Official Empanelment Validity & Active Status Strip */}
        <div
          className="bg-amber-50/90 rounded border border-amber-300 flex items-center justify-between font-mono shrink-0"
          style={{
            marginTop: "1.0cqw",
            padding: "0.85cqw 2.2cqw",
            fontSize: "1.52cqw",
          }}
        >
          <div className="flex items-center text-slate-800" style={{ gap: "0.8cqw" }}>
            <span className="font-bold text-[#0F2C59]">ISSUED:</span>
            <span className="font-bold text-slate-900">{issueDate}</span>
          </div>
          <div className="w-[1px] bg-amber-300" style={{ height: "2.4cqw" }} />
          <div className="flex items-center text-slate-800" style={{ gap: "0.8cqw" }}>
            <span className="font-bold text-[#D9232A]">VALID THRU:</span>
            <span className="font-black text-[#D9232A]">{validThru}</span>
          </div>
          <div className="w-[1px] bg-amber-300" style={{ height: "2.4cqw" }} />
          <div className="flex items-center text-emerald-700 font-extrabold" style={{ gap: "0.5cqw" }}>
            <span>✔</span> ACTIVE
          </div>
        </div>
      </div>

      {/* Official HQ Address, Website & Barcode Section */}
      <div
        className="border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0"
        style={{ padding: "1.0cqw 2.8cqw", gap: "2cqw" }}
      >
        {/* Left: Barcode */}
        <div
          className="bg-white rounded flex flex-col items-center border border-slate-300 shrink-0"
          style={{ width: "35cqw", padding: "0.6cqw 1.2cqw" }}
        >
          <div
            className="w-full flex items-center justify-between overflow-hidden"
            style={{ height: "4.0cqw" }}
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
            style={{ fontSize: "1.5cqw", marginTop: "0.4cqw" }}
          >
            *{trackingId}*
          </span>
          <span
            className="text-slate-600 font-mono font-semibold leading-none"
            style={{ fontSize: "1.1cqw", marginTop: "0.15cqw" }}
          >
            ISO 7810 ID-1 CR-80
          </span>
        </div>

        {/* Right: Company Coordinates */}
        <div
          className="flex-1 text-right text-slate-700 min-w-0"
          style={{ fontSize: "1.35cqw", display: "flex", flexDirection: "column", gap: "0.25cqw" }}
        >
          <p className="font-black text-[#0F2C59] leading-tight" style={{ fontSize: "2.0cqw" }}>
            HINDUSTAN PROJECTS
          </p>
          <p className="leading-tight line-clamp-2">📍 {officialAddress}</p>
          <p className="font-mono font-bold text-[#D9232A] leading-tight" style={{ fontSize: "1.42cqw" }}>🌐 {officialWebsite}</p>
          <p className="leading-tight truncate">📞 {officialHelpline} • ✉️ {officialEmail}</p>
        </div>
      </div>

      {/* Dual Color Edge Ribbon */}
      <div className="flex w-full shrink-0" style={{ height: "1.6cqw" }}>
        <div className="bg-[#0F2C59] flex-1" />
        <div className="bg-[#D9232A] w-1/3" />
      </div>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildStandalonePrintHtml(
  props: CardRenderProps,
  logoUrl: string,
  baseHref: string
): string {
  const vendorMeta = [
    props.phone ? `Mob: ${props.phone}` : null,
    props.pan && props.pan !== "N/A" ? `PAN: ${props.pan}` : null,
    props.gstin ? `GST: ${props.gstin}` : null,
  ]
    .filter(Boolean)
    .join(" • ");

  const photoHtml = props.passportPhotoUrl
    ? `<img src="${escapeHtml(props.passportPhotoUrl)}" alt="${escapeHtml(props.contactName)}" class="photo-img" />`
    : `<div class="photo-fallback">
        <svg viewBox="0 0 48 56" width="26" height="26" fill="#94a3b8">
          <circle cx="24" cy="16" r="11" />
          <path d="M0 56c0-13.255 10.745-24 24-24s24 10.745 24 24" />
        </svg>
        <span>PHOTO</span>
      </div>`;

  const barcodeBars = Array.from({ length: 32 })
    .map((_, idx) => {
      const w = idx % 3 === 0 ? "0.62mm" : idx % 5 === 0 ? "0.9mm" : "0.34mm";
      return `<span style="display:inline-block;height:100%;background:#000;width:${w};margin-right:0.25mm;"></span>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(baseHref)}" />
  <title>Hindustan Projects - Smart Partner Card - ${escapeHtml(props.trackingId)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    html, body {
      width: 100%;
      height: auto;
      background: #ffffff !important;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    }
    body {
      padding-top: 4mm;
    }
    .sheet {
      width: 181mm;
      margin: 0 auto;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sheet-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 0.5mm solid #0F2C59;
      padding-bottom: 1.5mm;
      margin-bottom: 3mm;
    }
    .sheet-header-left {
      display: flex;
      align-items: center;
      gap: 2mm;
    }
    .sheet-header-logo {
      height: 6mm;
      width: auto;
      object-fit: contain;
    }
    .sheet-header-title {
      font-size: 3.1mm;
      font-weight: 900;
      color: #0F2C59;
      letter-spacing: 0.25mm;
      line-height: 1.1;
    }
    .sheet-header-title span { color: #D9232A; }
    .sheet-header-sub {
      font-size: 1.75mm;
      color: #475569;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      line-height: 1.2;
    }
    .sheet-header-id {
      font-size: 2.3mm;
      font-weight: 800;
      color: #334155;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .cards-row {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 1.8mm;
      width: 100%;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .card-cut-wrap {
      box-sizing: content-box;
      width: 85.6mm;
      height: 53.98mm;
      border: 0.35mm dashed #0F2C59;
      border-radius: 3.6mm;
      overflow: hidden;
      flex-shrink: 0;
      background: #ffffff;
    }
    .fold-divider {
      width: 4.2mm;
      height: 53.98mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .fold-line {
      flex: 1;
      width: 0;
      border-left: 0.3mm dashed #94a3b8;
    }
    .fold-label {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      font-size: 1.55mm;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.25mm;
      padding: 1.2mm 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      white-space: nowrap;
    }
    .card {
      width: 85.6mm;
      height: 53.98mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
      position: relative;
      overflow: hidden;
    }
    /* FRONT */
    .front-header {
      height: 11.3mm;
      background: #0F2C59;
      border-bottom: 0.45mm solid #D9232A;
      padding: 0 2.1mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: #ffffff;
      flex-shrink: 0;
    }
    .front-brand {
      display: flex;
      align-items: center;
      gap: 1.3mm;
      min-width: 0;
    }
    .front-logo-pill {
      height: 7.5mm;
      padding: 0.6mm 1.05mm;
      border-radius: 1.1mm;
      background: #ffffff;
      border: 0.15mm solid #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .front-logo-pill img {
      height: 100%;
      width: auto;
      object-fit: contain;
    }
    .front-title {
      font-size: 2.75mm;
      font-weight: 900;
      letter-spacing: 0.22mm;
      line-height: 1;
      white-space: nowrap;
    }
    .front-title span { color: #D9232A; }
    .front-sub {
      font-size: 1.2mm;
      color: #bae6fd;
      font-weight: 700;
      letter-spacing: 0.12mm;
      margin-top: 0.35mm;
      line-height: 1;
      white-space: nowrap;
      text-transform: uppercase;
    }
    .front-chip-wrap {
      display: flex;
      align-items: center;
      gap: 1.05mm;
      flex-shrink: 0;
    }
    .front-body {
      flex: 1;
      min-height: 0;
      padding: 1.3mm 1.9mm;
      display: flex;
      align-items: stretch;
      justify-content: space-between;
      gap: 1.5mm;
      background: #ffffff;
      position: relative;
    }
    .watermark {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 20.5mm;
      height: 20.5mm;
      opacity: 0.025;
      pointer-events: none;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .watermark img {
      width: 100%;
      height: auto;
      object-fit: contain;
    }
    .left-col {
      width: 18.8mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      flex-shrink: 0;
      position: relative;
      z-index: 2;
    }
    .photo-box {
      width: 18.8mm;
      height: 25.07mm;
      border-radius: 1.1mm;
      border: 0.36mm solid #0F2C59;
      overflow: hidden;
      background: #f1f5f9;
    }
    .photo-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top;
      display: block;
    }
    .photo-fallback {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.5mm;
    }
    .photo-fallback span {
      font-size: 1.05mm;
      font-weight: 800;
      color: #94a3b8;
      letter-spacing: 0.15mm;
    }
    .sign-strip {
      width: 100%;
      height: 5.5mm;
      margin-top: 0.5mm;
      border-radius: 0.8mm;
      border: 0.18mm solid #cbd5e1;
      background: #f0f4f8;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 0.2mm 0.55mm;
      text-align: center;
    }
    .sign-name {
      display: block;
      width: 100%;
      font-family: Georgia, serif;
      font-style: italic;
      font-weight: 700;
      font-size: 2.02mm;
      color: #0F2C59;
      line-height: 1.1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sign-label {
      display: block;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.94mm;
      font-weight: 900;
      color: #64748b;
      letter-spacing: 0.1mm;
      margin-top: 0.2mm;
      line-height: 1;
      white-space: nowrap;
    }
    .center-col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: left;
      padding: 0 0.55mm;
      position: relative;
      z-index: 2;
    }
    .emp-pill {
      height: 5.3mm;
      background: #0F2C59;
      border: 0.2mm solid #0B2545;
      border-radius: 1.2mm;
      padding: 0 1.55mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      white-space: nowrap;
    }
    .emp-label {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.33mm;
      font-weight: 700;
      color: #bae6fd;
      letter-spacing: 0.14mm;
      text-transform: uppercase;
    }
    .emp-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 2.35mm;
      font-weight: 900;
      color: #fcd34d;
      letter-spacing: 0.16mm;
    }
    .field-lbl {
      display: block;
      font-size: 1.15mm;
      font-weight: 700;
      color: #94a3b8;
      letter-spacing: 0.12mm;
      text-transform: uppercase;
      line-height: 1;
    }
    .field-firm {
      font-size: 2.52mm;
      font-weight: 900;
      color: #0F2C59;
      line-height: 1.15;
      margin-top: 0.22mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .field-person {
      font-size: 2.18mm;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.15;
      margin-top: 0.22mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .field-cat {
      font-size: 2.18mm;
      font-weight: 800;
      color: #D9232A;
      line-height: 1.15;
      margin-top: 0.22mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .field-loc {
      font-size: 1.88mm;
      font-weight: 700;
      color: #1e293b;
      line-height: 1.15;
      margin-top: 0.22mm;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .right-col {
      width: 13.9mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
      position: relative;
      z-index: 2;
    }
    .seal-ring {
      width: 10.7mm;
      height: 10.7mm;
      border-radius: 50%;
      padding: 0.3mm;
      background: linear-gradient(135deg, #F59E0B 0%, #D9232A 50%, #0F2C59 100%);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .seal-inner {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .seal-inner img {
      width: 5.6mm;
      height: auto;
      max-height: 4.5mm;
      object-fit: contain;
    }
    .seal-txt {
      font-size: 0.94mm;
      font-weight: 900;
      color: #D9232A;
      letter-spacing: 0.12mm;
      margin-top: 0.22mm;
      line-height: 1;
    }
    .qr-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .qr-img {
      width: 11.0mm;
      height: 11.0mm;
      border-radius: 0.9mm;
      background: #ffffff;
      padding: 0.4mm;
      border: 0.22mm solid #cbd5e1;
      display: block;
    }
    .qr-txt {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.98mm;
      font-weight: 800;
      color: #334155;
      letter-spacing: 0.08mm;
      margin-top: 0.3mm;
      white-space: nowrap;
    }
    .front-footer {
      height: 5.3mm;
      background: #0F2C59;
      border-top: 0.38mm solid #D9232A;
      padding: 0 2.1mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: #ffffff;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.28mm;
      white-space: nowrap;
      flex-shrink: 0;
    }
    /* BACK */
    .back-top-trim {
      height: 1.8mm;
      background: #0F2C59;
      border-bottom: 0.4mm solid #D9232A;
      flex-shrink: 0;
    }
    .mag-stripe {
      height: 6.85mm;
      background: #1E293B;
      padding: 0 2.4mm;
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }
    .mag-inner {
      width: 100%;
      height: 1.5mm;
      background: rgba(51, 65, 85, 0.65);
    }
    .back-notice {
      padding: 0.78mm 2.4mm;
      border-bottom: 0.18mm solid #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 1.26mm;
      font-weight: 500;
      color: #475569;
      white-space: nowrap;
      overflow: hidden;
    }
    .back-notice-meta {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-weight: 700;
      color: #0F2C59;
      margin-left: 1.5mm;
      flex-shrink: 0;
    }
    .back-mid {
      padding: 0.55mm 2.4mm;
      margin: auto 0;
    }
    .back-sig-row {
      display: flex;
      align-items: center;
      gap: 1.7mm;
    }
    .back-sig-box {
      flex: 1;
      height: 7.0mm;
      background: #f1f5f9;
      border-radius: 0.9mm;
      border: 0.22mm solid #cbd5e1;
      padding: 0 1.85mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .back-sig-script {
      font-family: Georgia, serif;
      font-style: italic;
      font-weight: 700;
      font-size: 2.57mm;
      color: #0F2C59;
    }
    .back-sig-lbl {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.1mm;
      color: #475569;
      font-weight: 700;
      text-transform: uppercase;
    }
    .back-ver-box {
      height: 7.0mm;
      padding: 0 1.85mm;
      border-radius: 0.9mm;
      background: #0F2C59;
      border: 0.22mm solid #D9232A;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .back-ver-lbl {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.1mm;
      color: #bae6fd;
      font-weight: 700;
      line-height: 1;
    }
    .back-ver-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 2.0mm;
      color: #fcd34d;
      font-weight: 900;
      line-height: 1;
      margin-top: 0.3mm;
    }
    .back-terms {
      margin-top: 0.85mm;
      font-size: 1.25mm;
      font-weight: 500;
      color: #334155;
      line-height: 1.28;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 0.3mm;
    }
    .back-validity {
      margin-top: 0.85mm;
      padding: 0.72mm 1.9mm;
      background: #fffbeb;
      border: 0.24mm solid #fcd34d;
      border-radius: 0.8mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.3mm;
      color: #1e293b;
    }
    .back-bottom {
      padding: 0.85mm 2.4mm;
      gap: 1.8mm;
      border-top: 0.22mm solid #e2e8f0;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
    }
    .barcode-box {
      width: 30.0mm;
      padding: 0.5mm 1.0mm;
      background: #ffffff;
      border: 0.22mm solid #cbd5e1;
      border-radius: 0.8mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      flex-shrink: 0;
    }
    .barcode-bars {
      width: 100%;
      height: 3.4mm;
      display: flex;
      align-items: center;
      justify-content: space-between;
      overflow: hidden;
    }
    .barcode-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 1.28mm;
      font-weight: 800;
      color: #000000;
      letter-spacing: 0.2mm;
      margin-top: 0.32mm;
      line-height: 1;
    }
    .barcode-iso {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.94mm;
      font-weight: 600;
      color: #475569;
      line-height: 1;
      margin-top: 0.15mm;
    }
    .back-hq {
      flex: 1;
      min-width: 0;
      text-align: right;
      font-size: 1.16mm;
      color: #334155;
      display: flex;
      flex-direction: column;
      gap: 0.22mm;
      line-height: 1.2;
    }
    .back-hq-title {
      font-size: 1.71mm;
      font-weight: 900;
      color: #0F2C59;
    }
    .back-hq-line {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .back-ribbon {
      height: 1.4mm;
      display: flex;
      width: 100%;
      flex-shrink: 0;
    }
    .sheet-footer {
      margin-top: 2.5mm;
      text-align: center;
    }
    .sheet-footer-main {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 2mm;
      font-weight: 800;
      color: #1e293b;
    }
    .sheet-footer-sub {
      font-size: 1.75mm;
      color: #64748b;
      margin-top: 0.5mm;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="sheet-header">
      <div class="sheet-header-left">
        <img src="${escapeHtml(logoUrl)}" alt="HiPRO Logo" class="sheet-header-logo" />
        <div>
          <div class="sheet-header-title">HINDUSTAN <span>PROJECTS</span></div>
          <div class="sheet-header-sub">OFFICIAL SMART PARTNER CARD (ISO 7810 ID-1 CR-80)</div>
        </div>
      </div>
      <div class="sheet-header-id">ID: ${escapeHtml(props.trackingId)}</div>
    </div>

    <div class="cards-row">
      <!-- FRONT CARD -->
      <div class="card-cut-wrap">
        <div class="card">
          <div class="front-header">
            <div class="front-brand">
              <div class="front-logo-pill">
                <img src="${escapeHtml(logoUrl)}" alt="HiPRO Official Logo" />
              </div>
              <div>
                <div class="front-title">HINDUSTAN <span>PROJECTS</span></div>
                <div class="front-sub">EPC &amp; INFRASTRUCTURE • VERIFIED CREDENTIAL</div>
              </div>
            </div>
            <div class="front-chip-wrap">
              <svg viewBox="0 0 16 16" style="width:2.55mm;height:2.55mm;color:#fcd34d;" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 11.5C5.5 10 5.5 6 4 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M7 13.5C9.5 11 9.5 5 7 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                <path d="M10 15C13.5 12 13.5 4 10 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
              <svg viewBox="0 0 32 24" style="width:7.2mm;height:5.1mm;border-radius:0.6mm;" xmlns="http://www.w3.org/2000/svg">
                <rect width="32" height="24" rx="3" fill="#D97706" />
                <rect x="0.5" y="0.5" width="31" height="23" rx="2.5" fill="#F59E0B" stroke="#FDE68A" stroke-width="1" />
                <rect x="2" y="2" width="28" height="20" rx="2" fill="#FBBF24" />
                <rect x="9" y="5" width="14" height="14" rx="2" fill="#F59E0B" stroke="#92400E" stroke-width="1" />
                <line x1="0" y1="12" x2="9" y2="12" stroke="#92400E" stroke-width="1.2" />
                <line x1="23" y1="12" x2="32" y2="12" stroke="#92400E" stroke-width="1.2" />
                <line x1="16" y1="2" x2="16" y2="5" stroke="#92400E" stroke-width="1.2" />
                <line x1="16" y1="19" x2="16" y2="22" stroke="#92400E" stroke-width="1.2" />
                <line x1="9" y1="9" x2="23" y2="9" stroke="#92400E" stroke-width="0.8" />
                <line x1="9" y1="15" x2="23" y2="15" stroke="#92400E" stroke-width="0.8" />
                <line x1="16" y1="5" x2="16" y2="19" stroke="#92400E" stroke-width="0.8" />
              </svg>
            </div>
          </div>

          <div class="front-body">
            <div class="watermark"><img src="${escapeHtml(logoUrl)}" alt="" /></div>
            <div class="left-col">
              <div class="photo-box">${photoHtml}</div>
              <div class="sign-strip">
                <span class="sign-name">${escapeHtml(props.contactName)}</span>
                <span class="sign-label">VERIFIED HOLDER</span>
              </div>
            </div>

            <div class="center-col">
              <div class="emp-pill">
                <span class="emp-label">EMP NO:</span>
                <span class="emp-id">${escapeHtml(props.trackingId)}</span>
              </div>
              <div>
                <span class="field-lbl">FIRM / COMPANY NAME</span>
                <div class="field-firm">${escapeHtml(props.companyName)}</div>
              </div>
              <div>
                <span class="field-lbl">AUTHORIZED PERSON / धारक</span>
                <div class="field-person">${escapeHtml(props.contactName)}</div>
              </div>
              <div>
                <span class="field-lbl">TRADE CATEGORY</span>
                <div class="field-cat">${escapeHtml(props.category)}</div>
              </div>
              <div>
                <span class="field-lbl">LOCATION</span>
                <div class="field-loc">📍 ${escapeHtml(props.locationDisplay)}</div>
              </div>
            </div>

            <div class="right-col">
              <div class="seal-ring">
                <div class="seal-inner">
                  <img src="${escapeHtml(logoUrl)}" alt="HiPRO Seal" />
                  <span class="seal-txt">VERIFIED</span>
                </div>
              </div>
              <div class="qr-wrap">
                <img src="${escapeHtml(props.qrUrl)}" alt="Verification QR" class="qr-img" />
                <span class="qr-txt">SCAN TO VERIFY</span>
              </div>
            </div>
          </div>

          <div class="front-footer">
            <span>🛡️ ISO 7810 ID-1 • PROPERTY OF HINDUSTAN PROJECTS</span>
            <span style="color:#fcd34d;font-weight:700;"><span style="color:#64748b;margin-right:0.8mm;">|</span>🌐 ${escapeHtml(props.officialWebsite)}</span>
          </div>
        </div>
      </div>

      <!-- VERTICAL FOLD & CUT LINE -->
      <div class="fold-divider">
        <div class="fold-line"></div>
        <span class="fold-label">✂ FOLD &amp; CUT ✂</span>
        <div class="fold-line"></div>
      </div>

      <!-- BACK CARD -->
      <div class="card-cut-wrap">
        <div class="card">
          <div class="back-top-trim"></div>
          <div class="mag-stripe"><div class="mag-inner"></div></div>
          <div class="back-notice">
            <span>Official property of Hindustan Projects. Verify online via QR.</span>
            ${vendorMeta ? `<span class="back-notice-meta">${escapeHtml(vendorMeta)}</span>` : ""}
          </div>
          <div class="back-mid">
            <div class="back-sig-row">
              <div class="back-sig-box">
                <span class="back-sig-script">Hindustan Projects</span>
                <span class="back-sig-lbl">Authorized Signatory</span>
              </div>
              <div class="back-ver-box">
                <span class="back-ver-lbl">VERIFIED ID</span>
                <span class="back-ver-id">${escapeHtml(props.trackingId)}</span>
              </div>
            </div>
            <div class="back-terms">
              <div>• Valid for Hindustan Projects commercial bidding, civil execution &amp; site entry.</div>
              <div>• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.</div>
              <div>• Scan front QR or visit ${escapeHtml(props.officialWebsite)} for real-time status verification.</div>
            </div>
            <div class="back-validity">
              <div><strong style="color:#0F2C59;">ISSUED:</strong> <span>${escapeHtml(props.issueDate)}</span></div>
              <div style="width:0.25mm;height:2mm;background:#fcd34d;"></div>
              <div><strong style="color:#D9232A;">VALID THRU:</strong> <strong style="color:#D9232A;">${escapeHtml(props.validThru)}</strong></div>
              <div style="width:0.25mm;height:2mm;background:#fcd34d;"></div>
              <div style="color:#047857;font-weight:800;">✔ ACTIVE</div>
            </div>
          </div>
          <div class="back-bottom">
            <div class="barcode-box">
              <div class="barcode-bars">${barcodeBars}</div>
              <div class="barcode-id">*${escapeHtml(props.trackingId)}*</div>
              <div class="barcode-iso">ISO 7810 ID-1 CR-80</div>
            </div>
            <div class="back-hq">
              <div class="back-hq-title">HINDUSTAN PROJECTS</div>
              <div style="line-height:1.15;">📍 ${escapeHtml(props.officialAddress)}</div>
              <div class="back-hq-line" style="font-family:monospace;font-weight:700;color:#D9232A;">🌐 ${escapeHtml(props.officialWebsite)}</div>
              <div class="back-hq-line">📞 ${escapeHtml(props.officialHelpline)} • ✉️ ${escapeHtml(props.officialEmail)}</div>
            </div>
          </div>
          <div class="back-ribbon">
            <div style="flex:1;background:#0F2C59;"></div>
            <div style="width:33.33%;background:#D9232A;"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="sheet-footer">
      <div class="sheet-footer-main">★ PRINT AT 100% SCALE (ACTUAL SIZE / DO NOT SCALE)</div>
      <div class="sheet-footer-sub">Dimensions: 85.60 mm × 53.98 mm (CR-80). Cut along outer dashed lines &amp; fold along center line for PVC lamination.</div>
    </div>
  </div>
</body>
</html>`;
}

// =========================================================================
// MAIN MODAL COMPONENT
// =========================================================================
export default function SmartCardPreviewModal({
  vendor,
  isOpen,
  onClose,
}: SmartCardPreviewModalProps) {
  const [mounted, setMounted] = useState(false);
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
    setMounted(true);
  }, []);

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

  if (!mounted || !isOpen || !vendor) return null;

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
    let iframe = document.getElementById("hipro-print-iframe") as HTMLIFrameElement;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "hipro-print-iframe";
      iframe.style.position = "fixed";
      iframe.style.left = "-10000px";
      iframe.style.top = "0";
      iframe.style.width = "210mm";
      iframe.style.height = "297mm";
      iframe.style.border = "none";
      iframe.style.pointerEvents = "none";
      document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    const baseHref = document.baseURI || "/";
    const logoAbsUrl = new URL("/hipro-logo.jpg", baseHref).href;
    const html = buildStandalonePrintHtml(cardProps, logoAbsUrl, baseHref);

    doc.open();
    doc.write(html);
    doc.close();

    let triggered = false;
    const triggerIframePrint = () => {
      if (triggered) return;
      triggered = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch {
            window.print();
          }
        });
      });
    };

    const images = Array.from(doc.images || []);
    if (images.length === 0) {
      setTimeout(triggerIframePrint, 80);
      return;
    }

    const imagePromises = images.map((img) => {
      if (img.complete) {
        return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    });

    const safetyTimeout = setTimeout(triggerIframePrint, 2500);
    Promise.all(imagePromises).then(() => {
      clearTimeout(safetyTimeout);
      triggerIframePrint();
    });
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
        ctx.font = "italic bold 22px Georgia, serif";
        ctx.textAlign = "center";
        const signText = contactName.length > 18 ? contactName.substring(0, 16) + "..." : contactName;
        ctx.fillText(signText, pX + pW / 2, signBoxY + 30);

        ctx.fillStyle = "#64748B";
        ctx.font = "800 11.5px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.fillText("VERIFIED HOLDER", pX + pW / 2, signBoxY + 52);
        ctx.letterSpacing = "0px";
        ctx.textAlign = "left";

        // ========================================================
        // 2. CENTER COLUMN: Credential Details (5 Structured Rows)
        // ========================================================
        const cX = dx + 266;
        const cW = 504;

        // Row 1: Empanelment No Pill
        const pillY = dy + 144;
        const pillH = 58;
        ctx.fillStyle = "#0F2C59";
        ctx.beginPath();
        ctx.roundRect(cX, pillY, cW, pillH, 14);
        ctx.fill();
        ctx.strokeStyle = "#0B2545";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#93C5FD";
        ctx.font = "700 15px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.fillText("EMP NO:", cX + 20, pillY + 35);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "900 26px -apple-system, monospace";
        ctx.letterSpacing = "2px";
        ctx.textAlign = "right";
        ctx.fillText(trackingId, cX + cW - 20, pillY + 38);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Row 2: Firm / Company Name
        const r2Y = dy + 226;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 13px -apple-system, sans-serif";
        ctx.letterSpacing = "1px";
        ctx.fillText("FIRM / COMPANY NAME", cX, r2Y);

        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 29px -apple-system, sans-serif";
        const compDisplay = companyName.length > 28 ? companyName.substring(0, 26) + "..." : companyName;
        ctx.fillText(compDisplay, cX, r2Y + 32);

        // Row 3: Authorized Person
        const r3Y = dy + 304;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 13px -apple-system, sans-serif";
        ctx.letterSpacing = "1px";
        ctx.fillText("AUTHORIZED PERSON / धारक", cX, r3Y);

        ctx.fillStyle = "#0F172A";
        ctx.font = "800 25px -apple-system, sans-serif";
        ctx.fillText(contactName, cX, r3Y + 30);

        // Row 4: Trade Category (ONLY category, no tier code)
        const r4Y = dy + 380;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 13px -apple-system, sans-serif";
        ctx.letterSpacing = "1px";
        ctx.fillText("TRADE CATEGORY", cX, r4Y);

        ctx.fillStyle = "#D9232A";
        ctx.font = "900 25px -apple-system, sans-serif";
        ctx.fillText(category, cX, r4Y + 30);

        // Row 5: Location (Only City & Pincode)
        const r5Y = dy + 456;
        ctx.fillStyle = "#94A3B8";
        ctx.font = "700 13px -apple-system, sans-serif";
        ctx.letterSpacing = "1px";
        ctx.fillText("LOCATION", cX, r5Y);

        ctx.fillStyle = "#1E293B";
        ctx.font = "700 21px -apple-system, monospace";
        ctx.fillText(`📍 ${locationDisplay}`, cX, r5Y + 29);

        // ========================================================
        // 3. RIGHT COLUMN: Hologram Seal (Top) + QR Code (Bottom)
        // ========================================================
        const rX = dx + cardWidth - 196;
        const rW = 160;
        const rMidX = rX + rW / 2;

        // Circular Hologram Security Seal (Top)
        const sealY = dy + 216;
        ctx.save();
        ctx.beginPath();
        ctx.arc(rMidX, sealY, 62, 0, Math.PI * 2);
        const sealGrad = ctx.createLinearGradient(rMidX - 62, sealY - 62, rMidX + 62, sealY + 62);
        sealGrad.addColorStop(0, "#F59E0B");
        sealGrad.addColorStop(0.3, "#D9232A");
        sealGrad.addColorStop(0.7, "#0F2C59");
        sealGrad.addColorStop(1, "#10B981");
        ctx.fillStyle = sealGrad;
        ctx.fill();
        ctx.strokeStyle = "#FDE68A";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        if (logoImg) {
          ctx.beginPath();
          ctx.arc(rMidX, sealY, 52, 0, Math.PI * 2);
          ctx.fillStyle = "#FFFFFF";
          ctx.fill();
          ctx.drawImage(logoImg, rMidX - 28, sealY - 28, 56, 36);
          ctx.fillStyle = "#D9232A";
          ctx.font = "900 11px -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("VERIFIED", rMidX, sealY + 24);
          ctx.textAlign = "left";
        }
        ctx.restore();

        // Live Verification QR Code (Bottom)
        if (qrImg) {
          const qrSize = 140;
          const qrX = rMidX - qrSize / 2;
          const qrY = dy + 312;

          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(qrX, qrY, qrSize, qrSize, 10);
          ctx.fill();
          ctx.strokeStyle = "#CBD5E1";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.drawImage(qrImg, qrX + 8, qrY + 8, qrSize - 16, qrSize - 16);

          ctx.fillStyle = "#334155";
          ctx.font = "900 12.5px -apple-system, monospace";
          ctx.letterSpacing = "1.5px";
          ctx.textAlign = "center";
          ctx.fillText("SCAN TO VERIFY", rMidX, qrY + qrSize + 22);
          ctx.textAlign = "left";
          ctx.letterSpacing = "0px";
        }

        // ========================================================
        // 4. BOTTOM FOOTER BAR: ISO Standard Compliance & Website
        // ========================================================
        const footY = dy + cardHeight - 58;
        ctx.fillStyle = "#0F2C59";
        ctx.fillRect(dx, footY, cardWidth, 58);

        ctx.fillStyle = "#D9232A";
        ctx.fillRect(dx, footY, cardWidth, 4);

        ctx.fillStyle = "#E2E8F0";
        ctx.font = "600 14.5px -apple-system, monospace";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("🛡️ ISO 7810 ID-1 • PROPERTY OF HINDUSTAN PROJECTS", dx + 38, footY + 36);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "800 15px -apple-system, monospace";
        ctx.textAlign = "right";
        ctx.fillText(`|  🌐 ${officialWebsite}`, dx + cardWidth - 38, footY + 36);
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
        ctx.fillStyle = "#475569";
        ctx.font = "600 14.5px -apple-system, sans-serif";
        ctx.fillText(
          "Official property of Hindustan Projects. Verify online via QR.",
          dx + 40,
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
          ctx.font = "700 14.5px -apple-system, monospace";
          ctx.textAlign = "right";
          ctx.fillText(vendorMetaCanvas, dx + cardWidth - 40, dy + 136);
          ctx.textAlign = "left";
        }

        // Thin Separator Line
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx + 40, dy + 148);
        ctx.lineTo(dx + cardWidth - 40, dy + 148);
        ctx.stroke();

        // Signature Panel (Left) & Verified ID Box (Right)
        const sigW = 600;
        const sigH = 78;
        const sigY = dy + 162;

        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath();
        ctx.roundRect(dx + 40, sigY, sigW, sigH, 10);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Signature textured lines
        ctx.strokeStyle = "#E2E8F0";
        for (let i = 172; i < 230; i += 10) {
          ctx.beginPath();
          ctx.moveTo(dx + 50, dy + i);
          ctx.lineTo(dx + 40 + sigW - 10, dy + i);
          ctx.stroke();
        }

        // Official Authorized Signature
        ctx.fillStyle = "#0F2C59";
        ctx.font = "italic bold 28px Georgia, serif";
        ctx.fillText("Hindustan Projects", dx + 60, sigY + 46);

        ctx.fillStyle = "#475569";
        ctx.font = "700 12.5px -apple-system, monospace";
        ctx.letterSpacing = "1px";
        ctx.fillText("AUTHORIZED SIGNATORY", dx + sigW - 210, sigY + 44);
        ctx.letterSpacing = "0px";

        // Verified Partner Box (Right of signature)
        const verX = dx + 40 + sigW + 20;
        const verW = cardWidth - 40 - verX;
        ctx.fillStyle = "#0F2C59";
        ctx.beginPath();
        ctx.roundRect(verX, sigY, verW, sigH, 10);
        ctx.fill();
        ctx.strokeStyle = "#D9232A";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#BAE6FD";
        ctx.font = "800 12.5px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.textAlign = "center";
        ctx.fillText("VERIFIED ID", verX + verW / 2, sigY + 30);

        ctx.fillStyle = "#FDE68A";
        ctx.font = "900 22px -apple-system, monospace";
        ctx.letterSpacing = "1px";
        ctx.fillText(trackingId, verX + verW / 2, sigY + 60);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Terms of Empanelment
        const termsY = sigY + sigH + 30;
        ctx.fillStyle = "#334155";
        ctx.font = "600 14.5px -apple-system, sans-serif";
        const terms = [
          "• Valid for Hindustan Projects commercial bidding, civil execution & site entry.",
          "• Non-transferable. Misuse or unauthorized duplication will lead to immediate de-listing.",
          `• Scan front QR or visit ${officialWebsite} for real-time status verification.`,
        ];
        terms.forEach((t, i) => {
          ctx.fillText(t, dx + 40, termsY + i * 24);
        });

        // Official Empanelment Validity Strip (Between Terms & Barcode)
        const valStripY = termsY + 72;
        const valStripH = 42;
        ctx.fillStyle = "#FFFBEB";
        ctx.beginPath();
        ctx.roundRect(dx + 40, valStripY, cardWidth - 80, valStripH, 8);
        ctx.fill();
        ctx.strokeStyle = "#FCD34D";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.font = "bold 15px -apple-system, monospace";
        ctx.fillStyle = "#0F2C59";
        ctx.fillText("ISSUED: " + issueDate, dx + 58, valStripY + 26);

        ctx.fillStyle = "#D9232A";
        ctx.fillText("VALID THRU: " + validThru, dx + 350, valStripY + 26);

        ctx.fillStyle = "#047857";
        ctx.fillText("✔ ACTIVE", dx + cardWidth - 155, valStripY + 26);

        // Bottom Section Separator
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(dx + 40, dy + 420);
        ctx.lineTo(dx + cardWidth - 40, dy + 420);
        ctx.stroke();

        // Barcode Graphic (Left)
        const barX = dx + 40;
        const barY = dy + 432;
        const barW = 370;
        const barH = 148;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, 8);
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#000000";
        let currX = barX + 18;
        for (let b = 0; b < 48; b++) {
          const w = b % 4 === 0 || b % 7 === 0 ? 5.5 : b % 3 === 0 ? 3.5 : 2.2;
          ctx.fillRect(currX, barY + 14, w, 64);
          currX += w + (b % 2 === 0 ? 4 : 5);
          if (currX > barX + barW - 22) break;
        }

        ctx.font = "bold 16px -apple-system, monospace";
        ctx.letterSpacing = "1.5px";
        ctx.textAlign = "center";
        ctx.fillText(`*${trackingId}*`, barX + barW / 2, barY + 106);

        ctx.fillStyle = "#475569";
        ctx.font = "700 11.5px -apple-system, monospace";
        ctx.letterSpacing = "0.8px";
        ctx.fillText("ISO 7810 ID-1 CR-80", barX + barW / 2, barY + 130);
        ctx.textAlign = "left";
        ctx.letterSpacing = "0px";

        // Corporate HQ Coordinates (Right)
        const infoX = dx + 440;
        const infoY = dy + 452;
        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 20px -apple-system, sans-serif";
        ctx.fillText("HINDUSTAN PROJECTS", infoX, infoY);

        ctx.fillStyle = "#334155";
        ctx.font = "600 13.5px -apple-system, sans-serif";
        const addrLine = officialAddress.length > 54 ? officialAddress.substring(0, 51) + "..." : officialAddress;
        ctx.fillText(`📍 ${addrLine}`, infoX, infoY + 30);

        ctx.fillStyle = "#D9232A";
        ctx.font = "700 14.5px -apple-system, monospace";
        ctx.fillText(`🌐 ${officialWebsite}`, infoX, infoY + 56);

        ctx.fillStyle = "#334155";
        ctx.font = "600 13.5px -apple-system, sans-serif";
        ctx.fillText(`📞 ${officialHelpline} • ✉️ ${officialEmail}`, infoX, infoY + 84);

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
        // Dual side sheet (Front left, Back right in ONE horizontal row matching print)
        const sheetPadding = 60;
        const gap = 84;
        canvas.width = cardWidth * 2 + sheetPadding * 2 + gap;
        canvas.height = cardHeight + 115 + 75;

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Sheet Header
        ctx.fillStyle = "#0F2C59";
        ctx.font = "900 24px -apple-system, sans-serif";
        ctx.fillText("HINDUSTAN PROJECTS — PVC SMART PARTNER CARD SPECIFICATION", sheetPadding, 48);

        ctx.fillStyle = "#D9232A";
        ctx.font = "700 13px -apple-system, monospace";
        ctx.fillText(
          `CR-80 ISO 7810 COMPLIANT (85.60 × 53.98 MM) • ID: ${trackingId} • ${officialWebsite}`,
          sheetPadding,
          76
        );

        // Front Card (Left)
        drawFront(ctx, sheetPadding, 115);

        // Vertical dashed Fold & Cut Line in Center
        const cutX = sheetPadding + cardWidth + gap / 2;
        ctx.save();
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(cutX, 115);
        ctx.lineTo(cutX, 115 + cardHeight);
        ctx.stroke();
        ctx.restore();

        // Back Card (Right)
        drawBack(ctx, sheetPadding + cardWidth + gap, 115);

        // Footer Cut Guidelines
        ctx.fillStyle = "#64748B";
        ctx.font = "600 14px -apple-system, sans-serif";
        ctx.fillText(
          `PRINT AT 100% SCALE • Official Corporate Address: ${officialAddress} | Support: ${officialHelpline}`,
          sheetPadding,
          canvas.height - 28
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

  return createPortal(
    <div className="hipro-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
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
          body > *:not(.hipro-modal-overlay) {
            display: none !important;
          }
          .hipro-modal-overlay {
            position: static !important;
            inset: auto !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 4mm 0 0 0 !important;
            margin: 0 !important;
            display: block !important;
          }
          .hipro-modal-overlay > *:not(.hipro-smartcard-print-root) {
            display: none !important;
          }
          .hipro-smartcard-print-root,
          .hipro-smartcard-print-root * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .hipro-smartcard-print-root {
            position: static !important;
            width: 179mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            display: block !important;
            background: #ffffff !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print-exact-front,
          .print-exact-back {
            box-shadow: none !important;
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
        <div style={{ width: "179mm", margin: "0 auto" }} className="text-center space-y-2">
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
          <div className="flex flex-row items-center justify-center pt-1" style={{ gap: "1.8mm" }}>
            {/* Front Card Print */}
            <div
              className="shrink-0 border border-dashed border-[#0F2C59] rounded-2xl relative overflow-hidden"
              style={{ width: "85.6mm", height: "53.98mm" }}
            >
              <UnifiedCardFront {...cardProps} isPrint />
            </div>

            {/* Vertical Fold / Cut Line Indicator (Compact vertical text so row stays <= 179mm) */}
            <div
              className="flex flex-col items-center justify-center shrink-0 select-none"
              style={{ width: "4.2mm", height: "53.98mm" }}
            >
              <div className="flex-1 border-l border-dashed border-slate-400" />
              <span
                className="font-mono text-slate-500 font-bold uppercase py-1 whitespace-nowrap"
                style={{
                  fontSize: "1.55mm",
                  writingMode: "vertical-rl",
                  transform: "rotate(180deg)",
                  letterSpacing: "0.25mm",
                }}
              >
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
    </div>,
    document.body
  );
}
