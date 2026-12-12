// Genereert realistische dummy data voor het ontwerp. Prijzen zijn fictief.
// Gebruik: node scripts/generate-dummy-data.mjs
import { writeFileSync } from "node:fs";

let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const shops = [
  { id: "decathlon", name: "Decathlon", shipping: 3.95, freeFrom: 25, color: "#0082c3" },
  { id: "bol", name: "bol", shipping: 0, freeFrom: 0, color: "#0000a4" },
  { id: "padeldiscount", name: "Padeldiscount", shipping: 4.95, freeFrom: 50, color: "#0188cc" },
  { id: "padelpoint", name: "Padelpoint", shipping: 5.95, freeFrom: 75, color: "#e30613" },
  { id: "intersport", name: "Intersport", shipping: 4.95, freeFrom: 40, color: "#1d3c8f" },
  { id: "sportdirect", name: "Sportdirect", shipping: 4.99, freeFrom: 60, color: "#d0021b" },
  { id: "amazon", name: "Amazon.nl", shipping: 0, freeFrom: 0, color: "#ff9900" },
  { id: "padelxl", name: "PadelXL", shipping: 4.5, freeFrom: 50, color: "#111827" },
];

// [merk, model, type, karakter, basisprijs per bal (koker van 3)]
const models = [
  ["Head", "Padel Pro", "gas", "Speed", 2.6],
  ["Head", "Padel Pro S", "gas", "Speed", 2.75],
  ["Head", "Padel Pro S+", "gas", "Speed", 2.9],
  ["Head", "Padel One", "gas", "Club", 1.9],
  ["Bullpadel", "Premium Pro", "gas", "Speed", 2.7],
  ["Bullpadel", "Next Pro", "gas", "Control", 2.4],
  ["Bullpadel", "Gold", "gas", "Club", 2.0],
  ["Babolat", "Court Padel", "gas", "Club", 1.95],
  ["Babolat", "Padel Gold", "gas", "Speed", 2.55],
  ["Wilson", "Padel Rush 100", "gas", "Speed", 2.65],
  ["Wilson", "Padel Speed", "gas", "Speed", 2.3],
  ["Adidas", "Speed RX", "gas", "Speed", 2.6],
  ["Adidas", "Speed Pro", "gas", "Speed", 2.45],
  ["Nox", "Pro Titanium", "gas", "Control", 2.5],
  ["Nox", "ML10 Pro Cup", "gas", "Speed", 2.7],
  ["Kuikma", "PB Speed", "gas", "Speed", 1.55],
  ["Kuikma", "PB Club", "gas", "Club", 1.35],
  ["Kuikma", "PB 900 Drukloos", "drukloos", "Training", 1.45],
  ["Dunlop", "Padel Pro", "gas", "Speed", 2.35],
  ["Dunlop", "Padel Elite", "gas", "Control", 2.15],
  ["Starvie", "Titania Pro", "gas", "Speed", 2.6],
  ["Siux", "Pro Ball", "gas", "Control", 2.2],
  ["Drop Shot", "Training", "drukloos", "Training", 1.6],
  ["Head", "Padel Pro Pressureless", "drukloos", "Training", 1.8],
];

const brandColors = {
  Head: "#e4ff3a", Bullpadel: "#f2f23a", Babolat: "#ffe93a", Wilson: "#dcf23a",
  Adidas: "#eaff4f", Nox: "#f4f04a", Kuikma: "#d6f53c", Dunlop: "#fff04a",
  Starvie: "#e8f84a", Siux: "#f0ff5c", "Drop Shot": "#fae84a",
};

const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const descriptions = {
  Speed: "Snelle, levendige bal voor spelers die graag aanvallen. Goede drukbehoud en een stuitering die dicht bij de officiële toernooinormen zit.",
  Control: "Iets zwaarder en trager dan een speedbal, voor spelers die controle en lange rally's belangrijk vinden.",
  Club: "Duurzame allround bal voor clubtraining en recreatief spel, met een goede prijs-kwaliteitverhouding.",
  Training: "Drukloze bal die zijn stuit niet verliest. Ideaal voor ballenmanden, trainers en ballenmachines.",
};

const packs = [
  { balls: 3, label: "1 koker (3 ballen)", factor: 1.0 },
  { balls: 12, label: "4 kokers (12 ballen)", factor: 0.93 },
  { balls: 72, label: "Doos, 24 kokers (72 ballen)", factor: 0.8 },
];

const today = "2026-12-12";
const products = [];
const offers = [];

for (const [brand, model, type, character, base] of models) {
  const id = slugify(`${brand} ${model}`);
  products.push({
    id,
    slug: id,
    brand,
    model,
    name: `${brand} ${model}`,
    type,
    character,
    ballsPerTube: type === "drukloos" && rand() > 0.5 ? 4 : 3,
    color: brandColors[brand],
    rating: Math.round((3.6 + rand() * 1.3) * 10) / 10,
    reviews: Math.floor(12 + rand() * 480),
    description: descriptions[character],
  });

  const shopCount = 2 + Math.floor(rand() * 5);
  const shuffled = [...shops].sort(() => rand() - 0.5).slice(0, shopCount);
  for (const shop of shuffled) {
    const shopFactor = 0.88 + rand() * 0.25;
    for (const pack of packs) {
      if (pack.balls === 72 && rand() > 0.45) continue;
      if (pack.balls === 12 && rand() > 0.7) continue;
      const perBall = base * pack.factor * shopFactor;
      const price = Math.round(perBall * pack.balls * 100) / 100 - (rand() > 0.5 ? 0.01 : 0.05);
      const fromPrice = rand() > 0.82 ? Math.round(price * (1.15 + rand() * 0.2) * 100) / 100 : null;
      offers.push({
        productId: id,
        shop: shop.id,
        packBalls: pack.balls,
        packLabel: pack.label,
        price: Math.round(price * 100) / 100,
        fromPrice,
        inStock: rand() > 0.1,
        url: `https://example.com/${shop.id}/${id}-${pack.balls}`,
        updated: today,
      });
    }
  }
}

writeFileSync(new URL("../src/data/shops.json", import.meta.url), JSON.stringify(shops, null, 2) + "\n");
writeFileSync(new URL("../src/data/products.json", import.meta.url), JSON.stringify(products, null, 2) + "\n");
writeFileSync(new URL("../src/data/offers.json", import.meta.url), JSON.stringify(offers, null, 2) + "\n");
console.log(`${products.length} producten, ${offers.length} aanbiedingen, ${shops.length} winkels`);
