// Zet de handmatig gecontroleerde prijzen in src/data/source.mjs om naar de JSON-bestanden die de site gebruikt.
// Gebruik: node scripts/build-data.mjs
// Later vervangt de feed-importer (stap 4) deze handmatige bron.
import { writeFileSync } from "node:fs";
import { checked, shops, products } from "../src/data/source.mjs";

const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const packLabel = (balls, perTube) => {
  if (balls >= 48) return `Doos (${balls} ballen)`;
  const tubes = Math.round(balls / perTube);
  return tubes === 1 ? `1 koker (${balls} ballen)` : `${tubes} kokers (${balls} ballen)`;
};

const outProducts = [];
const outOffers = [];
for (const p of products) {
  const id = slugify(`${p.brand} ${p.model}`);
  outProducts.push({
    id, slug: id, brand: p.brand, model: p.model, name: `${p.brand} ${p.model}`,
    type: p.type ?? "gas", ballsPerTube: p.ballsPerTube ?? 3, color: p.color ?? "#dcf53c",
  });
  for (const [shop, balls, price, url, extra = {}] of p.offers) {
    outOffers.push({
      productId: id, shop, packBalls: balls, packLabel: packLabel(balls, p.ballsPerTube ?? 3),
      price, fromPrice: extra.from ?? null, inStock: extra.soldOut ? false : true, url, updated: checked,
    });
  }
}
const write = (f, d) => writeFileSync(new URL(`../src/data/${f}`, import.meta.url), JSON.stringify(d, null, 2) + "\n");
write("shops.json", shops);
write("products.json", outProducts);
write("offers.json", outOffers);
console.log(`${outProducts.length} producten, ${outOffers.length} aanbiedingen, ${shops.length} winkels`);
