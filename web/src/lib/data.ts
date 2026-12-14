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

export const url = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;

export const brandSlug = (b: string) => b.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const brandStats = (brand: string) => {
  const ps = products.filter((p) => p.brand === brand);
  const os = offers.filter((o) => ps.some((p) => p.id === o.productId));
  const inStock = os.filter((o) => o.inStock);
  const min = Math.min(...(inStock.length ? inStock : os).map((o) => o.perBall));
  return { products: ps, offers: os, minPerBall: min, shopCount: new Set(os.map((o) => o.shop)).size };
};
