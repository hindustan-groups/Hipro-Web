import type { Metadata } from "next";
import EmpanelmentShell from "@/components/empanelment/EmpanelmentShell";

export const metadata: Metadata = {
  title: "Vendor & Contractor Empanelment Portal | Hindustan Projects",
  manifest: "/vendor-manifest.json",
  icons: {
    icon: [
      { url: "/vendor-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/vendor-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/vendor-icon-192.png",
    shortcut: "/vendor-icon-192.png",
  },
  description:
    "Official vendor registration, KYC onboarding, capacity tiering, active construction tenders radar, and daily 24-hour site gate pass generator for Hindustan Projects.",
  keywords: [
    "vendor empanelment",
    "contractor registration jaipur",
    "hindustan projects vendors",
    "construction tenders rajasthan",
    "site gate pass generator",
    "pvc contractor smart card",
  ],
};

export default function EmpanelmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <EmpanelmentShell>{children}</EmpanelmentShell>;
}
