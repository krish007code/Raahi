import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  fetchHourlyPass,
  hoursInWindow,
  peakDangerWindow,
  type HourlyPass,
  type PassBand,
} from "./lib/pass";
import { generateCorridorPlan, type PlanResult } from "./lib/plan";
import { type PassRoute } from "./lib/routes";
import { skyForPassBand } from "./lib/sky";
import RouteField from "./components/RouteField";
import TimePicker from "./components/TimePicker";
import PassImageStrip from "./components/PassImageStrip";
import CorridorCard from "./components/CorridorCard";
import {
  detectLanguage,
  hasSavedLanguage,
  saveLanguage,
  tr,
  type LangCode,
} from "./lib/i18n";
import { RaahiButton as Button } from "./components/ui/RaahiButton";
import { SelectField } from "./components/ui/Field";
import { spring } from "./components/ui/motion";
import { WeatherCycler } from "./components/ui/HeatPanelSkeleton";
import { RaahiPreloader } from "./components/ui/RaahiPreloader";
import { CloudShader } from "./components/ui/cloud-shader";
import { TextReveal } from "./components/ui/text-reveal";
import { SiteNav, CtaBand, SiteFooter } from "./components/site/Site";
import { HowItWorks, OurMotive, WhyItMatters } from "./components/site/Sections";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const VEHICLE_TYPES = ["Car", "Truck", "Bus", "SUV / 4WD"] as const;
type VehicleType = (typeof VEHICLE_TYPES)[number];

function worstBandInWindow(hours: HourlyPass[]): PassBand {
  const ORDER: PassBand[] = ["go", "chains", "hold", "closed"];
  return hours.reduce<PassBand>(
    (w, h) => (ORDER.indexOf(h.band) > ORDER.indexOf(w) ? h.band : w),
    "go"
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  // --- form state ---
  const [routeInput, setRouteInput]       = useState("");
  const [confirmedRoute, setConfirmedRoute] = useState<PassRoute | null>(null);
  const [vehicleType, setVehicleType]     = useState<VehicleType>("Car");
  const [windowStart, setWindowStart]     = useState("08:00");
  const [windowEnd, setWindowEnd]         = useState("13:00");

  // --- language ---
  const [lang, setLang] = useState<LangCode>(detectLanguage);
  const [, setLangIsAuto] = useState(() => !hasSavedLanguage());
  const onLangChange = (code: LangCode) => {
    setLang(code);
    setLangIsAuto(false);
    saveLanguage(code);
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // --- async state ---
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [windowHours, setWindowHours] = useState<HourlyPass[]>([]);
  const [planResult, setPlanResult]   = useState<PlanResult | null>(null);

  // --- derived ---
  const hasPlan   = planResult !== null && windowHours.length > 0;
  const worstBand = hasPlan ? worstBandInWindow(windowHours) : "go";
  const sky       = skyForPassBand(hasPlan ? worstBand : null);

  // --- sky background ---
  useEffect(() => {
    document.body.style.background = `linear-gradient(to bottom, ${sky.skyTopColor}, ${sky.skyBottomColor})`;
    return () => { document.body.style.background = ""; };
  }, [sky.skyTopColor, sky.skyBottomColor]);

  // ---------------------------------------------------------------------------
  // Submit
  // ---------------------------------------------------------------------------

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setWindowHours([]);
    setPlanResult(null);

    if (!confirmedRoute) {
      setError("Please select a valid mountain pass from the suggestions.");
      return;
    }

    setLoading(true);
    try {
      const allHours = await fetchHourlyPass(confirmedRoute.lat, confirmedRoute.lon);
      const startHour = Number(windowStart.slice(0, 2));
      const endHour   = Number(windowEnd.slice(0, 2));
      const slice     = hoursInWindow(allHours, startHour, endHour);

      if (slice.length === 0) {
        setError("No forecast hours fall inside that crossing window. Try a wider window.");
        setLoading(false);
        return;
      }

      setWindowHours(slice);

      const peak   = peakDangerWindow(slice);
      const result = await generateCorridorPlan({
        route: confirmedRoute.name,
        vehicleType,
        windowStart,
        windowEnd,
        hourly: slice,
        peakDanger: peak,
      });

      setPlanResult(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div id="top" className="grain relative min-h-full overflow-x-clip">
      <RaahiPreloader lang={lang} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: `linear-gradient(to bottom, ${sky.skyTopColor}, ${sky.skyBottomColor})`,
        }}
      >
        <CloudShader
          className="absolute inset-0"
          speed={sky.speed}
          count={sky.count}
          resolutionScale={0.5}
          cloudColor={sky.cloudColor}
          skyTopColor={sky.skyTopColor}
          skyBottomColor={sky.skyBottomColor}
        />
      </div>

      {/* Nav sits outside the z-10 content wrapper so its z-40 is not clipped */}
      <div className="relative z-50">
        <SiteNav lang={lang} onLangChange={onLangChange} />
      </div>

      <div className="relative z-10">
        <SiteNav lang={lang} onLangChange={onLangChange} />
        {/* ---- Hero ---- */}
        <section className="mx-auto max-w-6xl px-6 pt-16 lg:pt-24">
          <div className="max-w-2xl">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring}
            >
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-ink-soft">
                {tr(lang, "heroEyebrow")}
              </p>
              <TextReveal
                as="h1"
                per="word"
                preset="fade-in-blur"
                speedReveal={1.4}
                className="mt-4 font-display text-[clamp(2.75rem,7vw,4.5rem)] leading-[0.98] text-ink [overflow-wrap:anywhere]"
              >
                {tr(lang, "heroTitle")}
              </TextReveal>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
                {tr(lang, "heroSub")}
              </p>

              {/* ---- Form ---- */}
              <form
                id="app"
                onSubmit={onSubmit}
                className="mt-8 flex flex-col gap-5"
              >
                {/* Route search with fuzzy match */}
                <RouteField
                  value={routeInput}
                  onChange={setRouteInput}
                  onRouteSelect={setConfirmedRoute}
                  confirmedRoute={confirmedRoute}
                />

                {/* Vehicle type */}
                <SelectField
                  label="Vehicle type"
                  value={vehicleType}
                  onChange={(v) => setVehicleType(v as VehicleType)}
                  options={VEHICLE_TYPES.map((v) => ({ value: v, label: v }))}
                />

                {/* Crossing window — wheel pickers side by side */}
                <div className="grid grid-cols-2 gap-4">
                  <TimePicker
                    label="Planned entry"
                    value={windowStart}
                    onChange={setWindowStart}
                  />
                  <TimePicker
                    label="Expected exit"
                    value={windowEnd}
                    onChange={setWindowEnd}
                  />
                </div>

                <p className="-mt-2 text-[12px] leading-snug text-ink-soft">
                  Scroll the wheels to set the hours you plan to enter and exit the pass.
                </p>

                <div className="pt-1">
                  <Button type="submit" disabled={loading}>
                    {loading ? tr(lang, "formLoading") : "Get advisory"}
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={spring}
                className="mx-auto mt-8 flex max-w-md items-center gap-3 border-t border-line pt-6 text-ink lg:mx-0"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-heat-danger" />
                <span className="text-[15px]">{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Loading */}
          <AnimatePresence>
            {loading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-12 flex justify-center"
                aria-busy="true"
                aria-label={tr(lang, "loadingPlan")}
              >
                <WeatherCycler lang={lang} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Context line */}
          {hasPlan && confirmedRoute && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-14 font-display text-sm text-ink-soft"
            >
              {confirmedRoute.name}
              <span className="px-2 text-line">/</span>
              {vehicleType}
              <span className="px-2 text-line">/</span>
              {windowStart}–{windowEnd}
            </motion.p>
          )}

          {/* Results */}
          {hasPlan && planResult && confirmedRoute && (
            <div className="mt-6 flex flex-col gap-6">
              {/* Image strip with hour scrubber — replaces PassStrip */}
              <PassImageStrip
                hours={windowHours}
                routeName={confirmedRoute.name}
              />

              {/* Corridor advisory card — warningSigns + ifStranded removed per Phase 7 spec */}
              <CorridorCard
                plan={planResult.plan}
                source={planResult.source}
                worstBand={worstBand as PassBand}
              />
            </div>
          )}
        </section>

        {/* ---- Content sections ---- */}
        <HowItWorks lang={lang} />
        <OurMotive />
        <WhyItMatters lang={lang} />
        <CtaBand lang={lang} />
        <SiteFooter lang={lang} />
      </div>
    </div>
  );
}
