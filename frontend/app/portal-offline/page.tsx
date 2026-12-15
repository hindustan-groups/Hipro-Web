import { ShieldAlert, Wrench, Mail, Phone } from "lucide-react";

export const dynamic = "force-dynamic";

interface PublicHqStatus {
  holdingName?: string;
  centralEmail?: string;
  supportPhone?: string;
  maintenanceMode?: {
    maintenanceNotice?: string;
  };
  portalControls?: {
    hipro?: { webEnabled: boolean; notice?: string };
    hbs?: { webEnabled: boolean; notice?: string };
    vendor?: { webEnabled: boolean; notice?: string };
  };
}

const PORTAL_META: Record<string, { title: string; subtitle: string; badge: string; accent: string }> = {
  vendor: {
    title: "Vendor & Contractor Empanelment Portal",
    subtitle: "Procurement, KYC & Partner Portal Temporarily Paused",
    badge: "Vendor Hub Offline",
    accent: "bg-amber-50 text-amber-800 border-amber-200",
  },
  hbs: {
    title: "Hind Building Solutions (HBS)",
    subtitle: "Waterproofing & Building Care Portal Temporarily Offline",
    badge: "HBS Portal Offline",
    accent: "bg-orange-50 text-orange-800 border-orange-200",
  },
  hipro: {
    title: "Hindustan Projects (HiPRO)",
    subtitle: "Corporate Portal Temporarily Under Scheduled Maintenance",
    badge: "Maintenance Mode",
    accent: "bg-blue-50 text-blue-800 border-blue-200",
  },
};

async function fetchPublicStatus(): Promise<PublicHqStatus | null> {
  try {
    const rawBackendUrl =
      process.env.BACKEND_API_URL ||
      (process.env.NODE_ENV === "production"
        ? "https://hipro-backend-749v.onrender.com"
        : "http://localhost:5000");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${rawBackendUrl}/api/settings/hq/public`, {
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export default async function PortalOfflinePage({
  searchParams,
}: {
  searchParams: Promise<{ portal?: string }>;
}) {
  const params = await searchParams;
  const portalKey = params?.portal === "vendor" || params?.portal === "hbs" ? params.portal : "hipro";
  const meta = PORTAL_META[portalKey];
  const status = await fetchPublicStatus();

  const notice =
    status?.portalControls?.[portalKey]?.notice ||
    status?.maintenanceMode?.maintenanceNotice ||
    "This portal is currently offline for scheduled maintenance by Master Headquarters. Normal operations will resume shortly.";

  const supportEmail = status?.centralEmail || "info@hindustanprojects.in";
  const supportPhone = status?.supportPhone || "+91 94141 12345";
  const holdingName = status?.holdingName || "Hindustan Projects Group";

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200/90 shadow-xl p-5 sm:p-8 md:p-10 text-center space-y-5 sm:space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto shadow-md">
          {portalKey === "vendor" ? (
            <ShieldAlert className="w-8 h-8 text-amber-400" />
          ) : (
            <Wrench className="w-8 h-8 text-blue-400" />
          )}
        </div>

        <div className="space-y-2">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border font-mono ${meta.accent}`}
          >
            {meta.badge}
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">{meta.title}</h1>
          <p className="text-sm font-semibold text-slate-600">{meta.subtitle}</p>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-sm text-slate-700 leading-relaxed">
          {notice}
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-500">
          <p className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
            {holdingName} · Support Desk
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              href={`mailto:${supportEmail}`}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold break-all"
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{supportEmail}</span>
            </a>
            <a
              href={`tel:${supportPhone.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-semibold"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{supportPhone}</span>
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
