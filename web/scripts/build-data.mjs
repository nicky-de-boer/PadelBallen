// Bouwt de JSON-bestanden die de site gebruikt uit:
//  1. src/data/source.mjs        handmatig gecontroleerde prijzen
//  2. src/data/feed-offers.json  prijzen uit affiliate-feeds (scripts/import-feeds.mjs)
// Heeft een winkel feeddata, dan vervangt die de handmatige prijzen van die winkel.
// Gebruik: node scripts/build-data.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { checked, shops as manualShops, products as manualProducts } from "../src/data/source.mjs";

const read = (f, fallback) => { const u = new URL(`../src/data/${f}`, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u, "utf8")) : fallback; };
const feedConfig = read("feeds.json", []);
const feedData = read("feed-offers.json", { feeds: {} });
const ballInfo = read("ball-info.json", {});

const slugify = (s) => s.replace(/\+/g, " plus ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const norm = (s) => ` ${s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, " ").trim()} `;
const packLabel = (balls, perTube) => {
  if (balls >= 48) return `Doos (${balls} ballen)`;
  const tubes = Math.round(balls / perTube);
  return tubes <= 1 ? `1 koker (${balls} ballen)` : `${tubes} kokers (${balls} ballen)`;
};

const shops = [...manualShops];
for (const f of feedConfig) {
  if (!shops.some((s) => s.id === f.shop)) shops.push({ id: f.shop, name: f.name, color: f.color ?? "#334155", url: f.homepage ?? null, shipping: f.shipping ?? { cost: null, freeFrom: null } });
}
const feedShops = new Set(Object.keys(feedData.feeds).filter((s) => feedData.feeds[s].offers?.length));

const products = new Map();
const offers = [];
const addProduct = (brand, model, extra = {}) => {
  const id = slugify(`${brand} ${model}`);
  if (!products.has(id)) {
    products.set(id, { id, slug: id, brand, model, name: `${brand} ${model}`, type: extra.type ?? "gas", ballsPerTube: extra.ballsPerTube ?? 3, color: extra.color ?? "#dcf53c" });
  }
  return products.get(id);
};

// 1. Handmatige bron
for (const p of manualProducts) {
  const prod = addProduct(p.brand, p.model, p);
  for (const [shop, balls, price, url, extra = {}] of p.offers) {
    if (feedShops.has(shop)) continue;
    offers.push({ productId: prod.id, shop, packBalls: balls, price, fromPrice: extra.from ?? null, inStock: !extra.soldOut, url, updated: checked });
  }
}

// 2. Feeds
const BRAND_ALIASES = { "bull padel": "Bullpadel", "black crown": "Black Crown", "drop shot": "Drop Shot", "star vie": "Starvie" };
const knownBrands = () => [...new Set([...products.values()].map((p) => p.brand))];
const findBrand = (o) => {
  const t = norm(`${o.brand} ${o.title}`);
  for (const [alias, b] of Object.entries(BRAND_ALIASES)) if (t.includes(` ${alias} `)) return b;
  const hit = knownBrands().sort((a, b) => b.length - a.length).find((b) => t.includes(norm(b)));
  if (hit) return hit;
  return o.brand ? o.brand.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : null;
};
const NOISE = /\b(padel|padelballen|padelbal|ballen|balls?|bal|gasgevulde|drukloze|koker|kokers|doos|omdoos|blik|blikken|can|cans|canisters?|tube|tubes|pc|st|stuks|stuk|met|van|elk|x|en|per|pack|tripack|bipack|duo|trio|set|nieuw|new|geel|yellow|officiele|officiële|official|world|tour|wpt|of|a|à|the|totaal|snelle|duurzame|premium|kwaliteit)\b|[()\-–,|/®™]/gi;
// Modelnaam uit een feedtitel: alleen het stuk voor de eerste " - " of "(", zonder merk, aantallen en vulwoorden.
const modelFromTitle = (title, brand) => {
  const head = title.split(/\s[-–|]\s|\(|,|\s-\s?|\s?-\s/)[0];
  return head
    .replace(new RegExp(brand.replace(/\s+/g, "\\s*"), "i"), " ")
    .replace(/\d+\s*[x×*]\s*\d+\w*|\b\d+\s*(ballen|balls?|stuks|st|blikken|kokers|tubes|cans|pack)\b|\b\d+-?ball\b/gi, " ")
    .replace(NOISE, " ").replace(/\s+/g, " ").trim().replace(/^(\d+\s+)+/, "")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};
const unmatched = [];
for (const [shop, data] of Object.entries(feedData.feeds)) {
  for (const o of data.offers ?? []) {
    const brand = findBrand(o);
    if (!brand) { unmatched.push(o.title); continue; }
    const t = norm(o.title);
    const candidates = [...products.values()].filter((p) => p.brand === brand && t.includes(norm(p.model))).sort((a, b) => b.model.length - a.model.length);
    let prod = candidates[0];
    if (!prod) {
      const model = modelFromTitle(o.title, brand);
      // Te vage of te lange namen niet als nieuw product toevoegen; die komen in de lijst "niet herkend".
      if (!model || model.length < 3 || model.split(" ").length > 3) { unmatched.push(o.title); continue; }
      prod = addProduct(brand, model);
    }
    offers.push({ productId: prod.id, shop, packBalls: o.packBalls, price: o.price, fromPrice: o.fromPrice && o.fromPrice > o.price ? o.fromPrice : null, inStock: o.inStock, url: o.url, updated: o.updated });
  }
}

// Ontdubbelen: per product, winkel en verpakking de goedkoopste
const best = new Map();
for (const o of offers) {
  const k = `${o.productId}|${o.shop}|${o.packBalls}`;
  if (!best.has(k) || o.price < best.get(k).price) best.set(k, o);
}
const finalOffers = [...best.values()].map((o) => ({ ...o, packLabel: packLabel(o.packBalls, products.get(o.productId).ballsPerTube) }));
const finalProducts = [...products.values()].filter((p) => finalOffers.some((o) => o.productId === p.id))
  .map((p) => ({ ...p, speed: ballInfo[p.id]?.speed ?? null, fip: ballInfo[p.id]?.fip ?? null }));
const usedShops = shops.filter((s) => finalOffers.some((o) => o.shop === s.id));

const write = (f, d) => writeFileSync(new URL(`../src/data/${f}`, import.meta.url), JSON.stringify(d, null, 2) + "\n");
write("shops.json", usedShops);
write("products.json", finalProducts);
write("offers.json", finalOffers);
console.log(`${finalProducts.length} producten, ${finalOffers.length} aanbiedingen, ${usedShops.length} winkels`);
if (unmatched.length) console.log(`Niet herkend (${unmatched.length}):\n  ${unmatched.slice(0, 20).join("\n  ")}`);
