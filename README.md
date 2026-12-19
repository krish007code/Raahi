# Raahi — Himalayan Pass Safety Advisor

**Live:** https://raahi.amplify.app  
**Rescue dashboard:** https://raahi.amplify.app/rescue  
**Emergency / Stranded:** https://raahi.amplify.app/stranded  
<sub>Presentation deck: [rahee-cleaned.pdf](./docs/rahee-cleaned.pdf)</sub>

---

## The Problem

On 12 December 2026, 800+ passengers and 200+ vehicles were trapped between Ranga Morh and Zero Point on the Zojila Pass corridor (NH-1, Srinagar–Leh Highway) during active snowfall. Three agencies — J&K Police, BRO, and SDRF — had to coordinate snow-clearance and human evacuation simultaneously with no shared operational picture.

Three distinct failures caused this, and the same pattern repeats on every Himalayan pass:

1. **Late Traffic Gating** — Vehicles were already deep inside the pass when snowfall made it impassable. Checkpoints rely on manual observation with no automated threshold.
2. **Zero Passenger Triage** — Once stranded across a 15 km mountain stretch with patchy cell coverage, rescue teams cannot quickly identify which vehicle has a medical emergency, an infant, or a vehicle about to run out of fuel and heat.
3. **Fragmented Multi-Agency Coordination** — BRO clears snow, J&K Police manages traffic, SDRF evacuates civilians. Without a single shared live picture, teams cannot prioritise who to reach first.

---

## What Raahi Does

### 1. Pass Entry Advisor (solves Gap 1)

A driver or checkpoint officer types a pass name. Raahi:

- Fuzzy-matches against a database of **9 known Himalayan passes** (tolerates typos like "zohila" → "Zojila")
- Fetches live hourly weather from **two independent models in parallel** (ECMWF IFS + Google WeatherNext 3)
- Applies an **AutoGluon-trained bias correction** (see Forecasting Engine section)
- Scores each hour as **Go / Chains Required / Hold at Checkpoint / Pass Closed** using fixed, published-standards-based thresholds
- Shows a full-width **band image** (GO.png / CHAINS.png / HOLD.png / CLOSED.png) with a draggable hour scrubber
- Displays **4 parameter tiles** per hour: temperature, snowfall, wind, visibility — plus a 24h snow load tile
- Flags **model disagreement** (amber badge when ECMWF and WeatherNext 3 diverge by >2°C)
- Flags **refreeze risk** and **blowing snow** as physics-derived hazard signals
- Feeds the hourly table into **Amazon Bedrock (Nova Lite)** for a plain-language corridor advisory
- Falls back to a deterministic advisory if Bedrock is unavailable

### 2. Stranded Vehicle Beacon (solves Gap 2)

Accessible via the **"Stranded?"** button in the navbar or directly at `/stranded`. Once a driver is trapped:

- Fills in passenger count and vulnerable occupant flags (medical / infant / elderly / low fuel)
- Taps once — GPS is captured and posted to `raahi-trackLocation` Lambda with a priority score
- Priority scoring: medical+10, infant+7, elderly+5, low fuel+3, default=1
- If data is too weak, a pre-filled SMS/WhatsApp SOS is generated instead
- Data stored in DynamoDB with 6-hour TTL (auto-expires)

### 3. Rescue Dashboard (solves Gap 3)

Open `/rescue` on any device a rescue officer carries:

- Polls `GET ?action=list` on the trackLocation Lambda every 30 seconds
- Shows all active vehicle beacons sorted by priority (medical first)
- Each card: GPS landmark (reverse-geocoded), passenger count, triage flags, time since last ping, one-tap **Call 112** button
- J&K Police, BRO, and SDRF can all see the same list simultaneously

---

## Forecasting Engine

### Multi-Model Blending

Raahi does not use a single weather model. It blends two independent sources:

| Model | Source | What it contributes |
|---|---|---|
| ECMWF IFS 0.25° | Open-Meteo Forecast API | Primary NWP model — temperature, snowfall, wind, visibility |
| Google WeatherNext 3 | Open-Meteo Ensemble Mean API | AI-era model — temperature mean + p10/p90 percentiles |

For each hour the engine takes the **conservative blend** — minimum of the two temperatures (colder = more cautious). The band is scored from blended values, not raw ECMWF.

**Model confidence** per hour: if the two models agree within ±2°C the hour is marked `high confidence`; if they diverge more, `low confidence` with an amber "Models disagree" badge. This turns model uncertainty into actionable information.

### Physics-Derived Hazard Signals

Three additional signals computed from fetched data with no ML:

**Refreeze risk** — temperature crosses 0°C downward from the previous hour. Daytime solar radiation melts surface snow; a subsequent drop below 0°C creates black ice. Invisible in a band-only system.

**24h cumulative snowfall** — archive API called for yesterday's total, added to today's running hourly total. A pass that received 12 cm yesterday and 1 cm/hr today has a far higher surface load than the hourly rate alone suggests.

**Blowing snow proxy** — wind ≥ 25 km/h with existing snow depth > 0. Creates whiteout conditions without any active snowfall. Completely invisible in a precipitation-only system.

### AutoGluon Bias Correction (deployed in Lambda)

SageMaker Canvas compute was unavailable on the new account (all training job quotas at 0 by default). Training used **AutoGluon** — AWS's own open-source AutoML library that powers SageMaker Autopilot's ensembling mode (Apache 2.0 licence, `autogluon.tabular`).

**Training setup:**
- Data: `benchmark/training-data.csv` — 24,786 hours of ECMWF IFS Previous Runs (24/48/72h lead) paired with ERA5 reanalysis, Jan 2024 → Dec 2026, pulled from Open-Meteo's Previous Runs and Archive APIs
- Features: hour, month, day-of-year, forecast at 3 lead times, wind speed, cloud cover
- Target: `era5_temp` (ERA5 reanalysis — the closest available ground truth)
- Split: **chronological 80/20** (no random leakage across time — entire future season held out)
- Models: `WeightedEnsemble_L2` (stacking `CatBoost`, `RandomForestMSE`, `ExtraTreesMSE`, `LightGBMXT`, `LightGBMLarge`, `XGBoost`, `LightGBM`)

**Results (holdout: May–Dec 2026):**

| Model | RMSE | Improvement |
|---|---|---|
| Raw ECMWF IFS d1 (baseline) | 3.864°C | — |
| AutoGluon `WeightedEnsemble_L2` | **2.816°C** | **27.1%** |

**Per-model leaderboard** — AutoGluon reports `score_test` as **negative RMSE**, so the RMSE column below is `abs(score_test)`. Full file, including per-model fit/predict timings: [`benchmark/results/leaderboard.csv`](./benchmark/results/leaderboard.csv).

| Model | Test RMSE (°C) | Val RMSE (°C) | Fit time (s) |
|---|---|---|---|
| `WeightedEnsemble_L2` | **2.816** | 1.282 | 196.2 |
| `CatBoost` | 2.818 | 1.332 | 36.4 |
| `RandomForestMSE` | 2.826 | 1.637 | 2.7 |
| `ExtraTreesMSE` | 2.829 | 1.668 | 1.3 |
| `LightGBMXT` | 2.838 | 1.515 | 36.7 |
| `LightGBMLarge` | 2.857 | 1.330 | 114.2 |
| `XGBoost` | 2.929 | 1.366 | 12.8 |
| `LightGBM` | 2.958 | 1.346 | 32.9 |

`score_val` is AutoGluon's internal random validation split and is optimistic; `score_test` is the chronological May–Dec 2026 holdout and is the number quoted above. The ensemble beats the best single model (`CatBoost`) by only 0.001°C on that holdout — the bias correction itself is doing the work, not the stacking.

The 12×24 bias correction table (month × hour, 288 values) is baked into `web/src/lib/pass.ts` as a constant `BIAS_TABLE`. Every live temperature reading has `applyBiasCorrection(tempC, month, hour)` applied before passability scoring. Training artifacts are uploaded to S3 at `raahi-ml-artifacts-{account}/zojila-pass/`.

The correction has clear physical meaning: ECMWF runs systematically warm at Zojila midday (up to +7°C in November/December) due to coarse grid resolution at 3,528m altitude. The table captures this seasonal-diurnal bias pattern.

To reproduce training: `python3.12 benchmark/train.py`  
To upload artifacts: `bash benchmark/upload-to-s3.sh`

---

## Validation (Pass Condition Engine)

The passability scoring engine was tested against **6 confirmed Zojila Pass closure incidents** (Oct 2023 – Dec 2026), sourced from J&K Police advisories, Greater Kashmir, Tribune India, and ETV Bharat. For each incident, Open-Meteo's historical archive API was used to pull actual hourly data at Zojila's coordinates. The engine's `passabilityScore()` function was run with no tuning or adjustment.

**Result: 6/6 incidents correctly flagged, early warning on every one.**

| Incident | Date | Engine result | Lead time |
|---|---|---|---|
| Fresh snowfall, traffic stopped at 08:13 | 10 Oct 2023 | HOLD | 7 hours early |
| Police RED status at 07:45 | 23 Dec 2023 | CLOSED | 7 hours early |
| Full day closure, snow + ice | 10 Feb 2024 | CLOSED | 8 hours early |
| Temporary closure, cleared next day | 11 Nov 2024 | HOLD | 10 hours early |
| ~15 inches snow, highway closed | 27 Dec 2024 | CLOSED | 14 hours early |
| **800+ passengers stranded** | **12 Dec 2026** | **CLOSED** | **18 hours early** |

Temperature was the dominant variable in all 6 cases (−10°C to −22°C at closure time), confirming that the −10°C closed threshold is grounded in real Zojila conditions. Snowfall, wind, and visibility thresholds are supported by published standards (IMD SOP, Met Office Beaufort scale, UK Highway Code) but have not been independently validated against a closure driven by those variables.

To reproduce: `node benchmark/validate.mjs`  
Full threshold justification: [`benchmark/THRESHOLDS.md`](./benchmark/THRESHOLDS.md)

---

## Supported Routes

| Pass | State / UT | Elevation | Highway | Agency |
|---|---|---|---|---|
| Zojila | Ladakh / J&K | 3,528 m | NH-1 | BRO |
| Rohtang Pass | Himachal Pradesh | 3,978 m | NH-3 | BRO |
| Baralacha La | H.P. / Ladakh | 4,890 m | NH-3 | BRO |
| Khardung La | Ladakh | 5,359 m | Strategic road | BRO |
| Tanglang La | Ladakh | 5,328 m | NH-3 | BRO |
| Sach Pass | Himachal Pradesh | 4,414 m | Tissa–Killar road | PWD |
| Umling La | Ladakh | 5,799 m | Chisumle–Demchok | BRO |
| Nathu La | Sikkim | 4,310 m | NH-310 | BRO |
| Sela Pass | Arunachal Pradesh | 4,170 m | NH-13 | BRO |

Route input uses **fuzzy matching** (Levenshtein distance) — accepts typos and alternate spellings (e.g. "Zoji La", "Khardong La", "Rohtang Jot"). Unknown inputs trigger a soft-lock warning; "Continue anyway" is available.

---

## AWS Services

![Raahi AWS Architecture](./images/architecture.svg)

| Service | Role |
|---|---|
| **AWS Amplify Hosting (Gen 3)** | Builds and hosts the React/Vite frontend, auto-deploys on `git push main`. SPA rewrite rule via `amplify.jsonc` for `/stranded` and `/rescue` routes. |
| **Amazon API Gateway (HTTP API)** | Public HTTPS endpoint in front of `raahi-generatePlan`. CORS configured at API Gateway level only (not on the Lambda Function URL) to avoid duplicate header errors. |
| **AWS Lambda — `raahi-generatePlan`** | Node 20. Advisory generation: multi-model prompt with ECMWF + WeatherNext 3 data, physics hazards, bias correction context. Full input validation and fallback. |
| **AWS Lambda — `raahi-trackLocation`** | Node 20. Vehicle beacon: stores GPS + triage fields in DynamoDB, computes priority score, serves `GET ?action=list` for the rescue dashboard. Fixed Lambda context-arg bug (AWS passes context as 2nd arg, breaking default clock parameter). |
| **Amazon Bedrock — Nova Lite** | `amazon.nova-lite-v1:0`. Writes plain-language corridor advisory from the hourly pass table. Conservative temperature clamp prevents Nova from generating "Go" for a closed window. |
| **Amazon DynamoDB** | `raahi-track-location` table. Stores latest GPS fix + triage data per stranded vehicle. TTL auto-expires after 6 hours. IAM policy includes `dynamodb:Scan` for the rescue dashboard list endpoint. |
| **Amazon S3** | `raahi-ml-artifacts-{accountId}` bucket. Stores AutoGluon training artifacts: `training-data.csv`, `metrics.json`, `bias_table.json`, `leaderboard.csv`. |
| **AutoGluon** | AWS open-source AutoML library (Apache 2.0). Trained locally on 24,786 hours of Zojila Pass ECMWF vs ERA5 data. Bias correction table deployed in Lambda via `pass.ts`. |
| **AWS IAM** | Least-privilege roles: `raahi-generatePlan-role` (bedrock:InvokeModel), `raahi-trackLocation-role` (dynamodb:PutItem/GetItem/DeleteItem/Scan). |

---

## Project Structure

```
raahi/
  web/                          React + Vite + Tailwind frontend
    src/
      components/
        PassImageStrip.tsx      Hour scrubber with band image, confidence badge,
                                refreeze/blowing-snow indicators, 4 parameter tiles
        CorridorCard.tsx        Advisory card (passStatus, timeline, warningSigns, ifStranded)
        StrandedCheckIn.tsx     Triage check-in beacon (GPS + priority score)
        StrandedPage.tsx        /stranded route — emergency page
        RescueDashboard.tsx     /rescue route — priority-sorted vehicle list
        RouteField.tsx          Fuzzy route search with soft-lock warning
        TimePicker.tsx          Wheel picker (KokonutUI) for entry/exit time
        PassStrip.tsx           Legacy hourly band strip (kept for reference)
      lib/
        pass.ts                 Pass condition engine:
                                  - BIAS_TABLE (12×24 AutoGluon correction)
                                  - applyBiasCorrection()
                                  - fetchHourlyPass() — 3 parallel API calls
                                  - passabilityScore() — 4-variable threshold engine
                                  - fetchWeatherNext3() — temperature blend
                                  - fetchYesterdaySnowfall() — 24h accumulation
                                  - refreeze + blowing snow detection
        routes.ts               9-pass database + Levenshtein fuzzy match
        plan.ts                 Bedrock advisory client (CorridorPlan type)
        sky.ts                  Dynamic sky palette per PassBand
        tracking.ts             Location beacon client
  lambda/
    generatePlan/               Corridor advisory Lambda
      index.mjs                 Multi-model prompt, per-hour clampAction,
                                full input validation, CO exhaust warning
    trackLocation/              Vehicle beacon Lambda
      index.mjs                 Triage fields, priority scoring, Scan list endpoint,
                                handler(event, contextOrNow) — Lambda context bug fix
  benchmark/
    validate.mjs                Historical validation script (6/6 accuracy)
    pull-training-data.mjs      AutoGluon training data pull (Open-Meteo APIs)
    train.py                    AutoGluon training script (python3.12)
    upload-to-s3.sh             S3 artifact upload script
    THRESHOLDS.md               Threshold justification with published sources
    results/
      metrics.json              Baseline vs AutoGluon RMSE numbers
      leaderboard.csv           Per-model AutoGluon leaderboard (test/val RMSE)
      bias_table.json           12×24 correction table (deployed in pass.ts)
  amplify.jsonc                 Amplify Gen 3 config (spa_fallback for SPA routing)
  amplify.yml                   Build settings (web/ root, npm install, dist/)
  DEPLOY.md                     Step-by-step AWS CLI deployment guide
```

---

## Passability Thresholds

| Variable | Chains | Hold | Closed | Basis |
|---|---|---|---|---|
| Snowfall rate | ≥ 1 cm/hr | ≥ 2 cm/hr | ≥ 5 cm/hr | IMD SOP 2021 §1.7.3 (24h accumulation categories) |
| Temperature | ≤ −3°C | ≤ −6°C | ≤ −10°C | Met Office frost/ice docs; FHWA anti-icing (−5°C de-icing limit) |
| Wind speed | ≥ 30 km/h | ≥ 50 km/h | ≥ 70 km/h | Met Office Beaufort scale; UK DfT STATS20 2024 |
| Visibility | < 500 m | < 200 m | < 100 m | MoRTH Driving Regulations 2017; UK Highway Code |

Temperature was the dominant variable in all 6 benchmark incidents. Snowfall, wind, and visibility thresholds are published-standards-based but not yet independently validated by a closure driven by those variables. See `benchmark/THRESHOLDS.md`.

---

## Running Locally

```bash
cd web
cp .env.example .env.local
# Add:
# VITE_PLAN_URL=<API Gateway URL>
# VITE_TRACK_URL=<trackLocation Lambda Function URL>
npm install
npm run dev
```

## Running the Benchmark

```bash
# Historical validation (6 real Zojila closures)
node benchmark/validate.mjs

# Pull training data (requires internet, ~5 min)
node benchmark/pull-training-data.mjs

# Train AutoGluon model (requires python3.12 + autogluon)
python3.12 benchmark/train.py

# Upload artifacts to S3 (requires aws CLI)
bash benchmark/upload-to-s3.sh
```

## Deploying to AWS

See [DEPLOY.md](./DEPLOY.md) for the full CLI walkthrough covering:
- `raahi-generatePlan` Lambda + API Gateway HTTP API
- `raahi-trackLocation` Lambda + DynamoDB table + Function URL
- Amplify Gen 3 hosting + environment variables
- IAM roles and policies

---

## Key Technical Decisions and Bugs Fixed

**Lambda context argument bug** (`trackLocation`) — AWS Lambda passes its context object as the 2nd argument. Using `handler(event, now = () => ...)` caused `TypeError: now is not a function` on every invocation because the context object overrode the default. Fixed to `handler(event, contextOrNow)` with a function-type check.

**Duplicate CORS headers** (`trackLocation`) — Both the Lambda and the Function URL config were setting `Access-Control-Allow-Origin: *`. Browsers reject duplicate CORS headers. Fixed by disabling CORS on the Function URL config (Lambda sends the headers itself).

**WeatherNext 3 `snowfall_p90`** — Open-Meteo's WeatherNext 3 model does not expose `snowfall` or `snowfall_p90`. The request returned HTTP 400, silently disabling the entire WN3 blend. Fixed by removing those variables; WN3 now contributes temperature-only to the blend.

**`clampAction` per-window vs per-hour** — The original implementation forced every timeline block to the worst band of the entire crossing window. A crossing window with one "closed" hour and four "go" hours would label all five hours "Closed". Fixed to clamp per-index against each hour's own band.

**Navbar overlay blocking clicks** — The centered nav links used `absolute inset-0` without `pointer-events-none`, covering the brand, language picker, and Stranded button. Fixed by adding `pointer-events-none` to the overlay and `pointer-events-auto` to individual links.

**SPA routing on Amplify Gen 3** — `/stranded` and `/rescue` returned 404 when accessed directly. Fixed via `spa_fallback: "/index.html"` in `amplify.jsonc` at the repo root.

**`dynamodb:Scan` missing** — The `table-rw` IAM policy originally only had `PutItem`, `GetItem`, `DeleteItem`. The rescue dashboard `GET ?action=list` uses `ScanCommand`. Added `dynamodb:Scan` to the policy.
