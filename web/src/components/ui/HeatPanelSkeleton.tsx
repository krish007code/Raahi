import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
  const WORDS = WORD_KEYS.map((k) => tr(lang, k));
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % WORDS.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return (
    <div
      className={
        compact
          ? "relative flex h-6 w-full items-center overflow-hidden"
          : "relative mt-2 flex h-[clamp(4rem,12vw,7rem)] w-full items-center justify-center overflow-hidden"
      }
      aria-label={tr(lang, "readingWeather")}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={index}
          className="absolute flex items-center gap-2 font-display text-ink-soft"
          style={
            compact
              ? { fontSize: "0.875rem" }
              : { fontSize: "clamp(2rem, 6.5vw, 3.75rem)" }
          }
          aria-hidden={false}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -18, opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <span
            className={`shrink-0 rounded-full bg-ink-soft ${compact ? "h-1.5 w-1.5" : "h-2.5 w-2.5"}`}
            aria-hidden="true"
          />
          {WORDS[index]}…
        </motion.div>
      </AnimatePresence>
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
