// Raahi — trackLocation Lambda (Function URL). Node 20 runtime.
//
// Opt-in, short-lived "last known location" for emergencies. No accounts: the
// worker's phone generates a random, unguessable sessionId (>= 128 bits) and
// that ID is the only credential. Whoever holds the ID (the emergency contact
// the worker sends it to) can read the last location; nobody else can.
//
//   POST { sessionId, lat, lon, accuracy?, consent: true }  -> store/update
//   POST { sessionId, action: "stop" }                      -> delete now
//   GET  ?s=<sessionId>                                     -> 302 to a map
//   GET  ?s=<sessionId>&format=json                         -> JSON
//
// Privacy rules enforced here (not just in the client):
//   - nothing is stored unless consent === true
//   - only the latest point is kept (no history/trail)
//   - every record expires after TTL_SECONDS and is ignored once expired,
//     even before DynamoDB's lazy TTL sweep deletes it
//   - responses are never cached and never leak the ID via Referer

import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
  DeleteItemCommand,
} from "@aws-sdk/client-dynamodb";

const TABLE = process.env.TRACK_TABLE || "";
const TTL_SECONDS = Number(process.env.TRACK_TTL_SECONDS) || 6 * 60 * 60;
const SESSION_RE = /^[A-Za-z0-9_-]{22,64}$/;
const MAX_BODY_BYTES = 2048;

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

// --- storage --------------------------------------------------------------
// DynamoDB in AWS (TRACK_TABLE set); in-memory Map for local dev and tests.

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
          sessionId: { S: rec.sessionId },
          lat: { N: String(rec.lat) },
          lon: { N: String(rec.lon) },
          accuracy: { N: String(rec.accuracy ?? -1) },
          updatedAt: { N: String(rec.updatedAt) },
          expiresAt: { N: String(rec.expiresAt) }, // DynamoDB TTL attribute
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
    const i = out.Item;
    if (!i) return null;
    const acc = Number(i.accuracy.N);
    return {
      sessionId,
      lat: Number(i.lat.N),
      lon: Number(i.lon.N),
      accuracy: acc >= 0 ? acc : null,
      updatedAt: Number(i.updatedAt.N),
      expiresAt: Number(i.expiresAt.N),
    };
  },
  async del(sessionId) {
    if (!TABLE) {
      memory.delete(sessionId);
      return;
    }
    await db().send(
      new DeleteItemCommand({
        TableName: TABLE,
        Key: { sessionId: { S: sessionId } },
      })
    );
  },
};

// --- handler --------------------------------------------------------------

export const handler = async (event, now = () => Math.floor(Date.now() / 1000)) => {
  const method =
    event?.requestContext?.http?.method ?? event?.httpMethod ?? "GET";

  if (method === "OPTIONS") return json(200, {}, true);

  try {
    if (method === "POST") return await onPost(event, now);
    if (method === "GET") return await onGet(event, now);
    return json(405, { error: "Method not allowed" });
  } catch (err) {
    console.error("trackLocation failed:", err);
    return json(500, { error: "Could not process request." });
  }
};

async function onPost(event, now) {
  const raw = event?.isBase64Encoded
    ? Buffer.from(event.body ?? "", "base64").toString("utf8")
    : event?.body ?? "";
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return json(413, { error: "Body too large." });
  }
  let input;
  try {
    input = raw ? JSON.parse(raw) : {};
  } catch {
    return json(400, { error: "Invalid JSON body" });
  }
  if (!input || typeof input !== "object") {
    return json(400, { error: "Invalid JSON body" });
  }

  const sessionId = input.sessionId;
  if (typeof sessionId !== "string" || !SESSION_RE.test(sessionId)) {
    return json(400, { error: "Invalid sessionId." });
  }

  // Stopping never needs consent: the worker can always delete their data.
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

  const t = now();
  await store.put({
    sessionId,
    lat: round5(lat),
    lon: round5(lon),
    accuracy,
    updatedAt: t,
    expiresAt: t + TTL_SECONDS,
  });
  return json(200, { ok: true, expiresInSeconds: TTL_SECONDS });
}

async function onGet(event, now) {
  const qs = event?.queryStringParameters ?? {};
  const sessionId = qs.s;
  if (typeof sessionId !== "string" || !SESSION_RE.test(sessionId)) {
    return json(400, { error: "Invalid link." });
  }
  const rec = await store.get(sessionId);
  const t = now();
  if (!rec || rec.expiresAt <= t) {
    // Same answer for "never existed", "stopped" and "expired".
    if (rec) await store.del(sessionId).catch(() => {});
    return json(404, { error: "No recent location for this link." });
  }

  const ageSeconds = Math.max(0, t - rec.updatedAt);
  if (qs.format === "json") {
    return json(200, {
      lat: rec.lat,
      lon: rec.lon,
      accuracyMeters: rec.accuracy,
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

// --- helpers --------------------------------------------------------------

function num(v) {
  if (typeof v === "string" && v.trim() === "") return null;
  if (typeof v !== "number" && typeof v !== "string") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** ~1 m precision; avoids storing false precision. */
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
