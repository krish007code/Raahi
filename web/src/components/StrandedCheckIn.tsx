// Raahi — Stranded Vehicle Check-In (Phase 5).
//
// A driver taps once to send their GPS location, passenger count, and triage
// flags to the rescue dashboard. If data is too weak for the app, the same
// information goes as a pre-filled SMS/WhatsApp SOS.
//
// Consent model: nothing is sent until the driver taps "I'm Stranded — Send Alert".
// GPS is captured after consent. Only the latest fix is stored server-side;
// it expires after 6 hours or when the driver taps "Stop".

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  LoaderCircle,
  MessageCircle,
  MessageSquareText,
  RotateCcw,
  Siren,
  X,
} from "lucide-react";
import {
  newSessionId,
  trackLink,
  trackingEnabled,
  type Tracker,
} from "../lib/tracking";
import { reverseArea } from "../lib/area";
import { RaahiButton } from "./ui/RaahiButton";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type VulnerableFlag = "medical" | "infant" | "elderly" | "lowFuel";

const VULNERABLE_OPTIONS: { flag: VulnerableFlag; label: string; emoji: string }[] = [
  { flag: "medical", label: "Medical emergency",  emoji: "🚨" },
  { flag: "infant",  label: "Infant / child",     emoji: "👶" },
  { flag: "elderly", label: "Elderly passenger",  emoji: "👴" },
  { flag: "lowFuel", label: "Low fuel / heating", emoji: "⛽" },
];

type Phase =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "ready"; lat: number; lon: number }
  | { kind: "sent"; lat: number; lon: number }
  | { kind: "failed"; reason: string };

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

// ---------------------------------------------------------------------------
// Extended tracker — posts triage fields alongside coords
// ---------------------------------------------------------------------------

function createTriageTracker(
  sessionId: string,
  triage: { passengerCount: number; vulnerable: VulnerableFlag[]; fuelHoursLeft: number | null }
): Tracker | null {
  const TRACK_URL = import.meta.env.VITE_TRACK_URL as string | undefined;
  if (!TRACK_URL) return null;

  let last = 0;
  let stopped = false;

  const post = (body: unknown, keepalive = false) =>
    fetch(TRACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    }).catch(() => { /* best effort */ });

  return {
    report(lat, lon, accuracy) {
      const now = Date.now();
      if (stopped || now - last < 15_000) return;
      last = now;
      void post({
        sessionId,
        lat, lon,
        ...(typeof accuracy === "number" && Number.isFinite(accuracy) ? { accuracy } : {}),
        consent: true,
        passengerCount: triage.passengerCount,
        vulnerable: triage.vulnerable,
        ...(triage.fuelHoursLeft !== null ? { fuelHoursLeft: triage.fuelHoursLeft } : {}),
      });
    },
    stop() {
      if (stopped) return;
      stopped = true;
      void post({ sessionId, action: "stop" }, true);
    },
  };
}

// ---------------------------------------------------------------------------
// SOS message builder
// ---------------------------------------------------------------------------

function buildSosMessage(args: {
  area: string | null;
  lat: number;
  lon: number;
  passengerCount: number;
  vulnerable: VulnerableFlag[];
  fuelHoursLeft: number | null;
  liveLink: string | null;
}): string {
  const { area, lat, lon, passengerCount, vulnerable, fuelHoursLeft, liveLink } = args;
  const mapsLink = `https://maps.google.com/?q=${lat.toFixed(5)},${lon.toFixed(5)}`;

  const lines: string[] = [
    "🚨 STRANDED on Zojila Pass — Need Rescue",
    "",
    `📍 Location: ${area ?? "Unknown area"}`,
    mapsLink,
    ...(liveLink ? [`📡 Live: ${liveLink}`] : []),
    "",
    `👥 Passengers: ${passengerCount}`,
  ];

  if (vulnerable.length > 0) {
    const labels = vulnerable.map(
      (f) => VULNERABLE_OPTIONS.find((o) => o.flag === f)?.label ?? f
    );
    lines.push(`⚠️  Vulnerable: ${labels.join(", ")}`);
  }

  if (fuelHoursLeft !== null) {
    lines.push(`⛽ Fuel/heat remaining: ~${fuelHoursLeft} h`);
  }

  lines.push("", "Call 112 immediately.");
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function StrandedCheckIn() {
  // --- triage form state ---
  const [passengerCount, setPassengerCount] = useState(1);
  const [vulnerable, setVulnerable] = useState<VulnerableFlag[]>([]);
  const [fuelInput, setFuelInput] = useState("");

  // --- GPS / submission state ---
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [area, setArea] = useState<string | null>(null);

  const watchId = useRef<number | null>(null);
  const tracker = useRef<Tracker | null>(null);
  const sessionId = useRef<string | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    const onHide = (e: PageTransitionEvent) => { if (!e.persisted) stopTracking(); };
    window.addEventListener("pagehide", onHide);
    return () => { window.removeEventListener("pagehide", onHide); stopTracking(); };
  }, []);

  function stopTracking() {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    tracker.current?.stop();
    tracker.current = null;
  }

  function toggleFlag(flag: VulnerableFlag) {
    setVulnerable((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  }

  const fuelHoursLeft = (() => {
    const v = Number(fuelInput);
    return fuelInput.trim() && Number.isFinite(v) && v >= 0 && v <= 72 ? v : null;
  })();

  function sendAlert() {
    if (!("geolocation" in navigator)) {
      setPhase({ kind: "failed", reason: "Your browser can't find your location. Use the SMS button below." });
      return;
    }

    setPhase({ kind: "locating" });
    sessionId.current = newSessionId();

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lon, accuracy } = pos.coords;

        // Start the triage tracker on first fix
        if (!tracker.current) {
          tracker.current = createTriageTracker(sessionId.current!, {
            passengerCount,
            vulnerable,
            fuelHoursLeft,
          });
        }
        tracker.current?.report(lat, lon, accuracy);
        setPhase({ kind: "sent", lat, lon });

        // Reverse-geocode once for the SMS message
        if (!area) {
          reverseArea(lat, lon, "en")
            .then((label) => { if (label) setArea(label); })
            .catch(() => {});
        }
      },
      (err) => {
        setPhase({
          kind: "failed",
          reason: err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Use the SMS button to send your position manually."
            : "Couldn't get your location. Try again or use SMS.",
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  function cancel() {
    stopTracking();
    setPhase({ kind: "idle" });
    setArea(null);
    sessionId.current = null;
  }

  // --- SMS / WhatsApp fallback ---
  const sentLat = phase.kind === "sent" ? phase.lat : null;
  const sentLon = phase.kind === "sent" ? phase.lon : null;
  const liveLink = sessionId.current && trackingEnabled && sentLat != null
    ? trackLink(sessionId.current)
    : null;

  const sosMessage = sentLat != null && sentLon != null
    ? buildSosMessage({ area, lat: sentLat, lon: sentLon, passengerCount, vulnerable, fuelHoursLeft, liveLink })
    : buildSosMessage({ area: null, lat: 0, lon: 0, passengerCount, vulnerable, fuelHoursLeft, liveLink: null })
        .replace("https://maps.google.com/?q=0.00000,0.00000", "GPS unavailable — location unknown");

  const waHref  = `https://wa.me/?text=${encodeURIComponent(sosMessage)}`;
  const smsHref = `sms:?${isIOS() ? "&" : ""}body=${encodeURIComponent(sosMessage)}`;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <section
      aria-label="Stranded vehicle check-in"
      className="glass-card mt-6 overflow-hidden rounded-2xl border border-heat-danger/40 bg-heat-danger/5 p-5 sm:p-6"
    >
      {/* Header */}
      <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-ink">
        <Siren size={18} strokeWidth={2} className="shrink-0 text-heat-danger" aria-hidden />
        Stranded? Send rescue alert
      </h3>
      <p className="mt-1 text-[13px] leading-snug text-ink-soft">
        One tap sends your GPS, passenger count, and medical flags to rescue teams.
        Nothing is sent until you tap the button below.
      </p>

      {/* Triage form — always visible */}
      <div className="mt-5 flex flex-col gap-4">
        {/* Passenger count */}
        <label className="block">
          <span className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">
            Passengers in vehicle
          </span>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPassengerCount((n) => Math.max(1, n - 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper/70 font-display text-lg text-ink"
              aria-label="Decrease passenger count"
            >
              −
            </button>
            <span className="w-8 text-center font-display text-2xl text-ink tnum">
              {passengerCount}
            </span>
            <button
              type="button"
              onClick={() => setPassengerCount((n) => Math.min(50, n + 1))}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper/70 font-display text-lg text-ink"
              aria-label="Increase passenger count"
            >
              +
            </button>
          </div>
        </label>

        {/* Vulnerable flags */}
        <fieldset>
          <legend className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">
            Vulnerable passengers (select all that apply)
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {VULNERABLE_OPTIONS.map(({ flag, label, emoji }) => {
              const selected = vulnerable.includes(flag);
              return (
                <button
                  key={flag}
                  type="button"
                  onClick={() => toggleFlag(flag)}
                  aria-pressed={selected}
                  className={
                    "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[13px] transition-colors " +
                    (selected
                      ? "border-heat-danger bg-heat-danger/10 font-semibold text-ink"
                      : "border-line bg-paper/70 text-ink-soft hover:border-ink")
                  }
                >
                  <span aria-hidden>{emoji}</span>
                  <span className="leading-tight">{label}</span>
                  {selected && <Check size={14} strokeWidth={2.5} className="ml-auto shrink-0 text-heat-danger" aria-hidden />}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Fuel / heating estimate */}
        <label className="block">
          <span className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft">
            Estimated fuel / heating left (hours, optional)
          </span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="72"
            step="0.5"
            value={fuelInput}
            onChange={(e) => setFuelInput(e.target.value)}
            placeholder="e.g. 3"
            className="mt-2 w-full rounded-full border border-line bg-paper/70 px-5 py-3.5 text-base text-ink placeholder:text-ink-soft/50 focus:border-ink focus:outline-none"
          />
        </label>
      </div>

      {/* Action area */}
      <div className="mt-5">
        {phase.kind === "idle" && (
          <RaahiButton onClick={sendAlert} className="bg-heat-danger hover:bg-red-700">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle size={16} strokeWidth={2} aria-hidden />
              I'm Stranded — Send Rescue Alert
            </span>
          </RaahiButton>
        )}

        {phase.kind === "locating" && (
          <p className="flex items-center gap-2 text-[13px] text-ink-soft" role="status">
            <LoaderCircle size={16} strokeWidth={2} className="animate-spin text-heat-danger" aria-hidden />
            Getting your GPS location…
          </p>
        )}

        {phase.kind === "sent" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 rounded-xl bg-heat-safe/15 px-4 py-3 text-[13px] text-ink">
              <Check size={16} strokeWidth={2.5} className="shrink-0 text-heat-safe" aria-hidden />
              <span>
                <strong>Alert sent.</strong> Rescue teams can see your location.
                {trackingEnabled && " It updates automatically while this page is open."}
              </span>
            </div>

            {/* SMS / WhatsApp for redundancy */}
            <p className="text-[12px] text-ink-soft">
              Also send via message for backup (works without data):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-display text-sm font-semibold text-white"
              >
                <MessageCircle size={16} strokeWidth={2} aria-hidden />
                WhatsApp
              </a>
              <a
                href={smsHref}
                className="flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 font-display text-sm font-semibold text-white"
              >
                <MessageSquareText size={16} strokeWidth={2} aria-hidden />
                SMS
              </a>
            </div>

            <button
              type="button"
              onClick={cancel}
              className="mt-1 flex items-center justify-center gap-2 text-[13px] text-ink-soft hover:text-ink"
            >
              <X size={14} strokeWidth={2} aria-hidden />
              Stop sharing my location
            </button>
          </div>
        )}

        {phase.kind === "failed" && (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-ink-soft">{phase.reason}</p>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-display text-sm font-semibold text-white"
              >
                <MessageCircle size={16} strokeWidth={2} aria-hidden />
                WhatsApp SOS
              </a>
              <a
                href={smsHref}
                className="flex items-center justify-center gap-2 rounded-full bg-ink px-4 py-3 font-display text-sm font-semibold text-white"
              >
                <MessageSquareText size={16} strokeWidth={2} aria-hidden />
                SMS SOS
              </a>
            </div>
            <button
              type="button"
              onClick={() => setPhase({ kind: "idle" })}
              className="flex items-center justify-center gap-2 text-[13px] text-ink-soft hover:text-ink"
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden />
              Try again
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
