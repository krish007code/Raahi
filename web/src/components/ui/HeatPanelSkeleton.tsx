import { useState } from "react";
import { LoadingCuboid } from "./LoadingCuboid";
import { tr, type LangCode } from "../../lib/i18n";

/* ------------------------------------------------------------------ */
/* Raahi weather panel skeleton — rapid-cycling condition words shown while   */
/* status words in the numeral slot while the live readout loads.      */
/* Loops until the data lands (no fixed timer), then hands off.        */
/* ------------------------------------------------------------------ */

const WORD_KEYS = ["load1", "load2", "load3", "load4"] as const;

export function WeatherCycler({
  intervalMs = 380,
  compact = false,
  lang = "en",
}: {
  intervalMs?: number;
  compact?: boolean;
  lang?: LangCode;
}) {
  const [index, setIndex] = useState(0);
  const next = (index + 1) % WORD_KEYS.length;

  return (
    <div
      className={compact ? "loading-cuboid-compact relative flex h-6 w-full items-center overflow-hidden" : "mt-2 w-full"}
      aria-label={tr(lang, "readingWeather")}
    >
      <LoadingCuboid
        key={index}
        current={`${tr(lang, WORD_KEYS[index])}…`}
        next={`${tr(lang, WORD_KEYS[next])}…`}
        duration={intervalMs}
        onTurn={() => setIndex(next)}
      />
    </div>
  );
}

/** Trace placeholder with a faint pulse line hinting at the curve to come. */
export function TraceSkeleton() {
  return (
    <div className="skeleton relative mt-3 h-[120px] w-full overflow-hidden rounded-xl">
      <svg
        viewBox="0 0 300 120"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-50"
        aria-hidden="true"
      >
        <path
          d="M 8 84 C 70 66, 120 96, 180 76 S 270 92, 292 80"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
