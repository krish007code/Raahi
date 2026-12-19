# Raahi — Himalayan Pass Safety Advisor

Raahi helps drivers know when a mountain pass is safe to cross, and helps rescue teams triage stranded vehicles when it isn't.

**Live:** https://raahi.amplify.app · **Rescue dashboard:** https://raahi.amplify.app/rescue · **Emergency:** https://raahi.amplify.app/stranded

---

## The Problem

In a real incident on the Zojila corridor (Ranga Morh → Zero Point), 800+ passengers and 200+ vehicles were trapped during active snowfall. Three agencies — J&K Police, BRO, and SDRF — had to coordinate snow-clearance and evacuation simultaneously with no shared operational picture. The same failure repeats across every Himalayan pass.

Three distinct gaps caused this:

1. **Late Traffic Gating** — Vehicles enter the pass before snowfall makes it impassable. Checkpoints rely on manual observation with no automated threshold.
2. **Zero Passenger Triage** — Once stranded, rescue teams can't tell which vehicle has a medical emergency, an infant, or a vehicle about to run out of heat.
3. **Fragmented Multi-Agency Coordination** — BRO, J&K Police, and SDRF operate without a shared live picture.

---

## What Raahi Does

### Pass Entry Advisor (solves Gap 1)

A driver or checkpoint officer opens Raahi and types a pass name. Raahi:

- Fuzzy-matches against a database of **9 known Himalayan passes** (Zojila, Rohtang, Baralacha La, Khardung La, Tanglang La, Sach Pass, Umling La, Nathu La, Sela Pass)
- Fetches live hourly **snowfall rate, temperature, wind speed, and visibility** from Open-Meteo (free, no key)
- Scores each hour as **Go / Chains Required / Hold at Checkpoint / Pass Closed** using fixed thresholds
- Shows a full-width **band image** (GO.png / CHAINS.png / HOLD.png / CLOSED.png) with a draggable hour scrubber — scroll through each hour of the crossing window
- Shows **4 parameter tiles** per hour: temperature, snowfall, wind, visibility
- Feeds the hourly table into Amazon Bedrock (Nova Lite) for a plain-language **corridor advisory**
- Falls back to a deterministic advisory if Bedrock is unavailable

### Stranded Vehicle Beacon (solves Gap 2)

Accessible via the **Stranded?** button in the navbar or directly at `/stranded`. Once trapped, a driver:

- Fills in passenger count and vulnerable occupant flags (medical / infant / elderly / low fuel)
- Taps once — GPS is captured and posted to `raahi-trackLocation` Lambda with a priority score
- If data is too weak, a pre-filled SMS/WhatsApp SOS is generated instead

### Rescue Dashboard (solves Gap 3)

Open `/rescue` on any device a rescue officer carries. Shows all active vehicle beacons sorted by priority — medical emergencies first. Each card shows GPS location, passenger count, triage flags, time since last ping, and a one-tap 112 call button. Auto-refreshes every 30 seconds.

---

## Validation

The pass condition engine was tested against **6 confirmed Zojila Pass closure incidents** (Oct 2023 – Dec 2024). Result: **6/6 correctly flagged, early warning on every incident**.

| Incident | Date | Result | Lead time |
|---|---|---|---|
| Fresh snowfall, traffic stopped | 10 Oct 2023 | HOLD | 7 hours early |
| Police RED status at 07:45 | 23 Dec 2023 | CLOSED | 7 hours early |
| Full day closure, snow + ice | 10 Feb 2024 | CLOSED | 8 hours early |
| Temporary closure, cleared next day | 11 Nov 2024 | HOLD | 10 hours early |
| ~15 inches snow, highway closed | 27 Dec 2024 | CLOSED | 14 hours early |
| **800+ passengers stranded** | **12 Dec 2024** | **CLOSED** | **18 hours early** |

To reproduce: `node benchmark/validate.mjs`

Full threshold justification: [`benchmark/THRESHOLDS.md`](./benchmark/THRESHOLDS.md)

---

## Forecasting Engine

Raahi does not use a single weather model. It blends two independent sources and adds three physics-derived hazard signals on top.

### AutoGluon Bias Correction (deployed in Lambda)

Because SageMaker Canvas compute was unavailable on a new account, model training used **AutoGluon** — AWS's own open-source AutoML library that powers SageMaker Autopilot's ensembling mode under the hood (Apache 2.0 licence). Training ran locally on 24,786 hours of Zojila Pass data, and the correction is deployed in production inside the `raahi-generatePlan` Lambda.

**Training setup:**
- Data: `benchmark/training-data.csv` — ECMWF IFS Previous Runs (24/48/72h lead) paired with ERA5 reanalysis, Jan 2024 → Dec 2026
- Features: hour, month, day-of-year, forecast at 3 lead times, wind, cloud cover
- Target: `era5_temp` (ERA5 reanalysis — the "ground truth")
- Split: chronological 80/20 (no random leakage across time)
- Models: RandomForest, ExtraTrees, WeightedEnsemble (LightGBM/XGBoost added in full run)

**Results:**

| Model | RMSE | MAE |
|---|---|---|
| Raw ECMWF IFS d1 (baseline) | 3.864°C | 3.100°C |
| AutoGluon WeightedEnsemble | **2.793°C** | — |
| **Improvement** | **27.7%** | — |

The 12×24 bias correction table (month × hour) is baked into `web/src/lib/pass.ts` as a constant. Every live temperature reading has the correction applied before passability scoring. Training artifacts are uploaded to S3 (`raahi-ml-artifacts-{account}/zojila-pass/`).

To reproduce: `python3.12 benchmark/train.py`  
To upload artifacts: `bash benchmark/upload-to-s3.sh`

| Model | Source | What it contributes |
|---|---|---|
| ECMWF IFS | Open-Meteo Forecast API | Primary NWP model — temperature, snowfall, wind, visibility |
| Google WeatherNext 3 | Open-Meteo Ensemble Mean API | AI-era model — temperature mean + p10/p90 percentiles, snowfall p90 |

For each hour the engine takes the **conservative blend** — minimum of the two temperatures (colder = more cautious) and maximum of the two snowfall rates (worst case). The band is scored from blended values, not raw ECMWF.

**Model confidence** is computed per hour: if ECMWF and WeatherNext 3 agree within ±2°C and ±0.5 cm/hr, the hour is marked `high confidence`. If they diverge more than that, the hour is marked `low confidence` and the UI shows an amber "Models disagree" badge — the advisory text explicitly tells the driver to treat conditions as worse than the band suggests. This turns model uncertainty into actionable information rather than hiding it.

### Physics-Derived Hazard Signals

Three additional signals are computed from the fetched data with no ML required:

**Refreeze risk** — flagged when temperature crosses 0°C downward from the previous hour. Daytime solar radiation melts surface snow; a subsequent drop below 0°C creates black ice. This is invisible in a band-only system because the temperature may still read "chains" (-4°C) rather than the more dangerous "refreezing after melt" state.

**24h cumulative snowfall** — the archive API is called for yesterday's total snowfall, which is added to today's running hourly total. A pass that received 12 cm yesterday and is getting 1 cm/hr today has a far higher surface snow load than the hourly rate alone suggests. This feeds both the UI tile and the Bedrock advisory prompt.

**Blowing snow proxy** — flagged when wind speed ≥ 25 km/h with existing snow on the ground (snow depth > 0 or yesterday's total > 0). Fine snow scatters light heavily and destroys visibility even after active snowfall stops. This creates whiteout conditions that do not appear in the snowfall rate variable.

---

## Supported Routes

| Pass | State | Elevation | Agency |
|---|---|---|---|
| Zojila | Ladakh / J&K | 3,528 m | BRO |
| Rohtang Pass | Himachal Pradesh | 3,978 m | BRO |
| Baralacha La | H.P. / Ladakh | 4,890 m | BRO |
| Khardung La | Ladakh | 5,359 m | BRO |
| Tanglang La | Ladakh | 5,328 m | BRO |
| Sach Pass | Himachal Pradesh | 4,414 m | PWD |
| Umling La | Ladakh | 5,799 m | BRO |
| Nathu La | Sikkim | 4,310 m | BRO |
| Sela Pass | Arunachal Pradesh | 4,170 m | BRO |

---

## AWS Services

| Service | Role |
|---|---|
| AWS Amplify Hosting (Gen 3) | Builds and hosts the React/Vite frontend, auto-deploys on push |
| Amazon API Gateway (HTTP API) | Public HTTPS endpoint in front of the advisory Lambda |
| AWS Lambda (Node 20) | `raahi-generatePlan` — advisory generation; `raahi-trackLocation` — vehicle beacon |
| Amazon Bedrock — Nova Lite | Turns hourly pass data into plain-language guidance |
| Amazon DynamoDB | Stores latest GPS fix + triage data per vehicle, TTL auto-expires after 6 h |
| AWS IAM | Least-privilege execution roles |

---

## Project Structure

```
raahi/
  web/                        React + Vite + Tailwind frontend
    src/
      components/
        PassImageStrip.tsx    Hour scrubber with band image
        CorridorCard.tsx      Advisory card
        StrandedCheckIn.tsx   Triage check-in beacon
        StrandedPage.tsx      /stranded page
        RescueDashboard.tsx   /rescue page
        RouteField.tsx        Fuzzy route search input
        TimePicker.tsx        Wheel picker for entry/exit time
      lib/
        pass.ts               Pass condition engine (thresholds + Open-Meteo)
        routes.ts             9-pass database + fuzzy match
        plan.ts               Bedrock advisory client
        sky.ts                Dynamic sky palette per band
  lambda/
    generatePlan/             Corridor advisory Lambda (Bedrock)
    trackLocation/            Vehicle beacon Lambda (DynamoDB)
  benchmark/
    validate.mjs              Historical validation script (6/6 accuracy)
    THRESHOLDS.md             Threshold justification with sources
  amplify.jsonc               Amplify Gen 3 config (SPA fallback)
  amplify.yml                 Build settings
```

## Running Locally

```bash
cd web
cp .env.example .env.local   # add VITE_PLAN_URL and VITE_TRACK_URL
npm install
npm run dev
```

See [DEPLOY.md](./DEPLOY.md) for the full AWS deployment walkthrough.
