// Raahi — Rescue Dashboard (Phase 6).
// Route: /rescue
//
// Opens on any device a rescue officer carries. Polls GET ?action=list every
// 30 seconds. Vehicles are already sorted by priority server-side; we render
// them as cards with triage badges, GPS link, and a one-tap 112 call button.
//
// No authentication for the hackathon — the endpoint is open. For production
// add a shared-secret header or Cognito.

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Baby,
  Flame,
  HeartPulse,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types (mirrors Lambda GET ?action=list response)
// ---------------------------------------------------------------------------

type VehicleBeacon = {
  sessionId: string;
  lat: number;
  lon: number;
  accuracyMeters: number | null;
  passengerCount: number;
  vulnerable: string[];
  fuelHoursLeft: number | null;
  priority: number;
  updatedAt: string;   // ISO string
  ageSeconds: number;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TRACK_URL = import.meta.env.VITE_TRACK_URL as string | undefined;

function mapsUrl(lat: number, lon: number) {
  return `https://maps.google.com/?q=${lat},${lon}`;
}

function ageLabel(seconds: number): string {
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

/** Highest-priority flag colour + label. */
function priorityMeta(vulnerable: string[]): {
  color: string;
  bg: string;
  label: string;
} {
  if (vulnerable.includes("medical"))
    return { color: "text-heat-danger", bg: "bg-heat-danger/10", label: "MEDICAL" };
  if (vulnerable.includes("infant"))
    return { color: "text-heat-hot", bg: "bg-heat-hot/10", label: "INFANT" };
  if (vulnerable.includes("elderly"))
    return { color: "text-heat-caution", bg: "bg-heat-caution/10", label: "ELDERLY" };
  if (vulnerable.includes("lowFuel"))
    return { color: "text-ink-soft", bg: "bg-black/5", label: "LOW FUEL" };
  return { color: "text-heat-safe", bg: "bg-heat-safe/10", label: "STANDARD" };
}

function flagIcon(flag: string) {
  switch (flag) {
    case "medical": return HeartPulse;
    case "infant":  return Baby;
    case "elderly": return Users;
    case "lowFuel": return Flame;
    default:        return ShieldAlert;
  }
}

const FLAG_LABELS: Record<string, string> = {
  medical: "Medical emergency",
  infant:  "Infant / child",
  elderly: "Elderly passenger",
  lowFuel: "Low fuel / heat",
};

// ---------------------------------------------------------------------------
// Vehicle card
// ---------------------------------------------------------------------------

function VehicleCard({ v, rank }: { v: VehicleBeacon; rank: number }) {
  const meta = priorityMeta(v.vulnerable);

  return (
    <div className="rounded-[22px] border border-line bg-paper/80 p-5 backdrop-blur-md">
      {/* Top row: rank + priority badge + age */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-display text-sm font-bold text-paper">
            {rank}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${meta.bg} ${meta.color}`}
          >
            {meta.label}
          </span>
        </div>
        <span className="text-[12px] text-ink-soft">{ageLabel(v.ageSeconds)}</span>
      </div>

      {/* GPS + passenger count */}
      <div className="mt-4 flex items-start gap-3">
        <MapPin size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-ink-soft" aria-hidden />
        <div className="min-w-0">
          <a
            href={mapsUrl(v.lat, v.lon)}
            target="_blank"
            rel="noreferrer"
            className="font-display text-[14px] font-semibold text-ink underline underline-offset-2"
          >
            {v.lat.toFixed(4)}° N, {v.lon.toFixed(4)}° E
          </a>
          {v.accuracyMeters != null && (
            <span className="ml-2 text-[12px] text-ink-soft">±{Math.round(v.accuracyMeters)} m</span>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 text-[13px] text-ink-soft">
        <Users size={14} strokeWidth={2} aria-hidden />
        <span>{v.passengerCount} passenger{v.passengerCount !== 1 ? "s" : ""}</span>
        {v.fuelHoursLeft != null && (
          <>
            <span className="text-line">·</span>
            <Flame size={14} strokeWidth={2} aria-hidden />
            <span>~{v.fuelHoursLeft}h fuel/heat left</span>
          </>
        )}
      </div>

      {/* Triage flags */}
      {v.vulnerable.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {v.vulnerable.map((flag) => {
            const Icon = flagIcon(flag);
            const m = priorityMeta([flag]);
            return (
              <span
                key={flag}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${m.bg} ${m.color}`}
              >
                <Icon size={12} strokeWidth={2.5} aria-hidden />
                {FLAG_LABELS[flag] ?? flag}
              </span>
            );
          })}
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a
          href="tel:112"
          className="flex items-center justify-center gap-2 rounded-full bg-heat-danger px-4 py-2.5 font-display text-sm font-semibold text-white"
        >
          <Phone size={14} strokeWidth={2.5} aria-hidden />
          Call 112
        </a>
        <a
          href={mapsUrl(v.lat, v.lon)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-full border border-line bg-paper/70 px-4 py-2.5 font-display text-sm font-semibold text-ink"
        >
          <MapPin size={14} strokeWidth={2} aria-hidden />
          Open Map
        </a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Summary bar
// ---------------------------------------------------------------------------

function SummaryBar({ vehicles }: { vehicles: VehicleBeacon[] }) {
  const total = vehicles.length;
  const passengers = vehicles.reduce((s, v) => s + v.passengerCount, 0);
  const medical = vehicles.filter((v) => v.vulnerable.includes("medical")).length;

  return (
    <div className="flex flex-wrap gap-4 rounded-[22px] border border-line bg-paper/80 px-5 py-4 backdrop-blur-md">
      <Stat label="Vehicles" value={total} />
      <Stat label="Passengers" value={passengers} />
      <Stat label="Medical emergencies" value={medical} danger={medical > 0} />
    </div>
  );
}

function Stat({
  label,
  value,
  danger = false,
}: {
  label: string;
  value: number;
  danger?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span
        className={`font-display text-2xl font-semibold tnum ${danger && value > 0 ? "text-heat-danger" : "text-ink"}`}
      >
        {value}
      </span>
      <span className="text-[12px] text-ink-soft">{label}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

export default function RescueDashboard() {
  const [vehicles, setVehicles] = useState<VehicleBeacon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function fetchVehicles() {
    if (!TRACK_URL) {
      setError("VITE_TRACK_URL is not configured. Set it in your environment to use the rescue dashboard.");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${TRACK_URL}?action=list`);
      if (!res.ok) throw new Error(`Server error (${res.status})`);
      const data = await res.json() as { vehicles: VehicleBeacon[] };
      setVehicles(data.vehicles ?? []);
      setLastRefresh(new Date());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load vehicle data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchVehicles();
    // Poll every 30 seconds
    intervalRef.current = setInterval(() => { void fetchVehicles(); }, 30_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#f0f4f8] px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert size={20} strokeWidth={2} className="text-heat-danger" aria-hidden />
              <h1 className="font-display text-2xl font-semibold text-ink">
                Rescue Dashboard
              </h1>
            </div>
            <p className="mt-1 text-[13px] text-ink-soft">
              Raahi · Zojila Pass · Live vehicle beacons
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setLoading(true); void fetchVehicles(); }}
            aria-label="Refresh"
            className="flex items-center gap-1.5 rounded-full border border-line bg-paper/80 px-3 py-2 text-[13px] text-ink-soft hover:text-ink"
          >
            <RefreshCw size={14} strokeWidth={2} aria-hidden />
            Refresh
          </button>
        </div>

        {/* Last refresh time */}
        {lastRefresh && (
          <p className="mt-2 text-[12px] text-ink-soft">
            Last updated: {lastRefresh.toLocaleTimeString()} · auto-refreshes every 30 s
          </p>
        )}

        <div className="mt-6 flex flex-col gap-4">
          {/* Loading */}
          {loading && (
            <p className="text-center text-[14px] text-ink-soft">Loading vehicle data…</p>
          )}

          {/* Error */}
          {error && (
            <div role="alert" className="flex items-start gap-3 rounded-2xl border border-heat-danger/30 bg-heat-danger/5 p-4 text-[14px] text-ink">
              <AlertTriangle size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-heat-danger" aria-hidden />
              {error}
            </div>
          )}

          {/* No vehicles */}
          {!loading && !error && vehicles.length === 0 && (
            <div className="rounded-[22px] border border-line bg-paper/80 p-8 text-center backdrop-blur-md">
              <ShieldAlert size={32} strokeWidth={1.5} className="mx-auto text-heat-safe" aria-hidden />
              <p className="mt-3 font-display text-lg text-ink">No active beacons</p>
              <p className="mt-1 text-[13px] text-ink-soft">
                No stranded vehicles have checked in yet. The list updates automatically.
              </p>
            </div>
          )}

          {/* Summary + vehicle list */}
          {!loading && vehicles.length > 0 && (
            <>
              <SummaryBar vehicles={vehicles} />
              {vehicles.map((v, i) => (
                <VehicleCard key={v.sessionId} v={v} rank={i + 1} />
              ))}
            </>
          )}
        </div>

        <p className="mt-8 text-center text-[12px] text-ink-soft">
          Raahi · For official rescue use · Data expires after 6 hours
        </p>
      </div>
    </div>
  );
}
