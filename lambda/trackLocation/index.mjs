// Raahi — trackLocation Lambda (Function URL). Node 20 runtime.
//
// Opt-in, short-lived vehicle beacon for emergency triage. No accounts:
// the driver's phone generates a random, unguessable sessionId (≥128 bits)
// and that ID is the only credential.
//
//   POST { sessionId, lat, lon, accuracy?, consent: true,
//          passengerCount?, vulnerable?, fuelHoursLeft? }  → store/update
//   POST { sessionId, action: "stop" }                     → delete now
//   GET  ?s=<sessionId>                                    → 302 to map
//   GET  ?s=<sessionId>&format=json                        → JSON (triage data)
//   GET  ?action=list                                      → all active beacons sorted by priority
//
// Priority scoring (higher = rescue first):
//   medical emergency  +10
//   infant / child     +7
//   elderly 60+        +5
//   low fuel/heat      +3
//   default             1
//
// Privacy rules (enforced server-side):
//   - nothing stored unless consent === true
//   - only the latest point per session (no history)
//   - every record expires after TTL_SECONDS (default 6 h)
//   - responses never cached, never leak ID via Referer

import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
  DeleteItemCommand,
  ScanCommand,
} from "@aws-sdk/client-dynamodb";

const TABLE = process.env.TRACK_TABLE || "";
const TTL_SECONDS = Number(process.env.TRACK_TTL_SECONDS) || 6 * 60 * 60;
const SESSION_RE = /^[A-Za-z0-9_-]{22,64}$/;
const MAX_BODY_BYTES = 4096; // increased for triage fields

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};
const PRIVATE = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

// ---------------------------------------------------------------------------
// Priority scoring
// ---------------------------------------------------------------------------

/**
 * Compute a numeric priority score from vulnerable flags.
 * Higher score = rescue this vehicle first.
 */
function computePriority(vulnerable = []) {
  let score = 1; // baseline
  if (vulnerable.includes("medical")) score += 10;
  if (vulnerable.includes("infant"))  score += 7;
  if (vulnerable.includes("elderly")) score += 5;
  if (vulnerable.includes("lowFuel")) score += 3;
  return score;
}

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

const memory = new Map();
let ddb = null;
const db = () => (ddb ??= new DynamoDBClient({}));

export const store = {
  async put(rec) {
    if (!TABLE) {
      memory.set(rec.sessionId, rec);
      return;
    }
    await db().send(
      new PutItemCommand({
        TableName: TABLE,
        Item: {
          sessionId:      { S: rec.sessionId },
          lat:            { N: String(rec.lat) },
          lon:            { N: String(rec.lon) },
          accuracy:       { N: String(rec.accuracy ?? -1) },
          updatedAt:      { N: String(rec.updatedAt) },
          expiresAt:      { N: String(rec.expiresAt) },
          // Triage fields — stored as strings/numbers so the GET list can read them
          passengerCount: { N: String(rec.passengerCount ?? 0) },
          vulnerable:     { S: JSON.stringify(rec.vulnerable ?? []) },
          fuelHoursLeft:  { N: String(rec.fuelHoursLeft ?? -1) },
          priority:       { N: String(rec.priority ?? 1) },
        },
      })
    );
  },

  async get(sessionId) {
    if (!TABLE) return memory.get(sessionId) ?? null;
    const out = await db().send(
      new GetItemCommand({
        TableName: TABLE,
        Key: { sessionId: { S: sessionId } },
        ConsistentRead: true,
      })
    );
    return itemToRec(sessionId, out.Item);
  },

  async del(sessionId) {
    if (!TABLE) { memory.delete(sessionId); return; }
    await db().send(
      new DeleteItemCommand({
        TableName: TABLE,
        Key: { sessionId: { S: sessionId } },
      })
    );
  },

  /** Scan all non-expired records — for the rescue dashboard. */
  async list(now) {
    if (!TABLE) {
      return [...memory.values()].filter((r) => r.expiresAt > now);
    }
    // DynamoDB TTL is lazy; filter expired items ourselves.
    const out = await db().send(new ScanCommand({ TableName: TABLE }));
    return (out.Items ?? [])
      .map((i) => itemToRec(i.sessionId?.S ?? "", i))
      .filter((r) => r !== null && r.expiresAt > now);
  },
};

/** Map a DynamoDB item back to a plain record object. */
function itemToRec(sessionId, i) {
  if (!i) return null;
  const acc = Number(i.accuracy?.N);
  const fuel = Number(i.fuelHoursLeft?.N ?? -1);
  return {
    sessionId,
    lat:            Number(i.lat?.N),
    lon:            Number(i.lon?.N),
    accuracy:       acc >= 0 ? acc : null,
    updatedAt:      Number(i.updatedAt?.N),
    expiresAt:      Number(i.expiresAt?.N),
    passengerCount: Number(i.passengerCount?.N ?? 0),
    vulnerable:     safeParseJson(i.vulnerable?.S, []),
    fuelHoursLeft:  fuel >= 0 ? fuel : null,
    priority:       Number(i.priority?.N ?? 1),
  };
}

function safeParseJson(s, fallback) {
  try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export const handler = async (event, contextOrNow) => {
  // AWS Lambda passes its context object as the second argument, which would
  // override a default-parameter clock function. Accept either a plain clock
  // function (used in tests) or the Lambda context object, and fall back to
  // the real clock in all other cases.
  const now = typeof contextOrNow === "function"
    ? contextOrNow
    : () => Math.floor(Date.now() / 1000);

  const method =
    event?.requestContext?.http?.method ?? event?.httpMethod ?? "GET";

  if (method === "OPTIONS") return json(200, {}, true);

  try {
    if (method === "POST") return await onPost(event, now);
    if (method === "GET")  return await onGet(event, now);
    return json(405, { error: "Method not allowed" });
  } catch (err) {
    console.error("trackLocation failed:", err);
    return json(500, { error: "Could not process request." });
  }
};

// ---------------------------------------------------------------------------
// POST — store / update / stop
// ---------------------------------------------------------------------------

async function onPost(event, now) {
  const raw = event?.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : event?.body ?? "";
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return json(413, { error: "Body too large." });
  }
  let input;
  try { input = raw ? JSON.parse(raw) : {}; }
  catch { return json(400, { error: "Invalid JSON body" }); }
  if (!input || typeof input !== "object") {
    return json(400, { error: "Invalid JSON body" });
  }

  const sessionId = input.sessionId;
  if (typeof sessionId !== "string" || !SESSION_RE.test(sessionId)) {
    return json(400, { error: "Invalid sessionId." });
  }

  if (input.action === "stop") {
    await store.del(sessionId);
    return json(200, { ok: true, stopped: true });
  }

  if (input.consent !== true) {
    return json(400, { error: "Location sharing requires consent." });
  }

  const lat = num(input.lat);
  const lon = num(input.lon);
  if (lat == null || lon == null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return json(400, { error: "Invalid coordinates." });
  }

  const accRaw = num(input.accuracy);
  const accuracy =
    accRaw != null && accRaw >= 0 && accRaw <= 100000 ? Math.round(accRaw) : null;

  // --- Triage fields ---
  const passengerCountRaw = num(input.passengerCount);
  const passengerCount =
    passengerCountRaw != null && passengerCountRaw >= 0 && passengerCountRaw <= 100
      ? Math.round(passengerCountRaw)
      : 0;

  // vulnerable is an array of string flags: ["medical","infant","elderly","lowFuel"]
  const VALID_FLAGS = new Set(["medical", "infant", "elderly", "lowFuel"]);
  const vulnerable = Array.isArray(input.vulnerable)
    ? input.vulnerable.filter((f) => typeof f === "string" && VALID_FLAGS.has(f))
    : [];

  const fuelRaw = num(input.fuelHoursLeft);
  const fuelHoursLeft =
    fuelRaw != null && fuelRaw >= 0 && fuelRaw <= 72 ? Math.round(fuelRaw * 10) / 10 : null;

  // Auto-add lowFuel flag if explicitly provided and low
  if (fuelHoursLeft !== null && fuelHoursLeft <= 2 && !vulnerable.includes("lowFuel")) {
    vulnerable.push("lowFuel");
  }

  const priority = computePriority(vulnerable);

  const t = now();
  await store.put({
    sessionId,
    lat: round5(lat),
    lon: round5(lon),
    accuracy,
    updatedAt: t,
    expiresAt: t + TTL_SECONDS,
    passengerCount,
    vulnerable,
    fuelHoursLeft,
    priority,
  });

  return json(200, { ok: true, expiresInSeconds: TTL_SECONDS, priority });
}

// ---------------------------------------------------------------------------
// GET — map redirect, JSON detail, or list (rescue dashboard)
// ---------------------------------------------------------------------------

async function onGet(event, now) {
  const qs = event?.queryStringParameters ?? {};

  // --- Rescue dashboard list endpoint ---
  if (qs.action === "list") {
    const t = now();
    const recs = await store.list(t);
    // Sort by priority descending, then by most recently updated
    recs.sort((a, b) => b.priority - a.priority || b.updatedAt - a.updatedAt);
    const vehicles = recs.map((r) => ({
      sessionId: r.sessionId,
      lat: r.lat,
      lon: r.lon,
      accuracyMeters: r.accuracy,
      passengerCount: r.passengerCount,
      vulnerable: r.vulnerable,
      fuelHoursLeft: r.fuelHoursLeft,
      priority: r.priority,
      updatedAt: new Date(r.updatedAt * 1000).toISOString(),
      ageSeconds: Math.max(0, t - r.updatedAt),
    }));
    return json(200, { vehicles, total: vehicles.length });
  }

  // --- Single-session lookup ---
  const sessionId = qs.s;
  if (typeof sessionId !== "string" || !SESSION_RE.test(sessionId)) {
    return json(400, { error: "Invalid link." });
  }

  const rec = await store.get(sessionId);
  const t = now();
  if (!rec || rec.expiresAt <= t) {
    if (rec) await store.del(sessionId).catch(() => {});
    return json(404, { error: "No recent location for this link." });
  }

  const ageSeconds = Math.max(0, t - rec.updatedAt);

  if (qs.format === "json") {
    return json(200, {
      lat: rec.lat,
      lon: rec.lon,
      accuracyMeters: rec.accuracy,
      passengerCount: rec.passengerCount,
      vulnerable: rec.vulnerable,
      fuelHoursLeft: rec.fuelHoursLeft,
      priority: rec.priority,
      updatedAt: new Date(rec.updatedAt * 1000).toISOString(),
      ageSeconds,
    });
  }

  return {
    statusCode: 302,
    headers: {
      ...CORS,
      ...PRIVATE,
      Location: `https://maps.google.com/?q=${rec.lat},${rec.lon}`,
    },
    body: "",
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function num(v) {
  if (typeof v === "string" && v.trim() === "") return null;
  if (typeof v !== "number" && typeof v !== "string") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round5(n) {
  return Math.round(n * 1e5) / 1e5;
}

function json(statusCode, bodyObj, preflight = false) {
  return {
    statusCode,
    headers: {
      ...CORS,
      ...(preflight ? {} : PRIVATE),
      "Content-Type": "application/json",
    },
    body: preflight ? "" : JSON.stringify(bodyObj),
  };
}
