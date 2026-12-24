// Opslag buiten git voor bol-data.
// Productie: Upstash Redis via de REST-API (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN,
// of alleen-lezen: UPSTASH_REDIS_REST_READONLY_TOKEN voor de Render-build).
// Tests en lokaal: PADEL_STORE_DIR wijst naar een map met één bestand per sleutel.
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

export const BOL_KEYS = { current: "bol:current", history: "bol:history", meta: "bol:meta" };

export function openStore(env = process.env, { fetchImpl = fetch } = {}) {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.UPSTASH_REDIS_REST_READONLY_TOKEN;
  if (url && token) return upstash(url.replace(/\/$/, ""), token, fetchImpl);
  if (env.PADEL_STORE_DIR) return dirStore(env.PADEL_STORE_DIR);
  return null;
}

function upstash(url, token, fetchImpl) {
  const cmd = async (...args) => {
    const res = await fetchImpl(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.error) throw new Error(`Upstash ${args[0]}: HTTP ${res.status} ${body.error ?? ""}`.trim());
    return body.result;
  };
  return {
    kind: "upstash",
    get: (key) => cmd("GET", key),
    set: (key, value) => cmd("SET", key, value),
    keys: (pattern) => cmd("KEYS", pattern),
    del: async (keys) => (keys.length ? cmd("DEL", ...keys) : 0),
  };
}

function dirStore(dir) {
  mkdirSync(dir, { recursive: true });
  const file = (key) => join(dir, encodeURIComponent(key));
  return {
    kind: "dir",
    get: async (key) => (existsSync(file(key)) ? readFileSync(file(key), "utf8") : null),
    set: async (key, value) => { writeFileSync(file(key), value); return "OK"; },
    keys: async (pattern) => {
      const re = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);
      return readdirSync(dir).map(decodeURIComponent).filter((k) => re.test(k));
    },
    del: async (keys) => { for (const k of keys) rmSync(file(k), { force: true }); return keys.length; },
  };
}
