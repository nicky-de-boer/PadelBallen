// Gedeelde logica voor feeds: padelballen herkennen en het aantal ballen per verpakking bepalen.
export const BALL = /\bpadel\s*-?\s*ball(en|s)?\b|\bpadelbal(len)?\b/i;
export const EXCLUDE = /racket|rackets|tas\b|bag\b|grip|schoen|shoe|drukhouder|pressuri[sz]er|ballenmand|ballenbak|ball\s*pick|pick\s*up|tube\s*x|tubo|tennisbal|squash|voetbal|shirt|short|sok|pet\b|cap\b|overgrip|bescherm|protector|sleutelhanger|keychain/i;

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


// Zet ruwe feedproducten om naar aanbiedingen. checkedAt = moment van de controle bij de winkel (ISO).
export function normalizeFeedItems(items, shop, checkedAt) {
  const offers = [];
  let skipped = 0;
  for (const it of items) {
    const text = `${it.title} ${it.category}`;
    if (!BALL.test(`${text} ${(it.description ?? "").slice(0, 200)}`) || EXCLUDE.test(it.title)) continue;
    const balls = countBalls(it.title) ?? countBalls((it.description ?? "").slice(0, 300));
    if (!balls || !(it.price > 0) || !it.url) { skipped++; continue; }
    const { description, ...rest } = it;
    offers.push({ ...rest, packBalls: balls, shop, checkedAt });
  }
  return { offers, skipped };
}
