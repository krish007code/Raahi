<div align="center">

<svg width="720" height="180" viewBox="0 0 720 180" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Mountain silhouette -->
  <polygon points="80,140 160,40 240,140" fill="none" stroke="#94a3b8" stroke-width="1.5" opacity="0.6"/>
  <polygon points="200,140 300,20 400,140" fill="none" stroke="#64748b" stroke-width="1.5" opacity="0.5"/>
  <polygon points="340,140 420,55 500,140" fill="none" stroke="#94a3b8" stroke-width="1.5" opacity="0.4"/>
  <!-- Snow caps -->
  <polygon points="160,40 145,78 175,78" fill="#e2e8f0" opacity="0.7"/>
  <polygon points="300,20 278,65 322,65" fill="#e2e8f0" opacity="0.7"/>
  <polygon points="420,55 405,85 435,85" fill="#e2e8f0" opacity="0.7"/>
  <!-- Raahi wordmark -->
  <text x="360" y="105" font-family="system-ui, -apple-system, sans-serif" font-size="52" font-weight="800" letter-spacing="-2" text-anchor="middle" fill="currentColor">Raahi</text>
  <!-- Tagline -->
  <text x="360" y="130" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="400" letter-spacing="0.5" text-anchor="middle" fill="#64748b">Himalayan Pass Safety · Real-time · Multi-model · Validated</text>
  <!-- Stat pills -->
  <rect x="148" y="148" width="130" height="24" rx="12" fill="#0ea5e9" opacity="0.15"/>
  <text x="213" y="164" font-family="system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="middle" fill="#0ea5e9">6 / 6 Incidents Flagged</text>
  <rect x="295" y="148" width="130" height="24" rx="12" fill="#10b981" opacity="0.15"/>
  <text x="360" y="164" font-family="system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="middle" fill="#10b981">27.7% RMSE Improvement</text>
  <rect x="442" y="148" width="130" height="24" rx="12" fill="#f59e0b" opacity="0.15"/>
  <text x="507" y="164" font-family="system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="middle" fill="#f59e0b">18h Early Warning</text>
</svg>

<br/>

[![Live App](https://img.shields.io/badge/Live_App-raahi.amplify.app-0ea5e9?style=flat-square&logo=amazonaws)](https://raahi.amplify.app)
[![Rescue Dashboard](https://img.shields.io/badge/Rescue_Dashboard-/rescue-ef4444?style=flat-square&logo=amazonaws)](https://raahi.amplify.app/rescue)
[![AWS Amplify](https://img.shields.io/badge/AWS-Amplify-FF9900?style=flat-square&logo=awsamplify&logoColor=white)](https://aws.amazon.com/amplify/)
[![Amazon Bedrock](https://img.shields.io/badge/Amazon-Bedrock-FF9900?style=flat-square&logo=amazonaws&logoColor=white)](https://aws.amazon.com/bedrock/)
[![AutoGluon](https://img.shields.io/badge/AutoGluon-27.7%25_RMSE_↓-10b981?style=flat-square)](https://auto.gluon.ai)
[![License](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)](./LICENSE)

</div>

---

## Who this is for

| Stakeholder | The problem today | What Raahi gives them |
|---|---|---|
| **Drivers & travellers** | No way to know if a pass will be safe during their specific crossing window | Hour-by-hour Go / Chains / Hold / Closed strip for their exact entry and exit time |
| **Checkpoint officers** | Manual observation — vehicles enter before conditions turn critical | Automated threshold alerts before mass-stranding happens |
| **J&K Police · BRO · SDRF** | Three agencies coordinating by radio with no shared picture of where trapped vehicles are | A single ranked rescue dashboard — medical emergencies first, 112 one tap away |
| **Stranded drivers** | No way to signal location, passenger count, or medical needs in low-connectivity terrain | One-tap beacon with triage flags — works via SMS/WhatsApp when data is too weak |
| **State governments & NDMA** | No data on which passes are routinely dangerous and when | Validated historical data and pass-specific bias correction for 9 corridors |

---

## The incident that drove this

On **December 12, 2026**, 800+ passengers and 200+ vehicles were trapped between Ranga Morh and Zero Point on the Zojila Pass corridor. Active snowfall had made the road impassable. J&K Police, BRO, and SDRF ran simultaneous snow-clearance and evacuation in −17°C with no shared operational picture.

Three failures made it worse than it needed to be:

1. **Late gating** — vehicles entered before conditions turned critical. No automated threshold.
2. **Zero triage** — rescue teams couldn't identify which vehicles had medical emergencies, infants, or were running out of heat.
3. **Fragmented coordination** — three agencies, three radio channels, no single ranked list.

The same pattern repeats on Rohtang Pass, Baralacha La, Khardung La, Nathu La, and every other high-altitude Himalayan corridor.

---

## How it works

```mermaid
flowchart TD
    A[Driver types pass name] --> B[Fuzzy match → 9 known passes]
    B --> C{3 parallel API calls}
    C --> D[ECMWF IFS forecast\nOpen-Meteo]
    C --> E[WeatherNext 3 ensemble\nOpen-Meteo]
    C --> F[ERA5 archive yesterday\nOpen-Meteo]
    D --> G[AutoGluon bias correction\n12×24 month×hour table\ndeployed in Lambda]
    E --> G
    F --> H[24h cumulative snowfall]
    G --> I[passabilityScore\ntemp · snowfall · wind · visibility]
    H --> I
    I --> J[Refreeze risk\nBlowing snow proxy\nModel confidence badge]
    J --> K[AWS Lambda\nraahi-generatePlan]
    K --> L[Amazon Bedrock\nNova Lite]
    L --> M[Plain-language advisory\nGo · Chains · Hold · Closed]
    M --> N[Driver sees hourly strip\n+ corridor advisory]
```

```mermaid
sequenceDiagram
    participant D as Stranded Driver
    participant L as AWS Lambda<br/>raahi-trackLocation
    participant DB as Amazon DynamoDB
    participant R as Rescue Team<br/>/rescue dashboard

    D->>L: POST { GPS, passengers, medical, fuel }
    L->>L: Compute priority score<br/>(medical+10, infant+7, elderly+5, lowFuel+3)
    L->>DB: PutItem { coords, triage, priority, TTL 6h }
    L-->>D: { ok: true, priority: 17 }
    Note over D: If no data signal → pre-filled SMS/WhatsApp SOS

    loop Every 30 seconds
        R->>L: GET ?action=list
        L->>DB: Scan active beacons
        DB-->>L: All vehicles sorted by priority
        L-->>R: Ranked list [ medical first ]
    end
    R->>R: Tap 112 → call rescue
```

---

## Forecasting engine

### Two models, one conservative answer

| Model | Source | Role |
|---|---|---|
| ECMWF IFS 0.25° | Open-Meteo Forecast API | Primary NWP — temperature, snowfall, wind, visibility |
| Google WeatherNext 3 | Open-Meteo Ensemble Mean API | AI-era model — temperature mean + p10/p90 percentiles |

Each hour uses the **minimum temperature** (more cautious) and shows a confidence badge when the two models diverge by more than 2°C. That disagreement is itself information — it means the atmosphere is genuinely uncertain and the driver should lean conservative.

### AutoGluon bias correction

ECMWF's grid resolution is too coarse for a 3,528m mountain pass. It runs up to **7°C warm** at Zojila midday in winter. We trained an AutoGluon WeightedEnsemble on 24,786 hours of ECMWF vs ERA5 reanalysis pairs and baked the correction into the Lambda function.

| | RMSE | MAE |
|---|---|---|
| Raw ECMWF (baseline) | 3.864°C | 3.100°C |
| AutoGluon corrected | **2.793°C** | — |
| **Improvement** | **27.7%** | — |

### Three physics hazards no band system exposes

| Signal | What it detects | Why it matters |
|---|---|---|
| **Refreeze risk** | Temperature crosses 0°C downward | Daytime melt + nighttime refreeze = black ice with no active snowfall |
| **24h snow load** | Archive API + today's running total | 12 cm yesterday + 1 cm/hr today is far more dangerous than hourly rate alone |
| **Blowing snow** | Wind ≥ 25 km/h with existing snow depth | Whiteout without precipitation — invisible in snowfall rate variable |

---

## Validation

> Tested backward against **6 real Zojila Pass closure events** with no tuning or adjustment.

| Incident | Date | Result | Lead time |
|---|---|---|---|
| 🕐 Fresh snowfall, traffic stopped 08:13 | 10 Oct 2023 | ✅ HOLD | 7 h early |
| 🕐 Police RED status at 07:45 | 23 Dec 2023 | ✅ CLOSED | 7 h early |
| 🕐 Full day closure, snow + ice | 10 Feb 2024 | ✅ CLOSED | 8 h early |
| 🕐 Temporary closure, cleared next day | 11 Nov 2024 | ✅ HOLD | 10 h early |
| 🕐 ~15 inches snow, highway closed | 27 Dec 2024 | ✅ CLOSED | 14 h early |
| 🚨 **800+ passengers stranded** | **12 Dec 2026** | ✅ **CLOSED** | **18 h early** |

**6 / 6 · 100% accuracy · Early warning on every incident**

For the December 2026 stranding, Raahi would have flagged the pass CLOSED at **midnight** — 18 hours before vehicles were trapped.

To reproduce: `node benchmark/validate.mjs`

---

## AWS architecture

```mermaid
graph LR
    subgraph Client
        A[React + Vite\nAWS Amplify Gen 3]
    end
    subgraph AWS
        B[Amazon API Gateway\nHTTP API]
        C[Lambda\nraahi-generatePlan\nNode 20]
        D[Amazon Bedrock\nNova Lite]
        E[Lambda\nraahi-trackLocation\nNode 20]
        F[Amazon DynamoDB\nTTL 6h]
        G[Amazon S3\nML artifacts]
    end
    subgraph External
        H[Open-Meteo\nForecast + Ensemble + Archive]
    end

    A -->|POST advisory| B --> C
    C -->|InvokeModel| D
    C -.->|bias correction\nbaked in| C
    A -->|POST beacon\nGET list| E
    E --> F
    C --> G
    H -->|3 parallel calls| A
```

| Service | Role |
|---|---|
| **AWS Amplify Gen 3** | Hosts frontend, auto-deploys on push, CloudFront + SPA fallback |
| **Amazon API Gateway** | Public HTTPS endpoint, CORS |
| **AWS Lambda × 2** | Advisory generation + vehicle beacon + rescue list |
| **Amazon Bedrock — Nova Lite** | Plain-language advisory from scored hourly data |
| **Amazon DynamoDB** | Ephemeral vehicle beacons, TTL auto-expires |
| **Amazon S3** | AutoGluon training artifacts |
| **AutoGluon** | AWS open-source AutoML (powers SageMaker Autopilot) — bias correction model |
| **AWS IAM** | Least-privilege roles |

---

## Supported routes

9 Himalayan passes with fuzzy name matching (tolerates typos and alternate spellings):

`Zojila` · `Rohtang Pass` · `Baralacha La` · `Khardung La` · `Tanglang La` · `Sach Pass` · `Umling La` · `Nathu La` · `Sela Pass`

---

<details>
<summary><strong>Passability thresholds and sources</strong></summary>

| Variable | Chains | Hold | Closed | Source |
|---|---|---|---|---|
| Snowfall rate | ≥ 1 cm/hr | ≥ 2 cm/hr | ≥ 5 cm/hr | IMD SOP 2021 §1.7.3 |
| Temperature | ≤ −3°C | ≤ −6°C | ≤ −10°C | Met Office; FHWA anti-icing |
| Wind speed | ≥ 30 km/h | ≥ 50 km/h | ≥ 70 km/h | Met Office Beaufort; UK DfT STATS20 |
| Visibility | < 500 m | < 200 m | < 100 m | MoRTH Driving Regulations 2017 |

Full justification: [`benchmark/THRESHOLDS.md`](./benchmark/THRESHOLDS.md)

</details>

<details>
<summary><strong>Running locally</strong></summary>

```bash
cd web
cp .env.example .env.local
# VITE_PLAN_URL=<API Gateway URL>
# VITE_TRACK_URL=<trackLocation Lambda Function URL>
npm install
npm run dev
```

</details>

<details>
<summary><strong>Running the benchmark and training</strong></summary>

```bash
# Historical validation (6 real Zojila closures)
node benchmark/validate.mjs

# Pull AutoGluon training data from Open-Meteo (~5 min)
node benchmark/pull-training-data.mjs

# Train bias correction model (python3.12 required)
python3.12 benchmark/train.py

# Upload artifacts to S3
bash benchmark/upload-to-s3.sh
```

</details>

<details>
<summary><strong>Key bugs fixed and technical decisions</strong></summary>

| Bug | Root cause | Fix |
|---|---|---|
| Lambda crash (`TypeError: now is not a function`) | AWS passes context object as 2nd arg, overriding default clock | `handler(event, contextOrNow)` with function-type check |
| Rescue dashboard empty despite data in DynamoDB | `GET ?action=list` uses `ScanCommand` — `dynamodb:Scan` missing from IAM policy | Added `dynamodb:Scan` to `table-rw` inline policy |
| Duplicate CORS headers causing browser `Failed to fetch` | Both Lambda and Function URL config set `Access-Control-Allow-Origin: *` | Disabled CORS on Function URL config — Lambda sends headers only |
| WeatherNext 3 returning HTTP 400 | `snowfall_p90` not supported by WeatherNext 3 model | Removed — WN3 contributes temperature only |
| Band pills invisible | Components used `heat-*` token names, but `index.css` only defined `d-*` aliases | Added `--color-heat-*` tokens to `@theme` block |
| `clampAction` forcing all timeline blocks to window worst band | Used window `worstBand` instead of per-hour band | Clamp now uses `hourly[idx].band` for each block |

</details>

---

<div align="center">

Built for **Winter Hacks 2026 × AWS Builder Center**

[raahi.amplify.app](https://raahi.amplify.app) · [Rescue Dashboard](https://raahi.amplify.app/rescue) · [Emergency](https://raahi.amplify.app/stranded)

</div>
