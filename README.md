# Raahi — Zojila Pass Safety Advisor

Raahi helps drivers know when Zojila Pass is safe to cross, and helps rescue teams triage stranded vehicles when it isn't.

---

## The Problem

In a real incident on the Zojila corridor (Ranga Morh → Zero Point), 800+ passengers and 200+ vehicles were trapped during active snowfall. Three agencies — J&K Police, BRO, and SDRF — had to coordinate snow-clearance and evacuation simultaneously with no shared operational picture.

Three distinct failures caused this:

1. **Late Traffic Gating** — Vehicles were already deep inside the pass when snowfall became impassable. Checkpoints rely on manual observation, with no automated threshold that halts entry before mass-stranding happens.
2. **Zero Passenger Triage** — Once 800+ people are stranded across a mountain stretch with patchy cell coverage, rescue teams can't tell which vehicle has a medical emergency, an infant, or a vehicle about to run out of fuel and heat.
3. **Fragmented Multi-Agency Coordination** — BRO clears snow, J&K Police manages traffic, SDRF evacuates civilians. Without a single shared live picture, teams can't prioritize who to reach first.

---

## What Raahi Does

### Pass Entry Advisor (solves Gap 1)

A driver or checkpoint officer opens Raahi, picks their crossing window and vehicle type. Raahi:

- Fetches live hourly **snowfall rate, temperature, wind speed, and visibility** for Zojila Pass from Open-Meteo (free, no key)
- Runs those numbers through fixed thresholds to produce a color-coded hour-by-hour strip: **Go / Chains Required / Hold at Checkpoint / Pass Closed**
- Feeds that hourly table into Amazon Bedrock (Nova Lite) to write a plain-language **corridor advisory** — when to cross, what to carry, what to do if conditions change
- Falls back to a deterministic advisory if Bedrock is unavailable — the app never shows a blank screen

### Stranded Vehicle Beacon (solves Gap 2)

Once someone is trapped, a one-tap check-in lets them send:

- GPS location (auto-captured)
- Passenger count
- Vulnerable occupants (medical emergency / infant / elderly / low fuel)

This posts to the `raahi-trackLocation` Lambda with a priority score. If data is too weak, the same information goes as a pre-filled SMS/WhatsApp SOS.

### Rescue Dashboard (solves Gap 3)

A single URL that rescue teams (J&K Police, BRO, SDRF) open on any device. It shows all active vehicle beacons along the corridor, sorted by priority — medical emergencies first, then infants/elderly, then low fuel. Each row shows GPS landmark, passenger count, time since last ping, and a one-tap 112 call button.

---

## Build Plan (Hackathon Phases)

| Phase | What gets built |
|---|---|
| 1 | Fork, rebrand, project scaffold |
| 2 | Pass condition engine — `pass.ts`, snowfall/wind/temp thresholds, `PassBand` types |
| 3 | Corridor advisory Lambda — new Bedrock prompt for pass context |
| 4 | Pass Advisor UI — hourly strip, corridor hero, advisory card |
| 5 | Stranded check-in — triage form, priority scoring, SMS fallback |
| 6 | Rescue dashboard — vehicle feed, priority sort, 112 button |
| 7 | Wire, polish, deploy |

---

## AWS Services

| Service | Role |
|---|---|
| AWS Amplify Hosting | Builds and hosts the React/Vite frontend, auto-deploys on push |
| Amazon API Gateway (HTTP API) | Public HTTPS endpoint in front of the advisory Lambda |
| AWS Lambda (Node 20) | `raahi-generatePlan` — advisory generation; `raahi-trackLocation` — vehicle beacon |
| Amazon Bedrock — Nova Lite | Turns hourly pass data into plain-language guidance |
| Amazon DynamoDB | Stores latest GPS fix + triage data per vehicle, TTL auto-expires after 6 h |
| AWS IAM | Least-privilege execution roles |

---

## Project Structure

```
raahi/
  web/                  React + Vite + Tailwind frontend
  lambda/
    generatePlan/       Advisory generation Lambda (Bedrock)
    trackLocation/      Vehicle beacon Lambda (DynamoDB)
  amplify.yml           Amplify build config
  DEPLOY.md             Step-by-step AWS deploy guide
```

## Running Locally

```bash
cd web
cp .env.example .env.local   # add VITE_PLAN_URL after deploying the Lambda
npm install
npm run dev
```

See [DEPLOY.md](./DEPLOY.md) for the full AWS deployment walkthrough.
