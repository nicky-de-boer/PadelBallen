// Bouwt de JSON-bestanden die de site gebruikt (src/data/offers.json, products.json, shops.json) uit:
//  1. src/data/source.mjs        handmatig gecontroleerde prijzen
//  2. src/data/feed-offers.json  prijzen uit affiliate-feeds (scripts/import-feeds.mjs), zonder bol
//  3. bol: de laatste geslaagde controle uit de opslag buiten git (scripts/bol-refresh.mjs)
// Draait bij elke build. De gegenereerde bestanden staan niet in git (.gitignore).
// Is de opslag ingesteld maar niet bereikbaar, dan stopt de build met een fout; Render houdt dan de vorige versie live.
// Gebruik: node scripts/build-data.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { checked, shops as manualShops, products as manualProducts } from "../src/data/source.mjs";
import { buildCatalog } from "./lib/catalog.mjs";
import { openStore, BOL_KEYS } from "./lib/store.mjs";

const read = (f, fallback) => { const u = new URL(`../src/data/${f}`, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u, "utf8")) : fallback; };
const feedConfig = read("feeds.json", []);
const feedData = read("feed-offers.json", { feeds: {} });
const ballInfo = read("ball-info.json", {});

const feeds = { ...feedData.feeds };
delete feeds.bol; // oude bol-kopieën in git worden genegeerd

const store = openStore();
if (store) {
  const raw = await store.get(BOL_KEYS.current); // gooit een fout als de opslag niet bereikbaar is
  if (raw) {
    const snap = JSON.parse(raw);
    feeds.bol = { network: "bol", checkedAt: snap.checkedAt, offers: snap.offers };
    console.log(`bol: ${snap.offers.length} aanbiedingen, gecontroleerd op ${snap.checkedAt}`);
  } else console.log("bol: geen gegevens in de opslag");
} else console.log("bol: geen opslag ingesteld, bol wordt overgeslagen");

const { shops, products, offers, unmatched } = buildCatalog({ checked, manualShops, manualProducts, feedConfig, feeds, ballInfo });

const write = (f, d) => writeFileSync(new URL(`../src/data/${f}`, import.meta.url), JSON.stringify(d, null, 2) + "\n");
write("shops.json", shops);
write("products.json", products);
write("offers.json", offers);
const stale = offers.filter((o) => o.stale).length;
console.log(`${products.length} producten, ${offers.length} aanbiedingen (${stale} te oud), ${shops.length} winkels`);
if (unmatched.length) console.log(`Niet herkend (${unmatched.length}):\n  ${unmatched.slice(0, 20).join("\n  ")}`);
