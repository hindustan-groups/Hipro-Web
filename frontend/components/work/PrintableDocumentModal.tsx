"use client";

import { Printer, X } from "lucide-react";

interface LineItem {
  title: string;
  qty: number;
  unit?: string;
  rate: number;
  gstPercent?: number;
  amount: number;
}

interface PrintableDocumentProps {
  docType: "QUOTATION" | "TAX INVOICE" | "PROFORMA INVOICE" | "DELIVERY CHALLAN" | "PURCHASE ORDER" | "PAYSLIP";
  docNumber: string;
  date: string;
  validUntil?: string | null;
  revisionNo?: number;
  ventureName: string;
  partyTitle: string;
  partyName: string;
  partyCompany?: string;
  partyPhone?: string;
  partyEmail?: string;
  partyGstin?: string;
  placeOfSupplyState?: string;
  subject?: string;
  items?: LineItem[];
  subtotal?: number;
  discountAmount?: number;
  cgstTotal?: number;
  sgstTotal?: number;
  igstTotal?: number;
  gstTotal?: number;
  grandTotal: number;
  paidAmount?: number;
  extraRows?: Array<{ label: string; value: string; highlight?: "green" | "red" }>;
  terms?: string;
  onClose: () => void;
}

function numberToIndianWords(num: number): string {
  const n = Math.round(Math.max(0, num));
  if (n === 0) return "Zero Rupees Only";
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const twoDigits = (x: number) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? " " + a[x % 10] : ""}`);
  const threeDigits = (x: number) => (x >= 100 ? `${a[Math.floor(x / 100)]} Hundred${x % 100 ? " " + twoDigits(x % 100) : ""}` : twoDigits(x));

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  return `${parts.join(" ")} Rupees Only`;
}

export default function PrintableDocumentModal(props: PrintableDocumentProps) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="print-sheet bg-white rounded-t-3xl sm:rounded-3xl max-w-3xl w-full max-h-[92dvh] overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-8 space-y-5 sm:space-y-6 text-xs shadow-2xl border border-slate-200">
        {/* Mobile Action Toolbar */}
        <div className="no-print flex items-center justify-end gap-2 sm:hidden pb-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" /> Print / Save PDF
          </button>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close document preview"
            className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Top Letterhead */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-indigo-600 break-words">
              HINDUSTAN PROJECTS GROUP · {props.ventureName}
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{props.docType}</h2>
            <p className="text-[11px] text-slate-600 mt-0.5">Head Office: Bhilwara, Rajasthan · www.hindustanprojects.in</p>
          </div>
          <div className="sm:text-right space-y-1 shrink-0">
            <div className="no-print hidden sm:flex justify-end gap-2 mb-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" /> Print / Save PDF
              </button>
              <button type="button" onClick={props.onClose} aria-label="Close" className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-mono font-black text-slate-900">
              {props.docNumber}
              {props.revisionNo && props.revisionNo > 1 ? ` · Rev ${props.revisionNo}` : ""}
            </p>
            <p className="font-mono text-slate-500">Date: {new Date(props.date).toLocaleDateString("en-IN")}</p>
            {props.validUntil && (
              <p className="font-mono text-slate-500">Valid Until: {new Date(props.validUntil).toLocaleDateString("en-IN")}</p>
            )}
          </div>
        </div>

        {/* Party Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 bg-slate-50 rounded-2xl p-3.5 sm:p-4 border border-slate-200">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase text-slate-400">{props.partyTitle}</p>
            <p className="font-black text-sm text-slate-900 mt-0.5 break-words">{props.partyName}</p>
            {props.partyCompany && <p className="font-semibold text-slate-700 break-words">{props.partyCompany}</p>}
            <p className="text-slate-600 break-all">{[props.partyPhone, props.partyEmail].filter(Boolean).join(" · ")}</p>
            {props.partyGstin && <p className="font-mono text-[11px] text-slate-700 mt-0.5 break-all">GSTIN: {props.partyGstin}</p>}
            {props.placeOfSupplyState && <p className="text-[11px] text-slate-600 mt-0.5">Place of Supply: {props.placeOfSupplyState}</p>}
          </div>
          {props.subject && (
            <div className="sm:text-right min-w-0">
              <p className="text-[10px] font-bold uppercase text-slate-400">Subject / Reference</p>
              <p className="font-bold text-slate-900 mt-0.5 break-words">{props.subject}</p>
            </div>
          )}
        </div>

        {/* Line Items: Mobile Cards + Desktop Table */}
        {props.items && props.items.length > 0 && (
          <>
            <div className="sm:hidden border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {props.items.map((it, idx) => (
                <div key={idx} className="p-3 space-y-1 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 min-w-0 flex-1">
                      <span className="font-mono text-slate-400 mr-1.5">#{idx + 1}</span>
                      {it.title}
                    </p>
                    <p className="font-black text-slate-900 shrink-0 font-mono">
                      ₹{Number(it.amount).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {it.qty} {it.unit || "nos"} × ₹{Number(it.rate).toLocaleString("en-IN")} · GST {it.gstPercent || 0}%
                  </p>
                </div>
              ))}
            </div>
            <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr className="bg-slate-900 text-white font-mono text-[10px] uppercase">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5">Qty</th>
                    <th className="p-2.5">Rate</th>
                    <th className="p-2.5">GST</th>
                    <th className="p-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {props.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5">{idx + 1}</td>
                      <td className="p-2.5 font-semibold text-slate-900">{it.title}</td>
                      <td className="p-2.5">{it.qty} {it.unit || ""}</td>
                      <td className="p-2.5">₹{Number(it.rate).toLocaleString("en-IN")}</td>
                      <td className="p-2.5">{it.gstPercent || 0}%</td>
                      <td className="p-2.5 text-right font-bold">₹{Number(it.amount).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Extra Key-Value Rows (for Payslip / Summary) */}
        {props.extraRows && props.extraRows.length > 0 && (
          <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {props.extraRows.map((row, idx) => (
              <div key={idx} className="px-3 sm:px-4 py-2.5 flex items-center justify-between gap-3 font-mono">
                <span className="text-slate-600 min-w-0 break-words">{row.label}</span>
                <strong className={`shrink-0 text-right ${row.highlight === "green" ? "text-emerald-700" : row.highlight === "red" ? "text-red-600" : "text-slate-900"}`}>
                  {row.value}
                </strong>
              </div>
            ))}
          </div>
        )}

        {/* Totals & Amount in Words */}
        <div className="flex flex-col sm:flex-row justify-between gap-4 border-t border-slate-200 pt-4">
          <div className="max-w-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Amount in Words</p>
            <p className="font-bold text-slate-800 mt-0.5">{numberToIndianWords(props.grandTotal)}</p>
          </div>
          <div className="w-full sm:w-64 space-y-1 text-left sm:text-right font-mono">
            {props.subtotal !== undefined && <p>Subtotal: <strong>₹{Number(props.subtotal).toLocaleString("en-IN")}</strong></p>}
            {props.discountAmount !== undefined && Number(props.discountAmount) > 0 && (
              <p className="text-amber-700">Discount: <strong>-₹{Number(props.discountAmount).toLocaleString("en-IN")}</strong></p>
            )}
            {(props.igstTotal ?? 0) > 0 ? (
              <p>IGST: <strong>₹{Number(props.igstTotal).toLocaleString("en-IN")}</strong></p>
            ) : (props.cgstTotal ?? 0) > 0 || (props.sgstTotal ?? 0) > 0 ? (
              <>
                <p>CGST: <strong>₹{Number(props.cgstTotal || 0).toLocaleString("en-IN")}</strong></p>
                <p>SGST: <strong>₹{Number(props.sgstTotal || 0).toLocaleString("en-IN")}</strong></p>
              </>
            ) : (
              props.gstTotal !== undefined && <p>GST Total: <strong>₹{Number(props.gstTotal).toLocaleString("en-IN")}</strong></p>
            )}
            <p className="text-base font-black text-indigo-700 border-t border-slate-200 pt-1">
              Grand Total: ₹{Number(props.grandTotal).toLocaleString("en-IN")}
            </p>
            {props.paidAmount !== undefined && (
              <>
                <p className="text-emerald-700">Paid: ₹{Number(props.paidAmount).toLocaleString("en-IN")}</p>
                <p className="text-red-600">Balance Due: ₹{Math.max(0, props.grandTotal - props.paidAmount).toLocaleString("en-IN")}</p>
              </>
            )}
          </div>
        </div>

        {/* Terms & Signature */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-[11px] text-slate-600">
          <div>
            {props.terms && (
              <>
                <p className="font-bold text-slate-800 mb-1">Terms &amp; Conditions:</p>
                <p>{props.terms}</p>
              </>
            )}
          </div>
          <div className="sm:text-right flex flex-col justify-end">
            <p className="font-black text-slate-900 pt-4 sm:pt-8">Authorized Signatory</p>
            <p className="text-[10px] text-slate-400">Hindustan Projects Group ({props.ventureName})</p>
          </div>
        </div>
      </div>
    </div>
  );
}
