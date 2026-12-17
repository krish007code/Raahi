// Raahi — corridor advisory card (Phase 4).
// Renders CorridorPlan: hero status, timeline strip, warning signs, if-stranded steps.

import {
  AlertTriangle,
  Ban,
  CheckCircle,
  Snowflake,
  ShieldAlert,
  HeartPulse,
} from "lucide-react";
import { toneClasses, type HeatTone } from "../lib/heat";
import { bandMetaFor, type PassBand } from "../lib/pass";
import type { CorridorPlan } from "../lib/plan";
import { Reveal as SiteReveal } from "./ui/Reveal";

type Props = {
  plan: CorridorPlan;
  source: "ai" | "fallback";
  /** Worst band across the window — drives the hero colour. */
  worstBand: PassBand;
};

// ---------------------------------------------------------------------------
// Action → icon mapping for the timeline strip
// ---------------------------------------------------------------------------

function actionIcon(action: string) {
  const a = action.toLowerCase();
  if (a === "closed") return Ban;
  if (a === "hold")   return AlertTriangle;
  if (a === "chains") return Snowflake;
  return CheckCircle;
}

function actionTone(action: string): PassBand {
  const a = action.toLowerCase();
  if (a === "closed") return "closed";
  if (a === "hold")   return "hold";
  if (a === "chains") return "chains";
  return "go";
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[22px] border border-line bg-paper/75 p-5 backdrop-blur-md">
      {children}
    </div>
  );
}

function CardLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Hero — big status number + band label
// ---------------------------------------------------------------------------

function Hero({ plan, worstBand }: { plan: CorridorPlan; worstBand: PassBand }) {
  const meta = bandMetaFor(worstBand);
  const tone = toneClasses[meta.tone as HeatTone];

  return (
    <SiteReveal as="section" className="px-2 pb-5 pt-2 text-center">
      {/* Big band pill */}
      <div className="mt-4 flex justify-center">
        <span
          className={`rounded-full px-6 py-2 font-display text-2xl font-semibold tracking-wide ${tone.solid} ${tone.onSolid}`}
        >
          {meta.label}
        </span>
      </div>

      {/* 3-line pass status */}
      <div className="mt-5 flex flex-col gap-2 text-left">
        {plan.passStatus.map((line, i) => (
          <p
            key={i}
            className={
              i === 0
                ? "font-display text-xl leading-snug text-ink"
                : "text-[15px] leading-relaxed text-ink-soft"
            }
          >
            {line}
          </p>
        ))}
      </div>
    </SiteReveal>
  );
}

// ---------------------------------------------------------------------------
// Timeline — hour-by-hour crossing strip
// ---------------------------------------------------------------------------

function Timeline({ blocks }: { blocks: CorridorPlan["timeline"] }) {
  return (
    <SiteReveal as="section">
      <Card>
        <CardLabel>Crossing window</CardLabel>
        <div className="mt-3 flex flex-col">
          {blocks.map((b, i) => {
            const Icon = actionIcon(b.action);
            const band = actionTone(b.action);
            const meta = bandMetaFor(band);
            const tone = toneClasses[meta.tone as HeatTone];

            return (
              <div
                key={i}
                className={
                  "flex items-start gap-3 py-3 " +
                  (i > 0 ? "border-t border-line/70" : "")
                }
              >
                {/* Band pill */}
                <div
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${tone.solid}`}
                >
                  <Icon size={12} strokeWidth={2.5} className={tone.onSolid} aria-hidden />
                </div>

                {/* Label + note */}
                <div className="min-w-0 flex-1">
                  <span className="font-display text-[13px] font-semibold text-ink tnum">
                    {b.label}
                  </span>
                  <span className={`ml-2 text-[12px] font-medium ${tone.onSoft}`}>
                    {b.action}
                  </span>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
                    {b.note}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </SiteReveal>
  );
}

// ---------------------------------------------------------------------------
// Warning signs + if stranded
// ---------------------------------------------------------------------------

function WarningSigns({ signs }: { signs: string[] }) {
  return (
    <SiteReveal as="section">
      <Card>
        <CardLabel>
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle size={13} strokeWidth={2.25} aria-hidden />
            Warning signs
          </span>
        </CardLabel>
        <ul className="mt-3 flex flex-col gap-2">
          {signs.map((s, i) => (
            <li key={i} className="flex items-baseline gap-3 text-[14px] leading-snug text-ink-soft">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-heat-danger" aria-hidden />
              {s}
            </li>
          ))}
        </ul>
      </Card>
    </SiteReveal>
  );
}

function IfStranded({ steps }: { steps: string[] }) {
  return (
    <SiteReveal as="section">
      <Card>
        <CardLabel>
          <span className="inline-flex items-center gap-1.5">
            <HeartPulse size={13} strokeWidth={2.25} aria-hidden />
            If you get stranded
          </span>
        </CardLabel>
        <ol className="mt-3 flex flex-col">
          {steps.map((step, i) => (
            <li
              key={i}
              className={
                "flex items-baseline gap-4 py-2.5 " +
                (i > 0 ? "border-t border-line/70" : "")
              }
            >
              <span className="shrink-0 font-display text-lg text-ink-soft tnum">
                {i + 1}
              </span>
              <span className="text-[15px] leading-snug text-ink">{step}</span>
            </li>
          ))}
        </ol>
      </Card>
    </SiteReveal>
  );
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

export default function CorridorCard({ plan, source, worstBand }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Hero plan={plan} worstBand={worstBand} />
      <Timeline blocks={plan.timeline} />

      <SiteReveal as="section" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <WarningSigns signs={plan.warningSigns} />
        <IfStranded steps={plan.ifStranded} />
      </SiteReveal>

      {source === "fallback" && (
        <p className="pt-2 text-center text-sm text-ink-soft">
          Showing a basic advisory — the live advisor is busy. Pass conditions are still accurate.
        </p>
      )}

      <div className="flex items-center justify-center gap-1.5 pt-1">
        <ShieldAlert size={12} strokeWidth={2} className="text-ink-soft/60" aria-hidden />
        <p className="text-center text-[12px] text-ink-soft">
          Weather data: Open-Meteo · fetched live for this advisory.
        </p>
      </div>
    </div>
  );
}
