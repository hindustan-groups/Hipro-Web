"use client";

import React, { useEffect, useState } from "react";
import {
  LifeBuoy,
  MessageCircle,
  Phone,
  Send,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { getPortalCache, setPortalCache, useVendorPortal, vendorFetch } from "../context";
import { DEFAULT_EMPANELMENT_CONTENT } from "@/lib/empanelmentContent";

function formatWhatsappDigits(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
}

interface SupportTicket {
  id: string;
  ticketNo: string;
  subject: string;
  category: string;
  priority: string;
  message: string;
  status: string;
  adminReply?: string | null;
  createdAt: string;
}

export default function VendorSupportPage() {
  const { vendor, t } = useVendorPortal();
  const [tickets, setTickets] = useState<SupportTicket[]>(() => getPortalCache<SupportTicket[]>("tickets") || []);
  const [loading, setLoading] = useState(() => !getPortalCache("tickets"));

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Document Query");
  const [priority, setPriority] = useState("NORMAL");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successTicketNo, setSuccessTicketNo] = useState("");
  const [supportPhone, setSupportPhone] = useState(DEFAULT_EMPANELMENT_CONTENT.phone);
  const [supportWhatsapp, setSupportWhatsapp] = useState(DEFAULT_EMPANELMENT_CONTENT.supportWhatsapp);

  const loadTickets = async () => {
    if (!getPortalCache("tickets")) setLoading(true);
    try {
      const res = await vendorFetch("/api/vendor/portal/tickets", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.tickets)) {
          setTickets(json.tickets);
          setPortalCache("tickets", json.tickets);
        }
      }
    } catch (_e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
    fetch("/api/empanelment/content", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.content) {
          if (json.content.phone) setSupportPhone(json.content.phone);
          if (json.content.supportWhatsapp || json.content.phone) {
            setSupportWhatsapp(json.content.supportWhatsapp || json.content.phone);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setError(t("Please enter subject and message.", "कृपया विषय और संदेश लिखें।"));
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccessTicketNo("");
    try {
      const res = await vendorFetch("/api/vendor/portal/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim(),
          category,
          priority,
          message: message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || t("Failed to submit ticket", "टिकट सबमिट नहीं हो सका"));
      }
      setSuccessTicketNo(json.ticketNo || "HP-TCK");
      setSubject("");
      setMessage("");
      await loadTickets();
    } catch (err: any) {
      setError(err.message || t("Network error. Please try again.", "नेटवर्क समस्या। कृपया पुनः प्रयास करें।"));
    } finally {
      setSubmitting(false);
    }
  };

  const app = vendor?.application;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-[#dc2626] flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-950 tracking-tight">
                {t("Help & Support Desk", "सहायता एवं सपोर्ट डेस्क")}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {t(
                  "Get help with KYC documents, approval status, tenders, or profile updates.",
                  "KYC दस्तावेज़, अप्रूवल स्टेटस, टेंडर या प्रोफ़ाइल से जुड़ी किसी भी मदद के लिए संपर्क करें।"
                )}
              </p>
            </div>
          </div>

          {app?.trackingId && (
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold text-slate-700 self-start sm:self-center">
              ID: {app.trackingId}
            </div>
          )}
        </div>

        {/* Quick Contact Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
          <a
            href={`https://wa.me/${formatWhatsappDigits(supportWhatsapp)}?text=${encodeURIComponent(
              `Hello HiPRO Procurement Desk, I need help with my Vendor Account (${app?.trackingId || ""}).`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between p-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-950">
                  {t("WhatsApp Support", "व्हाट्सएप सपोर्ट")}
                </p>
                <p className="text-[11px] text-emerald-800">
                  {t("Chat directly with procurement team", "प्रोक्योरमेंट टीम से सीधे चैट करें")}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-700 shrink-0">
              {t("Chat →", "चैट →")}
            </span>
          </a>

          <a
            href={`tel:${supportPhone.replace(/\s+/g, "")}`}
            className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Phone className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-950">
                  {t("Call Procurement Helpline", "हेल्पलाइन पर कॉल करें")}
                </p>
                <p className="text-[11px] text-slate-500">
                  {t("Mon–Sat • 9:30 AM – 6:30 PM", "सोम–शनि • सुबह 9:30 – शाम 6:30")}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[#dc2626] shrink-0">
              {supportPhone}
            </span>
          </a>
        </div>
      </div>

      {/* Main Grid: Raise Ticket + Ticket History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Raise Ticket Form */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs h-fit">
          <h2 className="text-sm sm:text-base font-black text-slate-950">
            {t("Raise a Support Ticket", "सपोर्ट टिकट दर्ज करें")}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {t(
              "Your vendor ID is automatically linked. Our team responds within 24 working hours.",
              "आपकी वेंडर ID अपने-आप जुड़ जाएगी। हमारी टीम 24 कार्य घंटों में जवाब देगी।"
            )}
          </p>

          {successTicketNo && (
            <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {t("Ticket submitted successfully!", "टिकट सफलतापूर्वक सबमिट हो गया!")}
                </p>
                <p className="font-mono text-[11px] mt-0.5">
                  {t("Ticket No:", "टिकट नंबर:")} <strong>{successTicketNo}</strong>
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Category", "श्रेणी")}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              >
                <option value="Document Query">{t("Document / KYC Query", "दस्तावेज़ / KYC सहायता")}</option>
                <option value="Approval Status">{t("Approval Status", "अप्रूवल स्टेटस")}</option>
                <option value="Tender / Bid Help">{t("Tender / Bid Help", "टेंडर / बोली सहायता")}</option>
                <option value="Profile Update">{t("Profile Update", "प्रोफ़ाइल अपडेट")}</option>
                <option value="General Support">{t("General Support", "सामान्य सहायता")}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Priority", "प्राथमिकता")}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
              >
                <option value="LOW">{t("Low", "कम")}</option>
                <option value="NORMAL">{t("Normal", "सामान्य")}</option>
                <option value="HIGH">{t("High", "अधिक")}</option>
                <option value="URGENT">{t("Urgent", "तत्काल")}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Subject", "विषय")} *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t("e.g., Need help with PAN / Aadhaar verification", "जैसे: PAN / आधार वेरिफिकेशन में मदद चाहिए")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t("Message", "संदेश")} *
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t("Describe your question or issue in detail...", "अपनी समस्या या सवाल विस्तार से लिखें...")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626]"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-xs"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{submitting ? t("Submitting...", "सबमिट हो रहा है...") : t("Submit Ticket", "टिकट सबमिट करें")}</span>
            </button>
          </form>
        </div>

        {/* Ticket History */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-950">
                {t("My Support Tickets", "मेरे सपोर्ट टिकट")}
              </h2>
              <p className="text-xs text-slate-500">
                {t("Track replies from the HiPRO team", "HiPRO टीम के जवाब यहाँ देखें")}
              </p>
            </div>
            <button
              type="button"
              onClick={loadTickets}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              title={t("Refresh", "रिफ्रेश")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-[#dc2626]" />
              <span className="text-xs font-medium">{t("Loading tickets...", "टिकट लोड हो रहे हैं...")}</span>
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {t("No support tickets yet", "अभी कोई सपोर्ट टिकट नहीं है")}
              </p>
              <p className="text-xs text-slate-500">
                {t("If you need any help, submit a ticket using the form.", "अगर आपको कोई मदद चाहिए, तो फॉर्म से टिकट दर्ज करें।")}
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-[10px] font-bold">
                        {ticket.ticketNo}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {ticket.category}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        ticket.status === "RESOLVED" || ticket.status === "CLOSED"
                          ? "bg-emerald-100 text-emerald-800"
                          : ticket.status === "IN_PROGRESS"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {ticket.status.replace("_", " ")}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-950">{ticket.subject}</h3>
                    <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{ticket.message}</p>
                  </div>

                  {ticket.adminReply && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xs text-emerald-950">
                      <p className="font-bold text-[11px] text-emerald-800 uppercase tracking-wider mb-0.5">
                        {t("HiPRO Team Reply", "HiPRO टीम का जवाब")}
                      </p>
                      <p className="whitespace-pre-line">{ticket.adminReply}</p>
                    </div>
                  )}

                  <p className="text-[10px] text-slate-400">
                    {new Date(ticket.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
