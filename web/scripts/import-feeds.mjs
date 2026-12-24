// Haalt productfeeds van affiliate-netwerken op, filtert padelballen eruit en
// schrijft genormaliseerde aanbiedingen naar src/data/feed-offers.json.
// Gebruik: node scripts/import-feeds.mjs
// Feeds staan in src/data/feeds.json. Een feed die mislukt, houdt zijn vorige resultaat.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { countBalls, normalizeFeedItems } from "./lib/feeditems.mjs";
export { countBalls };

const feedsFile = new URL("../src/data/feeds.json", import.meta.url);
const outFile = new URL("../src/data/feed-offers.json", import.meta.url);
const feeds = JSON.parse(readFileSync(feedsFile, "utf8")).filter((f) => f.url && f.network !== "bol");
const previous = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { feeds: {} };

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

// TradeTracker: productfeed-URL uit het publisher-dashboard (Materiaal → Productfeeds), XML-formaat.
// Ondersteunt zowel "xml-v2" (<URL>, <images>, <properties>) als de oudere variant (<productURL>, <imageURL>).
const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&").trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i")); return m ? decode(m[1]) : ""; };
const prop = (xml, name) => {
  const m = xml.match(new RegExp(`<property[^>]*name="${name}"[^>]*>([\\s\\S]*?)</property>`, "i"));
  return m ? decode(m[1].replace(/<\/?value>/gi, "")) : tag(xml, name);
};

export function parseTradeTracker(text) {
  return [...text.matchAll(/<product\b[^>]*>([\s\S]*?)<\/product>/gi)].map(([, x]) => {
    const stock = (prop(x, "stock") || prop(x, "availability") || prop(x, "deliveryTime")).toLowerCase();
    return {
      title: tag(x, "name"),
      brand: prop(x, "brand"),
      description: tag(x, "description"),
      category: tag(x, "categories") || tag(x, "categoryPath") || tag(x, "category"),
      price: Number(tag(x, "price").replace(",", ".")),
      fromPrice: Number((prop(x, "fromPrice") || prop(x, "oldPrice")).replace(",", ".")) || null,
      inStock: !/^(0|false|no|nee|out|niet|uitverkocht)/.test(stock),
      url: tag(x, "URL") || tag(x, "productURL"),
      image: tag(x, "image") || tag(x, "imageURL") || null,
      ean: prop(x, "EAN") || prop(x, "ean") || null,
    };
  });
}

const parsers = { daisycon: (text) => parseDaisycon(JSON.parse(text)), tradetracker: parseTradeTracker };

if (import.meta.url === `file://${process.argv[1]}`) await main();

async function main() {
const checkedAt = new Date().toISOString();
const result = { feeds: { ...previous.feeds } };
// bol-data staat nooit in git: die komt uit scripts/bol-refresh.mjs en de opslag buiten git.
delete result.feeds.bol;

for (const feed of feeds) {
  try {
    const res = await fetch(feed.url, { headers: { "user-agent": "padelballen-importer" } });
    if (!res.ok || res.status === 204) throw new Error(`HTTP ${res.status}`);
    const items = parsers[feed.network](await res.text());
    const { offers, skipped } = normalizeFeedItems(items, feed.shop, checkedAt);
    result.feeds[feed.shop] = { network: feed.network, checkedAt, offers };
    console.log(`${feed.shop}: ${items.length} producten in feed, ${offers.length} padelballen, ${skipped} overgeslagen (aantal of prijs onbekend)`);
  } catch (e) {
    console.warn(`${feed.shop}: mislukt (${e.message}), vorige gegevens blijven staan`);
  }
}

writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
}
