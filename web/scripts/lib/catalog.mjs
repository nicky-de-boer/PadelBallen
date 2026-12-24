// Bouwt de catalogus (winkels, producten, aanbiedingen) uit handmatige prijzen en feeddata.
// Gebruikt door scripts/build-data.mjs (site) en scripts/bol-refresh.mjs / record-history.mjs (historie).
const shopDefaults = (s) => ({
  ...s,
  shipping: s.shipping ?? { cost: null, freeFrom: null },
  // history.store: prijshistorie opslaan; history.show: historie op de site tonen (nog niet gebouwd).
  history: { store: true, show: false, ...(s.history ?? {}) },
  // maxAgeHours: ouder dan dit wordt een prijs niet meer getoond. null = geen grens (handmatige prijzen).
  maxAgeHours: s.maxAgeHours ?? null,
});

const slugify = (s) => s.replace(/\+/g, " plus ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const norm = (s) => ` ${s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, " ").trim()} `;
const packLabel = (balls, perTube) => {
  if (balls >= 48) return `Doos (${balls} ballen)`;
  const tubes = Math.round(balls / perTube);
  return tubes <= 1 ? `1 koker (${balls} ballen)` : `${tubes} kokers (${balls} ballen)`;
};

export function buildCatalog({ checked, manualShops, manualProducts, feedConfig = [], feeds = {}, ballInfo = {}, now = new Date() }) {
const shops = manualShops.map(shopDefaults);
for (const f of feedConfig) {
  if (!shops.some((s) => s.id === f.shop)) shops.push(shopDefaults({ id: f.shop, name: f.name, color: f.color ?? "#334155", url: f.homepage ?? null, shipping: f.shipping, history: f.history, maxAgeHours: f.maxAgeHours }));
}
const shopById = new Map(shops.map((s) => [s.id, s]));
const feedShops = new Set(Object.keys(feeds).filter((s) => feeds[s].offers?.length));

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
    offers.push({ productId: prod.id, shop, packBalls: balls, price, fromPrice: extra.from ?? null, inStock: !extra.soldOut, url, checkedAt: extra.checked ?? checked });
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
for (const [shop, data] of Object.entries(feeds)) {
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
    offers.push({ productId: prod.id, shop, packBalls: o.packBalls, price: o.price, fromPrice: o.fromPrice && o.fromPrice > o.price ? o.fromPrice : null, inStock: o.inStock, url: o.url, checkedAt: o.checkedAt ?? data.checkedAt ?? o.updated });
  }
}

// Ontdubbelen: per product, winkel en verpakking de goedkoopste
const best = new Map();
for (const o of offers) {
  const k = `${o.productId}|${o.shop}|${o.packBalls}`;
  if (!best.has(k) || o.price < best.get(k).price) best.set(k, o);
}
const finalOffers = [...best.values()].map((o) => {
  const maxAge = shopById.get(o.shop)?.maxAgeHours;
  // staleAt: vanaf dit moment is de prijs te oud om te tonen (alleen voor winkels met een maximale leeftijd, zoals bol).
  const staleAt = maxAge && o.checkedAt?.length > 10 ? new Date(Date.parse(o.checkedAt) + maxAge * 36e5).toISOString() : null;
  return { ...o, packLabel: packLabel(o.packBalls, products.get(o.productId).ballsPerTube), staleAt, stale: staleAt ? Date.parse(staleAt) <= now.getTime() : false };
});
const finalProducts = [...products.values()].filter((p) => finalOffers.some((o) => o.productId === p.id))
  .map((p) => ({ ...p, speed: ballInfo[p.id]?.speed ?? null, fip: ballInfo[p.id]?.fip ?? null }));
const usedShops = shops.filter((s) => finalOffers.some((o) => o.shop === s.id));
return { shops: usedShops, products: finalProducts, offers: finalOffers, unmatched };
}
