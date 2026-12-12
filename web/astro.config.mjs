import { defineConfig } from "astro/config";

// BASE_PATH maakt hosting in een submap mogelijk (bijv. GitHub Pages: /PadelBallen).
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  trailingSlash: "ignore",
});
