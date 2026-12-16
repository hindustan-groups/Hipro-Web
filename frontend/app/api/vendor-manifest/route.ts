import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const host = (
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    req.nextUrl.hostname ||
    ""
  )
    .split(":")[0]
    .toLowerCase();

  const isVendorSubdomain =
    host === "vendor.hindustanprojects.in" ||
    host === "empanelment.hindustanprojects.in" ||
    host === "vender.hindustanprojects.in";

  const manifest = {
    id: isVendorSubdomain ? "/portal" : "/empanelment/portal",
    name: "HiPRO Vendor Portal",
    short_name: "HiPRO Vendor",
    description:
      "Hindustan Projects Vendor & Contractor Portal — Tenders, Documents, and Onboarding",
    start_url: isVendorSubdomain ? "/portal" : "/empanelment/portal",
    scope: isVendorSubdomain ? "/" : "/empanelment",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#dc2626",
    icons: [
      {
        src: "/vendor-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/vendor-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/vendor-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/vendor-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
