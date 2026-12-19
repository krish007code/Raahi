// Raahi — pass condition engine.
// Multi-model: blends ECMWF IFS (standard forecast) with Google WeatherNext 3
// (ensemble mean). Adds confidence indicator, refreeze detection,
// 24h cumulative snowfall, and blowing-snow proxy.

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const ENSEMBLE_URL = "https://ensemble-api.open-meteo.com/v1/ensemble";
const ARCHIVE_URL  = "https://archive-api.open-meteo.com/v1/archive";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One hour of raw pass-condition data fetched from Open-Meteo. */
export type HourlyPass = {
  /** Hour of day 0-23, local time. */
  hour: number;
  /** ISO local time string, e.g. "2026-12-17T09:00". */
  time: string;
  /** ECMWF IFS temperature at 2 m (°C). */
  tempC: number;
  /** WeatherNext 3 temperature mean (°C). null if model unavailable. */
  tempCWN3: number | null;
  /** WeatherNext 3 temperature p10 (°C). */
  tempCWN3_p10: number | null;
  /** WeatherNext 3 temperature p90 (°C). */
  tempCWN3_p90: number | null;
  /** Conservative blend — minimum of ECMWF and WN3 mean (colder = safer). */
  tempCBlended: number;
  /** ECMWF snowfall rate (cm/hr). */
  snowfall: number;
  /** WeatherNext 3 snowfall p90 (cm/hr). null if unavailable. */
  snowfallWN3_p90: number | null;
  /** Worst-case snowfall across both models. */
  snowfallWorstCase: number;
  /** Wind speed at 10 m (km/h). */
  windspeed: number;
  /** Visibility (metres). */
  visibility: number;
  /** Precipitation (mm). */
  precipitation: number;
  /** Band scored from blended conservative values. */
  band: PassBand;
  /**
   * Model confidence for this hour.
   *   high   — both models agree within ±2°C and ±0.5 cm/hr
   *   low    — models disagree; conditions genuinely uncertain
   *   single — only ECMWF available (WeatherNext fetch failed)
   */
  confidence: "high" | "low" | "single";
  /**
   * Refreeze risk: temperature crosses 0°C downward (melt → refreeze = black ice).
   */
  refreezeRisk: boolean;
  /**
   * 24h cumulative snowfall (cm) = yesterday's archive total + today so far.
   * Shows surface snow load even when the hourly rate is low.
   */
  snowfall24h: number;
  /**
   * Blowing snow proxy: wind ≥ 25 km/h with existing snow on the ground.
   * Creates whiteout without active snowfall.
   */
  blowingSnow: boolean;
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
// Open-Meteo fetch helpers
// ---------------------------------------------------------------------------

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** ECMWF IFS via standard forecast API — primary model. */
async function fetchECMWF(lat: number, lon: number) {
  const url =
    `${FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,snowfall,windspeed_10m,visibility,precipitation,snow_depth` +
    `&forecast_days=1&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ECMWF fetch failed (${res.status})`);
  return res.json();
}

/** Google WeatherNext 3 via Open-Meteo Ensemble Mean API — secondary model.
 *  Returns null silently if the model is unavailable so the app still works. */
async function fetchWeatherNext3(
  lat: number,
  lon: number
): Promise<Record<string, number[]> | null> {
  try {
    const url =
      `${ENSEMBLE_URL}?latitude=${lat}&longitude=${lon}` +
      `&hourly=temperature_2m,temperature_2m_p10,temperature_2m_p90,snowfall,snowfall_p90` +
      `&models=google_weathernext3_ensemble_mean` +
      `&forecast_days=1&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.hourly as Record<string, number[]>) ?? null;
  } catch {
    return null;
  }
}

/** Yesterday's total snowfall from ERA5 archive — feeds the 24h accumulation field. */
async function fetchYesterdaySnowfall(lat: number, lon: number): Promise<number> {
  try {
    const d = yesterdayStr();
    const url =
      `${ARCHIVE_URL}?latitude=${lat}&longitude=${lon}` +
      `&daily=snowfall_sum&start_date=${d}&end_date=${d}&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return 0;
    const data = await res.json();
    return (data?.daily?.snowfall_sum as number[])?.[0] ?? 0;
  } catch {
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Main fetch — three parallel calls, failures are non-fatal
// ---------------------------------------------------------------------------

/**
 * Fetch today's hourly pass conditions for the given coordinates.
 * Blends ECMWF IFS and WeatherNext 3; falls back gracefully if WN3 is down.
 */
export async function fetchHourlyPass(
  lat: number,
  lon: number
): Promise<HourlyPass[]> {
  const [ecmwfData, wn3Data, yesterdaySnow] = await Promise.all([
    fetchECMWF(lat, lon),
    fetchWeatherNext3(lat, lon),
    fetchYesterdaySnowfall(lat, lon),
  ]);

  const h = ecmwfData?.hourly ?? {};
  const times:        string[] = (h.time           as string[]) ?? [];
  const temps:        number[] = (h.temperature_2m as number[]) ?? [];
  const snowfalls:    number[] = (h.snowfall        as number[]) ?? [];
  const winds:        number[] = (h.windspeed_10m   as number[]) ?? [];
  const visibilities: number[] = (h.visibility      as number[]) ?? [];
  const precips:      number[] = (h.precipitation   as number[]) ?? [];
  const snowDepths:   number[] = (h.snow_depth       as number[]) ?? [];

  const wn3Temp:    number[] = wn3Data?.temperature_2m      ?? [];
  const wn3TempP10: number[] = wn3Data?.temperature_2m_p10  ?? [];
  const wn3TempP90: number[] = wn3Data?.temperature_2m_p90  ?? [];
  const wn3Snow:    number[] = wn3Data?.snowfall             ?? [];
  const wn3SnowP90: number[] = wn3Data?.snowfall_p90         ?? [];

  const hasWN3 = wn3Temp.length > 0;
  let runningTodaySnow = 0;

  return times.map((time, i) => {
    const tempC         = temps[i]        ?? 0;
    const snowfall      = snowfalls[i]    ?? 0;
    const windspeed     = winds[i]        ?? 0;
    const visibility    = visibilities[i] ?? 9999;
    const precipitation = precips[i]      ?? 0;
    const snowDepth     = snowDepths[i]   ?? 0;

    runningTodaySnow += snowfall;
    const snowfall24h = yesterdaySnow + runningTodaySnow;

    // WeatherNext 3 values.
    const tempCWN3        = hasWN3 ? (wn3Temp[i]    ?? null) : null;
    const tempCWN3_p10    = hasWN3 ? (wn3TempP10[i] ?? null) : null;
    const tempCWN3_p90    = hasWN3 ? (wn3TempP90[i] ?? null) : null;
    const snowfallWN3_p90 = hasWN3 ? (wn3SnowP90[i] ?? null) : null;

    // Conservative blend: minimum temperature (colder = more cautious).
    const tempCBlended = tempCWN3 != null
      ? Math.min(tempC, tempCWN3)
      : tempC;

    // Worst-case snowfall: max of ECMWF and WN3 p90.
    const snowfallWorstCase = snowfallWN3_p90 != null
      ? Math.max(snowfall, snowfallWN3_p90)
      : snowfall;

    // Confidence: high when both models agree closely.
    let confidence: HourlyPass["confidence"];
    if (!hasWN3) {
      confidence = "single";
    } else {
      const tempDiff = Math.abs(tempC - (tempCWN3 ?? tempC));
      const snowDiff = Math.abs(snowfall - (wn3Snow[i] ?? snowfall));
      confidence = tempDiff <= 2 && snowDiff <= 0.5 ? "high" : "low";
    }

    // Band uses blended conservative values.
    const band = passabilityScore(tempCBlended, snowfallWorstCase, windspeed, visibility);

    // Refreeze: temperature crosses 0°C downward from previous hour.
    const prevTemp = temps[Math.max(0, i - 1)] ?? tempC;
    const refreezeRisk = prevTemp > 0 && tempC <= 0;

    // Blowing snow: wind ≥ 25 km/h with existing snow on the ground.
    const blowingSnow = windspeed >= 25 && (snowDepth > 0 || yesterdaySnow > 0);

    return {
      hour: Number(time.slice(11, 13)),
      time, tempC, tempCWN3, tempCWN3_p10, tempCWN3_p90, tempCBlended,
      snowfall, snowfallWN3_p90, snowfallWorstCase,
      windspeed, visibility, precipitation,
      band, confidence, refreezeRisk, snowfall24h, blowingSnow,
    };
  });
}

/** Zojila Pass default coordinates. */
export const ZOJILA_COORDS = { lat: 34.26, lon: 75.48 } as const;

// ---------------------------------------------------------------------------
// Window slicing (mirrors hoursInShift from heat.ts)
// ---------------------------------------------------------------------------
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
  const { tempCBlended: tempC, snowfallWorstCase: snowfall, windspeed, visibility } = h;
  if (snowfall  >= PASS_THRESHOLDS.snowfall.closed)   return `Heavy snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.closed)  return `Extreme wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.hold)   return `Near-zero visibility (${Math.round(visibility)} m)`;
  if (tempC      <= PASS_THRESHOLDS.tempC.closed)     return `Extreme cold (${tempC.toFixed(1)}°C)`;
  if (snowfall  >= PASS_THRESHOLDS.snowfall.hold)     return `Heavy snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.hold)    return `Strong wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.chains) return `Poor visibility (${Math.round(visibility)} m)`;
  if (tempC      <= PASS_THRESHOLDS.tempC.hold)       return `Very cold (${tempC.toFixed(1)}°C)`;
  if (snowfall  >= PASS_THRESHOLDS.snowfall.chains)   return `Light snowfall (${snowfall.toFixed(1)} cm/hr)`;
  if (windspeed >= PASS_THRESHOLDS.windspeed.chains)  return `Moderate wind (${Math.round(windspeed)} km/h)`;
  if (visibility < PASS_THRESHOLDS.visibility.go)     return `Reduced visibility (${Math.round(visibility)} m)`;
  if (tempC      <= PASS_THRESHOLDS.tempC.chains)     return `Icy conditions (${tempC.toFixed(1)}°C)`;
  return "Conditions clear";
}
