// Raahi — /stranded page.
// Standalone page for trapped drivers: check-in beacon, GPS share, emergency numbers.
// Rendered at window.location.pathname === "/stranded" in main.tsx.

import { useEffect, useState } from "react";
import { ArrowLeft, Siren } from "lucide-react";
import StrandedCheckIn from "./StrandedCheckIn";
import EmergencyShare from "./EmergencyShare";
import EmergencyNumbers from "./EmergencyNumbers";
import { CloudShader } from "./ui/cloud-shader";
import { RaahiPreloader } from "./ui/RaahiPreloader";
import {
  detectLanguage,
  hasSavedLanguage,
  saveLanguage,
  type LangCode,
} from "../lib/i18n";

// Closed/blizzard sky for the stranded page — matches the CLOSED band palette.
const SKY = {
  skyTopColor: "#4a4e54",
  skyBottomColor: "#b8bbbf",
  cloudColor: "#dde0e3",
};

export default function StrandedPage() {
  const [lang, setLang] = useState<LangCode>(detectLanguage);
  const [langIsAuto, setLangIsAuto] = useState(() => !hasSavedLanguage());

  const onLangChange = (code: LangCode) => {
    setLang(code);
    setLangIsAuto(false);
    saveLanguage(code);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.body.style.background = `linear-gradient(to bottom, ${SKY.skyTopColor}, ${SKY.skyBottomColor})`;
    return () => { document.body.style.background = ""; };
  }, [lang]);

  return (
    <div className="grain relative min-h-full overflow-x-clip">
      <RaahiPreloader lang={lang} />

      {/* Sky background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: `linear-gradient(to bottom, ${SKY.skyTopColor}, ${SKY.skyBottomColor})`,
        }}
      >
        <CloudShader
          className="absolute inset-0"
          speed={1.2}
          count={3}
          resolutionScale={0.5}
          cloudColor={SKY.cloudColor}
          skyTopColor={SKY.skyTopColor}
          skyBottomColor={SKY.skyBottomColor}
        />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <header className="px-4 py-4 md:px-6">
          <div className="mx-auto flex max-w-2xl items-center justify-between">
            <a
              href="/"
              className="flex items-center gap-2 text-[14px] font-medium text-ink-soft transition-colors hover:text-ink"
            >
              <ArrowLeft size={16} strokeWidth={2} aria-hidden />
              Back to Raahi
            </a>
            <span className="font-display text-xl text-ink">Raahi</span>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto max-w-2xl px-4 pb-16 pt-4 md:px-6">
          {/* Alert banner */}
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-heat-danger/40 bg-heat-danger/8 px-5 py-4">
            <Siren
              size={20}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-heat-danger"
              aria-hidden
            />
            <div>
              <p className="font-display text-[16px] font-semibold text-ink">
                You are on the emergency page
              </p>
              <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
                If you are in immediate danger, call{" "}
                <a
                  href="tel:112"
                  className="font-semibold text-heat-danger underline underline-offset-2"
                >
                  112
                </a>{" "}
                now. Use the tools below to send your location and triage
                details to rescue teams.
              </p>
            </div>
          </div>

          {/* Stranded check-in beacon */}
          <StrandedCheckIn />

          {/* GPS share */}
          <EmergencyShare
            cityName="Zojila Pass corridor"
            jobType="driver"
            lang={lang}
          />

          {/* Emergency numbers */}
          <EmergencyNumbers
            placeName={null}
            lang={lang}
            langIsAuto={langIsAuto}
            onLangChange={onLangChange}
          />
        </main>
      </div>
    </div>
  );
}
