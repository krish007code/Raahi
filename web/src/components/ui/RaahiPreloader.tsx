import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LoadingCuboid } from "./LoadingCuboid";
import { tr, type LangCode } from "../../lib/i18n";

/* ------------------------------------------------------------------ */
/* Raahi greeting preloader — full-page intro. Rapid-cycling pass-condition   */
/* words, then the curtain lifts to reveal the page. No gsap: framer-motion. */
/* ------------------------------------------------------------------ */

const WORD_KEYS = ["load1", "load2", "load3", "load4", "load5", "load6"] as const;

export function RaahiPreloader({
  intervalMs = 350,
  lang = "en",
}: {
  intervalMs?: number;
  lang?: LangCode;
}) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const current = tr(lang, WORD_KEYS[index]);
  const next = WORD_KEYS[index + 1];

  useEffect(() => {
    if (next && !reducedMotion) return;
    const timer = setTimeout(() => setDone(true), 450);
    return () => clearTimeout(timer);
  }, [next, reducedMotion]);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-paper"
          exit={reducedMotion ? { opacity: 0 } : { y: "-100%" }}
          transition={{ duration: reducedMotion ? 0 : 0.8, ease: [0.76, 0, 0.24, 1] }}
          aria-label={tr(lang, "loadingRaahi")}
        >
          <div className="relative flex h-28 w-full items-center justify-center overflow-hidden px-6">
            <LoadingCuboid
              key={index}
              current={current}
              next={next ? tr(lang, next) : undefined}
              duration={intervalMs}
              onTurn={() => setIndex(index + 1)}
            />
          </div>
          <p className="absolute bottom-10 text-xs font-medium uppercase tracking-[0.2em] text-ink-soft">
            Raahi · Pass Safety
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
