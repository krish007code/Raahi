import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  fetchHourlyPass,
  hoursInWindow,
  peakDangerWindow,
  ZOJILA_COORDS,
  type HourlyPass,
  type PassBand,
} from "./lib/pass";
import { generateCorridorPlan, type PlanResult } from "./lib/plan";
import { skyForPassBand } from "./lib/sky";
import PassStrip from "./components/PassStrip";
import CorridorCard from "./components/CorridorCard";
import StrandedCheckIn from "./components/StrandedCheckIn";
import EmergencyShare from "./components/EmergencyShare";
import EmergencyNumbers from "./components/EmergencyNumbers";
import {
  detectLanguage,
  hasSavedLanguage,
  saveLanguage,
  tr,
  type LangCode,
} from "./lib/i18n";
import { RaahiButton as Button } from "./components/ui/RaahiButton";
import { FieldRow, SelectField, TimeField } from "./components/ui/Field";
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

const ROUTES = ["Zojila Pass"] as const;
type RouteOption = (typeof ROUTES)[number];

const VEHICLE_TYPES = ["Car", "Truck", "Bus", "SUV / 4WD"] as const;
type VehicleType = (typeof VEHICLE_TYPES)[number];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Derive the worst PassBand across a set of hourly entries. */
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
  const [route, setRoute] = useState<RouteOption>("Zojila Pass");
  const [vehicleType, setVehicleType] = useState<VehicleType>("Car");
  const [windowStart, setWindowStart] = useState("08:00");
  const [windowEnd, setWindowEnd] = useState("13:00");

  // --- language ---
  const [lang, setLang] = useState<LangCode>(detectLanguage);
  const [langIsAuto, setLangIsAuto] = useState(() => !hasSavedLanguage());
  const onLangChange = (code: LangCode) => {
    setLang(code);
    setLangIsAuto(false);
    saveLanguage(code);
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // --- async state ---
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [windowHours, setWindowHours] = useState<HourlyPass[]>([]);
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);

  // ---------------------------------------------------------------------------
  // Derived (needs to be above effects that reference sky)
  // ---------------------------------------------------------------------------

  const hasPlan = planResult !== null && windowHours.length > 0;
  const worstBand = hasPlan ? worstBandInWindow(windowHours) : "go";
  const sky = skyForPassBand(hasPlan ? worstBand : null);
  const nowIdx = (() => {
    const now = new Date().getHours();
    const idx = windowHours.findIndex((h) => h.hour === now);
    return idx >= 0 ? idx : 0;
  })();

  // --- sky background — updates when pass band changes ---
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
    setLoading(true);

    try {
      // Fetch all 24 hours for Zojila (only route for now).
      const coords = ZOJILA_COORDS;
      const allHours = await fetchHourlyPass(coords.lat, coords.lon);

      const startHour = Number(windowStart.slice(0, 2));
      const endHour = Number(windowEnd.slice(0, 2));
      const slice = hoursInWindow(allHours, startHour, endHour);

      if (slice.length === 0) {
        setError("No forecast hours fall inside that crossing window.");
        setLoading(false);
        return;
      }

      setWindowHours(slice);

      const peak = peakDangerWindow(slice);

      const result = await generateCorridorPlan({
        route,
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

      {/* Sky background */}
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
                {/* Quick-fill for demo / checkpoint officers */}
                <div className="flex flex-wrap gap-2">
                  {([
                    { label: "Morning crossing", start: "06:00", end: "10:00" },
                    { label: "Afternoon crossing", start: "11:00", end: "15:00" },
                    { label: "Full day", start: "06:00", end: "18:00" },
                  ] as const).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setWindowStart(preset.start);
                        setWindowEnd(preset.end);
                      }}
                      className="rounded-full border border-line bg-paper/70 px-3 py-1.5 text-[12px] font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Route — only Zojila for now, more in future */}
                <SelectField
                  label="Pass / Route"
                  value={route}
                  onChange={(v) => setRoute(v as RouteOption)}
                  options={ROUTES.map((r) => ({ value: r, label: r }))}
                />

                {/* Vehicle type */}
                <SelectField
                  label="Vehicle type"
                  value={vehicleType}
                  onChange={(v) => setVehicleType(v as VehicleType)}
                  options={VEHICLE_TYPES.map((v) => ({ value: v, label: v }))}
                />

                {/* Crossing window */}
                <FieldRow>
                  <TimeField
                    label="Planned entry time"
                    value={windowStart}
                    onChange={setWindowStart}
                  />
                  <TimeField
                    label="Expected exit time"
                    value={windowEnd}
                    onChange={setWindowEnd}
                  />
                </FieldRow>

                <p className="-mt-3 text-[12px] leading-snug text-ink-soft">
                  Enter the time you plan to enter the pass and when you expect to reach the other side.
                </p>

                <div className="pt-1">
                  <Button type="submit" disabled={loading}>
                    {loading ? tr(lang, "formLoading") : "Get pass advisory"}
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

          {/* Loading spinner */}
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
          {hasPlan && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-14 font-display text-sm text-ink-soft"
            >
              {route}
              <span className="px-2 text-line">/</span>
              {vehicleType}
              <span className="px-2 text-line">/</span>
              {windowStart}–{windowEnd}
            </motion.p>
          )}

          {/* Results */}
          {hasPlan && planResult && (
            <div className="mt-6 flex flex-col gap-6">
              {/* Hourly pass-condition strip */}
              <PassStrip hours={windowHours} nowIdx={nowIdx} />

              {/* Corridor advisory card */}
              <CorridorCard
                plan={planResult.plan}
                source={planResult.source}
                worstBand={worstBand as PassBand}
              />

              {/* Stranded check-in — always visible once a plan exists */}
              <StrandedCheckIn />

              {/* Emergency share — reused from Phase 1 */}
              <EmergencyShare
                cityName={route}
                jobType="driver"
                lang={lang}
              />

              <EmergencyNumbers
                key={route}
                placeName={route}
                lang={lang}
                langIsAuto={langIsAuto}
                onLangChange={onLangChange}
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
