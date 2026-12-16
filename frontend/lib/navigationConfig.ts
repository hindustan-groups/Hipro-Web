export interface MegaMenuSubLink {
  href: string;
  label: string;
}

export interface MegaMenuCategory {
  title: string;
  description?: string;
  links: MegaMenuSubLink[];
}

export interface NavLinkItem {
  href: string;
  label: string;
  isMegaMenu?: boolean;
  isExternal?: boolean;
  visible?: boolean;
  megaMenuImage?: string;
  megaMenuTitle?: string;
  megaMenuSubtitle?: string;
  megaMenuLink?: string;
  megaMenuCategories?: MegaMenuCategory[];
  subLinks?: MegaMenuSubLink[];
}

export const VENDOR_PANEL_DEFAULT_URL = "https://vendor.hindustanprojects.in/";
export const LEGACY_VENDOR_PANEL_URLS = [
  "https://empanelment.hindustanprojects.in",
  "https://empanelment.hindustanprojects.in/",
];

export const DEFAULT_NAV_LINKS: NavLinkItem[] = [
  { href: "/", label: "Home", isMegaMenu: false, isExternal: false, visible: true },
  { href: "/about", label: "About Us", isMegaMenu: false, isExternal: false, visible: true },
  {
    href: "/services",
    label: "Services",
    isMegaMenu: true,
    isExternal: false,
    visible: true,
    megaMenuImage:
      "https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=800&q=75&auto=format",
    megaMenuTitle: "Turnkey Construction & Engineering",
    megaMenuSubtitle:
      "Delivering visionary architectural blueprints, BIM modeling, and master infrastructure execution across India.",
    megaMenuLink: "/services",
    megaMenuCategories: [],
  },
  { href: "/projects", label: "Projects", isMegaMenu: false, isExternal: false, visible: true },
  {
    href: VENDOR_PANEL_DEFAULT_URL,
    label: "Vendor Panel",
    isMegaMenu: false,
    isExternal: true,
    visible: true,
  },
  { href: "/blogs", label: "Blog", isMegaMenu: false, isExternal: false, visible: true },
  { href: "/careers", label: "Careers", isMegaMenu: false, isExternal: false, visible: true },
];

export function sanitizeNavHref(rawHref: unknown): string {
  if (typeof rawHref !== "string") return "/";
  const trimmed = rawHref.trim();
  if (!trimmed) return "/";
  // Block dangerous schemes (javascript:, data:, vbscript:)
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return "/";
  return trimmed;
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href.trim());
}

function isLegacyVendorUrl(href: string): boolean {
  const normalized = href.trim().replace(/\/+$/, "").toLowerCase();
  return normalized === "https://empanelment.hindustanprojects.in";
}

function cloneDefaultNavLinks(): NavLinkItem[] {
  return JSON.parse(JSON.stringify(DEFAULT_NAV_LINKS));
}

function normalizeNavItem(raw: any): NavLinkItem {
  const href = sanitizeNavHref(raw?.href);
  const label = typeof raw?.label === "string" && raw.label.trim() ? raw.label : "Link";
  const hasExplicitExternal = typeof raw?.isExternal === "boolean";
  const isExternal = hasExplicitExternal ? raw.isExternal : isExternalHref(href);

  return {
    ...raw,
    href,
    label,
    isMegaMenu: Boolean(raw?.isMegaMenu),
    isExternal,
    visible: raw?.visible !== false,
  };
}

/**
 * Parses `settings.navigationConfig` and reconciles legacy configs.
 *
 * Legacy configs (saved before `visible` boolean was persisted per item) were
 * missing Vendor Panel & Blog (which Navbar.tsx previously force-injected with
 * the old empanelment URL) and contained /contact / /cost-estimator.
 * Once saved from the updated Navigation Menu Builder (`isManagedConfig`),
 * the DB array becomes 100% authoritative with zero hardcoded overrides.
 */
export function parseAndNormalizeNavConfig(rawConfigString?: string | null): NavLinkItem[] {
  if (!rawConfigString || typeof rawConfigString !== "string") {
    return cloneDefaultNavLinks();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawConfigString);
  } catch {
    return cloneDefaultNavLinks();
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return cloneDefaultNavLinks();
  }

  const validItems = parsed.filter((item) => item && typeof item === "object");
  if (validItems.length === 0) {
    return cloneDefaultNavLinks();
  }

  const isManagedConfig = validItems.some(
    (item: any) => typeof item.visible === "boolean"
  );

  if (isManagedConfig) {
    return validItems.map(normalizeNavItem);
  }

  // Legacy DB array migration (non-destructive conversion to full editable list)
  let legacyItems = validItems
    .filter((item: any) => {
      const href = String(item.href || "").trim();
      const label = String(item.label || "").trim();
      return href !== "/contact" && href !== "/cost-estimator" && label !== "Cost Estimator";
    })
    .map((item: any) => {
      const href = sanitizeNavHref(item.href);
      const label = typeof item.label === "string" ? item.label : "Link";
      const isVendorLabel = /vendor/i.test(label);
      const migratedHref =
        isLegacyVendorUrl(href) || (isVendorLabel && (!href || href === "/"))
          ? VENDOR_PANEL_DEFAULT_URL
          : href;
      const isExternal =
        typeof item.isExternal === "boolean"
          ? item.isExternal
          : isExternalHref(migratedHref);

      return normalizeNavItem({
        ...item,
        href: migratedHref,
        isExternal,
        visible: true,
      });
    });

  // Inject Vendor Panel with updated URL if legacy config didn't include it
  const hasVendorLink = legacyItems.some(
    (l) =>
      /vendor/i.test(l.label) ||
      l.href === VENDOR_PANEL_DEFAULT_URL ||
      isLegacyVendorUrl(l.href)
  );
  if (!hasVendorLink) {
    const insertIdx = legacyItems.findIndex(
      (l) => l.href === "/blogs" || l.href === "/careers"
    );
    const vendorItem: NavLinkItem = {
      href: VENDOR_PANEL_DEFAULT_URL,
      label: "Vendor Panel",
      isMegaMenu: false,
      isExternal: true,
      visible: true,
    };
    if (insertIdx !== -1) {
      legacyItems.splice(insertIdx, 0, vendorItem);
    } else {
      legacyItems.push(vendorItem);
    }
  }

  // Inject Blog link if legacy config didn't include it
  const hasBlogLink = legacyItems.some((l) => l.href === "/blogs");
  if (!hasBlogLink) {
    const insertIdx = legacyItems.findIndex((l) => l.href === "/careers");
    const blogItem: NavLinkItem = {
      href: "/blogs",
      label: "Blog",
      isMegaMenu: false,
      isExternal: false,
      visible: true,
    };
    if (insertIdx !== -1) {
      legacyItems.splice(insertIdx, 0, blogItem);
    } else {
      legacyItems.push(blogItem);
    }
  }

  return legacyItems;
}

export function serializeNavConfigForSave(items: NavLinkItem[]): string {
  const cleaned = items.map((item) => {
    const href = sanitizeNavHref(item.href);
    const label = (item.label || "").trim() || "Link";
    return {
      ...item,
      label,
      href,
      isMegaMenu: Boolean(item.isMegaMenu),
      isExternal:
        typeof item.isExternal === "boolean" ? item.isExternal : isExternalHref(href),
      visible: item.visible !== false,
    };
  });
  return JSON.stringify(cleaned);
}
