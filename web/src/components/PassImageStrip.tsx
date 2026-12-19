// Raahi — PassImageStrip.
// Full-width image card showing the active hour's band image.
// Below: a horizontal hour scrubber (drag or tap to change hour).
// Below that: 4 parameter tiles (Temp / Snowfall / Wind / Visibility).
// Mirrors the screenshot: image fills the card, label + temp overlay at bottom.

import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Eye, Layers, Snowflake, Thermometer, Wind } from "lucide-react";
import { bandMetaFor, passHourLabel, type HourlyPass } from "../lib/pass";

// ---------------------------------------------------------------------------
// Band image map — public/images/GO.png etc.
// ---------------------------------------------------------------------------

const BAND_IMAGE: Record<string, string> = {
  go:     "/images/GO.png",
  chains: "/images/CHAINS.png",
  hold:   "/images/HOLD.png",
  closed: "/images/CLOSED.png",
};

// Band overlay label shown on the image
const BAND_OVERLAY: Record<string, { label: string; sub: string }> = {
  go:     { label: "Clear to cross",    sub: "Conditions within safe limits" },
  chains: { label: "Chains required",   sub: "Proceed with caution" },
  hold:   { label: "Hold at checkpoint", sub: "Do not enter the pass" },
  closed: { label: "Pass closed",        sub: "Wait for BRO clearance" },
};

const TONE_BG_CLASS: Record<string, string> = {
  safe:    "bg-heat-safe",
  caution: "bg-heat-caution",
  danger:  "bg-heat-danger",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmt1(n: number) { return n.toFixed(1); }
function fmtRound(n: number) { return Math.round(n).toString(); }

// ---------------------------------------------------------------------------
// Scrubber
// ---------------------------------------------------------------------------

type ScrubberProps = {
  hours: HourlyPass[];
  activeIdx: number;
  routeName: string;
  onChangeIdx: (i: number) => void;
};

function HourScrubber({ hours, activeIdx, routeName, onChangeIdx }: Readonly<ScrubberProps>) {
  const trackRef = useRef<HTMLDivElement>(null);

  function posToIdx(clientX: number): number {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return activeIdx;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(ratio * (hours.length - 1));
  }

  function handlePointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    onChangeIdx(posToIdx(e.clientX));
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (e.buttons === 0) return;
    onChangeIdx(posToIdx(e.clientX));
  }

  if (hours.length === 0) return null;

  return (
    <div className="px-4 pb-4 pt-3">
      {/* Tick track */}
      <div
        ref={trackRef}
        className="relative h-8 cursor-pointer touch-none select-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        role="slider"
        aria-label={`Forecast hour scrubber for ${routeName}`}
        aria-valuemin={0}
        aria-valuemax={hours.length - 1}
        aria-valuenow={activeIdx}
        aria-valuetext={passHourLabel(hours[activeIdx]?.hour ?? 0)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onChangeIdx(Math.min(activeIdx + 1, hours.length - 1));
          if (e.key === "ArrowLeft")  onChangeIdx(Math.max(activeIdx - 1, 0));
        }}
      >
        {/* Base line */}
        <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-line" />

        {/* Filled progress */}
        <div
          className="absolute top-1/2 left-0 h-px -translate-y-1/2 bg-ink/40 transition-all duration-150"
          style={{ width: `${(activeIdx / Math.max(1, hours.length - 1)) * 100}%` }}
        />

        {/* Ticks + labels */}
        {hours.map((h, i) => {
          const pct = hours.length <= 1 ? 0 : (i / (hours.length - 1)) * 100;
          const isActive = i === activeIdx;
          const meta = bandMetaFor(h.band);
          return (
            <div
              key={h.time}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pct}%` }}
            >
              {/* Tick */}
              <div
                className={`h-3 w-px transition-all duration-150 ${
                  isActive ? "bg-ink scale-y-150" : "bg-ink/30"
                }`}
              />
              {/* Band dot */}
              <div
                className={`mx-auto mt-0.5 h-1.5 w-1.5 rounded-full transition-all duration-150 ${
                  isActive ? "scale-125" : ""
                } ${TONE_BG_CLASS[meta.tone] ?? "bg-ink"}`}
              />
            </div>
          );
        })}

        {/* Active thumb */}
        <motion.div
          className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
          animate={{
            left: `${hours.length <= 1 ? 0 : (activeIdx / (hours.length - 1)) * 100}%`,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 40 }}
        >
          <div className="h-4 w-4 rounded-full border-2 border-paper bg-ink shadow-md" />
        </motion.div>
      </div>

      {/* Hour labels row */}
      <div className="relative mt-1 flex justify-between px-0.5">
        {hours.map((h, i) => {
          const isActive = i === activeIdx;
          const isFirst = i === 0;
          const isLast = i === hours.length - 1;
          // Only show label for first, last, and active
          if (!isFirst && !isLast && !isActive) return null;
          return (
            <span
              key={h.time}
              className={`text-[11px] tnum transition-all ${
                isActive ? "font-semibold text-ink" : "text-ink-soft"
              }`}
              style={
                isActive && !isFirst && !isLast
                  ? {
                      position: "absolute",
                      left: `${(i / (hours.length - 1)) * 100}%`,
                      transform: "translateX(-50%)",
                    }
                  : undefined
              }
            >
              {passHourLabel(h.hour).toUpperCase()}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Parameter tile
// ---------------------------------------------------------------------------

type TileProps = {
  icon: React.ElementType;
  label: string;
  value: string;
  unit: string;
  sub?: string;
};

function ParamTile({ icon: Icon, label, value, unit, sub }: Readonly<TileProps>) {
  return (
    <div className="flex flex-col rounded-[18px] border border-line bg-paper/75 p-4 backdrop-blur-md">
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft">
        <Icon size={12} strokeWidth={2.25} color="#191512" aria-hidden />
        {label}
      </div>
      <p className="mt-2 font-display text-[28px] font-light leading-none text-ink tnum">
        {value}
        <span className="ml-1 text-[14px] text-ink-soft">{unit}</span>
      </p>
      {sub && (
        <p className="mt-1.5 text-[12px] leading-snug text-ink-soft">{sub}</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Visibility label helper
// ---------------------------------------------------------------------------

function visLabel(m: number): string {
  if (m >= 9000) return "Clear";
  if (m >= 500)  return "Good";
  if (m >= 200)  return "Reduced";
  if (m >= 100)  return "Poor";
  return "Near-zero";
}

function tempSublabel(tempC: number): string {
  if (tempC <= -10) return "Extreme cold";
  if (tempC <= -6)  return "Very cold";
  if (tempC <= -3)  return "Icing risk";
  return "Above freezing";
}

function snowSublabel(snowfall: number): string {
  if (snowfall >= 5) return "Heavy — road buried";
  if (snowfall >= 2) return "Significant";
  if (snowfall >= 1) return "Light";
  return "No active snowfall";
}

function windSublabel(windspeed: number): string {
  if (windspeed >= 70) return "Gale — dangerous";
  if (windspeed >= 50) return "Near gale";
  if (windspeed >= 30) return "Strong breeze";
  if (windspeed >= 10) return "Light wind";
  return "Calm";
}

function snowLoadSublabel(snowfall24h: number): string {
  if (snowfall24h >= 20) return "Deep accumulation — high blockage risk";
  if (snowfall24h >= 8)  return "Significant load on road surface";
  if (snowfall24h >= 3)  return "Moderate accumulation";
  return "Light surface snow";
}

function ConfidenceBadge({ confidence }: Readonly<{ confidence: HourlyPass["confidence"] }>) {
  if (confidence === "high") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-sm">
        <Layers size={11} strokeWidth={2.5} aria-hidden />
        Models agree
      </span>
    );
  }
  if (confidence === "low") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-[11px] font-semibold text-amber-200 backdrop-blur-sm">
        <AlertTriangle size={11} strokeWidth={2.5} aria-hidden />
        Models disagree
      </span>
    );
  }
  if (confidence === "single") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/20 px-3 py-1 text-[11px] text-white/60 backdrop-blur-sm">
        <Layers size={11} strokeWidth={2} aria-hidden />
        ECMWF only
      </span>
    );
  }
  return null;
}

function SnowLoadBanner({ snowfall24h }: Readonly<{ snowfall24h: number }>) {
  if (snowfall24h <= 0) return null;
  return (
    <div className="flex items-center gap-4 rounded-[18px] border border-line bg-paper/75 px-4 py-3 backdrop-blur-md">
      <Snowflake size={16} strokeWidth={2} className="shrink-0 text-ink-soft" aria-hidden />
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-soft">
          24h snow accumulation
        </p>
        <p className="mt-0.5 font-display text-xl text-ink tnum">
          {fmt1(snowfall24h)}
          <span className="ml-1 text-[13px] text-ink-soft">cm total</span>
        </p>
      </div>
      <p className="ml-auto text-[12px] leading-snug text-ink-soft">
        {snowLoadSublabel(snowfall24h)}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type Props = {
  hours: HourlyPass[];
  routeName: string;
};

export default function PassImageStrip({ hours, routeName }: Readonly<Props>) {
  const [activeIdx, setActiveIdx] = useState(0);

  if (hours.length === 0) return null;

  const active   = hours[Math.min(activeIdx, hours.length - 1)];
  const lastHour = hours.at(-1) ?? hours[0];
  const meta     = bandMetaFor(active.band);
  const overlay  = BAND_OVERLAY[active.band] ?? BAND_OVERLAY.hold;
  const imgSrc   = BAND_IMAGE[active.band]   ?? BAND_IMAGE.hold;
  const hasSnow  = active.snowfallWorstCase > 0;
  const isKmVis  = active.visibility >= 1000;
  const snowTile = hasSnow
    ? { value: fmt1(active.snowfallWorstCase), unit: "cm/hr" }
    : { value: "None", unit: "" };
  const visTile = isKmVis
    ? { value: fmtRound(active.visibility / 1000), unit: "km" }
    : { value: fmtRound(active.visibility), unit: "m" };
  const wn3Temp =
    active.tempCWN3 != null && Math.abs(active.tempC - active.tempCWN3) > 1
      ? fmt1(active.tempCWN3)
      : null;
  const modelText =
    active.confidence !== "single"
      ? "Blended: ECMWF IFS × Google WeatherNext 3 · Open-Meteo"
      : "ECMWF IFS · Open-Meteo (WeatherNext 3 unavailable)";

  return (
    <div className="flex flex-col gap-3">
      {/* ── Image card ── */}
      <div className="overflow-hidden rounded-[22px] border border-line shadow-lg">
        {/* Image with cross-fade on band change */}
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.img
              key={imgSrc}
              src={imgSrc}
              alt={meta.label}
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              draggable={false}
            />
          </AnimatePresence>

          {/* Gradient overlay */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

          {/* Top-left: route name */}
          <div className="absolute left-4 top-4">
            <span className="rounded-full border border-white/30 bg-black/30 px-3 py-1 text-[12px] font-medium text-white/90 backdrop-blur-sm">
              {routeName}
            </span>
          </div>

          {/* Top-right: model confidence badge */}
          <div className="absolute right-4 top-4">
            <ConfidenceBadge confidence={active.confidence} />
          </div>

          {/* Bottom content — mirrors screenshot layout */}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5">
            <div>
              <p className="font-display text-2xl font-semibold leading-tight text-white">
                {overlay.label}
              </p>
              <p className="mt-0.5 text-[13px] text-white/70">
                {overlay.sub}
              </p>
              {/* Risk tags */}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {active.refreezeRisk && (
                  <span className="rounded-full bg-blue-500/30 px-2 py-0.5 text-[10px] font-semibold text-blue-200 backdrop-blur-sm">
                    ❄ Refreeze risk
                  </span>
                )}
                {active.blowingSnow && (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white/80 backdrop-blur-sm">
                    💨 Blowing snow
                  </span>
                )}
              </div>
            </div>
            {/* Blended temperature — large numeral bottom-right */}
            <div className="text-right">
              <p className="font-display text-[3rem] font-light leading-none text-white tnum">
                {fmt1(active.tempCBlended)}°
              </p>
              {wn3Temp && (
                <p className="text-[11px] text-white/50">
                  WN3: {wn3Temp}°
                </p>
              )}
              <p className="text-[12px] text-white/60">Blended temp</p>
            </div>
          </div>
        </div>

        {/* ── Hour scrubber ── */}
        <div className="bg-paper/90 backdrop-blur-md">
          <HourScrubber
            hours={hours}
            activeIdx={activeIdx}
            routeName={routeName}
            onChangeIdx={setActiveIdx}
          />
        </div>
      </div>

      {/* ── Parameter tiles ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <ParamTile
          icon={Thermometer}
          label="Temperature"
          value={fmt1(active.tempCBlended)}
          unit="°C"
          sub={tempSublabel(active.tempCBlended)}
        />
        <ParamTile
          icon={Snowflake}
          label="Snowfall"
          value={snowTile.value}
          unit={snowTile.unit}
          sub={snowSublabel(active.snowfallWorstCase)}
        />
        <ParamTile
          icon={Wind}
          label="Wind"
          value={fmtRound(active.windspeed)}
          unit="km/h"
          sub={windSublabel(active.windspeed)}
        />
        <ParamTile
          icon={Eye}
          label="Visibility"
          value={visTile.value}
          unit={visTile.unit}
          sub={visLabel(active.visibility)}
        />
      </div>

      {/* ── 24h snow load tile (full width) ── */}
      <SnowLoadBanner snowfall24h={active.snowfall24h} />

      {/* ── Model source ── */}
      <p className="text-center text-[11px] text-ink-soft">
        {modelText}
        {" · "}
        Crossing window · {passHourLabel(hours[0].hour)} – {passHourLabel(lastHour.hour)}
      </p>
    </div>
  );
}
