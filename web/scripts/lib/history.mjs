// Prijshistorie per aanbieding (productId + winkel + aantal ballen).
//
// Opbouw van een historiebestand (één per winkel):
// {
//   version: 1, shop: "bol",
//   lastCheck: "2026-12-22T14:05:00.000Z",   // laatste geslaagde controle bij deze winkel
//   checks: 12,                               // aantal geslaagde controles
//   series: {
//     "head-pro-s-plus|bol|12": {
//       first, last,                          // eerste en laatste controle waarin de aanbieding voorkwam
//       days: ["2026-12-22", ...],            // kalenderdagen (Nederlandse tijd) met een echte meting
//       segments: [{ from, to }],             // aaneengesloten periodes; een nieuw segment = er zat een gat tussen
//       points: [{ t, price, inStock }]       // alleen bij een wijziging van prijs of voorraad
//     }
//   }
// }
//
// Tijden zijn ISO-strings. Handmatige prijzen hebben alleen een datum ("2026-12-14"); dan wordt er geen tijd verzonnen.

export const HISTORY_START = "2026-12-14"; // eerder was dummydata
export const keyOf = (o) => `${o.productId}|${o.shop}|${o.packBalls}`;

export function emptyHistory(shop) {
  return { version: 1, shop, lastCheck: null, checks: 0, series: {} };
}

// Leest historie en controleert de structuur. Gooit een fout bij onleesbare data, zodat er niets wordt overschreven.
export function parseHistory(text, shop) {
  if (text == null || text === "") return emptyHistory(shop);
  let h;
  try { h = JSON.parse(text); } catch (e) { throw new Error(`Historie van ${shop} is onleesbaar: ${e.message}`); }
  const bad = (why) => { throw new Error(`Historie van ${shop} is ongeldig: ${why}`); };
  if (!h || typeof h !== "object") bad("geen object");
  if (h.version !== 1) bad(`onbekende versie ${h.version}`);
  if (h.shop !== shop) bad(`hoort bij winkel ${h.shop}`);
  if (typeof h.series !== "object" || h.series === null) bad("series ontbreekt");
  for (const [k, s] of Object.entries(h.series)) {
    if (!Array.isArray(s.points) || !Array.isArray(s.segments) || !Array.isArray(s.days)) bad(`serie ${k} mist points/segments/days`);
    for (const p of s.points) if (typeof p.t !== "string" || typeof p.price !== "number" || typeof p.inStock !== "boolean") bad(`ongeldig punt in ${k}`);
  }
  return h;
}

const amsterdamDay = (t) =>
  t.length === 10 ? t : new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));

const hours = (a, b) => (a.length === 10 || b.length === 10 ? Infinity : (Date.parse(b) - Date.parse(a)) / 36e5);

// Verwerkt één geslaagde controle bij een winkel. Geeft { history, changed } terug; de invoer wordt niet aangepast.
// - checkedAt: moment van de controle bij de winkel. Is dat niet nieuwer dan lastCheck, dan gebeurt er niets
//   (zo levert opnieuw draaien of een niet opnieuw gecontroleerde handmatige prijs geen nieuwe meting op).
// - maxGapHours: hoeveel tijd er tussen twee controles mag zitten zonder dat het als gat telt
//   (bol elk uur: 3; dagelijkse feeds: 36; handmatig: 0, dus elke controle is een losse meting).
export function recordCheck(history, { checkedAt, offers }, { maxGapHours = 3 } = {}) {
  if (!checkedAt) throw new Error("checkedAt ontbreekt");
  if (checkedAt.slice(0, 10) < HISTORY_START) return { history, changed: false };
  if (history.lastCheck && checkedAt <= history.lastCheck) return { history, changed: false };

  const h = structuredClone(history);
  const prev = h.lastCheck;
  const continuous = prev != null && hours(prev, checkedAt) <= maxGapHours;
  let changed = false;
  const seen = new Set();

  for (const o of offers) {
    const key = keyOf({ ...o, shop: h.shop });
    if (seen.has(key)) continue; // dubbele aanbieding in één controle
    seen.add(key);
    const inStock = o.inStock !== false;
    let s = h.series[key];
    if (!s) s = h.series[key] = { productId: o.productId, shop: h.shop, packBalls: o.packBalls, first: checkedAt, last: null, days: [], segments: [], points: [] };

    const seg = s.segments[s.segments.length - 1];
    if (seg && continuous && s.last === prev) seg.to = checkedAt;
    else s.segments.push({ from: checkedAt, to: checkedAt });

    const lp = s.points[s.points.length - 1];
    if (!lp || lp.price !== o.price || lp.inStock !== inStock) { s.points.push({ t: checkedAt, price: o.price, inStock }); changed = true; }

    const day = amsterdamDay(checkedAt);
    if (s.days[s.days.length - 1] !== day) s.days.push(day);
    s.last = checkedAt;
  }

  h.lastCheck = checkedAt;
  h.checks = (h.checks ?? 0) + 1;
  return { history: h, changed };
}

// Laagste prijs en aantal dagen met echte metingen voor één aanbieding. Nog niet in gebruik op de site.
// sinceDays: alleen meetpunten van de laatste N dagen meetellen (de laatst bekende prijs van daarvoor telt mee als die nog gold).
export function offerStats(history, key, { sinceDays = null, now = new Date() } = {}) {
  const s = history.series[key];
  if (!s) return null;
  const from = sinceDays == null ? null : new Date(now.getTime() - sinceDays * 864e5).toISOString();
  const pts = from == null ? s.points : s.points.filter((p, i) => p.t >= from || s.points[i + 1]?.t > from);
  const inStock = pts.filter((p) => p.inStock);
  const pool = inStock.length ? inStock : pts;
  const lowest = pool.length ? pool.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const days = from == null ? s.days : s.days.filter((d) => d >= from.slice(0, 10));
  return { lowest: lowest && { price: lowest.price, t: lowest.t }, daysMeasured: days.length, first: s.first, last: s.last, gaps: s.segments.length - 1 };
}
