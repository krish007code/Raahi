// Raahi — Pass Condition Engine Benchmark
//
// Tests passabilityScore() against five real Zojila Pass closure incidents
// where ground truth (closed/restricted) is known from news/police reports.
//
// Run:  node benchmark/validate.mjs
// Needs: Node 18+, internet access (Open-Meteo archive, free, no key)

// ---------------------------------------------------------------------------
// Known incidents (ground truth)
// ---------------------------------------------------------------------------

const INCIDENTS = [
  {
    id: 1,
    date: "2023-12-23",
    label: "23 Dec 2023 — Police RED status at 07:45",
    source: "District Police Kargil advisory",
    knownClosureHour: 7,   // RED issued at 07:45
    expectedWorstBand: "hold",
  },
  {
    id: 2,
    date: "2024-02-10",
    label: "10 Feb 2024 — Full day closure, snow + slippery",
    source: "District Police Kargil advisory",
    knownClosureHour: 8,
    expectedWorstBand: "hold",
  },
  {
    id: 3,
    date: "2024-11-11",
    label: "11 Nov 2024 — Temporary closure, cleared next morning",
    source: "ETV Bharat",
    knownClosureHour: 10,
    expectedWorstBand: "hold",
  },
  {
    id: 4,
    date: "2024-12-27",
    label: "27 Dec 2024 — ~15 inches snow, highway closed",
    source: "Greater Kashmir / Daily Excelsior",
    knownClosureHour: 14,
    expectedWorstBand: "closed",
  },
  {
    id: 5,
    date: "2026-12-12",
    label: "12 Dec 2026 — 800+ passengers, 200+ vehicles stranded",
    source: "Greater Kashmir / Tribune India",
    knownClosureHour: 18,
    expectedWorstBand: "hold",
  },
  {
    id: 6,
    date: "2023-10-10",
    label: "10 Oct 2023 — Traffic stopped at 08:13, fresh snowfall + slippery",
    source: "District Police Kargil (Twitter/X) + ANI / Times of India",
    knownClosureHour: 8,
    expectedWorstBand: "hold",
  },
];

// ---------------------------------------------------------------------------
// Zojila Pass coordinates
// ---------------------------------------------------------------------------

const LAT = 34.26;
const LON = 75.48;

// ---------------------------------------------------------------------------
// Passability thresholds — exact copy from web/src/lib/pass.ts
// ---------------------------------------------------------------------------

const THRESHOLDS = {
  snowfall:   { chains: 1,   hold: 2,   closed: 5   },
  tempC:      { chains: -3,  hold: -6,  closed: -10 },
  windspeed:  { chains: 30,  hold: 50,  closed: 70  },
  visibility: { go: 500,     chains: 200, hold: 100  },
};

const ORDER = ["go", "chains", "hold", "closed"];

function snowfallBand(s)    {
  if (s >= THRESHOLDS.snowfall.closed)  return "closed";
  if (s >= THRESHOLDS.snowfall.hold)    return "hold";
  if (s >= THRESHOLDS.snowfall.chains)  return "chains";
  return "go";
}
function tempBand(t) {
  if (t <= THRESHOLDS.tempC.closed)     return "closed";
  if (t <= THRESHOLDS.tempC.hold)       return "hold";
  if (t <= THRESHOLDS.tempC.chains)     return "chains";
  return "go";
}
function windBand(w) {
  if (w >= THRESHOLDS.windspeed.closed) return "closed";
  if (w >= THRESHOLDS.windspeed.hold)   return "hold";
  if (w >= THRESHOLDS.windspeed.chains) return "chains";
  return "go";
}
function visBand(v) {
  if (v < THRESHOLDS.visibility.hold)   return "closed";
  if (v < THRESHOLDS.visibility.chains) return "hold";
  if (v < THRESHOLDS.visibility.go)     return "chains";
  return "go";
}

function passabilityScore(tempC, snowfall, windspeed, visibility) {
  const scores = [snowfallBand(snowfall), tempBand(tempC), windBand(windspeed), visBand(visibility)];
  return scores.reduce((w, c) => ORDER.indexOf(c) > ORDER.indexOf(w) ? c : w, "go");
}

function drivingReason(tempC, snowfall, windspeed, visibility, band) {
  if (band === "go") return "All conditions within safe limits";
  if (snowfall  >= THRESHOLDS.snowfall.closed)   return `Snowfall ${snowfall.toFixed(2)} cm/hr (≥ ${THRESHOLDS.snowfall.closed} threshold)`;
  if (windspeed >= THRESHOLDS.windspeed.closed)  return `Wind ${Math.round(windspeed)} km/h (≥ ${THRESHOLDS.windspeed.closed} threshold)`;
  if (visibility < THRESHOLDS.visibility.hold)   return `Visibility ${Math.round(visibility)} m (< ${THRESHOLDS.visibility.hold} threshold)`;
  if (tempC      <= THRESHOLDS.tempC.closed)     return `Temp ${tempC.toFixed(1)}°C (≤ ${THRESHOLDS.tempC.closed} threshold)`;
  if (snowfall  >= THRESHOLDS.snowfall.hold)     return `Snowfall ${snowfall.toFixed(2)} cm/hr (≥ ${THRESHOLDS.snowfall.hold} threshold)`;
  if (windspeed >= THRESHOLDS.windspeed.hold)    return `Wind ${Math.round(windspeed)} km/h (≥ ${THRESHOLDS.windspeed.hold} threshold)`;
  if (visibility < THRESHOLDS.visibility.chains) return `Visibility ${Math.round(visibility)} m (< ${THRESHOLDS.visibility.chains} threshold)`;
  if (tempC      <= THRESHOLDS.tempC.hold)       return `Temp ${tempC.toFixed(1)}°C (≤ ${THRESHOLDS.tempC.hold} threshold)`;
  if (snowfall  >= THRESHOLDS.snowfall.chains)   return `Snowfall ${snowfall.toFixed(2)} cm/hr (≥ ${THRESHOLDS.snowfall.chains} threshold)`;
  if (windspeed >= THRESHOLDS.windspeed.chains)  return `Wind ${Math.round(windspeed)} km/h (≥ ${THRESHOLDS.windspeed.chains} threshold)`;
  if (visibility < THRESHOLDS.visibility.go)     return `Visibility ${Math.round(visibility)} m (< ${THRESHOLDS.visibility.go} threshold)`;
  if (tempC      <= THRESHOLDS.tempC.chains)     return `Temp ${tempC.toFixed(1)}°C (≤ ${THRESHOLDS.tempC.chains} threshold)`;
  return "Multiple marginal conditions";
}

// ---------------------------------------------------------------------------
// Open-Meteo archive fetch
// ---------------------------------------------------------------------------

async function fetchHistoricalPass(date) {
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${LAT}&longitude=${LON}` +
    `&start_date=${date}&end_date=${date}` +
    `&hourly=temperature_2m,snowfall,windspeed_10m,visibility,precipitation` +
    `&timezone=Asia%2FKolkata`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Archive fetch failed (${res.status}) for ${date}`);
  const data = await res.json();

  const times       = data?.hourly?.time       ?? [];
  const temps       = data?.hourly?.temperature_2m ?? [];
  const snowfalls   = data?.hourly?.snowfall    ?? [];
  const winds       = data?.hourly?.windspeed_10m ?? [];
  const visibilities= data?.hourly?.visibility  ?? [];

  return times.map((time, i) => ({
    hour:        Number(time.slice(11, 13)),
    time,
    tempC:       temps[i]        ?? 0,
    snowfall:    snowfalls[i]    ?? 0,
    windspeed:   winds[i]        ?? 0,
    visibility:  visibilities[i] ?? 9999,
    band:        passabilityScore(temps[i] ?? 0, snowfalls[i] ?? 0, winds[i] ?? 0, visibilities[i] ?? 9999),
  }));
}

// ---------------------------------------------------------------------------
// Evaluate one incident
// ---------------------------------------------------------------------------

function evaluate(incident, hourly) {
  const ORDER_IDX = (b) => ORDER.indexOf(b);

  // Worst band across the whole day
  const worstBand = hourly.reduce((w, h) => ORDER_IDX(h.band) > ORDER_IDX(w) ? h.band : w, "go");

  // First hour that hits hold or worse
  const firstWarning = hourly.find((h) => ORDER_IDX(h.band) >= ORDER_IDX("hold"));

  // Band at the known closure hour
  const atClosure = hourly.find((h) => h.hour === incident.knownClosureHour);

  // Did we predict at least the expected band somewhere in the day?
  const predicted = ORDER_IDX(worstBand) >= ORDER_IDX(incident.expectedWorstBand);

  // Did we warn BEFORE or AT the known closure hour?
  const earlyWarning = firstWarning
    ? firstWarning.hour <= incident.knownClosureHour
    : false;

  return { worstBand, firstWarning, atClosure, predicted, earlyWarning };
}

// ---------------------------------------------------------------------------
// Pretty print
// ---------------------------------------------------------------------------

const BAND_EMOJI = { go: "🟢", chains: "🟡", hold: "🟠", closed: "🔴" };
const BAND_LABEL = { go: "GO", chains: "CHAINS", hold: "HOLD", closed: "CLOSED" };

function hourLabel(h) {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2)}${h < 12 ? "am" : "pm"}`;
}

function leadTimeLabel(lead) {
  if (lead > 0) return `${lead} hour(s) BEFORE`;
  return "AT";
}

function earlyWarningLabel(result) {
  if (result.earlyWarning) return "✅ early warning";
  if (result.firstWarning) return "⚠️  late warning";
  return "❌ no warning";
}

function printIncident(incident, hourly, result) {
  console.log(`\n${"─".repeat(72)}`);
  console.log(`Incident ${incident.id}: ${incident.label}`);
  console.log(`Source: ${incident.source}`);
  console.log(`${"─".repeat(72)}`);
  console.log(`Hour  | Temp°C  | Snow cm/h | Wind km/h | Vis m   | Band`);
  console.log(`------|---------|-----------|-----------|---------|--------`);

  for (const h of hourly) {
    const isClosureHour = h.hour === incident.knownClosureHour;
    const reason = h.band !== "go" ? `  ← ${drivingReason(h.tempC, h.snowfall, h.windspeed, h.visibility, h.band)}` : "";
    const marker = isClosureHour ? " ◄ KNOWN CLOSURE" : "";
    console.log(
      `${hourLabel(h.hour).padEnd(5)} | ${h.tempC.toFixed(1).padStart(7)} | ` +
      `${h.snowfall.toFixed(2).padStart(9)} | ${Math.round(h.windspeed).toString().padStart(9)} | ` +
      `${Math.round(h.visibility).toString().padStart(7)} | ` +
      `${BAND_EMOJI[h.band]} ${BAND_LABEL[h.band]}${marker}${reason}`
    );
  }

  console.log();
  console.log(`Worst band today:    ${BAND_EMOJI[result.worstBand]} ${BAND_LABEL[result.worstBand]}`);
  console.log(`Expected (≥):        ${BAND_EMOJI[incident.expectedWorstBand]} ${BAND_LABEL[incident.expectedWorstBand]}`);

  if (result.firstWarning) {
    console.log(`First HOLD+ warning: ${hourLabel(result.firstWarning.hour)} (known closure: ${hourLabel(incident.knownClosureHour)})`);
    const lead = incident.knownClosureHour - result.firstWarning.hour;
    if (result.earlyWarning) {
      console.log(`⏱  Engine warned ${leadTimeLabel(lead)} the known closure hour.`);
    } else {
      console.log(`⚠️  Engine warned AFTER the known closure hour.`);
    }
  } else {
    console.log(`First HOLD+ warning: none`);
  }

  if (result.atClosure) {
    console.log(`Band at closure hour (${hourLabel(incident.knownClosureHour)}): ${BAND_EMOJI[result.atClosure.band]} ${BAND_LABEL[result.atClosure.band]}`);
  }

  const pass = result.predicted ? "✅ PASS" : "❌ FAIL";
  console.log(`\nResult: ${pass}  |  ${earlyWarningLabel(result)}`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

console.log("═".repeat(72));
console.log("  RAAHI — PASS CONDITION ENGINE BENCHMARK");
console.log("  Zojila Pass (34.26°N, 75.48°E) — Historical Validation");
console.log("═".repeat(72));

let passed = 0;
let earlyWarnings = 0;

// Fetch all incidents in parallel, then process sequentially.
const fetchResults = await Promise.all(
  INCIDENTS.map(async (incident) => {
    console.log(`\nFetching archive data for ${incident.date}…`);
    try {
      const hourly = await fetchHistoricalPass(incident.date);
      return { incident, hourly, error: null };
    } catch (err) {
      return { incident, hourly: null, error: err };
    }
  })
);

for (const { incident, hourly, error } of fetchResults) {
  if (error || !hourly) {
    console.error(`\n❌ Failed to fetch data for Incident ${incident.id} (${incident.date}): ${error?.message ?? "unknown error"}`);
    continue;
  }
  const result = evaluate(incident, hourly);
  printIncident(incident, hourly, result);
  if (result.predicted) passed++;
  if (result.earlyWarning) earlyWarnings++;
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

console.log(`\n${"═".repeat(72)}`);
console.log(`  BENCHMARK SUMMARY`);
console.log(`${"═".repeat(72)}`);
console.log(`  Total incidents tested : ${INCIDENTS.length}`);
console.log(`  Correctly flagged      : ${passed} / ${INCIDENTS.length}`);
console.log(`  Early warnings issued  : ${earlyWarnings} / ${INCIDENTS.length}`);
console.log(`  Accuracy               : ${Math.round((passed / INCIDENTS.length) * 100)}%`);
console.log(`${"═".repeat(72)}\n`);
