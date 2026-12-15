# PadelBallen

Vergelijker voor de laagste prijs per padelbal bij de grote Nederlandse webwinkels.

## Nieuwe site (`web/`)

Statische site gebouwd met [Astro](https://astro.build). Prijzen komen uit twee bronnen: `web/src/data/source.mjs` (handmatig gecontroleerd) en affiliate-feeds uit `web/src/data/feeds.json`. `npm run data` haalt de feeds op en bouwt de prijsdata opnieuw; de workflow `update-prices.yml` doet dat elke ochtend automatisch.

```bash
cd web
npm install
npm run dev        # lokaal op http://localhost:4321
npm run build      # bouwt naar web/dist
```

Bij elke push naar `main` publiceert `.github/workflows/pages.yml` de site op GitHub Pages.

## Oude Flask-app

`app.py` en de scrapers in de hoofdmap zijn de eerste versie. Die blijven voorlopig staan als referentie voor de feedkoppeling (stap 3).
