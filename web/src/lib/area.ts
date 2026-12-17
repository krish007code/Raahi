import type { LangCode } from "./i18n";

/**
 * Area-level name for a GPS fix, e.g. "Bayfront, Singapore" or
 * "Jurong Gateway, Singapore" — the actual area the person is in,
 * not just the city they searched.
 *
 * Provider: OpenStreetMap Nominatim reverse geocoding (free, no key,
 * CORS-enabled). zoom=16 returns neighbourhood/suburb level; zoom=18
 * returns noisy POI names ("Infinity Pool", a restaurant) instead.
 *
 * Privacy: this is only ever called AFTER the worker taps
 * "Share my location" — that tap is the consent. Coordinates go to
 * Nominatim to name the area; Raahi itself stores nothing. Callers
 * throttle hard (see EmergencyShare: >150 m moved AND >=30 s apart),
 * far inside Nominatim's usage policy (max 1 request/second, no bulk).
 * Attribution "© OpenStreetMap contributors" is shown with the label.
 */

type NominatimAddress = {
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  road?: string;
  city?: string;
  town?: string;
  village?: string;
  country?: string;
};

/** "Bayfront Subzone" reads like a planning document; "Bayfront" is the area. */
function cleanArea(name: string): string {
  return name.replace(/\s+Subzone$/i, "").trim();
}

/**
 * Reverse-geocode to an area label like "Bayfront, Singapore".
 * Returns null on any failure — callers fall back to the searched city
 * and coordinates, and share buttons never wait on this.
 */
export async function reverseArea(
  lat: number,
  lon: number,
  lang: LangCode,
): Promise<string | null> {
  try {
    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2" +
      `&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}` +
      `&zoom=16&addressdetails=1&accept-language=${lang}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: NominatimAddress };
    const a = data.address;
    if (!a) return null;

    const area =
      a.neighbourhood ?? a.suburb ?? a.city_district ?? a.road ?? null;
    const city = a.city ?? a.town ?? a.village ?? null;

    const parts: string[] = [];
    if (area) parts.push(cleanArea(area));
    // City second, unless the area already is the city (city-states,
    // small towns) — never "Singapore, Singapore".
    if (city && city.toLowerCase() !== parts[0]?.toLowerCase()) {
      parts.push(city);
    }
    if (parts.length === 0 && a.country) parts.push(a.country);
    return parts.length > 0 ? parts.join(", ") : null;
  } catch {
    return null;
  }
}

/** Great-circle distance in metres between two GPS fixes. */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
