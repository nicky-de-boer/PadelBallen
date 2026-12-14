# PadelBallen

Vergelijker voor de laagste prijs per padelbal bij de grote Nederlandse webwinkels.

## Nieuwe site (`web/`)

Statische site gebouwd met [Astro](https://astro.build). Prijzen staan in `web/src/data/source.mjs` (handmatig gecontroleerd). Na een wijziging: `node scripts/build-data.mjs`.

```bash
cd web
npm install
npm run dev        # lokaal op http://localhost:4321
npm run build      # bouwt naar web/dist
```

Bij elke push naar `main` publiceert `.github/workflows/pages.yml` de site op GitHub Pages.

## Oude Flask-app

`app.py` en de scrapers in de hoofdmap zijn de eerste versie. Die blijven voorlopig staan als referentie voor de feedkoppeling (stap 3).
