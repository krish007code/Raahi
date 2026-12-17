import { Droplets, HeartPulse, ShieldCheck } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "../ui/Reveal";
import { TextRevealInView } from "../ui/text-reveal";
import { tr, type LangCode } from "../../lib/i18n";

/* ---------------- How it works ---------------- */

export function HowItWorks({ lang }: { lang: LangCode }) {
  const steps = [
    { n: "01", title: tr(lang, "how1Title"), copy: tr(lang, "how1Copy") },
    { n: "02", title: tr(lang, "how2Title"), copy: tr(lang, "how2Copy") },
    { n: "03", title: tr(lang, "how3Title"), copy: tr(lang, "how3Copy") },
  ];

  return (
    <section id="how" className="mx-auto max-w-6xl px-6 py-20 lg:py-24">
      <Reveal>
        <p className="font-display text-xs uppercase tracking-[0.2em] text-ink-soft">
          {tr(lang, "navHow")}
        </p>
      </Reveal>

      <RevealGroup as="ul" stagger={0.08} className="mt-8">
        {steps.map((s, i) => (
          <RevealItem
            key={s.n}
            as="li"
            className={
              "flex flex-col gap-2 py-7 sm:flex-row sm:items-baseline sm:gap-8" +
              (i !== steps.length - 1 ? " border-b border-line" : "")
            }
          >
            <span className="font-display tnum text-[clamp(2.5rem,6vw,3.5rem)] leading-none text-ink">
              {s.n}
            </span>
            <div className="sm:flex sm:flex-1 sm:items-baseline sm:justify-between sm:gap-8">
              <TextRevealInView
                as="h3"
                per="word"
                preset="fade"
                className="font-display text-2xl leading-tight text-ink"
              >
                {s.title}
              </TextRevealInView>
              <p className="mt-1 max-w-sm text-base leading-relaxed text-ink-soft sm:mt-0 sm:text-right">
                {s.copy}
              </p>
            </div>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

/* ---------------- Why it matters ---------------- */

export function WhyItMatters({ lang }: { lang: LangCode }) {
  const cards = [
    {
      icon: Droplets,
      title: tr(lang, "why1Title"),
      copy: tr(lang, "why1Copy"),
    },
    {
      icon: HeartPulse,
      title: tr(lang, "why2Title"),
      copy: tr(lang, "why2Copy"),
    },
    {
      icon: ShieldCheck,
      title: tr(lang, "why3Title"),
      copy: tr(lang, "why3Copy"),
    },
  ];

  return (
    <section id="why" className="mx-auto max-w-6xl px-6 py-20 lg:py-24">
      <Reveal>
        <p className="font-display text-xs uppercase tracking-[0.2em] text-ink-soft">
          {tr(lang, "navWhy")}
        </p>
      </Reveal>

      <RevealGroup stagger={0.08} className="mt-8 grid gap-5 md:grid-cols-3">
        {cards.map((c) => (
          <RevealItem
            key={c.title}
            className="flex flex-col rounded-2xl border border-line bg-paper/25 p-7 backdrop-blur-xl"
          >
            <c.icon size={24} strokeWidth={2} color="#191512" />
            <TextRevealInView
              as="h3"
              per="word"
              preset="fade"
              className="mt-5 font-display text-xl leading-tight text-ink"
            >
              {c.title}
            </TextRevealInView>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
              {c.copy}
            </p>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}
