// bol Marketing Catalog API. Vereist BOL_CLIENT_ID en BOL_CLIENT_SECRET (GitHub Secrets).
// Limiet: 10 verzoeken per seconde per endpoint (https://api.bol.com/marketing/docs/catalog-api/ratelimits.html).
export async function fetchBol(feed, { fetchImpl = fetch, env = process.env } = {}) {
  const fetch = fetchImpl;
  const id = env.BOL_CLIENT_ID, secret = env.BOL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("BOL_CLIENT_ID/BOL_CLIENT_SECRET ontbreken");
  if (!feed.siteId) throw new Error("siteId ontbreekt in feeds.json");
  const tokenRes = await fetch("https://login.bol.com/token?grant_type=client_credentials", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, Accept: "application/json", "Content-Length": "0" },
  });
  if (!tokenRes.ok) throw new Error(`token HTTP ${tokenRes.status}`);
  const { access_token } = await tokenRes.json();
  const items = new Map();
  for (const term of feed.searchTerms ?? ["padelballen"]) {
    for (let page = 1; page <= (feed.maxPages ?? 3); page++) {
      const q = new URLSearchParams({ "search-term": term, "country-code": "NL", page: String(page), "page-size": "50", "include-offer": "true", "include-image": "true" });
      const res = await fetch(`https://api.bol.com/marketing/catalog/v1/products/search?${q}`, {
        headers: { Authorization: `Bearer ${access_token}`, Accept: "application/json", "Accept-Language": "nl" },
      });
      if (!res.ok) throw new Error(`search HTTP ${res.status}`);
      const data = await res.json();
      for (const r of data.results ?? []) if (r.offer?.price) items.set(r.ean ?? r.bolProductId, r);
      if (page >= (data.totalPages ?? 1)) break;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  // Zelfde opbouw als een link uit het bol-partnerdashboard (getest 2026-12-22).
  const enc = encodeURIComponent;
  const link = (url, name) => `https://partner.bol.com/click/click?p=2&t=url&s=${enc(feed.siteId)}&f=TXL&url=${enc(url)}&name=${enc(name.slice(0, 60))}`;
  return [...items.values()].map((r) => ({
    title: (r.title ?? "").trim(),
    brand: "",
    description: r.description ?? "",
    category: (r.gpc ?? []).map((g) => g.name).join(" "),
    price: Number(r.offer.price),
    fromPrice: Number(r.offer.strikethroughPrice) || null,
    inStock: true,
    url: link(r.url, r.title ?? ""),
    image: r.image?.url ?? null,
    ean: r.ean ?? null,
  }));
}

