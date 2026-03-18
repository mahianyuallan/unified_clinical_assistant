import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const storePath = path.isAbsolute(config.eventStorePath)
  ? config.eventStorePath
  : path.join(projectRoot, config.eventStorePath);

let loaded = false;
let cache = [];

function ensureStorePath() {
  const dir = path.dirname(storePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(storePath)) {
    fs.writeFileSync(storePath, "", "utf8");
  }
}

function sanitizePayload(payload) {
  try {
    const text = JSON.stringify(payload ?? {});
    if (text.length <= 6000) return payload;
    return {
      truncated: true,
      preview: text.slice(0, 6000),
    };
  } catch (_error) {
    return { parseError: "Unable to serialize payload" };
  }
}

function normalizeEvent(event) {
  return {
    id: event.id || randomUUID(),
    provider: event.provider || "unknown",
    eventType: event.eventType || "unknown_event",
    status: event.status || "received",
    verified: Boolean(event.verified),
    callId: event.callId || null,
    receivedAt: event.receivedAt || new Date().toISOString(),
    sourceIp: event.sourceIp || null,
    notes: event.notes || null,
    payload: sanitizePayload(event.payload),
  };
}

function loadFromDisk() {
  if (loaded) return;
  ensureStorePath();

  const raw = fs.readFileSync(storePath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split("\n").filter(Boolean);
  const events = [];

  for (const line of lines) {
    try {
      events.push(JSON.parse(line));
    } catch (_error) {
      // Ignore malformed lines so one bad line doesn't break startup.
    }
  }

  cache = events.slice(-config.eventCacheSize);
  loaded = true;
}

function appendEvent(event) {
  loadFromDisk();
  const normalized = normalizeEvent(event);
  fs.appendFileSync(storePath, `${JSON.stringify(normalized)}\n`, "utf8");
  cache.push(normalized);
  if (cache.length > config.eventCacheSize) {
    cache = cache.slice(-config.eventCacheSize);
  }
  return normalized;
}

function listEvents({ provider = "", limit = 50 } = {}) {
  loadFromDisk();
  const numericLimit = Number.isFinite(limit) ? Math.max(1, Math.min(200, limit)) : 50;
  const filtered = provider
    ? cache.filter((event) => event.provider === provider)
    : cache;
  return filtered.slice(-numericLimit).reverse();
}

function getEventStats() {
  loadFromDisk();
  const byProvider = {};
  const byEventType = {};

  cache.forEach((event) => {
    byProvider[event.provider] = (byProvider[event.provider] || 0) + 1;
    byEventType[event.eventType] = (byEventType[event.eventType] || 0) + 1;
  });

  return {
    totalCached: cache.length,
    byProvider,
    byEventType,
  };
}

export { appendEvent, listEvents, getEventStats };
