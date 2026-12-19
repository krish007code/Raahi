// Raahi — advisory API client. POSTs computed hourly pass data to the generatePlan Lambda.

import type { HourlyPass } from "./pass";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TimelineBlock = {
  /** Hour range label, e.g. "8am-9am". */
  label: string;
  /** Go | Chains | Hold | Closed */
  action: string;
  /** One concrete, data-specific note for this hour block. */
  note: string;
};

export type CorridorPlan = {
  /** 3-line hero summary: status / primary hazard / key action. */
  passStatus: string[];
  /** Hour-by-hour crossing strip. */
  timeline: TimelineBlock[];
  /** 4 signs of hypothermia or altitude sickness. */
  warningSigns: string[];
  /** 4 steps to take if stranded. */
  ifStranded: string[];
};

export type PlanResult = {
  plan: CorridorPlan;
  source: "ai" | "fallback";
};

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

const PLAN_URL = import.meta.env.VITE_PLAN_URL as string | undefined;

export async function generateCorridorPlan(args: {
  route: string;
  vehicleType: string;
  windowStart: string;
  windowEnd: string;
  hourly: HourlyPass[];
  peakDanger?: {
    startHour: number;
    endHour: number;
    worstBand: string;
  } | null;
}): Promise<PlanResult> {
  if (!PLAN_URL) {
    throw new Error(
      "Advisory service is not configured yet (VITE_PLAN_URL missing)."
    );
  }

  const payload = {
    route: args.route,
    vehicleType: args.vehicleType,
    windowStart: args.windowStart,
    windowEnd: args.windowEnd,
    hourly: args.hourly.map((h) => ({
      hour: h.hour,
      tempC: Math.round(h.tempCBlended * 10) / 10,
      tempCECMWF: Math.round(h.tempC * 10) / 10,
      tempCWN3: h.tempCWN3 != null ? Math.round(h.tempCWN3 * 10) / 10 : null,
      snowfall: Math.round(h.snowfallWorstCase * 100) / 100,
      windspeed: Math.round(h.windspeed * 10) / 10,
      visibility: Math.round(h.visibility),
      precipitation: Math.round(h.precipitation * 100) / 100,
      band: h.band,
      confidence: h.confidence,
      refreezeRisk: h.refreezeRisk,
      snowfall24h: Math.round(h.snowfall24h * 10) / 10,
      blowingSnow: h.blowingSnow,
    })),
    ...(args.peakDanger != null ? { peakDanger: args.peakDanger } : {}),
  };

  // 60 s guard — Bedrock cold starts can be slow.
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Advisory request timed out — please retry.")),
    60_000
  );

  try {
    const res = await fetch(PLAN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Advisory service error (${res.status})`);
    const data = (await res.json()) as PlanResult;
    if (!data?.plan) throw new Error("Advisory service returned no plan.");
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

// ---------------------------------------------------------------------------
// Legacy alias — SafetyCard.tsx uses `Plan` until Phase 4 replaces it.
// ---------------------------------------------------------------------------

/** @deprecated Use CorridorPlan. Removed in Phase 4. */
export type Plan = {
  riskSummary: string[];
  timeline: TimelineBlock[];
  warningSigns: string[];
  ifSymptoms: string[];
};
