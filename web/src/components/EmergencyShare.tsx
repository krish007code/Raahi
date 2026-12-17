import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  LoaderCircle,
  LocateFixed,
  MessageCircle,
  MessageSquareText,
  RotateCcw,
  Siren,
} from "lucide-react";
import { tr, fill, trackDesc, expandHint, type LangCode } from "../lib/i18n";
import {
  createTracker,
  newSessionId,
  trackLink,
  trackingEnabled,
  type Tracker,
} from "../lib/tracking";
import { distanceMeters, reverseArea } from "../lib/area";
import { LocationMap } from "./ui/expand-map";
import { RaahiButton } from "./ui/RaahiButton";

type Props = {
  cityName: string;
  jobType: string;
  lang: LangCode;
};

type Phase =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "ready"; lat: number; lon: number; copied: boolean }
  | { kind: "failed"; reasonKey: "emgNoGeo" | "emgDenied" | "emgFixFail" };

/** 1.3521, 103.8198 → "1.3521° N, 103.8198° E" */
function formatCoordinates(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? "E" : "W"}`;
}

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

/**
 * Felicia's location idea, implemented honestly: a website can't track a
 * worker in the background, but one tap can send their live GPS position
 * to an emergency contact.
 *
 * Default (no VITE_TRACK_URL): no accounts, no stored data — the location
 * never leaves the phone except in the message the worker chooses to send.
 *
 * With VITE_TRACK_URL set: the tap is also the worker's consent to upload
 * their latest position (only the latest, expires after a few hours) so the
 * contact's link keeps working while the page is open. Closing the page
 * stops updates; stopping deletes the stored point.
 */
export default function EmergencyShare({ cityName, jobType, lang }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  // Live area name for the GPS fix ("Bayfront, Singapore"), reverse-geocoded
  // after the tap. Null until the first lookup lands; the searched city is
  // shown meanwhile. Kept across fixes so the label never flickers.
  const [area, setArea] = useState<string | null>(null);
  const lastGeocode = useRef<{
    lat: number;
    lon: number;
    at: number;
    lang: LangCode;
  } | null>(null);
  const geocodeBusy = useRef(false);
  const watchId = useRef<number | null>(null);
  const tracker = useRef<Tracker | null>(null);
  const sessionId = useRef<string | null>(null);

  function stopWatch() {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    tracker.current?.stop();
    tracker.current = null;
  }

  // Stop live tracking when the card unmounts or the page is hidden for good.
  useEffect(() => {
    const onHide = (e: PageTransitionEvent) => {
      if (!e.persisted) stopWatch();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      stopWatch();
    };
  }, []);

  function locate() {
    if (!("geolocation" in navigator)) {
      setPhase({ kind: "failed", reasonKey: "emgNoGeo" });
      return;
    }
    setPhase({ kind: "locating" });
    // Fresh tap: geocode the first fix immediately, don't wait out the
    // throttle from an earlier session.
    lastGeocode.current = null;
    stopWatch();
    // Tapping "Share my location" is the consent to upload (if enabled).
    sessionId.current = trackingEnabled ? newSessionId() : null;
    tracker.current = sessionId.current
      ? createTracker(sessionId.current)
      : null;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        tracker.current?.report(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
        );
        setPhase({
          kind: "ready",
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          copied: false,
        });
      },
      (err) =>
        setPhase((prev) =>
          // Keep showing the last known fix if we already have one —
          // a momentary GPS dropout shouldn't wipe the map.
          prev.kind === "ready"
            ? prev
            : {
                kind: "failed",
                reasonKey:
                  err.code === err.PERMISSION_DENIED
                    ? "emgDenied"
                    : "emgFixFail",
              },
        ),
      // maximumAge: 0 — always a fresh fix, never a cached one.
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  // Name the area the worker is actually in, and keep it current as they
  // move. Consent: this only runs once phase is "ready", i.e. after the
  // tap. Throttle: re-geocode only after moving >150 m AND at least 30 s
  // since the last lookup (first fix is immediate). The old label stays
  // on screen until a new one arrives, so there is no flicker, and a
  // failed lookup changes nothing — share buttons never wait on this.
  const readyLat = phase.kind === "ready" ? phase.lat : null;
  const readyLon = phase.kind === "ready" ? phase.lon : null;
  useEffect(() => {
    if (readyLat == null || readyLon == null || geocodeBusy.current) return;
    const last = lastGeocode.current;
    // A language switch re-names the area right away; movement alone
    // must clear both the distance and time throttle.
    if (last && last.lang === lang) {
      const moved = distanceMeters(last.lat, last.lon, readyLat, readyLon);
      const waited = Date.now() - last.at;
      if (moved <= 150 || waited < 30_000) return;
    }
    geocodeBusy.current = true;
    lastGeocode.current = { lat: readyLat, lon: readyLon, at: Date.now(), lang };
    reverseArea(readyLat, readyLon, lang)
      .then((label) => {
        if (label) setArea(label);
      })
      .finally(() => {
        geocodeBusy.current = false;
      });
  }, [readyLat, readyLon, lang]);

  const mapsLink =
    phase.kind === "ready"
      ? `https://maps.google.com/?q=${phase.lat.toFixed(5)},${phase.lon.toFixed(5)}`
      : null;
  // The live link keeps updating; the plain map link is a fixed snapshot kept
  // as a fallback in case the first upload hasn't landed yet.
  const liveLink =
    mapsLink && sessionId.current ? trackLink(sessionId.current) : null;
  const msg = fill(tr(lang, "emgMsg"), {
    job: jobType.toLowerCase(),
    city: cityName,
    // Area name first so the contact reads where the worker is before
    // tapping the link: "I'm here: Bayfront, Singapore\n<maps link>".
    loc: mapsLink
      ? `${area ? `${area}\n` : ""}${mapsLink}${liveLink ? `\nLive: ${liveLink}` : ""}`
      : fill(tr(lang, "emgNoLoc"), { city: cityName }),
  });
  const waHref = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  // iOS needs sms:?&body=, Android uses sms:?body=
  const smsHref = `sms:?${isIOS() ? "&" : ""}body=${encodeURIComponent(msg)}`;

  async function copyLink() {
    if (phase.kind !== "ready" || !mapsLink) return;
    try {
      // Same link(s) the message carries: snapshot, plus the live one if on.
      await navigator.clipboard.writeText(
        liveLink ? `${mapsLink}\nLive: ${liveLink}` : mapsLink,
      );
    } catch {
      await navigator.clipboard.writeText(msg).catch(() => {});
    }
    setPhase({ ...phase, copied: true });
  }

  return (
    <section
      aria-label={tr(lang, "emgAriaShare")}
      className="glass-card mt-6 overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
        <Siren size={18} strokeWidth={2} className="shrink-0 text-black" aria-hidden />
        {tr(lang, "emgTitle")}
      </h3>
      <p className="mt-1 text-[13px] leading-snug text-ink-soft">
        {trackingEnabled ? trackDesc(lang) : tr(lang, "emgDesc")}
      </p>

      {phase.kind === "idle" && (
        <RaahiButton onClick={locate} className="mt-4">
          <span className="inline-flex items-center gap-2">
            <LocateFixed size={16} strokeWidth={2} aria-hidden />
            {tr(lang, "emgShare")}
          </span>
        </RaahiButton>
      )}

      {phase.kind === "locating" && (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-ink-soft" role="status">
          <LoaderCircle size={16} strokeWidth={2} className="animate-spin text-black" aria-hidden />
          {tr(lang, "emgLocating")}
        </p>
      )}

      {phase.kind === "ready" && (
        <div className="mt-6 flex flex-col gap-10">
          <div className="flex flex-col items-center gap-6">
            <p className="text-center text-xs font-medium uppercase tracking-[0.2em] text-ink-soft">
              {tr(lang, "emgYourLocation")}
            </p>
            {/* Tap the card to expand it into the map view. */}
            <LocationMap
              className="w-full"
              location={area ?? cityName}
              coordinates={formatCoordinates(phase.lat, phase.lon)}
              hint={expandHint(lang)}
            />
            {area && (
              <p className="-mt-3 text-[10px] text-ink-soft/70">
                Area © OpenStreetMap contributors
              </p>
            )}
          </div>
          <div className="min-w-0">
            <p className="rounded-xl bg-white/25 p-4 text-[14px] leading-relaxed whitespace-pre-line break-words text-ink border border-white/50">
              {msg}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-center font-display text-sm font-semibold text-white"
              >
                <MessageCircle size={16} strokeWidth={2} aria-hidden />
                {tr(lang, "emgWa")}
              </a>
              <a
                href={smsHref}
                className="flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 text-center font-display text-sm font-semibold text-white"
              >
                <MessageSquareText size={16} strokeWidth={2} aria-hidden />
                {tr(lang, "emgSms")}
              </a>
            </div>
            <button
              type="button"
              onClick={copyLink}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-white/55 bg-white/25 px-4 py-2.5 font-display text-sm font-semibold text-ink"
            >
              {phase.copied ? (
                <Check size={16} strokeWidth={2} className="text-black" aria-hidden />
              ) : (
                <Copy size={16} strokeWidth={2} className="text-black" aria-hidden />
              )}
              {phase.copied ? tr(lang, "emgCopied") : tr(lang, "emgCopy")}
            </button>
          </div>
        </div>
      )}

      {phase.kind === "failed" && (
        <div className="mt-4">
          <p className="text-[13px] text-ink-soft">{tr(lang, phase.reasonKey)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-center font-display text-sm font-semibold text-white"
            >
              <MessageCircle size={16} strokeWidth={2} aria-hidden />
              {tr(lang, "emgNoGps")}
            </a>
            <button
              type="button"
              onClick={locate}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/55 bg-white/25 px-4 py-3 font-display text-sm font-semibold text-ink"
            >
              <RotateCcw size={16} strokeWidth={2} className="text-black" aria-hidden />
              {tr(lang, "emgRetry")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
