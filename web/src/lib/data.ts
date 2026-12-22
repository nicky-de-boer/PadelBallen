import productsJson from "../data/products.json";
import offersJson from "../data/offers.json";
import shopsJson from "../data/shops.json";

export type Product = (typeof productsJson)[number];
export type Shop = (typeof shopsJson)[number];
export type Offer = (typeof offersJson)[number] & { perBall: number; packKind: PackKind };
export type PackKind = "koker" | "multipack" | "doos";

export const packKindLabel: Record<PackKind, string> = {
  koker: "Losse koker",
  multipack: "Multipack",
  doos: "Doos",
};

export const packKindOf = (balls: number): PackKind => (balls <= 4 ? "koker" : balls < 48 ? "multipack" : "doos");

export const shops: Shop[] = shopsJson;
export const shopById = new Map(shops.map((s) => [s.id, s]));

export const offers: Offer[] = offersJson.map((o) => ({
  ...o,
  perBall: o.price / o.packBalls,
  packKind: packKindOf(o.packBalls),
}));

export const products: Product[] = productsJson;
export const brands = [...new Set(products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));

export const offersFor = (productId: string) =>
  offers.filter((o) => o.productId === productId).sort((a, b) => a.perBall - b.perBall);

export const bestOffer = (productId: string) => offersFor(productId).find((o) => o.inStock) ?? offersFor(productId)[0];

export const euro = (n: number) =>
  new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" }).format(n);

export const typeLabel = (t: string) => (t === "gas" ? "Gasgevuld" : "Drukloos");

export const lastUpdated = offers.reduce((d, o) => (o.updated > d ? o.updated : d), "");

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

// Pagina-links eindigen op "/" (zo serveert de host ze), zodat Google geen omleidingen tegenkomt.
export const url = (path: string) => {
  let p = path.replace(/^\//, "");
  if (p && !/[.?#]/.test(p) && !p.endsWith("/")) p += "/";
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${p}`;
};

export const brandSlug = (b: string) => b.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const brandStats = (brand: string) => {
  const ps = products.filter((p) => p.brand === brand);
  const os = offers.filter((o) => ps.some((p) => p.id === o.productId));
  const inStock = os.filter((o) => o.inStock);
  const min = Math.min(...(inStock.length ? inStock : os).map((o) => o.perBall));
  return { products: ps, offers: os, minPerBall: min, shopCount: new Set(os.map((o) => o.shop)).size };
};

export const productBySlug = (slug: string) => products.find((p) => p.slug === slug);
export const cheapestPerKind = (kind: PackKind) => {
  const os = offers.filter((o) => o.packKind === kind && o.inStock);
  return os.length ? Math.min(...os.map((o) => o.perBall)) : null;
};

export const articles = [
  { slug: "beste-padelballen", title: "Beste padelballen van 2027: onze keuze per budget", intro: "De populairste wedstrijdballen, de beste prijs-kwaliteit en de voordeligste trainingsbal, met actuele prijzen." },
  { slug: "padelballen-voor-beginners", title: "Padelballen voor beginners: waar let je op?", intro: "Net begonnen met padel? Zo kies je ballen die lang meegaan zonder dat je te veel betaalt." },
  { slug: "drukloze-padelballen", title: "Drukloze padelballen: wanneer zijn ze slim?", intro: "Wat is het verschil met gasgevulde ballen en voor wie zijn drukloze ballen een goede keuze?" },
];

// Verzendkosten voor één bestelling van dit bedrag. null = onbekend.
export const shipFor = (shopId: string, price: number): number | null => {
  const s = shopById.get(shopId)?.shipping;
  if (!s) return null;
  if (s.freeFrom != null && price >= s.freeFrom) return 0;
  return s.cost ?? null;
};

export const speedLabel: Record<string, string> = { snel: "Snel", gemiddeld: "Gemiddeld", langzaam: "Langzaam" };

// Goedkoopste losse kokers (één per bal), voor de top 5 op de homepage.
export const cheapestTubes = (n = 5) => {
  const seen = new Set<string>();
  return offers
    .filter((o) => o.packKind === "koker" && o.inStock)
    .sort((a, b) => a.price - b.price)
    .filter((o) => (seen.has(o.productId) ? false : (seen.add(o.productId), true)))
    .slice(0, n)
    .map((o) => ({ o, p: products.find((p) => p.id === o.productId)! }));
};

// Lijst voor een zoekwoordpagina: per bal de goedkoopste aanbieding binnen een selectie.
export const listFor = (keepOffer: (o: Offer) => boolean = () => true, keepProduct: (p: Product) => boolean = () => true) =>
  products
    .filter(keepProduct)
    .map((p) => {
      const all = offersFor(p.id).filter(keepOffer);
      const best = all.find((o) => o.inStock) ?? all[0];
      return { p, all, best };
    })
    .filter((r) => r.best)
    .sort((a, b) => a.best.perBall - b.best.perBall);

export const landings = [
  { slug: "goedkope-padelballen", label: "Goedkope padelballen" },
  { slug: "padelballen-doos", label: "Padelballen per doos" },
  { slug: "snelle-padelballen", label: "Snelle padelballen" },
  { slug: "toernooiballen", label: "Toernooiballen (FIP)" },
  { slug: "padelballen-bol", label: "Padelballen bij bol" },
];
