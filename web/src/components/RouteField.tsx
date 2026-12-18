// Raahi — Route search field with fuzzy match suggestions and soft-lock warning.
// Mirrors Sola's live city field: debounced input → match → suggestion pills.

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle, MapPin, X } from "lucide-react";
import {
  matchRoute,
  matchConfidence,
  type MatchResult,
  type PassRoute,
} from "../lib/routes";

type Props = {
  value: string;
  onChange: (raw: string) => void;
  /** Called when a confirmed route is selected (null = cleared). */
  onRouteSelect: (route: PassRoute | null) => void;
  /** Currently confirmed route (if any). */
  confirmedRoute: PassRoute | null;
};

export default function RouteField({
  value,
  onChange,
  onRouteSelect,
  confirmedRoute,
}: Readonly<Props>) {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [open, setOpen] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounced fuzzy match
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (!value.trim() || confirmedRoute) {
      setMatches([]);
      setOpen(false);
      return;
    }
    debounce.current = setTimeout(() => {
      const results = matchRoute(value);
      setMatches(results);
      setOpen(results.length > 0);
    }, 300);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [value, confirmedRoute]);

  const confidence = matchConfidence(matches);

  function selectRoute(route: PassRoute) {
    onChange(route.name);
    onRouteSelect(route);
    setOpen(false);
    setMatches([]);
  }

  function clear() {
    onChange("");
    onRouteSelect(null);
    setMatches([]);
    setOpen(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  const labelCls =
    "block text-xs font-medium uppercase tracking-[0.14em] text-ink-soft";
  const controlCls =
    "mt-2 w-full rounded-full border border-line bg-paper/70 backdrop-blur-md px-5 py-3.5 " +
    "text-base text-ink placeholder:text-ink-soft/50 transition-colors focus:border-ink focus:outline-none";

  return (
    <div className="relative">
      <label className="block">
        <span className={labelCls}>Route</span>
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              if (confirmedRoute) onRouteSelect(null);
            }}
            placeholder="e.g. Zojila Pass"
            autoComplete="off"
            autoCapitalize="words"
            className={controlCls + (confirmedRoute ? " pr-12" : "")}
          />
          {/* Clear button when a route is confirmed */}
          {confirmedRoute && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear route"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
            >
              <X size={16} strokeWidth={2} />
            </button>
          )}
        </div>
      </label>

      {/* ── Confirmed route chip ── */}
      {confirmedRoute && (
        <div className="mt-2 flex items-center gap-2 rounded-full border border-line bg-paper/70 px-4 py-2">
          <CheckCircle size={14} strokeWidth={2} className="shrink-0 text-heat-safe" />
          <span className="text-[13px] font-medium text-ink">
            {confirmedRoute.name}
          </span>
          <span className="text-[12px] text-ink-soft">
            · {confirmedRoute.elevationM.toLocaleString()} m · {confirmedRoute.state}
          </span>
        </div>
      )}

      {/* ── Suggestions dropdown ── */}
      {open && !confirmedRoute && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl border border-line bg-paper/95 p-1.5 shadow-xl backdrop-blur-xl">
          {matches.map(({ route, score }) => (
            <button
              key={route.name}
              type="button"
              onClick={() => selectRoute(route)}
              className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-black/5"
            >
              <MapPin size={14} strokeWidth={2} className="mt-0.5 shrink-0 text-ink-soft" />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">{route.name}</p>
                <p className="text-[12px] text-ink-soft">
                  {route.state} · {route.elevationM.toLocaleString()} m · {route.highway}
                </p>
              </div>
              {score <= 1 && (
                <span className="ml-auto shrink-0 rounded-full bg-heat-safe/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-heat-safe">
                  Match
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* ── Soft-lock warning (no match) ── */}
      {!confirmedRoute &&
        value.trim().length >= 3 &&
        !open &&
        confidence === "none" && (
          <div className="mt-2 flex items-start gap-2 rounded-2xl border border-heat-caution/40 bg-heat-caution/5 px-4 py-3">
            <AlertTriangle
              size={14}
              strokeWidth={2}
              className="mt-0.5 shrink-0 text-heat-caution"
            />
            <div>
              <p className="text-[13px] font-medium text-ink">
                This doesn't look like a known mountain pass.
              </p>
              <p className="mt-0.5 text-[12px] text-ink-soft">
                Raahi is built for high-altitude Himalayan corridors. Try
                typing a pass name like "Zojila", "Rohtang", or "Khardung La".
                You can still continue if you know what you're doing.
              </p>
              <button
                type="button"
                onClick={() => {
                  // Soft continue — create a minimal route from the input
                  onRouteSelect({
                    name: value.trim(),
                    aliases: [],
                    state: "Unknown",
                    highway: "Unknown",
                    lat: 34.27889, // fallback to Zojila coords
                    lon: 75.47194,
                    elevationM: 0,
                    openSeason: "Unknown",
                    agency: "Unknown",
                  });
                  setOpen(false);
                }}
                className="mt-2 text-[12px] font-medium text-ink underline underline-offset-2 hover:text-ink-soft"
              >
                Continue anyway
              </button>
            </div>
          </div>
        )}

      {/* ── "Did you mean?" suggestion (weak match) ── */}
      {!confirmedRoute &&
        value.trim().length >= 3 &&
        matches.length > 0 &&
        confidence === "suggestion" &&
        !open && (
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[13px] text-ink-soft">Did you mean</span>
            <button
              type="button"
              onClick={() => selectRoute(matches[0].route)}
              className="rounded-full border border-line bg-paper/70 px-3 py-1 text-[13px] font-medium text-ink transition-colors hover:border-ink"
            >
              {matches[0].route.name}
            </button>
            <span className="text-[13px] text-ink-soft">?</span>
          </div>
        )}
    </div>
  );
}
