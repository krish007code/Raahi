// Raahi — emergency location client. Talks to the trackLocation Lambda.
//
// Consent model: nothing is sent unless the worker taps "Share my location"
// (the caller only creates a tracker after that tap). Only the latest point is
// kept server-side, it expires after a few hours, and stop() deletes it now.
// If VITE_TRACK_URL is not set, tracking is disabled and callers fall back to
// the plain one-time Google Maps link.

const TRACK_URL = import.meta.env.VITE_TRACK_URL as string | undefined;

/** Minimum gap between uploads — saves battery and data on a phone. */
const MIN_INTERVAL_MS = 15_000;

export const trackingEnabled = Boolean(TRACK_URL);

/** Random 128-bit session ID, base64url (22 chars). It is the only credential. */
export function newSessionId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Link the emergency contact opens; the Lambda redirects it to a map. */
export function trackLink(sessionId: string): string | null {
  return TRACK_URL ? `${TRACK_URL}?s=${encodeURIComponent(sessionId)}` : null;
}

export type Tracker = {
  /** Report a GPS fix. Throttled; failures are swallowed (best effort). */
  report: (lat: number, lon: number, accuracy?: number) => void;
  /** Stop sharing and ask the server to delete the stored location. */
  stop: () => void;
};

export function createTracker(sessionId: string): Tracker | null {
  if (!TRACK_URL) return null;
  let last = 0;
  let stopped = false;

  const post = (body: unknown, keepalive = false) =>
    fetch(TRACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    }).catch(() => {
      /* best effort: the worker's own message still carries a map link */
    });

  return {
    report(lat, lon, accuracy) {
      const now = Date.now();
      if (stopped || now - last < MIN_INTERVAL_MS) return;
      last = now;
      void post({
        sessionId,
        lat,
        lon,
        ...(typeof accuracy === "number" && Number.isFinite(accuracy)
          ? { accuracy }
          : {}),
        consent: true,
      });
    },
    stop() {
      if (stopped) return;
      stopped = true;
      void post({ sessionId, action: "stop" }, true);
    },
  };
}
