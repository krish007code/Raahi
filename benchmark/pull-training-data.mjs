// Raahi — SageMaker training data pull
//
// Fetches ECMWF IFS Previous Runs (forecast at 24h/48h/72h lead) and
// ERA5 archive (reanalysis "ground truth") for Zojila Pass, then writes
// a CSV suitable for SageMaker Canvas regression.
//
// What it produces
// ─────────────────
// benchmark/training-data.csv with columns:
//   date, hour, month, day_of_year,
//   forecast_d1_temp, forecast_d2_temp, forecast_d3_temp,  ← ECMWF predictions
//   forecast_d1_snowfall, forecast_d2_snowfall,             ← snowfall where available
//   wind_d1, cloud_cover_d1,                                ← extra features
//   era5_temp,                                              ← TARGET (what ECMWF missed)
//   era5_snowfall,
//   bias_d1_temp                                            ← derived: forecast_d1 - era5
//
// SageMaker Canvas setup
// ───────────────────────
//   1. Upload training-data.csv to Canvas
//   2. Create a new model: Predictive analysis → Regression
//   3. Target column: era5_temp
//   4. Remove columns: date, bias_d1_temp (leakage)
//   5. Keep: hour, month, day_of_year, all forecast_* columns, wind_d1, cloud_cover_d1
//   6. Build with Standard mode
//   7. Note the RMSE for forecast_d1_temp vs era5_temp (baseline) and
//      the Canvas model RMSE — the difference is your improvement claim
//
// Run:  node benchmark/pull-training-data.mjs
// Needs: Node 18+, internet access, ~5 minutes

import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const LAT   = 34.27889;
const LON   = 75.47194;
const ELEV  = 3528;         // Zojila Pass elevation (m)

// Previous Runs API: start from first date ECMWF IFS 0.4° is confirmed usable
const START_DATE = "2024-01-19";
// Pull up to yesterday
const END_DATE   = (() => {
  const d = new Date();
  d.setDate(d.getDate() - 2); // ERA5 has ~5-day lag; stay safe
  return d.toISOString().slice(0, 10);
})();

const CHUNK_DAYS = 90; // Open-Meteo max range per request

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86_400_000);
}

function dateChunks(start, end, size) {
  const chunks = [];
  let cur = start;
  while (cur < end) {
    const next = addDays(cur, size);
    chunks.push([cur, next > end ? end : next]);
    cur = addDays(cur, size);
  }
  return chunks;
}

// ---------------------------------------------------------------------------
// API fetch helpers
// ---------------------------------------------------------------------------

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

/** ECMWF IFS Previous Runs — forecast at 24/48/72h lead time.
 *  Tries ecmwf_ifs04 first; if all values are null falls back to ecmwf_ifs025. */
async function fetchPreviousRuns(start, end) {
  for (const model of ["ecmwf_ifs04", "ecmwf_ifs025"]) {
    const url =
      `https://previous-runs-api.open-meteo.com/v1/forecast` +
      `?latitude=${LAT}&longitude=${LON}&elevation=${ELEV}` +
      `&hourly=temperature_2m_previous_day1,temperature_2m_previous_day2,temperature_2m_previous_day3` +
      `,wind_speed_10m_previous_day1,cloud_cover_previous_day1` +
      `&start_date=${start}&end_date=${end}` +
      `&timezone=Asia%2FKolkata&models=${model}`;
    const data = await fetchJSON(url);
    const temps = data?.hourly?.temperature_2m_previous_day1 ?? [];
    const hasData = temps.some((v) => v != null && Number.isFinite(Number(v)));
    if (hasData) return { data, model };
  }
  return { data: null, model: null };
}

/** ERA5 archive — reanalysis "ground truth". */
async function fetchERA5(start, end) {
  const url =
    `https://archive-api.open-meteo.com/v1/archive` +
    `?latitude=${LAT}&longitude=${LON}&elevation=${ELEV}` +
    `&hourly=temperature_2m,snowfall` +
    `&start_date=${start}&end_date=${end}` +
    `&timezone=Asia%2FKolkata&models=era5`;
  return fetchJSON(url);
}

// ---------------------------------------------------------------------------
// Row builder
// ---------------------------------------------------------------------------

function safeVal(arr, i) {
  const v = arr?.[i];
  return v != null && Number.isFinite(Number(v)) ? Number(v) : null;
}

function buildRows(prevResult, era5Data) {
  const p = prevResult?.data?.hourly ?? {};
  const e = era5Data?.hourly ?? {};

  const times = p.time ?? [];
  const rows  = [];

  for (let i = 0; i < times.length; i++) {
    const t    = times[i];
    const date = t.slice(0, 10);
    const hour = Number(t.slice(11, 13));
    const mo   = new Date(date + "T00:00:00Z");
    const month    = mo.getUTCMonth() + 1;
    const dayOfYear = Math.floor((mo - new Date(`${mo.getUTCFullYear()}-01-01T00:00:00Z`)) / 86_400_000) + 1;

    const fd1t  = safeVal(p.temperature_2m_previous_day1,  i);
    const fd2t  = safeVal(p.temperature_2m_previous_day2,  i);
    const fd3t  = safeVal(p.temperature_2m_previous_day3,  i);
    const wind1 = safeVal(p.wind_speed_10m_previous_day1,  i);
    const cld1  = safeVal(p.cloud_cover_previous_day1,     i);

    const era5t = safeVal(e.temperature_2m, i);
    const era5s = safeVal(e.snowfall,        i);

    if (fd1t === null || era5t === null) continue;

    const biasD1 = fd1t - era5t;

    rows.push([
      date, hour, month, dayOfYear,
      fd1t, fd2t ?? "", fd3t ?? "",
      wind1 ?? "", cld1 ?? "",
      era5t, era5s ?? "",
      biasD1.toFixed(2),
    ].join(","));
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const HEADER = [
  "date", "hour", "month", "day_of_year",
  "forecast_d1_temp", "forecast_d2_temp", "forecast_d3_temp",
  "wind_d1", "cloud_cover_d1",
  "era5_temp",
  "era5_snowfall",
  "bias_d1_temp",
].join(",");

const totalDays = daysBetween(START_DATE, END_DATE);
console.log(`\nRaahi — SageMaker Training Data Pull`);
console.log(`Location : Zojila Pass (${LAT}°N, ${LON}°E, ${ELEV}m)`);
console.log(`Period   : ${START_DATE} → ${END_DATE} (${totalDays} days)`);
console.log(`Fetching in ${Math.ceil(totalDays / CHUNK_DAYS)} chunks of ${CHUNK_DAYS} days...\n`);

const chunks  = dateChunks(START_DATE, END_DATE, CHUNK_DAYS);
const allRows = [];
let chunkNum  = 0;

for (const [start, end] of chunks) {
  chunkNum++;
  process.stdout.write(`  [${chunkNum}/${chunks.length}] ${start} → ${end} ... `);

  try {
    const [prevResult, era5Data] = await Promise.all([
      fetchPreviousRuns(start, end),
      fetchERA5(start, end),
    ]);

    const model = prevResult?.model ?? "none";
    const rows  = buildRows(prevResult, era5Data);
    allRows.push(...rows);
    console.log(`${rows.length} rows  [${model}]`);
  } catch (err) {
    console.log(`FAILED — ${err.message}`);
  }
}

console.log(`\nTotal rows collected : ${allRows.length}`);

if (allRows.length === 0) {
  console.error("\nNo rows collected — check network or API availability.");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Write CSV
// ---------------------------------------------------------------------------

const outPath = join(__dirname, "training-data.csv");
const csv     = [HEADER, ...allRows].join("\n") + "\n";
writeFileSync(outPath, csv, "utf8");

console.log(`CSV written          : benchmark/training-data.csv`);
console.log(`\n── Next steps ───────────────────────────────────────────────`);
console.log(`1. Open AWS Console → SageMaker → Canvas`);
console.log(`2. Create dataset → upload training-data.csv`);
console.log(`3. Create model → Predictive analysis → Regression`);
console.log(`4. Target column   : era5_temp`);
console.log(`5. Drop columns    : date, bias_d1_temp  (would leak the target)`);
console.log(`6. Features to keep: hour, month, day_of_year,`);
console.log(`                     forecast_d1_temp, forecast_d2_temp, forecast_d3_temp,`);
console.log(`                     wind_d1, cloud_cover_d1`);
console.log(`7. Build with Standard mode (may take 20–45 min)`);
console.log(`8. After build: compare Canvas RMSE vs. the naive baseline RMSE`);
console.log(`   Baseline RMSE = std dev of bias_d1_temp column in the CSV`);
console.log(`   (run: node -e "const d=require('fs').readFileSync('benchmark/training-data.csv','utf8').split('\\n').slice(1).filter(Boolean).map(r=>parseFloat(r.split(',').at(-1)));const m=d.reduce((a,v)=>a+v,0)/d.length;console.log('Mean bias:',m.toFixed(3),'°C  RMSE:',Math.sqrt(d.reduce((a,v)=>a+(v-m)**2,0)/d.length).toFixed(3),'°C')")`);
console.log(`─────────────────────────────────────────────────────────────\n`);
