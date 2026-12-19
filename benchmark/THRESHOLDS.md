# Raahi — Pass Condition Threshold Justification

This document explains the basis for the four thresholds used in
`web/src/lib/pass.ts → passabilityScore()` to classify each hour as
**Go / Chains Required / Hold at Checkpoint / Closed**.

No single published standard specifies Zojila Pass closure triggers.
BRO does not publish its operational decision criteria. J&K Police advisories
state outcomes (RED / GREEN status) without disclosing the meteorological
inputs that drive them. The thresholds below are therefore an engineering
design — derived from the closest applicable published references and
validated empirically against five real Zojila closure incidents (see
`benchmark/validate.mjs`). All five incidents were correctly flagged, with
early warnings issued 7–18 hours before the known closure time.

---

## 1. Snowfall Rate

| Band   | Threshold |
|--------|-----------|
| Chains | ≥ 1 cm/hr |
| Hold   | ≥ 2 cm/hr |
| Closed | ≥ 5 cm/hr |

**Basis:** IMD's Weather Forecasting and Warning Services SOP (2021) §1.7.3
classifies snowfall by 24-hour accumulation depth, not hourly rate. Converting
our hourly rates to 24-hour equivalents: 1 cm/hr → 24 cm/day (IMD: moderate),
2 cm/hr → 48 cm/day (IMD: moderate-to-heavy), 5 cm/hr → 120 cm/day (IMD:
very heavy). Our bands map onto IMD's severity progression even though the
unit differs. The 5 cm/hr closed threshold aligns with news descriptions of
the Dec 2026 stranding and Dec 2024 closure ("heavy continuous snowfall", "15 inches accumulated")
— at 5 cm/hr, roads become impassable within two hours without active clearance.

Source: https://mausam.imd.gov.in/imd_latest/contents/pdf/forecasting_sop.pdf

---

## 2. Temperature

| Band   | Threshold |
|--------|-----------|
| Chains | ≤ −3°C    |
| Hold   | ≤ −6°C    |
| Closed | ≤ −10°C   |

**Basis:** Road surfaces begin forming ice at approximately −3°C when wind
chill and altitude are factored in (Met Office: ground frost can form even when
air temperature is above 0°C). FHWA anti-icing guidance specifies that liquid
de-icing treatments become ineffective at pavement temperatures below −5°C
(roughly −6°C air temperature at altitude). Below −10°C, only mechanical
clearance works — chemical treatment is no longer effective.

For Zojila Pass specifically, the benchmark results show temperature is the
dominant variable: all five closure incidents had air temperatures between
−10°C and −22°C at the time of closure. The −10°C closed threshold therefore
has direct empirical support from the validation data.

Sources:
- Met Office: https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/frost-and-ice
- FHWA: https://www.fhwa.dot.gov/publications/research/safety/95202/003.cfm

---

## 3. Wind Speed

| Band   | Threshold |
|--------|-----------|
| Chains | ≥ 30 km/h |
| Hold   | ≥ 50 km/h |
| Closed | ≥ 70 km/h |

**Basis:** Met Office Beaufort scale — Force 5 (30 km/h): blowing snow begins
reducing visibility on exposed ridges. Force 7 (50–61 km/h, near gale): UK
DfT STATS20 2024 references bridge closures to high-sided vehicles at ~56 km/h.
Force 8 (63–74 km/h, gale): dangerous for all vehicle types on exposed roads.

Wind was not the primary driver in any of the five benchmark incidents (winds
ranged 2–12 km/h on all five dates), so these thresholds are Beaufort-based
and have not been independently validated against a wind-driven Zojila closure.

Sources:
- Met Office Beaufort Scale: https://weather.metoffice.gov.uk/guides/coast-and-sea/beaufort-scale
- UK DfT STATS20 2024: https://assets.publishing.service.gov.uk/media/6925a35433d088f6d5da2cf0/STATS20_2024_specification.pdf

---

## 4. Visibility

| Band   | Threshold |
|--------|-----------|
| Chains | < 500 m   |
| Hold   | < 200 m   |
| Closed | < 100 m   |

**Basis:** MoRTH Motor Vehicle Driving Regulations 2017 §16(2) requires
drivers in adverse weather to maintain speed such that they can stop within
the forward visible distance. The UK Highway Code uses 100 m as the threshold
for "seriously reduced" visibility. Standard stopping distances at 60–70 mph
are 73–96 m in dry conditions — meaning at 100 m visibility, braking distance
equals or exceeds sight distance and safe stopping becomes physically impossible.
IRC:73-2023 reaction distance at 40 km/h is 28 m, leaving almost no margin.

Visibility was not the primary driver in any of the five benchmark incidents
(Open-Meteo returned 9,999 m for all five dates). This threshold is the least
empirically validated of the four and should be treated as a precautionary
design choice pending a visibility-driven closure incident.

Sources:
- MoRTH 2017: https://morth.gov.in/backend/old_files/notifications_document/Motor-Vehicle-Driving-Regulation-2017-H-E.pdf
- UK Highway Code: https://www.gov.uk/guidance/the-highway-code/driving-in-adverse-weather-conditions-226-to-237
- IRC:73-2023: https://law.resource.org/pub/in/bis/irc/irc.gov.in.131.2022.pdf

---

## Empirical Validation Summary

Tested against five confirmed Zojila Pass closure incidents (Dec 2023 – Dec 2026).

| Incident | Date | Result | Lead time |
|---|---|---|---|
| Police RED status at 07:45 | 23 Dec 2023 | ✅ CLOSED | 7 hours early |
| Full day closure, snow + ice | 10 Feb 2024 | ✅ CLOSED | 8 hours early |
| Temporary closure, cleared next day | 11 Nov 2024 | ✅ HOLD | 10 hours early |
| ~15 inches snow, highway closed | 27 Dec 2024 | ✅ CLOSED | 14 hours early |
| 800+ passengers stranded | 12 Dec 2026 | ✅ CLOSED | 18 hours early |

**Accuracy: 5/5 (100%). Early warning on every incident.**

Temperature was the dominant variable in all five cases (−10°C to −22°C at
closure), making the −10°C closed threshold the most empirically grounded of
the four. Snowfall, wind, and visibility thresholds are supported by published
standards but await an incident where those variables — not temperature — are
the primary closure driver.

To reproduce: `node benchmark/validate.mjs`

---

## Known Limitations

1. **Temperature dominates.** Snowfall, wind, and visibility thresholds have
   not been independently validated against a closure driven by those variables.
2. **Open-Meteo resolution.** Archive data is a gridded model output, not a
   surface sensor at Zojila's exact elevation (3,528 m). Actual conditions may
   differ, particularly for snowfall rate and visibility.
3. **No published BRO/Police protocol.** Our thresholds cannot be compared
   against the actual decision rules used by field teams.
4. **Small sample.** Five incidents from one pass over two winters. Additional
   validation against Rohtang, Baralacha La, or Khardung La would strengthen
   the claim.
