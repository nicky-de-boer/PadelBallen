// Ververst bol-prijzen (elk uur via .github/workflows/bol-refresh.yml).
// 1. Leest en controleert de bol-historie uit de opslag buiten git. Onleesbaar = stoppen zonder iets te schrijven.
// 2. Haalt de actuele prijzen op via de bol Marketing Catalog API. Mislukt dat, dan blijft alles staan.
// 3. Schrijft de nieuwe historie en de laatste controle naar de opslag.
// 4. Start een Render-deploy (RENDER_DEPLOY_HOOK) als er iets veranderd is of de laatste deploy ouder is dan 6 uur,
//    zodat de controletijd op de site actueel blijft. Er komen geen commits in git.
import { readFileSync } from "node:fs";
import { checked, shops as manualShops, products as manualProducts } from "../src/data/source.mjs";
import { fetchBol } from "./lib/bol.mjs";
import { normalizeFeedItems } from "./lib/feeditems.mjs";
import { buildCatalog } from "./lib/catalog.mjs";
import { openStore, BOL_KEYS } from "./lib/store.mjs";
import { parseHistory, recordCheck } from "./lib/history.mjs";

export const REDEPLOY_AFTER_HOURS = 6;
const signature = (offers) => JSON.stringify(offers.map((o) => [o.url, o.price, o.inStock, o.packBalls]).sort());

export async function refreshBol({ env = process.env, fetchImpl = fetch, now = () => new Date(), fetchItems, log = console.log } = {}) {
  const feedConfig = JSON.parse(readFileSync(new URL("../src/data/feeds.json", import.meta.url), "utf8"));
  const feed = feedConfig.find((f) => f.shop === "bol");
  if (!feed) throw new Error("bol staat niet in feeds.json");
  const store = openStore(env, { fetchImpl });
  if (!store) throw new Error("Geen opslag ingesteld (UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN)");

  // 1. Historie eerst lezen: is die kapot, dan stoppen we voordat er iets wordt opgehaald of geschreven.
  const history = parseHistory(await store.get(BOL_KEYS.history), "bol");
  const prevRaw = await store.get(BOL_KEYS.current);
  const prev = prevRaw ? JSON.parse(prevRaw) : null;
  const meta = JSON.parse((await store.get(BOL_KEYS.meta)) || "{}");

  // 2. Ophalen. Een fout hier laat de opslag ongemoeid.
  const items = fetchItems ? await fetchItems(feed) : await fetchBol(feed, { fetchImpl, env });
  const checkedAt = now().toISOString();
  const { offers, skipped } = normalizeFeedItems(items, "bol", checkedAt);
  if (!offers.length) throw new Error(`bol gaf ${items.length} producten maar geen herkende padelballen; niets opgeslagen`);
  const snapshot = { checkedAt, offers };

  // 3. Koppelen aan producten en historie bijwerken.
  const cat = buildCatalog({ checked, manualShops, manualProducts, feedConfig: [feed], feeds: { bol: snapshot } });
  const matched = cat.offers.filter((o) => o.shop === "bol");
  let newHistory = history;
  if (feed.history?.store !== false) ({ history: newHistory } = recordCheck(history, { checkedAt, offers: matched }, { maxGapHours: 3 * (feed.refreshHours ?? 1) }));
  await store.set(BOL_KEYS.history, JSON.stringify(newHistory));
  await store.set(BOL_KEYS.current, JSON.stringify(snapshot));

  // 4. Deploy alleen als het nodig is.
  const changed = !prev || signature(prev.offers) !== signature(offers);
  const sinceDeploy = meta.lastDeploy ? (now().getTime() - Date.parse(meta.lastDeploy)) / 36e5 : Infinity;
  let deployed = false;
  if (changed || sinceDeploy >= REDEPLOY_AFTER_HOURS) {
    if (env.RENDER_DEPLOY_HOOK) {
      const res = await fetchImpl(env.RENDER_DEPLOY_HOOK, { method: "POST" });
      if (!res.ok) throw new Error(`Render deploy-hook gaf HTTP ${res.status}`);
      deployed = true;
      await store.set(BOL_KEYS.meta, JSON.stringify({ ...meta, lastDeploy: now().toISOString() }));
    } else log("RENDER_DEPLOY_HOOK ontbreekt, geen deploy gestart");
  }
  log(`bol: ${items.length} producten, ${offers.length} padelballen (${matched.length} gekoppeld, ${skipped} overgeslagen). ${changed ? "Gewijzigd" : "Ongewijzigd"}; deploy ${deployed ? "gestart" : "niet nodig"}.`);
  return { checkedAt, changed, deployed, offers: offers.length, history: newHistory };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { await refreshBol(); } catch (e) { console.error(`bol-verversing mislukt: ${e.message}`); process.exit(1); }
}
