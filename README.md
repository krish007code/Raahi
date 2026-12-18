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
