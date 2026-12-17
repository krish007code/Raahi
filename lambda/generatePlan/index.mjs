// Raahi — generatePlan Lambda (API Gateway HTTP API). Node 20 runtime.
//
// Request (POST JSON):
//   { city, jobType, shiftStart, shiftEnd, age?, customOccupation?, aqi?,
//     hazeScore?, hazeOutlook?, hourly: [...] }
//
// hazeScore is the 0–500 US AQI reading. `aqi` remains accepted as a legacy
// alias so older deployed browser bundles keep working during rollout.
//
// Response (200 JSON):
//   { plan: Plan, source: "ai" | "fallback" }
//
// Plan shape (strict — the web card renders exactly these fields):
//   {
//     riskSummary: string[4],                          // four descriptive, dynamic lines
//     timeline: [{ label, action, note }],            // hour blocks: work/rest/hydrate
//     warningSigns: string[5],                         // heatstroke warning signs
//     ifSymptoms: string[]                             // emergency steps
//   }
//
// The AI never guesses the weather: the computed hourly heat-index table and the
// peak danger window are passed in and injected into the prompt. Nova only writes
// the advice. On any Bedrock error we return a deterministic fallback built from
// the bands so the user never sees a blank screen.

import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";

const MODEL_ID = "amazon.nova-lite-v1:0";
const REGION = process.env.AWS_REGION || "us-east-1";
const bedrock = new BedrockRuntimeClient({ region: REGION });

// CORS on EVERY response. The browser blocks responses without these even when
// the HTTP status is 200, which surfaces as "Load failed" in fetch().
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json",
};

const SYSTEM_PROMPT =
  "You are a heat-safety advisor for outdoor workers. " +
  "Write in simple, short sentences. No jargon. No extra sections. " +
  "Tailor the advice to the specific worker, their job, and their age when given.";

export const handler = async (event) => {
  const method =
    event?.requestContext?.http?.method ?? event?.httpMethod ?? "POST";

  // Preflight — answer immediately with the CORS headers.
  if (method === "OPTIONS") {
    return { statusCode: 200, headers: CORS, body: "" };
  }

  let input = {};
  try {
    input = event?.body ? JSON.parse(event.body) : {};
  } catch {
    return resp(400, { error: "Invalid JSON body" });
  }

  const city = str(input.city) || "your city";
  const jobType = str(input.jobType) || "outdoor worker";
  // Free text is useful for demographics, but keep it bounded before it is
  // interpolated into a model prompt.
  const customOccupation = str(input.customOccupation).slice(0, 80);
  const ageValue = toFiniteNumber(input.age);
  const age =
    ageValue != null &&
    Number.isInteger(ageValue) &&
    ageValue >= 1 &&
    ageValue <= 120
      ? ageValue
      : null;
  // "Other" with a custom value uses that value; "Other" left blank becomes a
  // generic "outdoor worker" so copy never reads "As a Other".
  const effectiveJob =
    jobType === "Other" ? customOccupation || "outdoor worker" : jobType;
  const shiftStart = str(input.shiftStart) || "";
  const shiftEnd = str(input.shiftEnd) || "";
  const hourly = Array.isArray(input.hourly) ? input.hourly : [];
  // Haze is expressed on the familiar 0–500 US AQI scale. Accept the old
  // `aqi` field as a fallback for clients deployed before `hazeScore`.
  const hazeScoreValue = toFiniteNumber(input.hazeScore ?? input.aqi);
  const hazeScore =
    hazeScoreValue != null && hazeScoreValue >= 0 && hazeScoreValue <= 500
      ? Math.round(hazeScoreValue)
      : null;
  // One-line haze early-warning summary from the frontend (NASA FIRMS).
  // Treated as untrusted display text: length-capped, never executed.
  const hazeOutlook =
    typeof input.hazeOutlook === "string" && input.hazeOutlook.length > 0
      ? input.hazeOutlook.slice(0, 600)
      : null;

  if (hourly.length === 0) {
    return resp(400, { error: "No hourly heat data provided." });
  }

  const peak = peakWindow(hourly);
  const peakHumidity = Math.max(
    ...hourly.map((h) => Number(h.humidity) || 0)
  );

  // Try Bedrock. Any failure (access, timeout, bad parse) -> fallback.
  try {
    const plan = await generateWithNova({
      city,
      jobType: effectiveJob,
      age,
      shiftStart,
      shiftEnd,
      hourly,
      peak,
      peakHumidity,
      hazeScore,
      hazeOutlook,
    });
    return resp(200, { plan, source: "ai" });
  } catch (err) {
    console.error("Bedrock/plan generation failed, using fallback:", err);
    const plan = fallbackPlan({
      jobType: effectiveJob,
      hourly,
      peak,
      peakHumidity,
      age,
      hazeScore,
    });
    return resp(200, { plan, source: "fallback" });
  }
};

// ---------------------------------------------------------------------------
// Nova Lite
// ---------------------------------------------------------------------------

async function generateWithNova({
  city,
  jobType,
  age,
  shiftStart,
  shiftEnd,
  hourly,
  peak,
  peakHumidity,
  hazeScore,
  hazeOutlook,
}) {
  const table = hourly
    .map(
      (h) =>
        `${hourLabel(h.hour)}: ${Math.round(h.tempC)}C air, ${
          h.humidity
        }% humidity, feels ${Math.round(h.heatIndexC)}C (${h.band})`
    )
    .join("\n");

  const hazeLine =
    hazeScore == null
      ? `Haze score: no air-quality data.`
      : `Haze score: ${hazeScore} on the 0–500 US AQI scale (${aqiLabel(hazeScore)}).`;

  const outlookLine =
    hazeOutlook == null
      ? `Haze outlook: no live fire data.`
      : `Haze outlook: ${hazeOutlook}`;

  const ageLine =
    age == null
      ? `Worker age: not given.`
      : age >= 60
        ? `Worker age: ${age}. Older adults overheat faster, feel thirst late, and are at higher heatstroke risk.`
        : age < 18
          ? `Worker age: ${age}. Young workers need extra water reminders and shade breaks.`
          : `Worker age: ${age}.`;

  const userPrompt = [
    `Worker: ${jobType} in ${city}.`,
    `Shift: ${shiftStart || "start"} to ${shiftEnd || "end"}.`,
    ageLine,
    hazeLine,
    outlookLine,
    ``,
    `Today's hourly heat index for the shift hours only:`,
    table,
    ``,
    peak
      ? `Peak danger window: ${hourLabel(peak.startHour)} to ${hourLabel(
          peak.endHour
        )} (feels up to ${Math.round(peak.maxHiC)}C).`
      : `No extreme peak today, but stay careful.`,
    ``,
    `Write a heat-safety plan for THIS worker. Return ONLY valid JSON (no`,
    `markdown, no code fences) with exactly this shape:`,
    `{`,
    `  "riskSummary": ["line 1", "line 2", "line 3", "line 4"],`,
    `  "timeline": [{"label":"9am-11am","action":"Work","note":"short note"}],`,
    `  "warningSigns": ["sign 1","sign 2","sign 3","sign 4","sign 5"],`,
    `  "ifSymptoms": ["step 1","step 2","step 3"]`,
    `}`,
    `Rules:`,
    `- riskSummary: exactly 4 lines, plain words, no jargon. Every line must`,
    `  be specific to THIS worker, THIS city, and TODAY's numbers — dynamic,`,
    `  never generic filler.`,
    `- Line 1 MUST start with "As a ${jobType}," and include the city, the`,
    `  peak feels-like temperature, and the peak window hours.`,
    `- Line 2 MUST name the single most important action for THIS worker,`,
    `  tied to the peak window hours (e.g. when to rest, how often to drink).`,
    age != null
      ? `- Line 3 MUST be personal to the worker's age (${age}):`
      : `- Line 3 MUST give the second most important action for this worker's job. The worker's age was NOT given — do NOT mention age anywhere in this line:`,
    age != null && age >= 60
      ? `-   older adults overheat faster and feel thirst late — tell them plainly.`
      : age != null && age < 18
        ? `-   young workers need extra water reminders and shade breaks — say so.`
        : `-   give the second most important action for this worker's job.`,
    `- Line 4 MUST react to today's air:`,
    hazeScore != null && hazeScore > 100
      ? `-   haze score is ${hazeScore} (${aqiLabel(hazeScore)} on the US AQI scale) — give mask/breathing guidance.`
      : hazeScore != null
        ? `-   haze score is ${hazeScore} (${aqiLabel(hazeScore)} on the US AQI scale) — state plainly that the air is okay today and no mask is needed.`
        : `-   use today's peak humidity (${peakHumidity}%): if humid, warn that sweat won't cool them; if dry, remind them they dehydrate without feeling it.`,
    `- timeline: cover EXACTLY the shift, ${shiftStart || "start"} to ` +
      `${shiftEnd || "end"} — one block per 1-2 hours, action is Work, Rest, or Hydrate. ` +
      `The first block starts at the shift start and the last block ends at the shift end. ` +
      `NEVER include hours outside this range.`,
    `- EVERY timeline note must be specific to that block: cite the feels-like`,
    `  temperature for those hours AND one concrete instruction with a quantity.`,
    `  GOOD: "Feels 43°C 1-3pm: stop work, sit in shade 30 min, drink 500ml water."`,
    `  NEVER write generic filler: "Work in shaded areas." / "Take a 30-minute`,
    `  break in the shade." / "Drink water regularly."`,
    peak != null
      ? `- PEAK RULE — no exceptions: the peak heat window is ` +
        `${hourLabel(peak.startHour)}-${hourLabel(peak.endHour)} (feels-like up to ` +
        `${Math.round(peak.maxHiC)}°C). Every timeline block overlapping these hours ` +
        `MUST have action "Rest" — NEVER "Work". Working through the peak is how ` +
        `heatstroke happens.`
      : `- No dangerous peak window today: distribute Work, Rest and Hydrate ` +
        `sensibly, with a Rest or Hydrate block at least every 2 hours.`,
    age != null && age >= 60
      ? `- The worker is ${age}: schedule a Rest or Hydrate block at least ` +
        `every hour, and say the age reason plainly in 2-3 notes (e.g. "At ` +
        `${age}, rest even if you feel fine — heat hits faster"). Do NOT repeat ` +
        `the same sentence in every block.`
      : null,
    hazeScore != null && hazeScore > 100
      ? `- Haze score is ${hazeScore} on the US AQI scale (${aqiLabel(hazeScore)}): add mask/breathing advice in one timeline note.`
      : null,
    hazeOutlook != null
      ? `- A haze outlook line is given above (live fire data). If it says ` +
        `smoke is drifting toward the city, add one short timeline note ` +
        `telling the worker to watch for haze arriving and to mask up if ` +
        `the air turns smoky — call the arrival time a rough estimate, ` +
        `never a promise. If it says smoke is drifting away, say nothing ` +
        `about it.`
      : null,
    `- warningSigns: exactly 5 heatstroke warning signs, plain words.`,
    `- ifSymptoms: what to do if symptoms appear. Short steps.`,
    `- No text outside the JSON.`,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const payload = {
    system: [{ text: SYSTEM_PROMPT }],
    messages: [{ role: "user", content: [{ text: userPrompt }] }],
    inferenceConfig: { maxTokens: 1400, temperature: 0.4, topP: 0.9 },
  };

  const command = new InvokeModelCommand({
    modelId: MODEL_ID,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify(payload),
  });

  const out = await bedrock.send(command);
  const decoded = JSON.parse(new TextDecoder().decode(out.body));
  const text = decoded?.output?.message?.content?.[0]?.text ?? "";

  const plan = parsePlan(text);
  if (!plan) throw new Error("Could not parse a valid plan from Nova output");
  return plan;
}

/** Pull JSON out of the model text and validate it into a Plan. */
function parsePlan(text) {
  if (!text) return null;
  // Strip code fences if present, then grab the outermost {...}.
  const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;

  let obj;
  try {
    obj = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }

  const riskSummary = asStringArray(obj.riskSummary).slice(0, 4);
  const warningSigns = asStringArray(obj.warningSigns).slice(0, 5);
  const ifSymptoms = asStringArray(obj.ifSymptoms);
  const timeline = Array.isArray(obj.timeline)
    ? obj.timeline
        .map((t) => ({
          label: str(t?.label),
          action: str(t?.action),
          note: str(t?.note),
        }))
        .filter((t) => t.label || t.action || t.note)
    : [];

  // Minimum viable plan — otherwise treat as a parse failure and fall back.
  if (
    riskSummary.length < 2 ||
    timeline.length < 1 ||
    warningSigns.length < 3 ||
    ifSymptoms.length < 1
  ) {
    return null;
  }

  return { riskSummary, timeline, warningSigns, ifSymptoms };
}

// ---------------------------------------------------------------------------
// Fallback — deterministic plan built from the bands. Never a blank screen.
// ---------------------------------------------------------------------------

function fallbackPlan({ jobType, hourly, peak, peakHumidity, age, hazeScore }) {
  const maxHi = Math.max(...hourly.map((h) => h.heatIndexC));
  const worstBand = bandForC(maxHi);
  const senior = age != null && age >= 60;
  const peakHum = Number.isFinite(peakHumidity) ? Math.round(peakHumidity) : null;

  const peakRange = peak
    ? `Hottest from ${hourLabel(peak.startHour)} to ${hourLabel(peak.endHour)}.`
    : `No extreme peak today.`;

  const riskSummary = [
    `As a ${jobType.toLowerCase()}, ${peakRange} It feels up to ${Math.round(maxHi)}°C in the hottest hours.`,
    peak && maxHi >= 39
      ? `Rest in shade through the peak window — this is the most dangerous part of your shift.`
      : `Drink water every 15–20 minutes through the hot hours, not just when thirsty.`,
    senior
      ? `At ${age}, you overheat faster and feel thirst late — take shade breaks even before you feel tired.`
      : age != null
        ? `At ${age}, set a timer if you can — it's easy to lose track of water when you're busy.`
        : `If you stop sweating or feel dizzy, stop work and cool down right away.`,
    hazeScore != null && hazeScore > 100
      ? `Haze score is ${hazeScore} on the US AQI scale (${aqiLabel(hazeScore).toLowerCase()}) — wear a mask outdoors and breathe through your nose.`
      : peakHum != null && peakHum >= 70
        ? `Humidity hits ${peakHum}% — sweat won't cool you well today, so shade breaks matter more.`
        : `Dry heat dehydrates silently — sip water steadily even if you don't feel sweaty.`,
  ];

  const timeline = hourly.map((h) => {
    const b = bandForC(h.heatIndexC);
    let action = "Work";
    let note = `Feels ${Math.round(h.heatIndexC)}°C. Drink water.`;
    if (h.heatIndexC >= 39) {
      action = "Rest";
      note = `Feels ${Math.round(
        h.heatIndexC
      )}°C — too hot. Rest in shade. Sip water often.`;
    } else if (h.heatIndexC >= 32) {
      action = "Hydrate";
      note = `Feels ${Math.round(
        h.heatIndexC
      )}°C. Slow down. Drink water every 15–20 min. Find shade.`;
    }
    if (senior && (action === "Work" || action === "Hydrate")) {
      note += ` At ${age}, rest even if you feel fine.`;
    }
    return {
      label: hourLabel(h.hour),
      action,
      note: `${b.label}. ${note}`,
    };
  });

  const warningSigns = [
    "Headache or dizziness",
    "Fast heartbeat",
    "Nausea or vomiting",
    "Hot, dry skin or heavy sweating that stops",
    "Confusion or fainting",
  ];

  const ifSymptoms = [
    "Stop work and move to shade or a cool place.",
    "Loosen clothes. Pour or wipe cool water on skin.",
    "Sip water slowly if awake and alert.",
    "If confused, fainting, or not improving, call emergency help now.",
  ];

  // Nudge the first line if the worst band is already dangerous.
  if (worstBand.label === "Extreme danger") {
    riskSummary[0] = `Dangerous heat today — feels up to ${Math.round(
      maxHi
    )}°C. Avoid heavy work.`;
  }

  return { riskSummary, timeline, warningSigns, ifSymptoms };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function peakWindow(hourly) {
  if (hourly.length === 0) return null;
  let maxHiC = -Infinity;
  for (const h of hourly) if (h.heatIndexC > maxHiC) maxHiC = h.heatIndexC;
  // Only call it a "danger window" if it actually crosses into caution+.
  if (maxHiC < 32) {
    const hot = hourly.filter((h) => h.heatIndexC >= 27);
    if (hot.length === 0) return null;
    return {
      startHour: hot[0].hour,
      endHour: hot[hot.length - 1].hour,
      maxHiC,
    };
  }
  const danger = hourly.filter((h) => h.heatIndexC >= 32);
  return {
    startHour: danger[0].hour,
    endHour: danger[danger.length - 1].hour,
    maxHiC,
  };
}

function bandForC(hiC) {
  if (hiC >= 51) return { label: "Extreme danger" };
  if (hiC >= 39) return { label: "Danger" };
  if (hiC >= 32) return { label: "Extreme caution" };
  if (hiC >= 27) return { label: "Caution" };
  return { label: "Safe" };
}

/** Short US-AQI category for prompt context. */
function aqiLabel(aqi) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

function hourLabel(hour) {
  const h = Number(hour);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const ampm = h < 12 ? "am" : "pm";
  return `${h12}${ampm}`;
}

function asStringArray(v) {
  if (!Array.isArray(v)) return [];
  return v.map((x) => str(x)).filter(Boolean);
}

/** Parse a finite number from JSON number/string input; reject blanks/junk. */
function toFiniteNumber(v) {
  if (typeof v !== "number" && typeof v !== "string") return null;
  if (typeof v === "string" && !v.trim()) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function str(v) {
  return typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
}

function resp(statusCode, bodyObj) {
  return { statusCode, headers: CORS, body: JSON.stringify(bodyObj) };
}
