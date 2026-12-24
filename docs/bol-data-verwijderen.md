# Alle bol-data verwijderen

Stopt de samenwerking met bol, dan moet alle data die via de bol-API is opgehaald direct weg.
Dit document beschrijft wat het wiscommando doet en wat je daarna zelf nog moet doen.

## 1. Eerst de bron afsluiten

Anders haalt de workflow het volgende uur alles opnieuw op.

1. GitHub > Actions > **bol-prijzen verversen** > `...` > **Disable workflow**.
2. Haal het bol-blok uit `web/src/data/feeds.json` en commit dat.

## 2. Het wiscommando

Draai lokaal in `web/`, met de Upstash-gegevens als omgevingsvariabelen (niet in een bestand in de repo):

```sh
export UPSTASH_REDIS_REST_URL=...      # uit Upstash > database > REST API
export UPSTASH_REDIS_REST_TOKEN=...    # de token met schrijfrechten, niet de read-only token
node scripts/delete-bol-data.mjs       # proefdraai: toont alleen wat er weg zou gaan
node scripts/delete-bol-data.mjs --ja-wis-alles
```

Het commando wist:

- in Upstash alle sleutels die met `bol:` beginnen (`bol:current`, `bol:history`, `bol:meta`) en controleert daarna dat er geen meer over zijn;
- de bol-feed in `web/src/data/feed-offers.json` (als die er nog in staat);
- bol-aanbiedingen en de winkel bol in de gegenereerde `offers.json` en `shops.json` (lokaal; die staan niet in git);
- `web/history/bol.json` als die bestaat (normaal niet: bol-historie staat alleen in Upstash).

Wil je ook de hele Upstash-database weg: Upstash > database > **Settings** > **Delete database**.

## 3. Handmatige stappen daarna

1. **Site opnieuw bouwen zonder bol.** Render > padelballen > **Manual Deploy** > **Clear build cache & deploy**. Haal in Render > Environment ook `UPSTASH_REDIS_REST_URL` en `UPSTASH_REDIS_REST_READONLY_TOKEN` weg als je de database verwijderd hebt.
2. **Toegang intrekken.** Trek de API-sleutel in bij bol (partnerprogramma > Open API) en verwijder in GitHub > Settings > Secrets de geheimen `BOL_CLIENT_ID`, `BOL_CLIENT_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` en `RENDER_DEPLOY_HOOK`.
3. **Logs.** GitHub Actions-logs van de bol-workflow bevatten alleen aantallen, geen prijzen. Wil je ze toch weg: Actions > workflow > run > `...` > **Delete workflow run**. Render-buildlogs bevatten ook alleen aantallen en verlopen vanzelf.
4. **Cloudflare-cache.** Cloudflare > padelbalaanbiedingen.nl > Caching > **Purge Everything**, zodat oude pagina's met bol-prijzen niet uit de cache komen.
5. **Zoekmachines.** Pagina's met oude bol-prijzen verdwijnen bij de volgende crawl. Versnellen kan met Search Console > **Verwijderingen** voor `/padelballen-bol/`.
6. **Git-geschiedenis.** Tot 24 december 2026 stonden bol-prijzen in git (`web/src/data/feed-offers.json`, `offers.json`, `products.json`, `shops.json`). Op jouw verzoek is die geschiedenis niet herschreven; de repo is wel privé. Moet het er ook uit, dan is herschrijven nodig (bijvoorbeeld met `git filter-repo --path web/src/data/feed-offers.json --invert-paths` en daarna een force-push), plus een verzoek aan GitHub Support om oude pull-request-verwijzingen en caches te wissen.
7. **Lokale kopieën.** Verwijder of werk ook clones op je eigen computer bij, en een eventuele map `web/.store/` van lokale tests.
