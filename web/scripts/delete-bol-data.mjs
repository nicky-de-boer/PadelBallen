// Verwijdert alle bol-data (art. 9.1f van de bol-voorwaarden: bij einde samenwerking direct wissen).
// Standaard toont dit alleen wat er weg zou gaan. Echt wissen: node scripts/delete-bol-data.mjs --ja-wis-alles
//
// Wat dit commando wist:
//  - in de opslag buiten git: alle sleutels die met "bol:" beginnen (historie, laatste controle, deploy-info)
//  - lokaal: de bol-feed in src/data/feed-offers.json, bol-aanbiedingen en de winkel bol in de gegenereerde
//    src/data/offers.json en shops.json, en history/bol.json als die bestaat
//
// Wat je daarna zelf moet doen (zie ook docs/bol-data-verwijderen.md):
//  - de bol-instelling uit src/data/feeds.json halen en de workflow bol-refresh.yml uitzetten,
//    anders haalt het volgende uur alles opnieuw op
//  - de site opnieuw laten bouwen (Render: Manual Deploy > Clear build cache & deploy)
//  - de geheimen BOL_CLIENT_ID/BOL_CLIENT_SECRET in GitHub en de API-sleutel bij bol intrekken
//  - git-geschiedenis, GitHub Actions-logs, Render-buildlogs en caches (zie het document)
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { openStore } from "./lib/store.mjs";

export async function deleteBolData({ confirm = false, env = process.env, root = new URL("../", import.meta.url), log = console.log, fetchImpl = fetch } = {}) {
  const plan = [];
  const store = openStore(env, { fetchImpl });
  const keys = store ? await store.keys("bol:*") : [];
  if (!store) log("Let op: geen opslag ingesteld (UPSTASH_*). De opslag buiten git wordt niet gewist.");
  for (const k of keys) plan.push({ where: `opslag (${store.kind})`, what: k });

  const file = (p) => new URL(p, root);
  const feedFile = file("src/data/feed-offers.json");
  const feedData = existsSync(feedFile) ? JSON.parse(readFileSync(feedFile, "utf8")) : null;
  if (feedData?.feeds?.bol) plan.push({ where: "src/data/feed-offers.json", what: `bol-feed (${feedData.feeds.bol.offers?.length ?? 0} aanbiedingen)` });
  const offersFile = file("src/data/offers.json");
  const offers = existsSync(offersFile) ? JSON.parse(readFileSync(offersFile, "utf8")) : [];
  const bolOffers = offers.filter((o) => o.shop === "bol").length;
  if (bolOffers) plan.push({ where: "src/data/offers.json", what: `${bolOffers} bol-aanbiedingen` });
  const shopsFile = file("src/data/shops.json");
  const shops = existsSync(shopsFile) ? JSON.parse(readFileSync(shopsFile, "utf8")) : [];
  if (shops.some((s) => s.id === "bol")) plan.push({ where: "src/data/shops.json", what: "winkel bol" });
  const histFile = file("history/bol.json");
  if (existsSync(histFile)) plan.push({ where: "history/bol.json", what: "bestand" });

  log(plan.length ? `${confirm ? "Wordt nu gewist" : "Zou gewist worden"}:` : "Geen bol-data gevonden.");
  for (const p of plan) log(`  - ${p.where}: ${p.what}`);
  if (!confirm) {
    if (plan.length) log("\nEr is niets gewist. Gebruik --ja-wis-alles om echt te wissen.");
    return { plan, deleted: false };
  }

  if (keys.length) await store.del(keys);
  if (feedData?.feeds?.bol) { delete feedData.feeds.bol; writeFileSync(feedFile, JSON.stringify(feedData, null, 2) + "\n"); }
  if (bolOffers) writeFileSync(offersFile, JSON.stringify(offers.filter((o) => o.shop !== "bol"), null, 2) + "\n");
  if (shops.some((s) => s.id === "bol")) writeFileSync(shopsFile, JSON.stringify(shops.filter((s) => s.id !== "bol"), null, 2) + "\n");
  if (existsSync(histFile)) rmSync(histFile);
  const left = store ? await store.keys("bol:*") : [];
  if (left.length) throw new Error(`Nog ${left.length} bol-sleutels in de opslag: ${left.join(", ")}`);
  log("\nKlaar. Volg nu de handmatige stappen in docs/bol-data-verwijderen.md.");
  return { plan, deleted: true };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try { await deleteBolData({ confirm: process.argv.includes("--ja-wis-alles") }); }
  catch (e) { console.error(`Wissen mislukt: ${e.message}`); process.exit(1); }
}
