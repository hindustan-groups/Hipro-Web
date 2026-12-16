import type { Metadata } from "next";
import Script from "next/script";
import { Montserrat, Playfair_Display, JetBrains_Mono } from "next/font/google";
import AnalyticsLinkTracker from "@/components/AnalyticsLinkTracker";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: true,
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Georgia", "serif"],
  adjustFontFallback: true,
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "monospace"],
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hindustanprojects.in"),
  title: {
    default: "Hindustan Projects (HiPRO) | Engineering, Construction & Infrastructure",
    template: "%s | Hindustan Projects (HiPRO)",
  },
  description: "Hindustan Projects (HiPRO) is an engineering, turnkey construction, and infrastructure firm based in Bhilwara, Rajasthan, delivering residential, commercial, and industrial developments.",
  keywords: [
    "Hindustan Projects",
    "HiPRO",
    "Construction Company Bhilwara",
    "Civil Contractor Bhilwara",
    "Building Contractor Bhilwara",
    "Turnkey Construction Bhilwara",
    "Industrial Construction Bhilwara",
    "Civil Engineering Rajasthan",
    "Turnkey Construction",
    "Architectural Planning",
    "Infrastructure Development",
  ],
  alternates: {
    canonical: "/",
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HiPRO HQ",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://www.hindustanprojects.in",
    siteName: "Hindustan Projects (HiPRO)",
    title: "Hindustan Projects (HiPRO) | Engineering, Construction & Infrastructure",
    description: "Engineering, turnkey construction, and infrastructure firm based in Bhilwara, Rajasthan. Delivering quality-first civil execution since 2019.",
    images: [
      {
        url: "/og-banner.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Hindustan Projects (HiPRO) — Engineering · Construction · Infrastructure",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hindustan Projects (HiPRO) | Engineering, Construction & Infrastructure",
    description: "Engineering, turnkey construction, and infrastructure firm based in Bhilwara, Rajasthan.",
    images: ["/og-banner.jpg"],
  },
  icons: {
    icon: "/logo.jpg",
    apple: "/logo.jpg",
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  },
  other: {
    "geo.region": "IN-RJ",
    "geo.placename": "Bhilwara",
    "geo.position": "25.3510922;74.6330429",
    "ICBM": "25.3510922, 74.6330429",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  return (
    <html lang="en-IN" className={`${montserrat.variable} ${playfair.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(){
                if (typeof window === 'undefined') return;
                window.__hiproDeferredInstallPrompt = window.__hiproDeferredInstallPrompt || null;
                window.addEventListener('beforeinstallprompt', function(e) {
                  e.preventDefault();
                  window.__hiproDeferredInstallPrompt = e;
                  window.dispatchEvent(new Event('hipro-pwa-prompt-ready'));
                });
                window.addEventListener('appinstalled', function() {
                  window.__hiproDeferredInstallPrompt = null;
                  window.dispatchEvent(new Event('hipro-pwa-installed'));
                });
              })();
            `,
          }}
        />
      </head>
      <body className="font-sans overflow-x-clip" suppressHydrationWarning>
        {gaId ? (
          <>
            <Script
              strategy="lazyOnload"
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            />
            <Script
              id="google-analytics-init"
              strategy="lazyOnload"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${gaId}', {
                    page_path: window.location.pathname,
                  });
                `,
              }}
            />
          </>
        ) : null}
        <AnalyticsLinkTracker />
        {children}
      </body>
    </html>
  );
}
