import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { spring } from "../ui/motion";
import { TextRevealInView } from "../ui/text-reveal";
import NavigationBar from "../ui/navigation-bar";
import { Footer7 } from "../ui/footer-7";
import { tr, type LangCode } from "../../lib/i18n";

const SCROLL = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
};

/* ---------------- Header (scrolls away with the page) ---------------- */

export function SiteNav({
  lang,
  onLangChange,
}: {
  lang: LangCode;
  onLangChange: (code: LangCode) => void;
}) {
  return <NavigationBar lang={lang} onLangChange={onLangChange} />;
}

/* ---------------- CTA band (transparent, text + button only) ---------------- */

export function CtaBand({ lang }: { lang: LangCode }) {
  return (
    <section className="relative">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
        <TextRevealInView
          as="p"
          per="word"
          preset="fade-in-blur"
          speedReveal={1.3}
          className="font-display text-[clamp(1.75rem,5vw,2.75rem)] leading-[1.02] text-ink"
        >
          {tr(lang, "ctaTitle")}
        </TextRevealInView>
        <div className="flex shrink-0 flex-col items-end gap-3 sm:flex-row sm:items-center">
          <a
            href="#app"
            onClick={SCROLL("app")}
            className="rounded-full bg-ink px-7 py-4 font-display text-base text-paper transition-colors hover:bg-[#2a241e]"
          >
            Get advisory
          </a>
          <a
            href="/rescue"
            className="rounded-full border border-line bg-paper/70 px-7 py-4 font-display text-base text-ink backdrop-blur-md transition-colors hover:border-ink"
          >
            Are you a rescue team? →
          </a>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Footer + legal modals ---------------- */

export function SiteFooter({ lang }: { lang: LangCode }) {
  const [modal, setModal] = useState<null | "privacy" | "terms">(null);

  return (
    <footer>
      <Footer7
        title="Raahi"
        titleHref="#top"
        onTitleClick={SCROLL("top")}
        description={tr(lang, "footerDesc")}
        sections={[
          {
            title: tr(lang, "footerProduct"),
            links: [
              { name: tr(lang, "navGetPlan"), href: "#app", onClick: SCROLL("app") },
              { name: tr(lang, "navHow"), href: "#how", onClick: SCROLL("how") },
              { name: tr(lang, "navWhy"), href: "#why", onClick: SCROLL("why") },
            ],
          },
          {
            title: tr(lang, "footerDataSafety"),
            links: [
              {
                name: tr(lang, "footerWeatherBy"),
                href: "https://open-meteo.com",
                external: true,
              },
              { name: tr(lang, "footerEmergencyCall"), href: "" },
            ],
          },
        ]}
        copyright="© 2026 Raahi"
        legalLinks={[
          { name: tr(lang, "footerPrivacy"), onClick: () => setModal("privacy") },
          { name: tr(lang, "footerTerms"), onClick: () => setModal("terms") },
        ]}
        credits={[]}
      />

      <AnimatePresence>
        {modal && (
          <Modal
            closeLabel={tr(lang, "footerClose")}
            title={modal === "privacy" ? tr(lang, "footerPrivacy") : tr(lang, "footerTerms")}
            onClose={() => setModal(null)}
          >
            {modal === "privacy"
              ? tr(lang, "footerPrivacyBody")
              : tr(lang, "footerTermsBody")}
          </Modal>
        )}
      </AnimatePresence>
    </footer>
  );
}

function Modal({
  title,
  closeLabel,
  children,
  onClose,
}: {
  title: string;
  closeLabel: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={spring}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-line bg-paper p-7"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label={closeLabel}
            className="text-ink-soft transition-colors hover:text-ink"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          {children}
        </p>
      </motion.div>
    </motion.div>
  );
}
