"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Linkedin,
  Facebook,
  Instagram,
  Youtube,
  ArrowRight,
  ShieldCheck,
  FileText,
  Search,
  QrCode,
  Globe,
  ExternalLink,
} from "lucide-react";
import {
  EmpanelmentContent,
  EmpanelmentCategory,
  DEFAULT_EMPANELMENT_CONTENT,
  mergeEmpanelmentContent,
  parseJsonField,
} from "@/lib/empanelmentContent";
import { useVendorHrefResolver } from "@/lib/vendorRoutes";

export default function EmpanelmentFooter() {
  const { toHref } = useVendorHrefResolver();
  const [content, setContent] = useState<EmpanelmentContent>(DEFAULT_EMPANELMENT_CONTENT);

  useEffect(() => {
    async function loadCms() {
      try {
        const prefix = process.env.NEXT_PUBLIC_BACKEND_URL
          ? process.env.NEXT_PUBLIC_BACKEND_URL.replace(/\/+$/, "")
          : "";
        const res = await fetch(`${prefix}/api/empanelment/content`, { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.content) {
            setContent(mergeEmpanelmentContent(json.content));
          }
        }
      } catch (_e) {}
    }
    loadCms();
  }, []);

  const phoneClean = (content.phone || "+919876543210").replace(/\s+/g, "");
  const socialLinks = parseJsonField<Record<string, string>>(content.socialLinks, {
    linkedin: "https://linkedin.com/company/hindustanprojects",
    facebook: "https://facebook.com/hindustanprojects",
    instagram: "https://instagram.com/hindustan_projects",
    youtube: "https://youtube.com/@hindustanprojects",
  });
  const footerCategories = parseJsonField<EmpanelmentCategory[]>(
    content.categoriesList,
    parseJsonField<EmpanelmentCategory[]>(DEFAULT_EMPANELMENT_CONTENT.categoriesList, [])
  ).slice(0, 6);

  return (
    <footer id="contact" className="bg-[#0b101b] text-slate-300 pt-10 sm:pt-16 pb-24 md:pb-10 border-t border-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-12 pb-10 border-b border-slate-800/80">
          {/* Column 1: Brand & Bio */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex flex-col">
              <div className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center">
                HINDUSTAN&nbsp;<span className="text-[#dc2626]">PROJECTS</span>
              </div>
              <span className="text-[10px] sm:text-[11px] font-medium tracking-wide text-slate-400 uppercase mt-0.5">
                {content.tagline || "Engineering – Construction – Infrastructure"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
              Partnering with local suppliers, specialized contractors and MSMEs to build robust industrial and civil infrastructure across Rajasthan and North India.
            </p>

            {/* Social Icons (CMS-driven) */}
            <div className="flex items-center gap-3 pt-2">
              {socialLinks.linkedin && (
                <a
                  href={socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#dc2626] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                  aria-label="LinkedIn"
                >
                  <Linkedin className="w-4 h-4" />
                </a>
              )}
              {socialLinks.facebook && (
                <a
                  href={socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#dc2626] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                  aria-label="Facebook"
                >
                  <Facebook className="w-4 h-4" />
                </a>
              )}
              {socialLinks.instagram && (
                <a
                  href={socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#dc2626] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                  aria-label="Instagram"
                >
                  <Instagram className="w-4 h-4" />
                </a>
              )}
              {socialLinks.youtube && (
                <a
                  href={socialLinks.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full bg-slate-900 hover:bg-[#dc2626] text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                  aria-label="YouTube"
                >
                  <Youtube className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-3 space-y-3 sm:space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Procurement & Services
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400 font-medium">
              <li>
                <Link href={toHref("/empanelment")} className="hover:text-white transition-colors">
                  Home (पोर्टल होम)
                </Link>
              </li>
              <li>
                <Link href={toHref("/empanelment/apply")} className="hover:text-white transition-colors">
                  Vendor Registration (नया पंजीकरण)
                </Link>
              </li>
              <li>
                <Link href={toHref("/empanelment/portal/tenders")} className="hover:text-white transition-colors">
                  Vendor Tenders Portal (Login Required)
                </Link>
              </li>
              <li>
                <Link href={toHref("/empanelment/track")} className="hover:text-white transition-colors">
                  Track Application Status (आवेदन स्थिति)
                </Link>
              </li>
              {content.gatePassEnabled && (
                <li>
                  <Link href={toHref("/empanelment/gate-pass")} className="hover:text-white transition-colors">
                    Daily Site Gate Pass (साइट गेट पास)
                  </Link>
                </li>
              )}
              <li>
                <Link href={toHref("/empanelment/guidelines")} className="hover:text-white transition-colors">
                  Capacity Guidelines (पात्रता व क्लास)
                </Link>
              </li>
              <li>
                <Link href={toHref("/empanelment#faqs")} className="hover:text-white transition-colors">
                  Vendor FAQs (प्रश्न व उत्तर)
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Sourcing Categories (CMS-driven) */}
          <div className="lg:col-span-2 space-y-3 sm:space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Core Categories
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-400 font-medium">
              {footerCategories.map((cat) => (
                <li key={cat.id || cat.title}>
                  <Link
                    href={toHref(cat.linkUrl || "/empanelment/apply")}
                    className="hover:text-white transition-colors"
                  >
                    {cat.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact Us */}
          <div className="lg:col-span-3 space-y-3 sm:space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Procurement Desk
            </h4>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-400">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#dc2626] flex-shrink-0 mt-0.5" />
                <span>{content.address || "Hindustan Projects, Bhilwara, Rajasthan, India"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#dc2626] flex-shrink-0" />
                <a href={`tel:${phoneClean}`} className="hover:text-white transition-colors font-mono font-bold">
                  {content.phone || "+91 98765 43210"}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#dc2626] flex-shrink-0" />
                <a href={`mailto:${content.email}`} className="hover:text-white transition-colors font-mono">
                  {content.email || "procurement@hindustanprojects.in"}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#dc2626] flex-shrink-0" />
                <a
                  href="https://www.hindustanprojects.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors font-mono inline-flex items-center gap-1"
                >
                  <span>www.hindustanprojects.in</span>
                  <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href={toHref("/empanelment/apply")}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold px-4 py-3 rounded-lg transition-all shadow-sm group"
              >
                <span>Register as a Vendor</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-2.5 gap-y-1 text-center md:text-left">
            <span suppressHydrationWarning>
              © {new Date().getFullYear()} {content.portalName || "Hindustan Projects"}. All Rights Reserved.
            </span>
            <span className="text-slate-700 hidden sm:inline">|</span>
            <span>
              Designed &amp; Developed by{" "}
              <a
                href="https://www.snaptech.digital/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-white font-semibold hover:underline underline-offset-4 transition-colors"
              >
                SnapTech.Digital
              </a>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2 text-[11px]">
            <a
              href="https://www.hindustanprojects.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-300 transition-colors"
            >
              Official Website
            </a>
            <a
              href="https://www.hindustanprojects.in/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-400 transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="https://www.hindustanprojects.in/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-400 transition-colors"
            >
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
