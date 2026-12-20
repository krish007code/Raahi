<div align="center">

<svg width="760" height="200" viewBox="0 0 760 200" fill="none" xmlns="http://www.w3.org/2000/svg">
  <!-- Left range -->
  <polyline points="20,160 70,80 110,120 160,45 210,160" fill="none" stroke="#94a3b8" stroke-width="1.2" opacity="0.5"/>
  <!-- Snow cap left -->
  <polygon points="160,45 148,80 172,80" fill="#cbd5e1" opacity="0.6"/>
  <!-- Right range -->
  <polyline points="550,160 600,70 640,105 700,30 760,160" fill="none" stroke="#94a3b8" stroke-width="1.2" opacity="0.4"/>
  <!-- Snow cap right -->
  <polygon points="700,30 688,65 712,65" fill="#cbd5e1" opacity="0.6"/>
  <!-- Centre content -->
  <text x="380" y="80" font-family="system-ui,-apple-system,sans-serif" font-size="58" font-weight="800" letter-spacing="-3" text-anchor="middle" fill="currentColor">Raahi</text>
  <text x="380" y="105" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="500" letter-spacing="3" text-anchor="middle" fill="#64748b">HIMALAYAN PASS SAFETY ADVISOR</text>
  <!-- Divider -->
  <line x1="280" y1="118" x2="480" y2="118" stroke="#e2e8f0" stroke-width="1"/>
  <!-- Three stat pills -->
  <rect x="143" y="130" width="148" height="26" rx="13" fill="#0ea5e9" opacity="0.12"/>
  <circle cx="162" cy="143" r="5" fill="#0ea5e9" opacity="0.7"/>
  <text x="250" y="147" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#0ea5e9">6 / 6 Incidents Flagged</text>
  <rect x="306" y="130" width="148" height="26" rx="13" fill="#10b981" opacity="0.12"/>
  <circle cx="325" cy="143" r="5" fill="#10b981" opacity="0.7"/>
  <text x="413" y="147" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#10b981">27.7 % RMSE Improvement</text>
  <rect x="469" y="130" width="148" height="26" rx="13" fill="#f59e0b" opacity="0.12"/>
  <circle cx="488" cy="143" r="5" fill="#f59e0b" opacity="0.7"/>
  <text x="576" y="147" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="#f59e0b">18 h Early Warning</text>
  <!-- Sub-line -->
  <text x="380" y="178" font-family="system-ui,sans-serif" font-size="11.5" text-anchor="middle" fill="#94a3b8">Multi-model · AutoGluon · Amazon Bedrock · Real incidents · 9 passes</text>
</svg>

<br/>

[![Live App](https://img.shields.io/badge/Live_App-raahi.amplify.app-0ea5e9?style=flat-square&logo=amazonaws&logoColor=white)](https://raahi.amplify.app)
[![Rescue Dashboard](https://img.shields.io/badge/Rescue-/rescue-ef4444?style=flat-square&logo=amazonaws&logoColor=white)](https://raahi.amplify.app/rescue)
[![Stranded](https://img.shields.io/badge/Emergency-/stranded-f97316?style=flat-square&logo=amazonaws&logoColor=white)](https://raahi.amplify.app/stranded)
[![AWS Amplify](https://img.shields.io/badge/AWS_Amplify-Gen_3-FF9900?style=flat-square&logo=awsamplify&logoColor=white)](https://aws.amazon.com/amplify/)
[![Amazon Bedrock](https://img.shields.io/badge/Amazon_Bedrock-Nova_Lite-FF9900?style=flat-square&logo=amazonaws&logoColor=white)](https://aws.amazon.com/bedrock/)
[![AutoGluon](https://img.shields.io/badge/AutoGluon-27.7%25_↓_RMSE-10b981?style=flat-square)](https://auto.gluon.ai)
[![License MIT](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)](./LICENSE)

</div>

---

## Who this is for

| | Stakeholder | Problem today | What Raahi gives them |
|---|---|---|---|
| 🚗 | **Drivers & travellers** | No way to know if a pass will be safe during their specific crossing hours | Hour-by-hour Go / Chains / Hold / Closed strip for their exact entry and exit time |
| 🚧 | **Checkpoint officers** | Manual observation — vehicles enter before conditions turn critical | Automated threshold alerts before mass-stranding happens |
| 🚁 | **J&K Police · BRO · SDRF** | Three agencies on separate radio channels, no shared picture | Single ranked rescue dashboard — medical emergencies first, 112 one tap away |
| 📍 | **Stranded drivers** | No way to signal location or medical needs in low-connectivity terrain | One-tap beacon with triage flags — works via SMS/WhatsApp when data fails |
| 🏛️ | **State governments · NDMA** | No data on which passes are routinely dangerous and when | Validated historical benchmarks, bias-corrected forecasts for 9 corridors |

---

## The incident that drove this

> **December 12, 2026 — 7 days ago.**

800+ passengers and 377 vehicles were trapped between Ranga Morh and Zero Point on the Zojila Pass corridor during active snowfall. J&K Police, BRO, and SDRF ran a 10-hour sub-zero rescue operation with no shared operational picture. The same failure — late gating, zero triage, fragmented coordination — repeats every winter on Himalayan passes.

**Raahi would have flagged the pass CLOSED at midnight — 18 hours before vehicles were trapped.**

---

## What makes Raahi different — innovations

### 1. Conservative multi-model temperature blend

No other pass advisory tool blends weather models. Raahi runs ECMWF IFS and Google WeatherNext 3 in parallel and uses the **minimum temperature** (more conservative). When the two models disagree by more than 2°C, a visible amber "Models disagree" badge tells the driver to treat conditions as worse than the band suggests. Uncertainty is surfaced, not hidden.

### 2. AutoGluon bias correction trained on real Zojila data

ECMWF's grid is too coarse for a 3,528m mountain pass. It runs up to **7°C warm** at Zojila midday in winter. We trained an AutoGluon WeightedEnsemble (AWS open-source AutoML — same engine as SageMaker Autopilot) on **24,786 hours** of ECMWF vs ERA5 reanalysis pairs. The 12×24 correction table (month × hour) is baked directly into the Lambda function and applied to every live forecast.

**Result: 3.864°C → 2.793°C RMSE. 27.7% improvement.**

### 3. Three physics hazards no band system exposes

| Signal | Mechanism | Why it matters |
|---|---|---|
| **Refreeze risk** | Temperature crosses 0°C downward | Daytime melt + nighttime refreeze = black ice with no active snowfall |
| **24h snow load** | Archive API + running today total | 12 cm yesterday + 1 cm/hr today is far more dangerous than hourly rate alone |
| **Blowing snow** | Wind ≥ 25 km/h + existing snow depth | Whiteout without precipitation — invisible in snowfall rate |

### 4. Priority-scored rescue triage

The rescue dashboard sorts vehicles by a triage score computed server-side: medical emergency +10, infant +7, elderly +5, low fuel +3. J&K Police, BRO, and SDRF see the same ranked list simultaneously. No radio coordination needed to decide who to reach first.

### 5. Validated against real incidents — not synthetic data

Every threshold and claim is tested backward against 6 confirmed closure events from real news sources. 100% accuracy, 7–18 hours early warning on every incident. The benchmark script is in the repo and reproducible.

---

## How it works

```mermaid
flowchart TD
    A[Driver types pass name] --> B[Fuzzy match → 9 known passes\nLevenshtein distance]
    B --> C{3 parallel API calls}
    C --> D[ECMWF IFS\nOpen-Meteo Forecast]
    C --> E[WeatherNext 3\nOpen-Meteo Ensemble]
    C --> F[ERA5 archive\nyesterday snowfall]
    D --> G[AutoGluon bias correction\n12×24 table in Lambda\n−27.7% RMSE]
    E --> G
    F --> H[24h cumulative snowfall]
    G --> I[passabilityScore\ntemp · snowfall · wind · visibility]
    H --> I
    I --> J[Refreeze risk · Blowing snow\nModel confidence badge]
    J --> K[AWS Lambda raahi-generatePlan]
    K --> L[Amazon Bedrock Nova Lite]
    L --> M[Plain-language advisory\nper-hour Go/Chains/Hold/Closed]
```

```mermaid
sequenceDiagram
    participant D as Stranded Driver
    participant L as AWS Lambda<br/>raahi-trackLocation
    participant DB as Amazon DynamoDB<br/>TTL 6 hours
    participant R as Rescue Team<br/>/rescue dashboard

    D->>L: POST { GPS · passengers · medical · fuel }
    L->>L: Priority score<br/>medical+10 · infant+7 · elderly+5 · lowFuel+3
    L->>DB: PutItem { coords · triage · priority · expiresAt }
    L-->>D: { ok: true · priority: 17 }
    Note over D: Weak signal → pre-filled SMS/WhatsApp SOS

    loop Every 30 s
        R->>L: GET ?action=list
        L->>DB: Scan non-expired beacons
        DB-->>L: All vehicles
        L-->>R: Sorted by priority ↓
    end
    R->>R: One tap → Call 112
```

---

## Validation — 6 real incidents, 0 misses

> Tested backward against confirmed Zojila Pass closure events from J&K Police advisories, Greater Kashmir, Tribune India, and ETV Bharat. Engine ran with **no tuning or adjustment**.

| Incident | Date | Result | Lead time |
|---|---|---|---|
| Fresh snowfall — traffic stopped 08:13 | 10 Oct 2023 | ✅ HOLD | 7 h early |
| Police RED status at 07:45 | 23 Dec 2023 | ✅ CLOSED | 7 h early |
| Full day closure — snow + ice | 10 Feb 2024 | ✅ CLOSED | 8 h early |
| Temporary closure — cleared next morning | 11 Nov 2024 | ✅ HOLD | 10 h early |
| ~15 inches snow — highway closed | 27 Dec 2024 | ✅ CLOSED | 14 h early |
| 🚨 **800+ passengers · 377 vehicles stranded** | **12 Dec 2026** | ✅ **CLOSED** | **18 h early** |

**6 / 6 · 100% · Engine would have flagged CLOSED 18 hours before the most recent stranding.**

`node benchmark/validate.mjs` — reproducible in this repo.

---

## AWS architecture

```mermaid
graph LR
    subgraph Browser
        A[React · Vite\nAWS Amplify Gen 3\nCloudFront + SPA fallback]
    end
    subgraph Compute
        B[API Gateway\nHTTP API · CORS]
        C[Lambda\nraahi-generatePlan\nNode 20 · bias correction]
        D[Amazon Bedrock\nNova Lite]
        E[Lambda\nraahi-trackLocation\nNode 20]
        F[DynamoDB\nTTL 6 h · Scan list]
        G[S3\nML artifacts]
    end
    subgraph External
        H[Open-Meteo\nForecast · Ensemble · Archive]
    end

    A -->|POST advisory| B --> C -->|InvokeModel| D
    A -->|POST beacon · GET list| E --> F
    H -->|3 parallel calls| A
    C --> G
```

| Service | Role |
|---|---|
| **AWS Amplify Gen 3** | Frontend hosting, auto-deploy on push, CloudFront CDN, SPA routing |
| **Amazon API Gateway** | Public HTTPS endpoint, CORS |
| **AWS Lambda × 2** | Advisory pipeline + vehicle beacon + rescue list |
| **Amazon Bedrock — Nova Lite** | Plain-language corridor advisory |
| **Amazon DynamoDB** | Ephemeral vehicle beacons, TTL auto-expires |
| **Amazon S3** | AutoGluon training artifacts |
| **AutoGluon** | AWS open-source AutoML (powers SageMaker Autopilot) — bias correction model |
| **AWS IAM** | Least-privilege roles |

---

## Supported routes

9 passes with fuzzy name matching — tolerates typos and alternate spellings:

`Zojila` · `Rohtang Pass` · `Baralacha La` · `Khardung La` · `Tanglang La` · `Sach Pass` · `Umling La` · `Nathu La` · `Sela Pass`

---

<details>
<summary><strong>Passability thresholds and published sources</strong></summary>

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
npm install && npm run dev
```
</details>

<details>
<summary><strong>Benchmark and training</strong></summary>

```bash
node benchmark/validate.mjs          # 6/6 historical validation
node benchmark/pull-training-data.mjs  # pull 24,786-row training CSV
python3.12 benchmark/train.py        # AutoGluon bias correction model
bash benchmark/upload-to-s3.sh       # upload artifacts to S3
```
</details>

<details>
<summary><strong>Key technical decisions and bugs fixed</strong></summary>

| Issue | Root cause | Fix |
|---|---|---|
| Lambda crash `TypeError: now is not a function` | AWS passes context as 2nd arg, overrides default clock | `handler(event, contextOrNow)` with function-type check |
| Rescue dashboard empty despite DynamoDB data | `ScanCommand` missing `dynamodb:Scan` in IAM policy | Added `dynamodb:Scan` to `table-rw` inline policy |
| Browser `Failed to fetch` on beacon | Both Lambda and Function URL set duplicate CORS headers | Disabled CORS on Function URL config |
| WeatherNext 3 HTTP 400 | `snowfall_p90` not supported by WN3 model | Removed — WN3 contributes temperature only |
| Band pills invisible | Components used `heat-*` tokens; CSS only defined `d-*` | Added `--color-heat-*` to `@theme` block |
| All timeline blocks forced to window worst band | `clampAction` used window `worstBand` instead of per-hour | Clamp uses `hourly[idx].band` per block |
</details>

---

<div align="center">

**Winter Hacks 2026 × AWS Builder Center**

[raahi.amplify.app](https://raahi.amplify.app) · [Rescue Dashboard](https://raahi.amplify.app/rescue) · [Emergency](https://raahi.amplify.app/stranded)

</div>
