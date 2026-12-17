// Raahi — advisory API client. POSTs computed hourly data to the generatePlan Lambda.

import { bandFor, type HourlyHeat } from "./heat";

export type TimelineBlock = {
  label: string;
  action: string; // Work | Rest | Hydrate
  note: string;
};

export type Plan = {
  riskSummary: string[];
  timeline: TimelineBlock[];
  warningSigns: string[];
  ifSymptoms: string[];
};

export type PlanResult = {
  plan: Plan;
  source: "ai" | "fallback";
};

// Set VITE_PLAN_URL to the Lambda Function URL at build/deploy time.
const PLAN_URL = import.meta.env.VITE_PLAN_URL as string | undefined;

export async function generatePlan(args: {
  city: string;
  jobType: string;
  shiftStart: string;
  shiftEnd: string;
  hours: HourlyHeat[];
  /** Worker age, whole years (optional, 1–120). */
  age?: number;
  /** Custom occupation when jobType is "Other" (optional). */
  customOccupation?: string;
  /** US AQI at plan time (optional) — retained for API compatibility. */
  aqi?: number;
  /** Haze score on the 0–500 US AQI scale (optional). */
  hazeScore?: number;
  /** One-line haze early-warning summary (optional) — from NASA FIRMS data. */
  hazeOutlook?: string;
}): Promise<PlanResult> {
  if (!PLAN_URL) {
    throw new Error(
      "Plan service is not configured yet (VITE_PLAN_URL missing)."
    );
  }

  const payload = {
    city: args.city,
    jobType: args.jobType,
    shiftStart: args.shiftStart,
    shiftEnd: args.shiftEnd,
    ...(typeof args.age === "number" &&
    Number.isInteger(args.age) &&
    args.age >= 1 &&
    args.age <= 120
      ? { age: args.age }
      : {}),
    ...(typeof args.customOccupation === "string" &&
    args.customOccupation.trim()
      ? { customOccupation: args.customOccupation.trim().slice(0, 80) }
      : {}),
    ...(typeof args.aqi === "number" &&
    Number.isFinite(args.aqi) &&
    args.aqi >= 0 &&
    args.aqi <= 500
      ? { aqi: Math.round(args.aqi) }
      : {}),
    ...(typeof args.hazeScore === "number" &&
    Number.isFinite(args.hazeScore) &&
    args.hazeScore >= 0 &&
    args.hazeScore <= 500
      ? { hazeScore: Math.round(args.hazeScore) }
      : {}),
    ...(typeof args.hazeOutlook === "string" && args.hazeOutlook
      ? { hazeOutlook: args.hazeOutlook }
      : {}),
    hourly: args.hours.map((h) => ({
      hour: h.hour,
      tempC: Math.round(h.tempC * 10) / 10,
      humidity: h.humidity,
      heatIndexC: Math.round(h.hiC * 10) / 10,
      band: bandFor(h.hiC).label,
    })),
  };

  // 60s guard so the UI never hangs forever (Bedrock cold starts can be slow;
  // a first plan after idle was observed at ~53s, past the old 45s guard).
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Plan request timed out — please retry.")),
    60000,
  );

  try {
    const res = await fetch(PLAN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Plan service error (${res.status})`);
    const data = (await res.json()) as PlanResult;
    if (!data?.plan) throw new Error("Plan service returned no plan.");
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
