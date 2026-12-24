// Legt prijshistorie vast voor de winkels die in git staan (handmatige prijzen en niet-bol-feeds).
// Draait dagelijks na import-feeds.mjs. bol heeft een eigen historie buiten git (scripts/bol-refresh.mjs).
// Meetmoment = het moment van de controle bij de winkel: voor handmatige prijzen de datum in source.mjs,
// zodat een prijs die niet opnieuw is gecontroleerd geen nieuwe meting oplevert.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { checked, shops as manualShops, products as manualProducts } from "../src/data/source.mjs";
import { buildCatalog } from "./lib/catalog.mjs";
import { parseHistory, recordCheck } from "./lib/history.mjs";

export function recordGitHistory({ dir = new URL("../history/", import.meta.url), log = console.log } = {}) {
  const read = (f, fb) => { const u = new URL(`../src/data/${f}`, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u, "utf8")) : fb; };
  const feedConfig = read("feeds.json", []);
  const feeds = { ...read("feed-offers.json", { feeds: {} }).feeds };
  delete feeds.bol;
  const cat = buildCatalog({ checked, manualShops, manualProducts, feedConfig, feeds });
  mkdirSync(dir, { recursive: true });

  // Eerst alles lezen en controleren; pas daarna schrijven. Eén onleesbaar bestand = niets overschrijven.
  const plans = [];
  for (const shop of cat.shops) {
    if (shop.id === "bol" || shop.history?.store === false) continue;
    const file = new URL(`${shop.id}.json`, dir);
    const history = parseHistory(existsSync(file) ? readFileSync(file, "utf8") : null, shop.id);
    const offers = cat.offers.filter((o) => o.shop === shop.id);
    // Eén controle per meetmoment (feeds: één moment; handmatig: per gecontroleerde datum, oudste eerst).
    const moments = [...new Set(offers.map((o) => o.checkedAt))].sort();
    const isFeed = Boolean(feeds[shop.id]);
    let h = history;
    for (const m of moments) ({ history: h } = recordCheck(h, { checkedAt: m, offers: offers.filter((o) => o.checkedAt === m) }, { maxGapHours: isFeed ? 36 : 0 }));
    plans.push({ file, shop: shop.id, before: history, after: h });
  }
  for (const p of plans) {
    if (p.after === p.before) { log(`${p.shop}: geen nieuwe meting`); continue; }
    writeFileSync(p.file, JSON.stringify(p.after, null, 1) + "\n");
    log(`${p.shop}: historie bijgewerkt (${Object.keys(p.after.series).length} aanbiedingen, ${p.after.checks} controles)`);
  }
  return plans;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { recordGitHistory(); } catch (e) { console.error(e.message); process.exit(1); }
}
