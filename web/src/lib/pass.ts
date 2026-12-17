// Raahi — pass condition engine. No AI, pure threshold math + Open-Meteo.
// Covers Zojila Pass (34.26°N, 75.48°E) but works for any coordinates.

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One hour of raw pass-condition data fetched from Open-Meteo. */
export type HourlyPass = {
  /** Hour of day 0-23, local time. */
  hour: number;
  /** ISO local time string, e.g. "2026-12-17T09:00". */
  time: string;
  /** Air temperature at 2 m (°C). */
  tempC: number;
  /** Snowfall rate (cm/hr). */
  snowfall: number;
  /** Wind speed at 10 m (km/h). */
  windspeed: number;
  /** Visibility (metres). */
  visibility: number;
  /** Precipitation (mm — rain + melted snow). */
  precipitation: number;
  /** Computed passability band for this hour. */
  band: PassBand;
};

/**
 * Four-level passability band.
 *
 *  go       — normal crossing, no restrictions
 *  chains   — chains required / 4WD only, proceed with caution
 *  hold     — hold at checkpoint, do not enter
 *  closed   — pass closed, clearance in progress
 */
export type PassBand = "go" | "chains" | "hold" | "closed";

/** Full metadata for a band: label shown in the UI, short word, and tone. */
export type PassBandMeta = {
  band: PassBand;
  /** Full human-readable label. */
  label: string;
  /** Very short label for the hourly strip. */
  short: string;
  /**
   * Reuses HeatTone so the existing toneClasses colour system works without
   * any changes:
   *   go      → safe
   *   chains  → caution
   *   hold    → danger
   *   closed  → extreme
   */
  tone: "safe" | "caution" | "danger" | "extreme";
};

/** Hard thresholds that determine the passability band. */
export const PASS_THRESHOLDS = {
  /**
   * Snowfall rate (cm/hr):
   *   < 1   → go
   *   1–2   → chains
   *   2–5   → hold
   *   > 5   → closed
   */
  snowfall: { chains: 1, hold: 2, closed: 5 },
  /**
   * Temperature (°C) — icing risk (lower = worse):
   *   > -3  → go
   *   -3 to -6  → chains
   *   -6 to -10 → hold
   *   < -10 → closed
   */
  tempC: { chains: -3, hold: -6, closed: -10 },
  /**
   * Wind speed (km/h):
   *   < 30  → go
   *   30–50 → chains
   *   50–70 → hold
   *   > 70  → closed
   */
  windspeed: { chains: 30, hold: 50, closed: 70 },
  /**
   * Visibility (metres):
   *   > 500  → go
   *   200–500 → chains
   *   100–200 → hold
   *   < 100  → closed
   */
  visibility: { go: 500, chains: 200, hold: 100 },
} as const;

// ---------------------------------------------------------------------------
// Core scoring function
// ---------------------------------------------------------------------------

/**
 * Compute the passability band for a single hour.
 * The worst-case across all four variables wins.
 * Ordering: closed > hold > chains > go.
 */
export function passabilityScore(
  tempC: number,
  snowfall: number,
  windspeed: number,
  visibility: number
): PassBand {
  const scores: PassBand[] = [
    snowfallBand(snowfall),
    tempBand(tempC),
    windBand(windspeed),
    visibilityBand(visibility),
  ];

  // Pick the worst band.
  const ORDER: PassBand[] = ["go", "chains", "hold", "closed"];
  return scores.reduce<PassBand>(
    (worst, current) =>
      ORDER.indexOf(current) > ORDER.indexOf(worst) ? current : worst,
    "go"
  );
}

function snowfallBand(s: number): PassBand {
  if (s >= PASS_THRESHOLDS.snowfall.closed) return "closed";
  if (s >= PASS_THRESHOLDS.snowfall.hold) return "hold";
  if (s >= PASS_THRESHOLDS.snowfall.chains) return "chains";
  return "go";
}

function tempBand(t: number): PassBand {
  if (t <= PASS_THRESHOLDS.tempC.closed) return "closed";
  if (t <= PASS_THRESHOLDS.tempC.hold) return "hold";
  if (t <= PASS_THRESHOLDS.tempC.chains) return "chains";
  return "go";
}

function windBand(w: number): PassBand {
  if (w >= PASS_THRESHOLDS.windspeed.closed) return "closed";
  if (w >= PASS_THRESHOLDS.windspeed.hold) return "hold";
  if (w >= PASS_THRESHOLDS.windspeed.chains) return "chains";
  return "go";
}

function visibilityBand(v: number): PassBand {
  if (v < PASS_THRESHOLDS.visibility.hold) return "closed";
  if (v < PASS_THRESHOLDS.visibility.chains) return "hold";
  if (v < PASS_THRESHOLDS.visibility.go) return "chains";
  return "go";
}

// ---------------------------------------------------------------------------
// Band metadata
// ---------------------------------------------------------------------------

export function bandMetaFor(band: PassBand): PassBandMeta {
  switch (band) {
    case "go":
      return { band, label: "Go", short: "GO", tone: "safe" };
    case "chains":
      return { band, label: "Chains Required", short: "CHAINS", tone: "caution" };
    case "hold":
      return { band, label: "Hold at Checkpoint", short: "HOLD", tone: "danger" };
    case "closed":
      return { band, label: "Pass Closed", short: "CLOSED", tone: "extreme" };
  }
}

// ---------------------------------------------------------------------------
// Open-Meteo fetch
// ---------------------------------------------------------------------------

/** Zojila Pass default coordinates. */
export const ZOJILA_COORDS = { lat: 34.26, lon: 75.48 } as const;

/**
 * Fetch today's hourly pass conditions for the given coordinates.
 * Uses Open-Meteo — no API key required.
 */
export async function fetchHourlyPass(
  lat: number,
  lon: number
): Promise<HourlyPass[]> {
  const url =
    `${FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,snowfall,windspeed_10m,visibility,precipitation` +
    `&forecast_days=1&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pass weather fetch failed (${res.status})`);
  const data = await res.json();

  const times: string[] = data?.hourly?.time ?? [];
  const temps: number[] = data?.hourly?.temperature_2m ?? [];
  const snowfalls: number[] = data?.hourly?.snowfall ?? [];
  const winds: number[] = data?.hourly?.windspeed_10m ?? [];
  const visibilities: number[] = data?.hourly?.visibility ?? [];
  const precips: number[] = data?.hourly?.precipitation ?? [];

  return times.map((time, i) => {
    const tempC = temps[i] ?? 0;
    const snowfall = snowfalls[i] ?? 0;
    const windspeed = winds[i] ?? 0;
    const visibility = visibilities[i] ?? 9999;
    const precipitation = precips[i] ?? 0;
    const hour = Number(time.slice(11, 13));

    return {
      hour,
      time,
      tempC,
      snowfall,
      windspeed,
      visibility,
      precipitation,
      band: passabilityScore(tempC, snowfall, windspeed, visibility),
    };
  });
}

// ---------------------------------------------------------------------------
// Window slicing (mirrors hoursInShift from heat.ts)
// ---------------------------------------------------------------------------

/**
 * Slice the hourly pass data to the driver's intended crossing window.
 * Handles overnight windows (endHour <= startHour) by wrapping.
 */
export function hoursInWindow(
  hourly: HourlyPass[],
  startHour: number,
  endHour: number
): HourlyPass[] {
  if (endHour > startHour) {
    return hourly.filter((h) => h.hour >= startHour && h.hour < endHour);
  }
  // Overnight wrap
  return hourly.filter((h) => h.hour >= startHour || h.hour < endHour);
}

// ---------------------------------------------------------------------------
// Peak danger window (mirrors peakWindow from heat plan logic)
// ---------------------------------------------------------------------------

/**
 * Find the worst contiguous danger window inside the driver's crossing slice.
 * Returns null if all hours are "go".
 */
export function peakDangerWindow(hourly: HourlyPass[]): {
  startHour: number;
  endHour: number;
  worstBand: PassBand;
} | null {
  const ORDER: PassBand[] = ["go", "chains", "hold", "closed"];

  // Find the worst band present.
  const worstBand = hourly.reduce<PassBand>((worst, h) => {
    return ORDER.indexOf(h.band) > ORDER.indexOf(worst) ? h.band : worst;
  }, "go");

  if (worstBand === "go") return null;

  // Find the contiguous run of that worst band.
  const danger = hourly.filter((h) => h.band === worstBand);
  if (danger.length === 0) return null;

  return {
    startHour: danger[0].hour,
    endHour: danger[danger.length - 1].hour + 1,
    worstBand,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format an hour 0-23 as a short label like "6am", "2pm". */
export function passHourLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? "am" : "pm";
  return `${h12}${ampm}`;
}

/**
 * Plain-language reason string for a band, based on the driving variable.
 * Used in the advisory card and SMS fallback.
 */
export function bandReason(h: HourlyPass): string {
  const { tempC, snowfall, windspeed, visibility } = h;
  if (snowfall >= PASS_THRESHOLDS.snowfall.closed)
    return `Heavy snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.closed)
    return `Extreme wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.hold)
    return `Near-zero visibility (${Math.round(visibility)} m)`;
  if (tempC <= PASS_THRESHOLDS.tempC.closed)
    return `Extreme cold (${tempC.toFixed(1)}°C)`;
  if (snowfall >= PASS_THRESHOLDS.snowfall.hold)
    return `Heavy snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.hold)
    return `Strong wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.chains)
    return `Poor visibility (${Math.round(visibility)} m)`;
  if (tempC <= PASS_THRESHOLDS.tempC.hold)
    return `Very cold (${tempC.toFixed(1)}°C)`;
  if (snowfall >= PASS_THRESHOLDS.snowfall.chains)
    return `Light snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.chains)
    return `Moderate wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.go)
    return `Reduced visibility (${Math.round(visibility)} m)`;
  if (tempC <= PASS_THRESHOLDS.tempC.chains)
    return `Icy conditions (${tempC.toFixed(1)}°C)`;
  return "Conditions clear";
}
