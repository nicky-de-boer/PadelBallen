import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// BASE_PATH maakt hosting in een submap mogelijk (bijv. GitHub Pages: /PadelBallen).
export default defineConfig({
  site: process.env.SITE_URL || "https://www.padelbalaanbiedingen.nl",
  base: process.env.BASE_PATH || "/",
  trailingSlash: "ignore",
  integrations: [sitemap()],
});
