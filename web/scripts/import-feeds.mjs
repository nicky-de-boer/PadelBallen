// Haalt productfeeds van affiliate-netwerken op, filtert padelballen eruit en
// schrijft genormaliseerde aanbiedingen naar src/data/feed-offers.json.
// Gebruik: node scripts/import-feeds.mjs
// Feeds staan in src/data/feeds.json. Een feed die mislukt, houdt zijn vorige resultaat.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const feedsFile = new URL("../src/data/feeds.json", import.meta.url);
const outFile = new URL("../src/data/feed-offers.json", import.meta.url);
const feeds = JSON.parse(readFileSync(feedsFile, "utf8")).filter((f) => f.url || f.network === "bol");
const previous = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : { feeds: {} };

const BALL = /\bpadel\s*-?\s*ball(en|s)?\b|\bpadelbal(len)?\b/i;
const EXCLUDE = /racket|rackets|tas\b|bag\b|grip|schoen|shoe|drukhouder|pressuri[sz]er|ballenmand|ballenbak|ball\s*pick|pick\s*up|tube\s*x|tubo|tennisbal|squash|voetbal|shirt|short|sok|pet\b|cap\b|overgrip|bescherm|protector|sleutelhanger|keychain/i;

export function countBalls(text) {
  const t = text.toLowerCase().replace(/[×*]/g, "x");
  let m;
  if ((m = t.match(/\((\d+)\s*(ballen|stuks|bal|stuk)?\s*totaal\)/))) return +m[1];
  if ((m = t.match(/(\d+)\s*x\s*(\d+)\s*(ballen|bal|st\b|stuks|pack|pc|balls)/))) return +m[1] * +m[2];
  if ((m = t.match(/(\d+)\s*x\s*(\d+)\b/))) return +m[1] * +m[2];
  // "2 blikken van 3 ballen" = 6, maar "3 blikken - 9 ballen" = 9 (tweede getal is dan al het totaal).
  if ((m = t.match(/(\d+)\s*(kokers?|tubes?|blikken|blik|cans?)\b[^\d]{0,30}?(\d+)\s*(ballen|bal|balls|stuks)/))) return +m[3] <= 4 ? +m[1] * +m[3] : +m[3];
  if ((m = t.match(/doos\s*(met|van|à)?\s*(\d+)\s*(kokers?|tubes?)/))) return +m[2] * 3;
  if ((m = t.match(/(\d+)\s*(kokers?|tubes?|blikken|cans?)\b/))) return +m[1] * 3;
  if ((m = t.match(/\b(bi|duo)\s*-?\s*pack\b/))) return 6;
  if ((m = t.match(/\btri\s*-?\s*pack\b/))) return 9;
  if ((m = t.match(/(\d+)\s*(padel\s*)?(ballen|balls|stuks|st\b)/))) return +m[1];
  if ((m = t.match(/(\d+)\s*-?\s*pack/))) return +m[1];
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

// bol: Marketing Catalog API (https://api.bol.com/marketing/docs/catalog-api/)
// Vereist BOL_CLIENT_ID en BOL_CLIENT_SECRET als omgevingsvariabelen (GitHub Secrets).
async function fetchBol(feed) {
  const id = process.env.BOL_CLIENT_ID, secret = process.env.BOL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("BOL_CLIENT_ID/BOL_CLIENT_SECRET ontbreken");
  if (!feed.siteId) throw new Error("siteId ontbreekt in feeds.json");
  const tokenRes = await fetch("https://login.bol.com/token?grant_type=client_credentials", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, Accept: "application/json", "Content-Length": "0" },
  });
  if (!tokenRes.ok) throw new Error(`token HTTP ${tokenRes.status}`);
  const { access_token } = await tokenRes.json();
  const items = new Map();
  for (const term of feed.searchTerms ?? ["padelballen"]) {
    for (let page = 1; page <= (feed.maxPages ?? 3); page++) {
      const q = new URLSearchParams({ "search-term": term, "country-code": "NL", page: String(page), "page-size": "50", "include-offer": "true", "include-image": "true" });
      const res = await fetch(`https://api.bol.com/marketing/catalog/v1/products/search?${q}`, {
        headers: { Authorization: `Bearer ${access_token}`, Accept: "application/json", "Accept-Language": "nl" },
      });
      if (!res.ok) throw new Error(`search HTTP ${res.status}`);
      const data = await res.json();
      for (const r of data.results ?? []) if (r.offer?.price) items.set(r.ean ?? r.bolProductId, r);
      if (page >= (data.totalPages ?? 1)) break;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  // Zelfde opbouw als een link uit het bol-partnerdashboard (getest 2026-12-22).
  const enc = encodeURIComponent;
  const link = (url, name) => `https://partner.bol.com/click/click?p=2&t=url&s=${enc(feed.siteId)}&f=TXL&url=${enc(url)}&name=${enc(name.slice(0, 60))}`;
  return [...items.values()].map((r) => ({
    title: (r.title ?? "").trim(),
    brand: "",
    description: r.description ?? "",
    category: (r.gpc ?? []).map((g) => g.name).join(" "),
    price: Number(r.offer.price),
    fromPrice: Number(r.offer.strikethroughPrice) || null,
    inStock: true,
    url: link(r.url, r.title ?? ""),
    image: r.image?.url ?? null,
    ean: r.ean ?? null,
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
const fetchers = { bol: fetchBol };

if (import.meta.url === `file://${process.argv[1]}`) await main();

async function main() {
const today = new Date().toISOString().slice(0, 10);
const result = { generated: today, feeds: { ...previous.feeds } };

for (const feed of feeds) {
  try {
    let items;
    if (fetchers[feed.network]) {
      items = await fetchers[feed.network](feed);
    } else {
      const res = await fetch(feed.url, { headers: { "user-agent": "padelballen-importer" } });
      if (!res.ok || res.status === 204) throw new Error(`HTTP ${res.status}`);
      items = parsers[feed.network](await res.text());
    }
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
