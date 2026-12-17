// Raahi — hourly pass-condition strip (Phase 4).
// Mirrors the HourlyCard layout from SafetyCard but uses PassBand colours.

import { Snowflake, AlertTriangle, Ban, CheckCircle } from "lucide-react";
import { toneClasses, type HeatTone } from "../lib/heat";
import { bandMetaFor, passHourLabel, type HourlyPass } from "../lib/pass";
import { Reveal as SiteReveal } from "./ui/Reveal";

type Props = {
  hours: HourlyPass[];
  /** Index of the current hour inside the slice (highlighted). */
  nowIdx: number;
};

function bandIcon(band: string) {
  switch (band) {
    case "closed": return Ban;
    case "hold":   return AlertTriangle;
    case "chains": return Snowflake;
    default:       return CheckCircle;
  }
}

export default function PassStrip({ hours, nowIdx }: Props) {
  if (hours.length === 0) return null;

  return (
    <SiteReveal as="section">
      <div className="rounded-[22px] border border-line bg-paper/75 p-5 backdrop-blur-md">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-soft">
          Hourly conditions
        </p>
        <div className="-mx-1 mt-2 flex gap-1 overflow-x-auto px-1 pb-1">
          {hours.map((h, i) => {
            const meta = bandMetaFor(h.band);
            const tone = toneClasses[meta.tone as HeatTone];
            const Icon = bandIcon(h.band);
            const isNow = i === nowIdx;

            return (
              <div
                key={h.time}
                className="flex w-[58px] shrink-0 flex-col items-center gap-1.5 py-1"
              >
                {/* hour label */}
                <span
                  className={
                    "text-[11px] tnum " +
                    (isNow ? "font-semibold text-ink" : "text-ink-soft")
                  }
                >
                  {isNow ? "Now" : passHourLabel(h.hour).toUpperCase()}
                </span>

                {/* band pill */}
                <div
                  className={
                    "flex h-7 w-full items-center justify-center rounded-full " +
                    tone.solid
                  }
                  title={meta.label}
                >
                  <Icon
                    size={14}
                    strokeWidth={2}
                    className={tone.onSolid}
                    aria-hidden
                  />
                </div>

                {/* short label */}
                <span
                  className={
                    "text-[10px] font-semibold tnum " +
                    (isNow ? "text-ink" : "text-ink-soft")
                  }
                >
                  {meta.short}
                </span>

                {/* temp */}
                <span className="text-[11px] text-ink-soft tnum">
                  {h.tempC.toFixed(0)}°
                </span>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {(["go", "chains", "hold", "closed"] as const).map((b) => {
            const m = bandMetaFor(b);
            const t = toneClasses[m.tone as HeatTone];
            return (
              <span key={b} className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                <span className={`h-2 w-2 rounded-full ${t.dot}`} aria-hidden />
                {m.label}
              </span>
            );
          })}
        </div>
      </div>
    </SiteReveal>
  );
}
