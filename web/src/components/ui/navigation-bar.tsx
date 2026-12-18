// Raahi — resizable scroll-aware navbar.
// Shrinks to a floating pill after 100 px of scroll.
// Desktop: brand + scroll links + lang picker + Stranded? button.
// Mobile: brand + hamburger → slide-down menu.

import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { Check, ChevronDown, Globe, Menu, Siren, X } from "lucide-react";
import { LANGS, tr, type LangCode } from "@/lib/i18n";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NAV_LINKS = [
  { id: "how", labelKey: "navHow" as const },
  { id: "why", labelKey: "navWhy" as const },
];

const scrollTo = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function NavigationBar({
  lang,
  onLangChange,
}: Readonly<{
  lang: LangCode;
  onLangChange: (code: LangCode) => void;
}>) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (v) => setScrolled(v > 100));

  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  return (
    <div ref={ref} className="sticky inset-x-0 top-0 z-40 w-full">

      {/* ── Desktop ── */}
      <motion.div
        animate={{
          backdropFilter: scrolled ? "blur(16px)" : "none",
          boxShadow: scrolled
            ? "0 1px 0 rgba(232,223,211,0.6), 0 4px 24px rgba(25,21,18,0.06)"
            : "none",
          width:        scrolled ? "60%" : "100%",
          y:            scrolled ? 12    : 0,
          borderRadius: scrolled ? "9999px" : "0px",
        }}
        transition={{ type: "spring", stiffness: 240, damping: 48 }}
        className={[
          "relative z-50 mx-auto hidden max-w-6xl items-center justify-between px-6 py-3 lg:flex",
          scrolled ? "border border-line bg-paper/80" : "bg-transparent",
        ].join(" ")}
      >
        {/* Brand */}
        <a
          href="#top"
          onClick={scrollTo("top")}
          className="font-display text-xl text-ink"
        >
          Raahi
        </a>

        {/* Scroll links — absolutely centred, pointer-events only on the links themselves */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={scrollTo(link.id)}
              className="pointer-events-auto rounded-full px-4 py-2 text-[14px] font-medium text-ink-soft transition-colors hover:bg-black/5 hover:text-ink"
            >
              {tr(lang, link.labelKey)}
            </a>
          ))}
        </div>

        {/* Right — lang picker + Stranded button */}
        <div className="flex items-center gap-2">
          <LangPicker
            lang={lang}
            current={current}
            open={langOpen}
            setOpen={setLangOpen}
            onLangChange={onLangChange}
          />
          <button
            type="button"
            onClick={() => { window.location.href = "/stranded"; }}
            className="flex items-center gap-1.5 rounded-full border border-heat-danger/40 bg-heat-danger/8 px-5 py-2 font-display text-sm font-semibold text-heat-danger transition-colors hover:bg-heat-danger/15"
          >
            <Siren size={14} strokeWidth={2} aria-hidden />
            Stranded?
          </button>
        </div>
      </motion.div>

      {/* ── Mobile ── */}
      <motion.div
        animate={{
          backdropFilter: scrolled ? "blur(16px)" : "none",
          boxShadow: scrolled
            ? "0 1px 0 rgba(232,223,211,0.6), 0 4px 24px rgba(25,21,18,0.06)"
            : "none",
          width:        scrolled ? "92%" : "100%",
          y:            scrolled ? 10    : 0,
          borderRadius: scrolled ? "16px" : "0px",
        }}
        transition={{ type: "spring", stiffness: 240, damping: 48 }}
        className={[
          "relative z-50 mx-auto flex flex-col lg:hidden",
          scrolled ? "border border-line bg-paper/80" : "bg-transparent",
        ].join(" ")}
      >
        {/* Mobile header row */}
        <div className="flex items-center justify-between px-4 py-3">
          <a
            href="#top"
            onClick={scrollTo("top")}
            className="font-display text-xl text-ink"
          >
            Raahi
          </a>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : tr(lang, "navOpenMenu")}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper/70 text-ink transition-colors hover:border-ink"
          >
            {mobileOpen
              ? <X size={18} strokeWidth={2} />
              : <Menu size={18} strokeWidth={2} />}
          </button>
        </div>

        {/* Mobile slide-down menu */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-1 px-4 pb-5 pt-1">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={`#${link.id}`}
                    onClick={(e) => { scrollTo(link.id)(e); setMobileOpen(false); }}
                    className="rounded-xl px-4 py-3 text-[15px] font-medium text-ink-soft transition-colors hover:bg-black/5 hover:text-ink"
                  >
                    {tr(lang, link.labelKey)}
                  </a>
                ))}
                <div className="mt-2 flex flex-col gap-2">
                  <LangPicker
                    lang={lang}
                    current={current}
                    open={langOpen}
                    setOpen={setLangOpen}
                    onLangChange={onLangChange}
                    fullWidth
                  />
                  <button
                    type="button"
                    onClick={() => { window.location.href = "/stranded"; }}
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-heat-danger/40 bg-heat-danger/8 py-3 font-display text-sm font-semibold text-heat-danger transition-colors hover:bg-heat-danger/15"
                  >
                    <Siren size={14} strokeWidth={2} aria-hidden />
                    Stranded?
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Language picker
// ---------------------------------------------------------------------------

function LangPicker({
  lang,
  current,
  open,
  setOpen,
  onLangChange,
  fullWidth = false,
}: Readonly<{
  lang: LangCode;
  current: { code: LangCode; native: string };
  open: boolean;
  setOpen: (v: boolean) => void;
  onLangChange: (code: LangCode) => void;
  fullWidth?: boolean;
}>) {
  return (
    <div className={`relative ${fullWidth ? "w-full" : ""}`}>
      <button
        type="button"
        aria-label={tr(lang, "langLabel")}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={[
          "flex items-center gap-1.5 rounded-full border border-line bg-paper/70",
          "py-2 pr-2.5 pl-3 text-sm text-ink backdrop-blur-md",
          "transition-colors hover:border-ink focus:border-ink focus:outline-none",
          fullWidth ? "w-full justify-between" : "",
        ].join(" ")}
      >
        <Globe size={16} strokeWidth={2} className="shrink-0 text-ink" aria-hidden />
        <span className="truncate font-medium">{current.native}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          aria-hidden
          className={`shrink-0 text-ink transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              className={[
                "absolute z-20 mt-2 rounded-2xl border border-line",
                "bg-paper/95 p-1.5 shadow-xl backdrop-blur-xl",
                fullWidth ? "left-0 right-0" : "right-0 w-44",
              ].join(" ")}
              role="listbox"
              aria-label={tr(lang, "langLabel")}
            >
              {LANGS.map((l) => {
                const selected = l.code === lang;
                return (
                  <button
                    key={l.code}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => { onLangChange(l.code); setOpen(false); }}
                    className={[
                      "flex w-full items-center justify-between gap-2 rounded-xl",
                      "px-3 py-2.5 text-left text-[14px] text-ink",
                      "transition-colors hover:bg-black/5",
                      selected ? "bg-black/5 font-semibold" : "",
                    ].join(" ")}
                  >
                    <span>{l.native}</span>
                    {selected && (
                      <Check size={14} strokeWidth={2.5} className="shrink-0 text-ink" aria-hidden />
                    )}
                  </button>
                );
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
