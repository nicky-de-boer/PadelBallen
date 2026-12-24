// Tests voor prijshistorie, bol-verversing, maximale leeftijd en het wiscommando.
// Draaien: npm test  (gebruikt een tijdelijke map als opslag, nooit Upstash)
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { refreshBol } from "../scripts/bol-refresh.mjs";
import { deleteBolData } from "../scripts/delete-bol-data.mjs";
import { parseHistory, recordCheck, offerStats, emptyHistory } from "../scripts/lib/history.mjs";
import { openStore, BOL_KEYS } from "../scripts/lib/store.mjs";
import { buildCatalog } from "../scripts/lib/catalog.mjs";
import { checked, shops as manualShops, products as manualProducts } from "../src/data/source.mjs";

const feedConfig = JSON.parse(readFileSync(new URL("../src/data/feeds.json", import.meta.url), "utf8"));
const bolFeed = feedConfig.find((f) => f.shop === "bol");

// Verzonnen testartikelen (geen echte bol-data in de repo).
const item = (title, price, inStock = true, id = title) => ({ title, brand: "", category: "Padelballen", price, fromPrice: null, inStock, url: `https://example.test/${encodeURIComponent(id)}`, image: null, ean: null });
const ITEMS = [
  item("Head Padel Pro+ Padelballen 3 stuks", 16.5),
  item("Head Padel Pro+ Padelballen 24 stuks", 99),
  item("Bullpadel Premium Pro padelballen 3 stuks", 7.99),
];
const at = (h) => () => new Date(Date.UTC(2026, 11, 20, h, 5));
const silent = () => {};

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "padelstore-"));
  const calls = [];
  const env = { PADEL_STORE_DIR: dir, RENDER_DEPLOY_HOOK: "https://deploy.test/hook" };
  const fetchImpl = async (url, opts) => { calls.push({ url, opts }); return { ok: true, status: 200 }; };
  const store = openStore(env);
  const run = (items, h, extra = {}) => refreshBol({ env, fetchImpl, now: at(h), fetchItems: async () => items, log: silent, ...extra });
  const hist = async () => JSON.parse(await store.get(BOL_KEYS.history));
  return { dir, env, store, calls, run, hist };
}

test("eerste run: historie en actuele prijzen worden opgeslagen en er komt een deploy", async () => {
  const t = setup();
  const r = await t.run(ITEMS, 10);
  assert.equal(r.changed, true);
  assert.equal(r.deployed, true);
  const h = await t.hist();
  assert.equal(h.shop, "bol");
  assert.equal(h.lastCheck, "2026-12-20T10:05:00.000Z");
  const keys = Object.keys(h.series);
  assert.ok(keys.length >= 2, `verwacht minstens 2 reeksen, kreeg ${keys.length}`);
  for (const s of Object.values(h.series)) {
    assert.equal(s.points.length, 1);
    assert.equal(s.first, s.last);
    assert.equal(s.segments.length, 1);
  }
  const cur = JSON.parse(await t.store.get(BOL_KEYS.current));
  assert.equal(cur.checkedAt, "2026-12-20T10:05:00.000Z");
  assert.equal(t.calls.length, 1);
});

test("herhaling zonder wijziging: geen nieuw punt, wel laatste controle bijgewerkt, geen deploy binnen 6 uur", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const r = await t.run(ITEMS, 11);
  assert.equal(r.changed, false);
  assert.equal(r.deployed, false);
  const h = await t.hist();
  for (const s of Object.values(h.series)) {
    assert.equal(s.points.length, 1);
    assert.equal(s.last, "2026-12-20T11:05:00.000Z");
    assert.equal(s.segments.length, 1);
  }
  // Zelfde meetmoment nogmaals verwerken verandert niets (idempotent).
  const before = await t.store.get(BOL_KEYS.history);
  await t.run(ITEMS, 11);
  assert.equal(await t.store.get(BOL_KEYS.history), before);
  // Na 6 uur zonder deploy komt er wel een, zodat de controletijd op de site klopt.
  const late = await t.run(ITEMS, 16);
  assert.equal(late.deployed, true);
});

test("prijswijziging geeft een nieuw punt met het echte meetmoment", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const changed = ITEMS.map((i, n) => (n === 0 ? { ...i, price: 14.99 } : i));
  const r = await t.run(changed, 11);
  assert.equal(r.changed, true);
  const h = await t.hist();
  const s = Object.values(h.series).find((x) => x.points.length === 2);
  assert.ok(s, "een reeks met 2 punten");
  assert.deepEqual(s.points.map((p) => p.price), [16.5, 14.99]);
  assert.equal(s.points[1].t, "2026-12-20T11:05:00.000Z");
  assert.equal(Object.values(h.series).filter((x) => x.points.length === 2).length, 1);
});

test("voorraadwijziging geeft een nieuw punt", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  await t.run(ITEMS.map((i, n) => (n === 2 ? { ...i, inStock: false } : i)), 11);
  const h = await t.hist();
  const s = Object.values(h.series).find((x) => x.points.length === 2);
  assert.ok(s);
  assert.deepEqual(s.points.map((p) => p.inStock), [true, false]);
  assert.equal(s.points[1].price, s.points[0].price);
});

test("verdwenen aanbieding: historie blijft bewaard, reeks loopt niet door", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const h1 = await t.hist();
  await t.run(ITEMS.slice(0, 2), 11);
  const h2 = await t.hist();
  assert.equal(Object.keys(h2.series).length, Object.keys(h1.series).length);
  const gone = Object.values(h2.series).find((s) => s.last === "2026-12-20T10:05:00.000Z");
  assert.ok(gone, "verdwenen reeks behoudt laatste controle van 10:05");
  // Komt hij later terug, dan begint er een nieuw segment: het gat blijft zichtbaar.
  await t.run(ITEMS, 12);
  const h3 = await t.hist();
  const back = Object.values(h3.series).find((s) => s.segments.length === 2);
  assert.ok(back);
  assert.deepEqual(back.segments, [{ from: "2026-12-20T10:05:00.000Z", to: "2026-12-20T10:05:00.000Z" }, { from: "2026-12-20T12:05:00.000Z", to: "2026-12-20T12:05:00.000Z" }]);
});

test("gat in de metingen: na meer dan 3 uur zonder controle begint een nieuw segment", async () => {
  const t = setup();
  await t.run(ITEMS, 1);
  await t.run(ITEMS, 2);
  await t.run(ITEMS, 9); // 7 uur stil
  const h = await t.hist();
  for (const s of Object.values(h.series)) {
    assert.equal(s.segments.length, 2);
    assert.equal(s.segments[0].to, "2026-12-20T02:05:00.000Z");
    assert.equal(s.segments[1].from, "2026-12-20T09:05:00.000Z");
    assert.equal(s.points.length, 1, "geen nieuw punt bij gelijke prijs");
  }
  const key = Object.keys(h.series)[0];
  const st = offerStats(h, key, { now: new Date("2026-12-21T00:00:00Z") });
  assert.equal(st.gaps, 1);
  assert.equal(st.daysMeasured, 1);
});

test("kapotte historie: stoppen met een fout en niets overschrijven", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const cur = await t.store.get(BOL_KEYS.current);
  await t.store.set(BOL_KEYS.history, "{kapot");
  await assert.rejects(t.run(ITEMS.map((i) => ({ ...i, price: 1 })), 11), /historie/i);
  assert.equal(await t.store.get(BOL_KEYS.history), "{kapot");
  assert.equal(await t.store.get(BOL_KEYS.current), cur);
  assert.throws(() => parseHistory(JSON.stringify({ version: 1, shop: "bol", series: { x: { points: "nee" } } }), "bol"));
  assert.throws(() => parseHistory(JSON.stringify(emptyHistory("decathlon")), "bol"));
});

test("mislukte bol-feed: opslag blijft ongemoeid en er komt geen deploy", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const snap = readdirSync(t.dir).map((f) => [f, readFileSync(join(t.dir, f), "utf8")]);
  const deploys = t.calls.length;
  await assert.rejects(t.run(null, 11, { fetchItems: async () => { throw new Error("bol HTTP 503"); } }), /503/);
  await assert.rejects(t.run([], 12), /geen herkende padelballen/);
  assert.deepEqual(readdirSync(t.dir).map((f) => [f, readFileSync(join(t.dir, f), "utf8")]), snap);
  assert.equal(t.calls.length, deploys);
});

test("geen opslag ingesteld: bol-verversing weigert", async () => {
  await assert.rejects(refreshBol({ env: {}, fetchItems: async () => ITEMS, log: silent }), /opslag/i);
});

test("te oude bol-prijs telt niet mee en krijgt een staleAt", () => {
  const snapshot = { checkedAt: "2026-12-20T10:05:00.000Z", offers: ITEMS.map((i) => ({ ...i, packBalls: Number(i.title.match(/(\d+) stuks/)[1]), shop: "bol", checkedAt: "2026-12-20T10:05:00.000Z" })) };
  const make = (now) => buildCatalog({ checked, manualShops, manualProducts, feedConfig, feeds: { bol: snapshot }, now: new Date(now) });
  const fresh = make("2026-12-21T09:00:00Z").offers.filter((o) => o.shop === "bol");
  assert.ok(fresh.length > 0);
  for (const o of fresh) { assert.equal(o.stale, false); assert.equal(o.staleAt, "2026-12-21T10:05:00.000Z"); }
  const old = make("2026-12-21T10:06:00Z").offers.filter((o) => o.shop === "bol");
  for (const o of old) assert.equal(o.stale, true);
  // Andere winkels hebben geen maximale leeftijd en worden nooit als te oud gemarkeerd.
  assert.ok(make("2027-06-01T00:00:00Z").offers.filter((o) => o.shop !== "bol").every((o) => !o.stale && o.staleAt == null));
});

test("historie: niets van voor 14 december 2026, en handmatige prijs zonder nieuwe controle geeft geen punt", () => {
  const offers = [{ productId: "x", shop: "padelshop", packBalls: 3, price: 10, inStock: true }];
  let h = emptyHistory("padelshop");
  ({ history: h } = recordCheck(h, { checkedAt: "2026-12-13", offers }, { maxGapHours: 0 }));
  assert.equal(Object.keys(h.series).length, 0);
  let r = recordCheck(h, { checkedAt: "2026-12-14", offers }, { maxGapHours: 0 });
  assert.equal(r.changed, true);
  h = r.history;
  r = recordCheck(h, { checkedAt: "2026-12-14", offers: [{ ...offers[0], price: 9 }] }, { maxGapHours: 0 });
  assert.equal(r.changed, false, "zelfde controledatum = geen nieuwe meting");
  r = recordCheck(h, { checkedAt: "2026-12-20", offers: [{ ...offers[0], price: 9 }] }, { maxGapHours: 0 });
  const s = Object.values(r.history.series)[0];
  assert.deepEqual(s.points, [{ t: "2026-12-14", price: 10, inStock: true }, { t: "2026-12-20", price: 9, inStock: true }]);
  assert.equal(s.segments.length, 2, "losse handmatige controles worden niet als doorlopend gezien");
  const st = offerStats(r.history, Object.keys(r.history.series)[0], { now: new Date("2026-12-21T00:00:00Z") });
  assert.equal(st.lowest.price, 9);
  assert.equal(st.daysMeasured, 2);
});

test("wiscommando: standaard proefdraai, met --ja-wis-alles alles weg", async () => {
  const t = setup();
  await t.run(ITEMS, 10);
  const root = mkdtempSync(join(tmpdir(), "padelroot-")) + "/";
  mkdirSync(join(root, "src/data"), { recursive: true });
  mkdirSync(join(root, "history"));
  writeFileSync(join(root, "src/data/feed-offers.json"), JSON.stringify({ feeds: { bol: { offers: [{}] }, decathlon: { offers: [{}] } } }));
  writeFileSync(join(root, "src/data/offers.json"), JSON.stringify([{ shop: "bol" }, { shop: "decathlon" }]));
  writeFileSync(join(root, "src/data/shops.json"), JSON.stringify([{ id: "bol" }, { id: "decathlon" }]));
  writeFileSync(join(root, "history/bol.json"), "{}");
  const lines = [];
  const dry = await deleteBolData({ env: t.env, root: new URL(`file://${root}`), log: (l) => lines.push(l) });
  assert.equal(dry.deleted, false);
  assert.ok(dry.plan.length >= 6, `plan: ${JSON.stringify(dry.plan)}`);
  assert.ok((await t.store.keys("bol:*")).length >= 2, "proefdraai wist niets");
  assert.ok(existsSync(join(root, "history/bol.json")));
  assert.match(lines.join("\n"), /niets gewist/);

  const real = await deleteBolData({ confirm: true, env: t.env, root: new URL(`file://${root}`), log: silent });
  assert.equal(real.deleted, true);
  assert.deepEqual(await t.store.keys("bol:*"), []);
  assert.equal(existsSync(join(root, "history/bol.json")), false);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(root, "src/data/feed-offers.json"), "utf8")).feeds), ["decathlon"]);
  assert.deepEqual(JSON.parse(readFileSync(join(root, "src/data/offers.json"), "utf8")), [{ shop: "decathlon" }]);
  assert.deepEqual(JSON.parse(readFileSync(join(root, "src/data/shops.json"), "utf8")), [{ id: "decathlon" }]);
});
