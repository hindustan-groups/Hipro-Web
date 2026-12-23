export interface OfficeBranchGeo {
  id: string;
  name: string;
  city: string;
  area?: string;
  ventureCode?: string;
  fullAddress?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  enabled: boolean;
}

export interface SavedWorkSiteGeo {
  id: string;
  name: string;
  clientName?: string;
  city: string;
  area?: string;
  fullAddress?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  enabled: boolean;
}

export interface NearbyPlaceItem {
  name: string;
  category?: string;
  distanceMeters?: number;
  address?: string;
}

export interface BranchGeofenceMatch {
  id: string;
  name: string;
  city: string;
  area?: string;
  fullAddress?: string;
  clientName?: string;
  distanceMeters: number;
  radiusMeters: number;
  insideGeofence: boolean;
}

export interface ReverseGeocodeResult {
  placeName: string;
  address: string;
  city: string;
  state: string;
  country: string;
  source:
    | "OFFICE_GEOFENCE"
    | "WORK_SITE_GEOFENCE"
    | "GOOGLE_MAPS"
    | "OSM_OVERPASS"
    | "OSM_NOMINATIM"
    | "PHOTON"
    | "BIGDATACLOUD"
    | "COORDINATES";
  matchedBranch: BranchGeofenceMatch | null;
  matchedSite: BranchGeofenceMatch | null;
  nearestBranch: BranchGeofenceMatch | null;
  assignedBranchDistanceMeters: number | null;
  nearbyPlaces: NearbyPlaceItem[];
  googleMapsEnabled: boolean;
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function parseValidCoord(
  val: unknown,
  min: number,
  max: number
): number | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  return Number(n.toFixed(7));
}

export function sanitizeRadiusMeters(val: unknown, fallback = 150): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(5000, Math.max(25, Math.round(n)));
}

export function findBranchGeofenceMatch(
  lat: number,
  lon: number,
  branches: Array<OfficeBranchGeo | SavedWorkSiteGeo>,
  assignedOfficeId?: string
): {
  matchedBranch: BranchGeofenceMatch | null;
  nearestBranch: BranchGeofenceMatch | null;
  assignedBranchDistanceMeters: number | null;
} {
  let nearestBranch: BranchGeofenceMatch | null = null;
  let matchedBranch: BranchGeofenceMatch | null = null;
  let assignedBranchDistanceMeters: number | null = null;

  for (const b of branches) {
    if (!b || b.enabled === false) continue;
    const bLat = parseValidCoord(b.latitude, -90, 90);
    const bLon = parseValidCoord(b.longitude, -180, 180);
    if (bLat === undefined || bLon === undefined) continue;
    if (Math.abs(bLat) < 0.001 && Math.abs(bLon) < 0.001) continue;

    const distanceMeters = haversineDistanceMeters(lat, lon, bLat, bLon);
    const radiusMeters = sanitizeRadiusMeters(b.radiusMeters, 150);
    const insideGeofence = distanceMeters <= radiusMeters;

    const candidate: BranchGeofenceMatch = {
      id: b.id,
      name: b.name,
      city: b.city,
      area: b.area,
      fullAddress: b.fullAddress,
      clientName: "clientName" in b ? b.clientName : undefined,
      distanceMeters,
      radiusMeters,
      insideGeofence,
    };

    if (assignedOfficeId && b.id === assignedOfficeId) {
      assignedBranchDistanceMeters = distanceMeters;
    }

    if (!nearestBranch || distanceMeters < nearestBranch.distanceMeters) {
      nearestBranch = candidate;
    }

    if (
      insideGeofence &&
      (!matchedBranch || distanceMeters < matchedBranch.distanceMeters)
    ) {
      matchedBranch = candidate;
    }
  }

  return { matchedBranch, nearestBranch, assignedBranchDistanceMeters };
}

export function findSiteGeofenceMatch(
  lat: number,
  lon: number,
  sites: SavedWorkSiteGeo[]
): {
  matchedSite: BranchGeofenceMatch | null;
  nearbySites: NearbyPlaceItem[];
} {
  const { matchedBranch } = findBranchGeofenceMatch(lat, lon, sites);
  const nearbySites: NearbyPlaceItem[] = [];
  for (const s of sites) {
    if (!s || s.enabled === false) continue;
    const sLat = parseValidCoord(s.latitude, -90, 90);
    const sLon = parseValidCoord(s.longitude, -180, 180);
    if (sLat === undefined || sLon === undefined) continue;
    const distanceMeters = haversineDistanceMeters(lat, lon, sLat, sLon);
    if (distanceMeters <= 500) {
      nearbySites.push({
        name: s.name,
        category: "Saved Work Site",
        distanceMeters,
        address: s.fullAddress || [s.area, s.city].filter(Boolean).join(", "),
      });
    }
  }
  return { matchedSite: matchedBranch, nearbySites };
}

function cleanIndianDisplayAddress(raw: string): string {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !/\b(Tehsil|Subdistrict|District|Division)\b/i.test(p) && p.toLowerCase() !== "india");
  const deduped: string[] = [];
  for (const part of parts) {
    if (!deduped.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      deduped.push(part);
    }
  }
  return deduped.join(", ");
}

function dedupeNearbyPlaces(items: NearbyPlaceItem[]): NearbyPlaceItem[] {
  const seen = new Set<string>();
  const sorted = [...items].sort(
    (a, b) => (a.distanceMeters ?? 9999) - (b.distanceMeters ?? 9999)
  );
  const out: NearbyPlaceItem[] = [];
  for (const item of sorted) {
    const clean = item.name.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, name: clean });
    if (out.length >= 6) break;
  }
  return out;
}

const GENERIC_GOOGLE_TYPES = new Set([
  "political",
  "locality",
  "sublocality",
  "sublocality_level_1",
  "sublocality_level_2",
  "administrative_area_level_1",
  "administrative_area_level_2",
  "administrative_area_level_3",
  "country",
  "postal_code",
  "route",
  "plus_code",
  "neighborhood",
]);

async function resolveWithGoogleMaps(
  lat: number,
  lon: number,
  apiKey: string
): Promise<Partial<ReverseGeocodeResult> | null> {
  try {
    const nearbyUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lon}&rankby=distance&key=${encodeURIComponent(
      apiKey
    )}`;
    const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${encodeURIComponent(
      apiKey
    )}`;

    const [nearbyRes, geoRes] = await Promise.all([
      fetch(nearbyUrl, { signal: AbortSignal.timeout(2600) }).catch(() => null),
      fetch(geocodeUrl, { signal: AbortSignal.timeout(2600) }).catch(() => null),
    ]);

    const nearbyJson: any = nearbyRes?.ok ? await nearbyRes.json().catch(() => null) : null;
    const geoJson: any = geoRes?.ok ? await geoRes.json().catch(() => null) : null;

    const nearbyPlaces: NearbyPlaceItem[] = [];
    if (Array.isArray(nearbyJson?.results)) {
      for (const r of nearbyJson.results) {
        if (!r?.name) continue;
        const types: string[] = Array.isArray(r.types) ? r.types : [];
        const isGenericOnly =
          types.length > 0 && types.every((t) => GENERIC_GOOGLE_TYPES.has(t));
        if (isGenericOnly) continue;

        const pLat = Number(r.geometry?.location?.lat);
        const pLon = Number(r.geometry?.location?.lng);
        const dist =
          Number.isFinite(pLat) && Number.isFinite(pLon)
            ? haversineDistanceMeters(lat, lon, pLat, pLon)
            : undefined;
        if (dist !== undefined && dist > 350) continue;

        nearbyPlaces.push({
          name: String(r.name),
          category: types.find((t) => !GENERIC_GOOGLE_TYPES.has(t))?.replace(/_/g, " "),
          distanceMeters: dist,
          address: typeof r.vicinity === "string" ? r.vicinity : undefined,
        });
      }
    }

    const deduped = dedupeNearbyPlaces(nearbyPlaces);

    let city = "";
    let state = "";
    let country = "India";
    let formattedAddress = "";
    let geoPlaceName = "";

    if (Array.isArray(geoJson?.results) && geoJson.results.length > 0) {
      const top = geoJson.results[0];
      formattedAddress = String(top.formatted_address || "");
      for (const comp of top.address_components || []) {
        const types: string[] = Array.isArray(comp.types) ? comp.types : [];
        if (!city && (types.includes("locality") || types.includes("administrative_area_level_2"))) {
          city = comp.long_name;
        }
        if (!state && types.includes("administrative_area_level_1")) {
          state = comp.long_name;
        }
        if (types.includes("country")) {
          country = comp.long_name;
        }
        if (
          !geoPlaceName &&
          (types.includes("establishment") ||
            types.includes("point_of_interest") ||
            types.includes("premise"))
        ) {
          geoPlaceName = comp.long_name;
        }
      }
    }

    const bestPlace =
      deduped.find((p) => (p.distanceMeters ?? 999) <= 180)?.name ||
      deduped[0]?.name ||
      geoPlaceName;

    if (!bestPlace && !formattedAddress) return null;

    const fullAddress = bestPlace
      ? formattedAddress &&
        !formattedAddress.toLowerCase().startsWith(bestPlace.toLowerCase())
        ? `${bestPlace} — ${formattedAddress}`
        : formattedAddress || bestPlace
      : formattedAddress;

    return {
      placeName: bestPlace || "",
      address: fullAddress,
      city,
      state,
      country,
      source: "GOOGLE_MAPS",
      nearbyPlaces: deduped,
    };
  } catch {
    return null;
  }
}

interface CachedExternalGeo {
  expiresAt: number;
  placeName: string;
  address: string;
  city: string;
  state: string;
  country: string;
  source: ReverseGeocodeResult["source"];
  nearbyPlaces: NearbyPlaceItem[];
}

const EXTERNAL_GEO_CACHE = new Map<string, CachedExternalGeo>();
const EXTERNAL_GEO_TTL_MS = 5 * 60 * 1000;
const EXTERNAL_GEO_MAX_ENTRIES = 500;

function getCachedExternalGeo(key: string): CachedExternalGeo | null {
  const hit = EXTERNAL_GEO_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    EXTERNAL_GEO_CACHE.delete(key);
    return null;
  }
  return hit;
}

function setCachedExternalGeo(key: string, entry: Omit<CachedExternalGeo, "expiresAt">): void {
  if (EXTERNAL_GEO_CACHE.size >= EXTERNAL_GEO_MAX_ENTRIES) {
    const oldestKey = EXTERNAL_GEO_CACHE.keys().next().value;
    if (oldestKey) EXTERNAL_GEO_CACHE.delete(oldestKey);
  }
  EXTERNAL_GEO_CACHE.set(key, {
    ...entry,
    expiresAt: Date.now() + EXTERNAL_GEO_TTL_MS,
  });
}

export async function resolveReverseGeocode(
  lat: number,
  lon: number,
  opts?: {
    branches?: OfficeBranchGeo[];
    workSites?: SavedWorkSiteGeo[];
    assignedOfficeId?: string;
  }
): Promise<ReverseGeocodeResult> {
  const googleKey = (process.env.GOOGLE_MAPS_API_KEY || "").trim();
  const googleMapsEnabled = googleKey.length > 10;

  const branches = opts?.branches || [];
  const workSites = opts?.workSites || [];
  const { matchedBranch, nearestBranch, assignedBranchDistanceMeters } =
    findBranchGeofenceMatch(lat, lon, branches, opts?.assignedOfficeId);

  // 1. Exact Office / Branch Geofence Match
  if (matchedBranch) {
    const branchDetail =
      matchedBranch.fullAddress ||
      [matchedBranch.area, matchedBranch.city].filter(Boolean).join(", ") ||
      matchedBranch.city;

    return {
      placeName: matchedBranch.name,
      address: branchDetail
        ? `${matchedBranch.name} — ${branchDetail}`
        : matchedBranch.name,
      city: matchedBranch.city || "",
      state: "",
      country: "India",
      source: "OFFICE_GEOFENCE",
      matchedBranch,
      matchedSite: null,
      nearestBranch,
      assignedBranchDistanceMeters,
      nearbyPlaces: [
        {
          name: matchedBranch.name,
          category: "Company Office (Verified)",
          distanceMeters: matchedBranch.distanceMeters,
          address: branchDetail,
        },
      ],
      googleMapsEnabled,
    };
  }

  // 2. Saved Project / Client Work Site Geofence Match
  const { matchedSite, nearbySites } = findSiteGeofenceMatch(lat, lon, workSites);
  if (matchedSite) {
    const siteDetail =
      matchedSite.fullAddress ||
      [matchedSite.area, matchedSite.city].filter(Boolean).join(", ") ||
      matchedSite.city;

    return {
      placeName: matchedSite.name,
      address: siteDetail
        ? `${matchedSite.name} — ${siteDetail}`
        : matchedSite.name,
      city: matchedSite.city || "",
      state: "",
      country: "India",
      source: "WORK_SITE_GEOFENCE",
      matchedBranch: null,
      matchedSite,
      nearestBranch,
      assignedBranchDistanceMeters,
      nearbyPlaces: dedupeNearbyPlaces(nearbySites),
      googleMapsEnabled,
    };
  }

  // 3. Fast 5-min (~55m grid) external reverse-geocode cache (after fresh geofence checks above)
  const gridKey = `${(Math.round(lat * 2000) / 2000).toFixed(4)},${(Math.round(lon * 2000) / 2000).toFixed(4)}`;
  const cachedExt = getCachedExternalGeo(gridKey);
  if (cachedExt) {
    return {
      placeName: cachedExt.placeName,
      address: cachedExt.address,
      city: cachedExt.city,
      state: cachedExt.state,
      country: cachedExt.country,
      source: cachedExt.source,
      matchedBranch: null,
      matchedSite: null,
      nearestBranch,
      assignedBranchDistanceMeters,
      nearbyPlaces: dedupeNearbyPlaces([...nearbySites, ...cachedExt.nearbyPlaces]),
      googleMapsEnabled,
    };
  }

  // 4. Live Google Maps Places Nearby + Geocoding (if configured)
  if (googleMapsEnabled) {
    const googleResult = await resolveWithGoogleMaps(lat, lon, googleKey);
    if (googleResult && (googleResult.address || googleResult.placeName)) {
      const payload = {
        placeName: googleResult.placeName || "",
        address: googleResult.address || `${lat.toFixed(6)}°, ${lon.toFixed(6)}°`,
        city: googleResult.city || "",
        state: googleResult.state || "",
        country: googleResult.country || "India",
        source: "GOOGLE_MAPS" as const,
        nearbyPlaces: googleResult.nearbyPlaces || [],
      };
      setCachedExternalGeo(gridKey, payload);
      return {
        ...payload,
        matchedBranch: null,
        matchedSite: null,
        nearestBranch,
        assignedBranchDistanceMeters,
        nearbyPlaces: dedupeNearbyPlaces([...nearbySites, ...payload.nearbyPlaces]),
        googleMapsEnabled: true,
      };
    }
  }

  // 5. Free Multi-Source Indian POI + Street Lookup (Nominatim + Photon + Overpass 220m)
  let placeName = "";
  let address = `${lat.toFixed(6)}°, ${lon.toFixed(6)}°`;
  let city = "";
  let state = "";
  let country = "India";
  let source: ReverseGeocodeResult["source"] = "COORDINATES";
  const nearbyCandidates: NearbyPlaceItem[] = [...nearbySites];

  const overpassQuery = `[out:json][timeout:2];(node["name"](around:220,${lat},${lon});way["name"]["building"](around:220,${lat},${lon});way["name"]["shop"](around:220,${lat},${lon});way["name"]["amenity"](around:220,${lat},${lon});way["name"]["office"](around:220,${lat},${lon}););out center 15;`;

  const [nomSettled, photonSettled, overpassSettled] = await Promise.allSettled([
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&namedetails=1`,
      {
        headers: {
          "User-Agent": "HiproWeb/1.0 (https://hindustanprojects.in; info@hindustanprojects.in)",
          "Accept-Language": "en",
        },
        signal: AbortSignal.timeout(2600),
      }
    ),
    fetch(
      `https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&limit=5&lang=en`,
      {
        headers: { "User-Agent": "HiproWeb/1.0" },
        signal: AbortSignal.timeout(2600),
      }
    ),
    fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(overpassQuery)}`,
      {
        headers: { "User-Agent": "HiproWeb/1.0" },
        signal: AbortSignal.timeout(2200),
      }
    ),
  ]);

  if (overpassSettled.status === "fulfilled" && overpassSettled.value.ok) {
    try {
      const opJson: any = await overpassSettled.value.json();
      for (const el of opJson?.elements || []) {
        const tags = el.tags || {};
        const name = tags["name:en"] || tags.name;
        if (!name) continue;
        if (tags.highway && !tags.amenity && !tags.shop && !tags.office && !tags.building) {
          continue;
        }
        const pLat = Number(el.lat ?? el.center?.lat);
        const pLon = Number(el.lon ?? el.center?.lon);
        const dist =
          Number.isFinite(pLat) && Number.isFinite(pLon)
            ? haversineDistanceMeters(lat, lon, pLat, pLon)
            : undefined;
        nearbyCandidates.push({
          name: String(name),
          category:
            tags.shop ||
            tags.office ||
            tags.amenity ||
            tags.healthcare ||
            tags.craft ||
            tags.tourism ||
            (tags.building && tags.building !== "yes" ? tags.building : "Place"),
          distanceMeters: dist,
        });
      }
    } catch {
      /* ignore Overpass parse errors */
    }
  }

  let nomDisplay = "";
  let nomPlace = "";
  if (nomSettled.status === "fulfilled" && nomSettled.value.ok) {
    try {
      const data: any = await nomSettled.value.json();
      const addr = data?.address || {};
      nomPlace =
        data?.name ||
        addr.shop ||
        addr.amenity ||
        addr.office ||
        addr.building ||
        addr.commercial ||
        addr.industrial ||
        addr.hospital ||
        addr.school ||
        addr.mall ||
        addr.road ||
        addr.suburb ||
        addr.neighbourhood ||
        "";
      nomDisplay = data?.display_name ? cleanIndianDisplayAddress(String(data.display_name)) : "";
      city =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.state_district ||
        addr.county ||
        "";
      state = addr.state || "";
      country = addr.country || "India";
      if (nomPlace) {
        nearbyCandidates.push({ name: nomPlace, category: "Street / Landmark" });
      }
    } catch {
      /* ignore Nominatim parse error */
    }
  }

  let photonLabel = "";
  if (photonSettled.status === "fulfilled" && photonSettled.value.ok) {
    try {
      const pJson: any = await photonSettled.value.json();
      for (const feat of pJson?.features || []) {
        const props = feat?.properties || {};
        const coords = feat?.geometry?.coordinates;
        const pLon = Array.isArray(coords) ? Number(coords[0]) : NaN;
        const pLat = Array.isArray(coords) ? Number(coords[1]) : NaN;
        const dist =
          Number.isFinite(pLat) && Number.isFinite(pLon)
            ? haversineDistanceMeters(lat, lon, pLat, pLon)
            : undefined;
        const pName = props.name || props.street || props.district || "";
        if (pName) {
          nearbyCandidates.push({
            name: String(pName),
            category: props.osm_value || props.type || undefined,
            distanceMeters: dist,
          });
        }
        if (!city && props.city) city = String(props.city);
        if (!state && props.state) state = String(props.state);
        if (!photonLabel && (props.name || props.street)) {
          photonLabel = [props.name, props.street, props.district, props.city]
            .filter(Boolean)
            .join(", ");
        }
      }
    } catch {
      /* ignore Photon parse error */
    }
  }

  const dedupedNearby = dedupeNearbyPlaces(nearbyCandidates);
  const closestPoi = dedupedNearby.find(
    (p) => p.category && p.category !== "Street / Landmark" && (p.distanceMeters ?? 999) <= 220
  );

  const poiPrefix =
    closestPoi?.distanceMeters && closestPoi.distanceMeters > 70
      ? `Near ${closestPoi.name} (${closestPoi.distanceMeters}m)`
      : closestPoi?.name || "";

  placeName = poiPrefix || nomPlace || dedupedNearby[0]?.name || "";

  if (closestPoi?.name && nomDisplay) {
    address = !nomDisplay.toLowerCase().includes(closestPoi.name.toLowerCase())
      ? `${poiPrefix} — ${nomDisplay}`
      : nomDisplay;
    source = "OSM_OVERPASS";
  } else if (nomDisplay) {
    address =
      placeName && !nomDisplay.toLowerCase().startsWith(placeName.toLowerCase())
        ? `${placeName} — ${nomDisplay}`
        : nomDisplay;
    source = "OSM_NOMINATIM";
  } else if (photonLabel) {
    address = photonLabel;
    source = "PHOTON";
  }

  // 6. BigDataCloud final safety fallback if Nominatim & Photon gave no street/city
  if (!city && address === `${lat.toFixed(6)}°, ${lon.toFixed(6)}°`) {
    try {
      const bdcResp = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
        { signal: AbortSignal.timeout(2400) }
      );
      if (bdcResp.ok) {
        const bdc: any = await bdcResp.json();
        const parts = [
          bdc.locality,
          bdc.city && bdc.city !== bdc.locality ? bdc.city : "",
          bdc.principalSubdivision,
          bdc.countryName,
        ].filter(Boolean);
        if (parts.length > 0) {
          placeName = placeName || bdc.locality || bdc.city || "";
          address = parts.join(", ");
          city = bdc.city || bdc.locality || "";
          state = bdc.principalSubdivision || "";
          country = bdc.countryName || "India";
          source = "BIGDATACLOUD";
        }
      }
    } catch {
      /* keep coordinate fallback */
    }
  }

  if (source !== "COORDINATES") {
    setCachedExternalGeo(gridKey, {
      placeName,
      address,
      city,
      state,
      country,
      source,
      nearbyPlaces: dedupedNearby,
    });
  }

  return {
    placeName,
    address,
    city,
    state,
    country,
    source,
    matchedBranch: null,
    matchedSite: null,
    nearestBranch,
    assignedBranchDistanceMeters,
    nearbyPlaces: dedupedNearby,
    googleMapsEnabled,
  };
}
