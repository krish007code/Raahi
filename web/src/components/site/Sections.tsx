import { AlertTriangle, Radio, ShieldCheck } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "../ui/Reveal";
import { TextRevealInView } from "../ui/text-reveal";
import { tr, type LangCode } from "../../lib/i18n";
import { CardStack, type CardStackItem } from "../ui/card-stack";

// ---------------------------------------------------------------------------
// Our Motive — card stack of real pass incidents
// ---------------------------------------------------------------------------

const INCIDENTS: CardStackItem[] = [
  {
    id: 1,
    title: "Zojila Pass, J&K",
    description: "800+ passengers stranded in active snowfall — J&K Police, BRO & SDRF joint rescue.",
    imageSrc: "/images/zojila-pass.png",
    href: "https://timesofindia.indiatimes.com/india/jammu-and-kashmir-fresh-snowfall-briefly-halts-traffic-on-sonamarg-zojila-highway/articleshow/104308427.cms",
    tag: "Our case study",
    leadTime: "18h early warning",
  },
  {
    id: 2,
    title: "Rohtang Pass, H.P.",
    description: "21 people stranded near the pass — rescued by BRO after overnight snowstorm.",
    imageSrc: "/images/rohtang-pass.png",
    href: "https://www.hindustantimes.com/india-news/21-stranded-near-rohtang-pass-rescued-by-bro/story-NPe1I6urFm4rB8qVMtf5EL.html",
    tag: "Himachal Pradesh",
    leadTime: "Est. 6–10h early",
  },
  {
    id: 3,
    title: "Baralacha La, Leh",
    description: "Manali–Leh highway blocked at 4,900 m — BRO deployed snow-clearance machinery.",
    imageSrc: "/images/baralacha-la.png",
    href: "https://www.tribuneindia.com/news/himachal/bro-undertakes-snow-clearance-work-at-baralacha-la-on-manali-leh-highway-80680/",
    tag: "Ladakh",
    leadTime: "Est. 6–10h early",
  },
  {
    id: 4,
    title: "Khardung La, Ladakh",
    description: "Heavy snowfall blocked the world's highest motorable road — traffic suspended.",
    imageSrc: "/images/khardung-la.png",
    href: "https://kashmirlife.net/heavy-snowfall-blocks-khardung-la-pass-traffic-suspended-402446/",
    tag: "Ladakh",
    leadTime: "Est. 6–10h early",
  },
  {
    id: 5,
    title: "Nathu La, Sikkim",
    description: "Snowfall halted the permit process — road closed, travellers turned back.",
    imageSrc: "/images/nathu-la.png",
    href: "https://economictimes.indiatimes.com/news/new-updates/nathu-la-permission-process-halted-after-sikkim-snowfall/articleshow/96616373.cms",
    tag: "Sikkim",
    leadTime: "Est. 6–10h early",
  },
];

export function OurMotive() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-20 lg:py-24">
      <Reveal>
        <p className="font-display text-xs uppercase tracking-[0.2em] text-ink-soft">
          Our Motive
        </p>
      </Reveal>
      <Reveal>
        <TextRevealInView
          as="h2"
          per="word"
          preset="fade-in-blur"
          className="mt-4 font-display text-[clamp(1.75rem,4.5vw,2.75rem)] leading-[1.05] text-ink"
        >
          The same failure, repeated across every Himalayan pass.
        </TextRevealInView>
      </Reveal>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
        Zojila is where we started. But the problem — vehicles entering before conditions turn
        impassable, no shared triage feed, fragmented rescue — happens on every high-altitude
        corridor. Raahi is built for all of them.
      </p>

      <div className="mt-12">
        <CardStack
          items={INCIDENTS}
          initialIndex={0}
          autoAdvance
          intervalMs={3200}
          pauseOnHover
          showDots
          cardWidth={520}
          cardHeight={300}
          spreadDeg={44}
          overlap={0.46}
        />
      </div>

      <p className="mt-6 text-center text-[12px] text-ink-soft">
        Click any card to read the source article · Drag or use ← → keys to navigate
      </p>
    </section>
  );
}

/* ---------------- How it works ---------------- */

export function HowItWorks({ lang }: Readonly<{ lang: LangCode }>) {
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

export function WhyItMatters({ lang }: Readonly<{ lang: LangCode }>) {
  const cards = [
    {
      icon: AlertTriangle,
      title: tr(lang, "why1Title"),
      copy: tr(lang, "why1Copy"),
    },
    {
      icon: Radio,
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
