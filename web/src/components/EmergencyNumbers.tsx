import { useState } from "react";
import {
  Ambulance,
  Flame,
  Phone,
  PhoneCall,
  Shield,
  type LucideIcon,
} from "lucide-react";
import {
  EMERGENCY_NUMBERS,
  type EmgService,
  LANGS,
  serviceLabel,
  tr,
  type LangCode,
} from "../lib/i18n";
import { SelectField } from "./ui/Field";

type Props = {
  /** Geocoded place, "City, Region, Country" (null when unknown). */
  placeName: string | null;
  lang: LangCode;
  /** True while the language is just auto-detected from the device. */
  langIsAuto: boolean;
  onLangChange: (code: LangCode) => void;
};

/** One black outline icon per service, same stroke everywhere. */
const SERVICE_ICONS: Record<EmgService, LucideIcon> = {
  police: Shield,
  ambulance: Ambulance,
  fire: Flame,
  general: PhoneCall,
};

/** Shown until the worker picks a country. Language-neutral on purpose. */
const NONE = "—";

/** Country names Open-Meteo / users may use that differ from our list. */
const ALIASES: Record<string, string> = {
  "united arab emirates": "UAE",
  "republic of korea": "South Korea",
  "korea, republic of": "South Korea",
  burma: "Myanmar",
  "viet nam": "Vietnam",
  "united states of america": "United States",
};

/**
 * Pick the country for the searched city. If the city's country is known but
 * not in our list, return NONE rather than guess: showing another country's
 * numbers in an emergency is worse than asking the worker to choose. The
 * device locale is only used when there is no place at all.
 */
function guessCountry(placeName: string | null): string {
  const last = placeName?.split(",").pop()?.trim().toLowerCase() ?? "";
  if (last) {
    const name = (ALIASES[last] ?? last).toLowerCase();
    return (
      EMERGENCY_NUMBERS.find((c) => c.country.toLowerCase() === name)
        ?.country ?? NONE
    );
  }
  const region = (navigator.language.split("-")[1] ?? "").toUpperCase();
  return EMERGENCY_NUMBERS.find((c) => c.code === region)?.country ?? NONE;
}

/**
 * One-tap emergency numbers for the worker's country, plus the language
 * picker for the emergency cards. Calls use tel: links, so the phone's own
 * dialer opens and nothing is sent to Raahi.
 */
export default function EmergencyNumbers({
  placeName,
  lang,
  langIsAuto,
  onLangChange,
}: Props) {
  // Remounted (via key) on each new search, so this re-guesses per city.
  const [country, setCountry] = useState(() => guessCountry(placeName));
  const entry = EMERGENCY_NUMBERS.find((c) => c.country === country);

  const nativeOf = (code: LangCode) =>
    LANGS.find((l) => l.code === code)?.native ?? "English";

  return (
    <section
      aria-label={tr(lang, "emgAriaNumbers")}
      className="glass-card mt-6 overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
        <Phone size={18} strokeWidth={2} className="shrink-0 text-black" aria-hidden />
        {tr(lang, "emgDirTitle")}
      </h3>
      <p className="mt-1 text-[13px] leading-snug text-ink-soft">
        {tr(lang, "emgDirDesc")}
      </p>

      <div className="mt-4">
        <SelectField
          label={tr(lang, "emgCountry")}
          value={country}
          onChange={setCountry}
          options={[NONE, ...EMERGENCY_NUMBERS.map((c) => c.country)]}
        />
      </div>

      {entry && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {entry.numbers.map((n) => (
            <li key={`${n.service}-${n.number}`}>
              <a
                href={`tel:${n.number}`}
                className="flex items-center justify-between rounded-full border border-white/60 bg-white/35 px-5 py-3 text-ink transition-colors hover:border-ink"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium">
                  {(() => {
                    const Icon = SERVICE_ICONS[n.service];
                    return (
                      <Icon
                        size={18}
                        strokeWidth={2}
                        className="shrink-0 text-black"
                        aria-hidden
                      />
                    );
                  })()}
                  {serviceLabel(lang, n.service)}
                </span>
                <span className="font-display text-lg font-semibold tnum">
                  {n.number}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 border-t border-white/40 pt-4">
        <SelectField
          label={tr(lang, "langLabel")}
          value={nativeOf(lang)}
          onChange={(native) => {
            const next = LANGS.find((l) => l.native === native);
            if (next) onLangChange(next.code);
          }}
          options={LANGS.map((l) => l.native)}
        />
        {langIsAuto && (
          <p className="mt-2 text-[12px] leading-snug text-ink-soft">
            {tr(lang, "langAuto")}
          </p>
        )}
      </div>
    </section>
  );
}
