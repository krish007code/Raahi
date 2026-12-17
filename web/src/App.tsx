import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  geocodeCity,
  fetchHourlyHeat,
  fetchAirQuality,
  hoursInShift,
  type HourlyHeat,
  type AirQuality,
} from "./lib/heat";
import {
  buildHazeOutlook,
  summarizeHazeOutlook,
  summarizeClearOutlook,
  type HazeOutlookResult,
} from "./lib/haze";
import { generatePlan, type PlanResult } from "./lib/plan";
import SafetyCard from "./components/SafetyCard";
import EmergencyShare from "./components/EmergencyShare";
import EmergencyNumbers from "./components/EmergencyNumbers";
import {
  detectLanguage,
  fill,
  hasSavedLanguage,
  saveLanguage,
  tr,
  type LangCode,
} from "./lib/i18n";
// Leaflet is heavy — split it out of the initial bundle; the outlook card
// only renders after a plan with live fire data exists.
const HazeOutlook = lazy(() => import("./components/HazeOutlook"));
import { RaahiButton as Button } from "./components/ui/RaahiButton";
import {
  FieldRow,
  NumberField,
  SelectField,
  TextField,
  TimeField,
} from "./components/ui/Field";
import { spring } from "./components/ui/motion";
import { WeatherCycler } from "./components/ui/HeatPanelSkeleton";
import { RaahiPreloader } from "./components/ui/RaahiPreloader";
import { CloudShader } from "./components/ui/cloud-shader";
import { TextReveal } from "./components/ui/text-reveal";
import { skyForAqi } from "./lib/sky";
import { SiteNav, CtaBand, SiteFooter } from "./components/site/Site";
import { HowItWorks, WhyItMatters } from "./components/site/Sections";
import HazeWheel from "./components/HazeWheel";

// Values stay English (backend payload); labels translate for display.
const JOB_TYPES = [
  "Delivery rider",
  "Construction worker",
  "Agricultural worker",
  "Outdoor maintenance worker",
  "Street vendor",
  "Other",
] as const;

const JOB_LABEL_KEYS = {
  "Delivery rider": "jobDelivery",
  "Construction worker": "jobConstruction",
  "Agricultural worker": "jobAgriculture",
  "Outdoor maintenance worker": "jobMaintenance",
  "Street vendor": "jobVendor",
  Other: "jobOther",
} as const;

/** Optional whole-year age; blank or invalid values stay out of the plan. */
function parseAge(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const age = Number(value);
  return Number.isInteger(age) && age >= 1 && age <= 120 ? age : undefined;
}

export default function App() {
  const [city, setCity] = useState("");
  const [jobType, setJobType] = useState<string>(JOB_TYPES[0]);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [age, setAge] = useState("");
  const [customOccupation, setCustomOccupation] = useState("");
  // Emergency cards: language follows the device until the worker picks one.
  const [lang, setLang] = useState(detectLanguage);
  const [langIsAuto, setLangIsAuto] = useState(() => !hasSavedLanguage());
  const onLangChange = (code: LangCode) => {
    setLang(code);
    setLangIsAuto(false);
    saveLanguage(code);
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [shiftHours, setShiftHours] = useState<HourlyHeat[]>([]);
  const [planResult, setPlanResult] = useState<PlanResult | null>(null);
  const [airQuality, setAirQuality] = useState<AirQuality | null>(null);
  const [hazeResult, setHazeResult] = useState<HazeOutlookResult | null>(null);
  const [cityCoords, setCityCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);

  // Live temperature: debounced feels-like for the typed city, shown with
  // the preload effect while it calculates.
  const [liveTemp, setLiveTemp] = useState<{ place: string; hiC: number } | null>(null);
  const [liveTempLoading, setLiveTempLoading] = useState(false);
  const liveTempReq = useRef(0);

  useEffect(() => {
    const q = city.trim();
    if (q.length < 3) {
      setLiveTemp(null);
      setLiveTempLoading(false);
      return;
    }
    const reqId = ++liveTempReq.current;
    setLiveTempLoading(true);
    const t = setTimeout(async () => {
      try {
        const geo = await geocodeCity(q);
        const hourly = await fetchHourlyHeat(geo.lat, geo.lon);
        if (reqId !== liveTempReq.current) return;
        const nowHour = new Date().getHours();
        const current =
          hourly.find((h) => h.hour === nowHour) ?? hourly[hourly.length - 1];
        setLiveTemp({ place: geo.name, hiC: current.hiC });
      } catch {
        if (reqId !== liveTempReq.current) return;
        setLiveTemp(null);
      } finally {
        if (reqId === liveTempReq.current) setLiveTempLoading(false);
      }
    }, 550);
    return () => clearTimeout(t);
  }, [city]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setShiftHours([]);
    setPlaceName(null);
    setPlanResult(null);
    setAirQuality(null);
    setHazeResult(null);
    setCityCoords(null);

    if (!city.trim()) {
      setError(tr(lang, "errCityEmpty"));
      return;
    }

    setLoading(true);
    try {
      const geo = await geocodeCity(city.trim());
      const aq = await fetchAirQuality(geo.lat, geo.lon);
      setAirQuality(aq);
      setCityCoords({ lat: geo.lat, lon: geo.lon });
      // Live fire-hotspot outlook (NASA FIRMS). "clear" (no fires) also
      // renders — only "unavailable" (no key / fetch failed) hides.
      const haze = await buildHazeOutlook(geo.lat, geo.lon);
      setHazeResult(haze);
      const hourly = await fetchHourlyHeat(geo.lat, geo.lon);
      const startHour = Number(startTime.slice(0, 2));
      const endHour = Number(endTime.slice(0, 2));
      const slice = hoursInShift(hourly, startHour, endHour);
      if (slice.length === 0) {
        setError(tr(lang, "errNoHours"));
        setLoading(false);
        return;
      }
      setPlaceName(geo.name);
      setShiftHours(slice);

      const parsedAge = parseAge(age);

      const result = await generatePlan({
        city: geo.name,
        jobType,
        shiftStart: startTime,
        shiftEnd: endTime,
        hours: slice,
        age: parsedAge,
        customOccupation:
          jobType === "Other" ? customOccupation.trim() : undefined,
        aqi: aq?.aqi ?? undefined,
        hazeScore: aq?.hazeScore ?? undefined,
        hazeOutlook:
          haze.status === "fires"
            ? summarizeHazeOutlook(haze.outlook)
            : haze.status === "clear"
              ? summarizeClearOutlook()
              : undefined,
      });
      setPlanResult(result);
    } catch (err) {
      // Raw fetch/plan errors are English internals; show plain local text.
      setError(
        err instanceof Error &&
          err.message.startsWith("Could not find a city")
          ? fill(tr(lang, "errCityNotFound"), { city: city.trim() })
          : tr(lang, "errGeneric")
      );
    } finally {
      setLoading(false);
    }
  }

  const hasPlan = planResult && shiftHours.length > 0;
  const workerAge = parseAge(age);

  // Sky follows the haze of the submitted plan's AQI, else clear sky.
  const sky = skyForAqi(airQuality?.aqi ?? null);

  // Paint the body with the same sky gradient. The in-page sky layer only
  // covers #top; if the mobile browser exposes body below it (toolbar
  // viewport quirks), it must show sky — never the cream paper fallback.
  useEffect(() => {
    document.body.style.background = `linear-gradient(to bottom, ${sky.skyTopColor}, ${sky.skyBottomColor})`;
    return () => {
      document.body.style.background = "";
    };
  }, [sky.skyTopColor, sky.skyBottomColor]);

  return (
    <div id="top" className="grain relative min-h-full overflow-x-clip">
      <RaahiPreloader lang={lang} />
      {/* Full-page haze-reactive sky background. Absolute (in-flow): it scrolls
          with the page, so it never fights scroll or glitches captures the way
          viewport-locked layers do. Rendered at half resolution — soft clouds
          upscale cleanly and it's far cheaper on the GPU. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: `linear-gradient(to bottom, ${sky.skyTopColor}, ${sky.skyBottomColor})`,
        }}
      >
        <CloudShader
          className="absolute inset-0"
          speed={0.6}
          count={6}
          resolutionScale={0.5}
          cloudColor={sky.cloudColor}
          skyTopColor={sky.skyTopColor}
          skyBottomColor={sky.skyBottomColor}
        />
      </div>
      <div className="relative z-10">
      <SiteNav lang={lang} onLangChange={onLangChange} />

      {/* ---------------- Hero ---------------- */}
      <section className="mx-auto max-w-6xl px-6 pt-16 lg:pt-24">
        <div className="max-w-2xl">
          {/* Left — message + form */}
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

            {/* Hero form (mirrors #app; scrolls there on submit intent) */}
            <form
              onSubmit={onSubmit}
              className="mt-8 flex flex-col gap-5"
              id="app"
            >
              <TextField
                label={tr(lang, "formCity")}
                value={city}
                onChange={setCity}
                placeholder={tr(lang, "formCityPh")}
              />
              {/* Live temperature preload effect — calculates the current
                  feels-like as the city is typed. */}
              <div className="-mt-3 min-h-6" aria-live="polite">
                {liveTempLoading ? (
                  <WeatherCycler compact lang={lang} />
                ) : liveTemp ? (
                  <p className="text-sm text-ink-soft">
                    {fill(tr(lang, "feelsLike"), {
                      temp: String(Math.round(liveTemp.hiC)),
                      place: liveTemp.place,
                    })}
                  </p>
                ) : null}
              </div>
              <SelectField
                label={tr(lang, "formJob")}
                value={jobType}
                onChange={setJobType}
                options={JOB_TYPES.map((j) => ({
                  value: j,
                  label: tr(lang, JOB_LABEL_KEYS[j]),
                }))}
              />
              <AnimatePresence initial={false}>
                {jobType === "Other" && (
                  <motion.div
                    key="custom-occupation"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <TextField
                      label={tr(lang, "formOccupation")}
                      value={customOccupation}
                      onChange={setCustomOccupation}
                      placeholder={tr(lang, "formOccupationPh")}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <NumberField
                label={tr(lang, "formAge")}
                value={age}
                onChange={setAge}
                placeholder={tr(lang, "formAgePh")}
              />
              <p className="-mt-3 text-[12px] leading-snug text-ink-soft">
                {tr(lang, "formAgeNote")}
              </p>
              <FieldRow>
                <TimeField
                  label={tr(lang, "formShiftStart")}
                  value={startTime}
                  onChange={setStartTime}
                />
                <TimeField
                  label={tr(lang, "formShiftEnd")}
                  value={endTime}
                  onChange={setEndTime}
                />
              </FieldRow>
              <div className="pt-1">
                <Button type="submit" disabled={loading}>
                  {loading ? tr(lang, "formLoading") : tr(lang, "formSubmit")}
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
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: "#DC2626" }}
              />
              <span className="text-[15px]">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading — preload effect while the plan builds */}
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
        {hasPlan && placeName && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-14 font-display text-sm text-ink-soft"
          >
            {placeName}
            <span className="px-2 text-line">/</span>
            {tr(lang, JOB_LABEL_KEYS[jobType as keyof typeof JOB_LABEL_KEYS]).toLowerCase()}
          </motion.p>
        )}

        {/* Plan */}
        {hasPlan && (
          <div className="mt-6">
            <SafetyCard
              plan={planResult.plan}
              source={planResult.source}
              hours={shiftHours}
              airQuality={airQuality}
              cityName={placeName ?? city}
              age={workerAge}
              lang={lang}
            />
            {hazeResult && hazeResult.status !== "unavailable" && cityCoords && (
              <div className="mt-6">
                <Suspense fallback={null}>
                  <HazeOutlook
                    result={hazeResult}
                    cityName={placeName ?? city}
                    cityLat={cityCoords.lat}
                    cityLon={cityCoords.lon}
                    lang={lang}
                  />
                </Suspense>
              </div>
            )}
            {/* Emergency GPS share: live map + WhatsApp/SMS link. The worker
                taps to start, so nothing is located or sent before then. */}
            <EmergencyShare
              cityName={placeName ?? city}
              jobType={
                jobType === "Other"
                  ? customOccupation.trim() || tr(lang, "outdoorWorker")
                  : tr(
                      lang,
                      JOB_LABEL_KEYS[jobType as keyof typeof JOB_LABEL_KEYS]
                    )
              }
              lang={lang}
            />
            <EmergencyNumbers
              key={placeName ?? ""}
              placeName={placeName}
              lang={lang}
              langIsAuto={langIsAuto}
              onLangChange={onLangChange}
            />
          </div>
        )}
      </section>

      {/* ---------------- Content sections ---------------- */}
      <HazeWheel city={city} lang={lang} />
      <HowItWorks lang={lang} />
      <WhyItMatters lang={lang} />

      <CtaBand lang={lang} />
      <SiteFooter lang={lang} />
      </div>
    </div>
  );
}
