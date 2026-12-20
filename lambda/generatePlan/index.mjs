// Raahi — generatePlan Lambda (API Gateway HTTP API). Node 20 runtime.
//
// Request (POST JSON):
//   {
//     route: string,
//     vehicleType: string,
//     windowStart: string,   // "08:00"
//     windowEnd:   string,   // "13:00"
//     hourly: [              // from pass.ts — max 48 items
//       { hour, tempC, tempCWN3?, snowfall, windspeed, visibility,
//         band, confidence?, refreezeRisk?, snowfall24h?, blowingSnow? }
//     ],
//     peakDanger?: { startHour, endHour, worstBand }
//   }
//
// Response (200 JSON):
//   { plan: CorridorPlan, source: "ai" | "fallback" }
//
// CorridorPlan:
//   { passStatus: string[3], timeline: [{label,action,note}],
//     warningSigns: string[4], ifStranded: string[4] }

import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";

const MODEL_ID = "amazon.nova-lite-v1:0";
const REGION = process.env.AWS_REGION || "us-east-1";
const bedrock = new BedrockRuntimeClient({ region: REGION });
const NOVA_API_KEY = (process.env.NOVA_API_KEY || "").trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json",
};

const SYSTEM_PROMPT =
  "You are a helpful mountain pass safety advisor for everyday drivers and checkpoint officers " +
  "in the Himalayas. Write as if speaking to someone who is stressed, busy, and has no technical " +
  "or weather background. Use short, simple sentences and everyday words. " +
  "Never use technical jargon, acronyms, or model names (for example, do not say 'ECMWF', 'WeatherNext', " +
  "'blended forecast', 'confidence interval', or 'accumulation' — instead say 'the forecast is uncertain', " +
  "'heavy snow on the road', or 'strong wind'). " +
  "Explain what each weather number means in plain terms (for example, instead of just 'vis 100 m', " +
  "say 'you can barely see ahead'). " +
  "Be calm, clear, and direct so anyone can read it in seconds and know exactly what to do. " +
  "Base all advice strictly on the hourly data provided — never invent conditions.";

// Valid timeline actions (lowercase for normalisation).
const VALID_ACTIONS = new Set(["go", "chains", "hold", "closed"]);
const ORDER = ["go", "chains", "hold", "closed"];
const BAND_ACTION = { go: "Go", chains: "Chains", hold: "Hold", closed: "Closed" };
const BAND_RULE = {
  closed: `- Pass CLOSED: every timeline block must have action "Closed".`,
  hold: `- Pass at HOLD for part of this window: blocks in the hold window must have action "Hold".`,
};
const BAND_GUIDANCE = {
  closed: `Do not enter the pass. Wait at the checkpoint for BRO clearance.`,
  hold: `Hold at the checkpoint. Do not proceed until conditions improve.`,
  chains: `Fit chains before entering. Drive slowly and stay in convoy.`,
  go: `Conditions are within safe limits. Cross during daylight hours.`,
};

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export const handler = async (event) => {
  const method = event?.requestContext?.http?.method ?? event?.httpMethod ?? "POST";

  if (method === "OPTIONS") return { statusCode: 200, headers: CORS, body: "" };

  // Decode body — handle base64 encoding.
  const raw = event?.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : event?.body ?? "";

  let input;
  try {
    input = raw ? JSON.parse(raw) : {};
  } catch {
    return resp(400, { error: "Invalid JSON body" });
  }

  // Guard against JSON.parse("null") / "123" / arrays.
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return resp(400, { error: "Request body must be a JSON object." });
  }

  const route = str(input.route) || "Zojila Pass";
  const vehicleType = str(input.vehicleType) || "vehicle";
  const windowStart = str(input.windowStart) || "";
  const windowEnd = str(input.windowEnd) || "";

  // Accept up to 48 valid hourly objects; silently drop non-objects.
  const rawHourly = Array.isArray(input.hourly) ? input.hourly : [];
  const hourly = rawHourly
    .filter((h) => h && typeof h === "object" && !Array.isArray(h))
    .slice(0, 48);

  if (hourly.length === 0) {
    return resp(400, { error: "No hourly pass data provided." });
  }

  // Validate peakDanger shape.
  const pd = input.peakDanger;
  const peakDanger =
    pd &&
      typeof pd === "object" &&
      toFiniteNumber(pd.startHour) !== null &&
      toFiniteNumber(pd.endHour) !== null &&
      str(pd.worstBand)
      ? { startHour: toFiniteNumber(pd.startHour), endHour: toFiniteNumber(pd.endHour), worstBand: str(pd.worstBand).toLowerCase() }
      : null;

  try {
    const plan = await generateWithNova({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger });
    return resp(200, { plan, source: "ai" });
  } catch (err) {
    console.error("Bedrock failed, trying Nova API:", err);
    try {
      const plan = await generateWithNovaApi({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger });
      return resp(200, { plan, source: "ai" });
    } catch (novaErr) {
      console.error("Nova API failed, trying Gemini:", novaErr);
      try {
        const plan = await generateWithGemini({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger });
        return resp(200, { plan, source: "ai" });
      } catch (geminiErr) {
        console.error("Gemini failed, using fallback:", geminiErr);
        try {
          const plan = fallbackPlan({ route, vehicleType, hourly, peakDanger });
          return resp(200, { plan, source: "fallback" });
        } catch (fallbackErr) {
          console.error("Fallback also failed:", fallbackErr);
          return resp(500, { error: "Could not generate advisory." });
        }
      }
    }
  }
};

// ---------------------------------------------------------------------------
// Nova API fallback — called when Bedrock is unavailable
// ---------------------------------------------------------------------------

async function generateWithNovaApi({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger }) {
  if (!NOVA_API_KEY) throw new Error("NOVA_API_KEY not set");

  const table = hourly.map((h) => {
    const band = str(h.band).toUpperCase();
    const tempC = safeNum(h.tempC, 0);
    const snow = safeNum(h.snowfall, 0);
    const wind = safeNum(h.windspeed, 0);
    const vis = safeNum(h.visibility, 9999);
    return `${hourLabel(h.hour)}: ${tempC.toFixed(1)}°C, snow ${snow.toFixed(2)} cm/hr, wind ${Math.round(wind)} km/h, vis ${Math.round(vis)} m — ${band}`;
  }).join("\n");

  const worstBand = hourly
    .map((h) => str(h.band).toLowerCase())
    .reduce((w, c) => (ORDER.indexOf(c) > ORDER.indexOf(w) ? c : w), "go");

  const peakLine = peakDanger
    ? `Worst window: ${hourLabel(peakDanger.startHour)} to ${hourLabel(peakDanger.endHour)} (${peakDanger.worstBand.toUpperCase()}).`
    : `No severe danger window.`;

  const prompt = `You are a mountain pass safety advisor for Himalayan drivers.
Route: ${route}. Vehicle: ${vehicleType}. Window: ${windowStart} to ${windowEnd}.
Hourly conditions:
${table}
${peakLine} Worst band: ${worstBand.toUpperCase()}.

Return ONLY valid JSON (no markdown, no code fences):
{"passStatus":["line1","line2","line3"],"timeline":[{"label":"8am-9am","action":"Go","note":"note"}],"warningSigns":["s1","s2","s3","s4"],"ifStranded":["step1","step2","step3","step4"]}
Rules: passStatus=3 lines (status/hazard/action). timeline=Go|Chains|Hold|Closed per hour with real numbers. warningSigns=4 hypothermia signs. ifStranded=4 steps including clearing exhaust before engine+cracked window, call 112. No text outside JSON.`;

  const res = await fetch("https://api.nova.amazon.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${NOVA_API_KEY}`,
    },
    body: JSON.stringify({
      model: "nova-2-lite-v1",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      temperature: 0.3,
      max_tokens: 1200,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Nova API HTTP ${res.status}: ${errBody}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? "";
  const plan = parsePlan(text, worstBand, hourly);
  if (!plan) throw new Error("Could not parse Nova API output");
  return plan;
}

// ---------------------------------------------------------------------------
// Gemini Flash fallback — called when Bedrock and Nova API are unavailable
// ---------------------------------------------------------------------------

async function generateWithGemini({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger }) {
  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY not set");

  const table = hourly.map((h) => {
    const band = str(h.band).toUpperCase();
    const tempC = safeNum(h.tempC, 0);
    const snow = safeNum(h.snowfall, 0);
    const wind = safeNum(h.windspeed, 0);
    const vis = safeNum(h.visibility, 9999);
    return `${hourLabel(h.hour)}: ${tempC.toFixed(1)}°C, snow ${snow.toFixed(2)} cm/hr, wind ${Math.round(wind)} km/h, vis ${Math.round(vis)} m — ${band}`;
  }).join("\n");

  const worstBand = hourly
    .map((h) => str(h.band).toLowerCase())
    .reduce((w, c) => (ORDER.indexOf(c) > ORDER.indexOf(w) ? c : w), "go");

  const peakLine = peakDanger
    ? `Worst window: ${hourLabel(peakDanger.startHour)} to ${hourLabel(peakDanger.endHour)} (${peakDanger.worstBand.toUpperCase()}).`
    : `No severe danger window.`;

  const prompt = `You are a mountain pass safety advisor for Himalayan drivers.
Route: ${route}. Vehicle: ${vehicleType}. Window: ${windowStart} to ${windowEnd}.
Hourly conditions:
${table}
${peakLine} Worst band: ${worstBand.toUpperCase()}.

Return ONLY valid JSON (no markdown, no code fences):
{"passStatus":["line1","line2","line3"],"timeline":[{"label":"8am-9am","action":"Go","note":"note"}],"warningSigns":["s1","s2","s3","s4"],"ifStranded":["step1","step2","step3","step4"]}
Rules: passStatus=3 lines (status/hazard/action). timeline=Go|Chains|Hold|Closed per hour with real numbers. warningSigns=4 hypothermia signs. ifStranded=4 steps including clearing exhaust before engine+cracked window, call 112. No text outside JSON.`;

  const models = [
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
  ];

  let lastErr;
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });

    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const plan = parsePlan(text, worstBand, hourly);
      if (plan) return plan;
      lastErr = new Error(`Could not parse output from ${model}`);
      continue;
    }

    const errBody = await res.text();
    lastErr = new Error(`Gemini HTTP ${res.status} (${model}): ${errBody}`);
    // Only retry on temporary overload/rate-limit errors
    if (res.status !== 503 && res.status !== 429) break;
  }

  throw lastErr ?? new Error("All Gemini models failed");
}

// ---------------------------------------------------------------------------
// Nova Lite — corridor advisory prompt
// ---------------------------------------------------------------------------

async function generateWithNova({ route, vehicleType, windowStart, windowEnd, hourly, peakDanger }) {
  // Build hourly table with multi-model and physics fields.
  const table = hourly.map((h) => {
    const band = str(h.band).toLowerCase();
    const bandU = band.toUpperCase();
    const tempC = safeNum(h.tempC, 0);
    const tempWN = safeNum(h.tempCWN3, null);
    const snow = safeNum(h.snowfall, 0);
    const wind = safeNum(h.windspeed, 0);
    const vis = safeNum(h.visibility, 9999);

    let conf = "";
    if (h.confidence === "low") conf = " ⚠low-confidence";
    else if (h.confidence === "single") conf = " (ECMWF only)";
    const flags = [h.refreezeRisk ? "REFREEZE" : null, h.blowingSnow ? "BLOWING-SNOW" : null].filter(Boolean).join(",");

    return (
      `${hourLabel(h.hour)}: ${tempC.toFixed(1)}°C blended` +
      (tempWN !== null ? ` (WN3:${tempWN.toFixed(1)}°C)` : "") +
      `, snow ${snow.toFixed(2)} cm/hr, wind ${Math.round(wind)} km/h` +
      `, vis ${Math.round(vis)} m — ${bandU}${conf}` +
      (flags ? ` [${flags}]` : "")
    );
  }).join("\n");

  // Physics hazard summaries.
  const refreezeHours = hourly.filter((h) => h.refreezeRisk).map((h) => hourLabel(h.hour));
  const blowingHours = hourly.filter((h) => h.blowingSnow).map((h) => hourLabel(h.hour));
  const lowConfHours = hourly.filter((h) => h.confidence === "low").map((h) => hourLabel(h.hour));
  const maxSnow24h = Math.max(0, ...hourly.map((h) => safeNum(h.snowfall24h, 0)));

  const hazardLines = [
    refreezeHours.length > 0 ? `Refreeze risk (black ice) at: ${refreezeHours.join(", ")}.` : null,
    blowingHours.length > 0 ? `Blowing snow (whiteout without active fall) at: ${blowingHours.join(", ")}.` : null,
    lowConfHours.length > 0 ? `ECMWF and WeatherNext 3 disagree at: ${lowConfHours.join(", ")} — lean conservative.` : null,
    maxSnow24h >= 3 ? `24h accumulated snow: up to ${maxSnow24h.toFixed(1)} cm on the road surface.` : null,
  ].filter(Boolean).join("\n");

  const worstBand = hourly
    .map((h) => str(h.band).toLowerCase())
    .reduce((w, c) => (ORDER.indexOf(c) > ORDER.indexOf(w) ? c : w), "go");

  const peakLine = peakDanger
    ? `Worst window: ${hourLabel(peakDanger.startHour)} to ${hourLabel(peakDanger.endHour)} (${peakDanger.worstBand.toUpperCase()}).`
    : `No severe danger window in this crossing slot.`;

  const bandRule =
    BAND_RULE[worstBand] ??
    `- Assign actions accurately: Go only when all conditions are within safe thresholds.`;

  const userPrompt = [
    `Route: ${route}.`,
    `Vehicle type: ${vehicleType}.`,
    `Planned crossing window: ${windowStart || "start"} to ${windowEnd || "end"}.`,
    ``,
    `Hourly pass conditions (blended ECMWF + WeatherNext 3):`,
    table,
    ``,
    peakLine,
    `Overall worst band in this window: ${worstBand.toUpperCase()}.`,
    hazardLines.length > 0 ? `\nAdditional hazards:\n${hazardLines}` : null,
    ``,
    `Write a corridor advisory for this driver. Return ONLY valid JSON (no markdown, no code fences) with exactly this shape:`,
    `{`,
    `  "passStatus": ["line 1", "line 2", "line 3"],`,
    `  "timeline": [{"label":"8am-9am","action":"Go","note":"short note"}],`,
    `  "warningSigns": ["sign 1","sign 2","sign 3","sign 4"],`,
    `  "ifStranded": ["step 1","step 2","step 3","step 4"]`,
    `}`,
    ``,
    `Rules:`,
    `- passStatus: exactly 3 lines. Line 1: overall pass status (worst band + route name). Line 2: single biggest hazard with its number. Line 3: one action (cross / wait / turn back).`,
    `- timeline: cover EXACTLY the crossing window, one block per 1-2 hours. action must be one of: Go, Chains, Hold, Closed. Every note must cite the actual numbers. NEVER generic filler.`,
    bandRule,
    `- warningSigns: exactly 4 signs of hypothermia or altitude sickness, plain words.`,
    `- ifStranded: exactly 4 steps. Include: (1) stay in vehicle, (2) run engine in bursts with window cracked AND clear snow from exhaust pipe before starting, (3) call 112, (4) conserve warmth.`,
    refreezeHours.length > 0 ? `- REFREEZE at ${refreezeHours.join(", ")}: mention black ice in those timeline notes.` : null,
    blowingHours.length > 0 ? `- BLOWING SNOW at ${blowingHours.join(", ")}: mention whiteout risk even without snowfall.` : null,
    lowConfHours.length > 0 ? `- Models disagree at ${lowConfHours.join(", ")}: one note must say forecast uncertainty is high.` : null,
    maxSnow24h >= 3 ? `- 24h snow load is ${maxSnow24h.toFixed(1)} cm: mention surface accumulation in one note.` : null,
    `- No text outside the JSON.`,
  ].filter((l) => l !== null).join("\n");

  const command = new InvokeModelCommand({
    modelId: MODEL_ID,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify({
      system: [{ text: SYSTEM_PROMPT }],
      messages: [{ role: "user", content: [{ text: userPrompt }] }],
      inferenceConfig: { maxTokens: 1200, temperature: 0.3, topP: 0.9 },
    }),
  });

  const out = await bedrock.send(command);
  const decoded = JSON.parse(new TextDecoder().decode(out.body));
  const text = decoded?.output?.message?.content?.[0]?.text ?? "";

  const plan = parsePlan(text, worstBand, hourly);
  if (!plan) throw new Error("Could not parse a valid plan from Nova output");
  return plan;
}

// ---------------------------------------------------------------------------
// Parse + validate Nova output — clamp actions against worst band
// ---------------------------------------------------------------------------

function parsePlan(text, worstBand = "go", hourly = []) {
  if (!text) return null;
  const cleaned = text.replace(/```json/gi, "").replaceAll("```", "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;

  let obj;
  try { obj = JSON.parse(cleaned.slice(start, end + 1)); }
  catch { return null; }

  const passStatus = asStringArray(obj.passStatus).slice(0, 3);
  const warningSigns = asStringArray(obj.warningSigns).slice(0, 4);
  const ifStranded = asStringArray(obj.ifStranded).slice(0, 4);

  const timeline = Array.isArray(obj.timeline)
    ? obj.timeline
      .map((t, idx) => {
        const rawAction = str(t?.action).toLowerCase();
        // Clamp per-hour: Nova must not output a band SAFER than what the
        // hourly data shows for that specific block. Use the hourly band
        // at the matching index rather than the window worst-band.
        const hourlyBand = str(hourly[idx]?.band ?? hourly[Math.min(idx, hourly.length - 1)]?.band).toLowerCase();
        const safeAction = clampAction(rawAction, hourlyBand);
        const label = str(t?.label);
        const displayAction = BAND_ACTION[safeAction] ?? "Closed";
        return { label, action: displayAction, note: str(t?.note) };
      })
      .filter((t) => t.label || t.action || t.note)
    : [];

  if (passStatus.length < 2 || timeline.length < 1 || warningSigns.length < 2 || ifStranded.length < 1) {
    return null;
  }

  return { passStatus, timeline, warningSigns, ifStranded };
}

/** Never let an AI-generated action be safer than the worst band for the window. */
function clampAction(action, worstBand) {
  const a = VALID_ACTIONS.has(action) ? action : "hold";
  const w = VALID_ACTIONS.has(worstBand) ? worstBand : "go";
  return ORDER.indexOf(a) >= ORDER.indexOf(w) ? a : w;
}

// ---------------------------------------------------------------------------
// Deterministic fallback
// ---------------------------------------------------------------------------

function fallbackPlan({ route, vehicleType, hourly, peakDanger }) {
  const worstBand = hourly
    .map((h) => str(h.band).toLowerCase())
    .reduce((w, c) => (ORDER.indexOf(c) > ORDER.indexOf(w) ? c : w), "go");

  const bandLabel = { go: "Go", chains: "Chains Required", hold: "Hold at Checkpoint", closed: "Pass Closed" }[worstBand] ?? "Hold at Checkpoint";

  const worstHour = hourly.find((h) => str(h.band).toLowerCase() === worstBand) ?? hourly[0];
  const wTemp = safeNum(worstHour.tempC, 0);
  const wSnow = safeNum(worstHour.snowfall, 0);
  const wWind = safeNum(worstHour.windspeed, 0);
  const wVis = safeNum(worstHour.visibility, 9999);

  const hazard = describeHazard(wTemp, wSnow, wWind, wVis);

  const peakLine = peakDanger
    ? `Worst conditions between ${hourLabel(peakDanger.startHour)} and ${hourLabel(peakDanger.endHour)}.`
    : `Conditions are consistent across the window.`;

  const passStatus = [
    `${route} is currently ${bandLabel} for a ${vehicleType.toLowerCase()}.`,
    `Primary hazard: ${hazard}. ${peakLine}`,
    BAND_GUIDANCE[worstBand] ?? BAND_GUIDANCE.go,
  ];

  const timeline = hourly.map((h) => {
    const band = str(h.band).toLowerCase();
    const action = BAND_ACTION[band] ?? "Hold";
    const note = buildFallbackNote(h);
    return { label: hourLabel(h.hour), action, note };
  });

  const warningSigns = [
    "Uncontrollable shivering or shivering that suddenly stops",
    "Confusion, slurred speech, or drowsiness",
    "Numb hands or feet — unable to grip the steering wheel",
    "Shortness of breath, chest tightness, or blue lips at altitude",
  ];

  const ifStranded = [
    "Stay inside the vehicle — it shields you from wind and cold.",
    "Before starting the engine, clear snow away from the exhaust pipe. Then run the engine in short bursts (15 min on, 5 min off) with a window cracked 2–3 cm to prevent carbon monoxide buildup.",
    "Call 112 immediately and stay on the line. Share your landmark and vehicle description.",
    "Conserve warmth: cover yourself with anything available, keep moving hands and feet, and do not go outside unless rescue is visible.",
  ];

  return { passStatus, timeline, warningSigns, ifStranded };
}

function describeHazard(wTemp, wSnow, wWind, wVis) {
  if (wSnow >= 5) return `heavy snowfall (${wSnow.toFixed(1)} cm/hr)`;
  if (wWind >= 70) return `extreme wind (${Math.round(wWind)} km/h)`;
  if (wVis < 100) return `near-zero visibility (${Math.round(wVis)} m)`;
  if (wTemp <= -10) return `extreme cold (${wTemp.toFixed(1)}°C)`;
  if (wSnow >= 2) return `heavy snowfall (${wSnow.toFixed(1)} cm/hr)`;
  if (wWind >= 50) return `strong wind (${Math.round(wWind)} km/h)`;
  if (wTemp <= -6) return `very cold temperatures (${wTemp.toFixed(1)}°C)`;
  if (wSnow >= 1) return `light snowfall (${wSnow.toFixed(1)} cm/hr)`;
  if (wWind >= 30) return `moderate wind (${Math.round(wWind)} km/h)`;
  if (wTemp <= -3) return `icy conditions (${wTemp.toFixed(1)}°C)`;
  return `marginal conditions`;
}

function buildFallbackNote(h) {
  const band = str(h.band).toLowerCase();
  const tempC = safeNum(h.tempC, 0);
  const snow = safeNum(h.snowfall, 0);
  const wind = safeNum(h.windspeed, 0);
  const vis = safeNum(h.visibility, 9999);

  const extras = [
    h.refreezeRisk ? "⚠ black ice risk" : null,
    h.blowingSnow ? "💨 blowing snow — reduced visibility" : null,
  ].filter(Boolean).join("; ");

  let note;
  if (band === "closed") {
    note = `Pass closed — ${tempC.toFixed(1)}°C, snow ${snow.toFixed(1)} cm/hr. Do not enter.`;
  } else if (band === "hold") {
    note = `Hold — ${tempC.toFixed(1)}°C, wind ${Math.round(wind)} km/h, vis ${Math.round(vis)} m. Too dangerous to proceed.`;
  } else if (band === "chains") {
    note = `Chains required — ${tempC.toFixed(1)}°C, wind ${Math.round(wind)} km/h. Drive slowly.`;
  } else {
    note = `Clear — ${tempC.toFixed(1)}°C, vis ${Math.round(vis)} m. Normal crossing.`;
  }

  return extras ? `${note} ${extras}.` : note;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function hourLabel(hour) {
  const h = ((Number(hour) % 24) + 24) % 24; // normalise 0-23 safely
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const ampm = h < 12 ? "am" : "pm";
  return `${h12}${ampm}`;
}

/** Parse a finite number; return fallback if missing/NaN/non-finite. */
function safeNum(v, fallback) {
  const n = toFiniteNumber(v);
  return n !== null ? n : fallback;
}

function toFiniteNumber(v) {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (typeof v === "string" && !v.trim()) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function asStringArray(v) {
  if (!Array.isArray(v)) return [];
  return v.map((x) => str(x)).filter(Boolean);
}

function str(v) {
  if (typeof v === "string") return v.trim();
  if (v == null) return "";
  return String(v).trim();
}

function resp(statusCode, bodyObj) {
  return { statusCode, headers: CORS, body: JSON.stringify(bodyObj) };
}