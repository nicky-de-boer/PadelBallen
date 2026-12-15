// Haalt productfeeds van affiliate-netwerken op, filtert padelballen eruit en
// schrijft genormaliseerde aanbiedingen naar src/data/feed-offers.json.
// Gebruik: node scripts/import-feeds.mjs
// Feeds staan in src/data/feeds.json. Een feed die mislukt, houdt zijn vorige resultaat.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const feedsFile = new URL("../src/data/feeds.json", import.meta.url);
const outFile = new URL("../src/data/feed-offers.json", import.meta.url);
const feeds = JSON.parse(readFileSync(feedsFile, "utf8")).filter((f) => f.url);
const previous = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { feeds: {} };

const BALL = /\bpadel\s*-?\s*ball(en|s)?\b|\bpadelbal(len)?\b/i;
const EXCLUDE = /racket|rackets|tas\b|bag\b|grip|schoen|shoe|drukhouder|pressuri[sz]er|ballenmand|ballenbak|ball\s*pick|pick\s*up|tube\s*x|tubo|tennisbal|squash|voetbal|shirt|short|sok|pet\b|cap\b|overgrip|bescherm|protector|sleutelhanger|keychain/i;

export function countBalls(text) {
  const t = text.toLowerCase().replace(/×/g, "x");
  let m;
  if ((m = t.match(/\((\d+)\s*(ballen|stuks|bal|stuk)?\s*totaal\)/))) return +m[1];
  if ((m = t.match(/(\d+)\s*x\s*(\d+)\s*(ballen|bal|st\b|stuks|pack|pc|balls)/))) return +m[1] * +m[2];
  if ((m = t.match(/(\d+)\s*x\s*(\d+)\b/))) return +m[1] * +m[2];
  if ((m = t.match(/(\d+)\s*(kokers?|tubes?|blikken|blik|cans?)\b[^\d]{0,30}?(\d+)\s*(ballen|bal|balls|stuks)/))) return +m[1] * +m[3];
  if ((m = t.match(/doos\s*(met|van|à)?\s*(\d+)\s*(kokers?|tubes?)/))) return +m[2] * 3;
  if ((m = t.match(/(\d+)\s*(kokers?|tubes?|blikken|cans?)\b/))) return +m[1] * 3;
  if ((m = t.match(/\b(bi|duo)\s*-?\s*pack\b/))) return 6;
  if ((m = t.match(/\btri\s*-?\s*pack\b/))) return 9;
  if ((m = t.match(/(\d+)\s*(ballen|balls|stuks|st\b|pack)/))) return +m[1];
  if (/\b(1\s*)?(koker|blik|tube|can)\b/.test(t)) return 3;
  return null;
}

function parseDaisycon(json) {
  const root = Array.isArray(json) ? json : [json];
  const items = [];
  for (const block of root) {
    for (const program of block?.programs ?? []) {
      for (const p of program?.products ?? []) items.push(p?.product_info ?? p);
    }
  }
  return items.map((i) => ({
    title: (i.title ?? "").trim(),
    brand: (i.brand ?? "").trim(),
    description: i.description ?? "",
    category: i.category ?? "",
    price: Number(i.price),
    fromPrice: Number(i.price_old ?? i.price_from_old ?? 0) || null,
    inStock: i.in_stock !== false && i.in_stock !== 0 && i.in_stock !== "false",
    url: i.link ?? i.url,
    image: (i.images ?? []).find((x) => x.size === "large")?.location ?? i.images?.[0]?.location ?? null,
    ean: i.ean ?? null,
  }));
}

const parsers = { daisycon: parseDaisycon };

if (import.meta.url === `file://${process.argv[1]}`) await main();

async function main() {
const today = new Date().toISOString().slice(0, 10);
const result = { generated: today, feeds: { ...previous.feeds } };

for (const feed of feeds) {
  try {
    const res = await fetch(feed.url, { headers: { "user-agent": "padelballen-importer" } });
    if (!res.ok || res.status === 204) throw new Error(`HTTP ${res.status}`);
    const items = parsers[feed.network](await res.json());
    const offers = [];
    let skipped = 0;
    for (const it of items) {
      const text = `${it.title} ${it.category}`;
      if (!BALL.test(`${text} ${it.description.slice(0, 200)}`) || EXCLUDE.test(it.title)) continue;
      const balls = countBalls(it.title) ?? countBalls(it.description.slice(0, 300));
      if (!balls || !(it.price > 0) || !it.url) { skipped++; continue; }
      offers.push({ ...it, description: undefined, packBalls: balls, shop: feed.shop, updated: today });
    }
    result.feeds[feed.shop] = { network: feed.network, updated: today, offers };
    console.log(`${feed.shop}: ${items.length} producten in feed, ${offers.length} padelballen, ${skipped} overgeslagen (aantal of prijs onbekend)`);
  } catch (e) {
    console.warn(`${feed.shop}: mislukt (${e.message}), vorige gegevens blijven staan`);
  }
}

writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
}
