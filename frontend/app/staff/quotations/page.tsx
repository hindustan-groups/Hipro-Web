import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { getStaffSessionUser } from "@/lib/staffAuth";
import CrmQuotationsBoard from "@/components/work/CrmQuotationsBoard";

function parsePermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default async function StaffQuotationsPage() {
  const user = await getStaffSessionUser();
  const perms = parsePermissions(user?.permissions);
  const allowed = ["crm", "leads", "quotes", "contacts", "marketing-ops", "work-manage"].some((k) =>
    perms.includes(k)
  );

  if (!allowed) {
    return (
      <div className="max-w-xl mx-auto mt-10 rounded-3xl bg-white border border-amber-200 p-8 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-black text-slate-900">Quotations Access Restricted</h1>
        <p className="text-xs text-slate-600">Only authorized CRM / Sales staff can access Quotations &amp; Clients.</p>
        <Link href="/staff" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">
          <ArrowLeft className="w-3.5 h-3.5" /> <span>Back to My Dashboard</span>
        </Link>
      </div>
    );
  }

  return (
    <Suspense fallback={null}>
      <CrmQuotationsBoard portalMode="staff" />
    </Suspense>
  );
}
