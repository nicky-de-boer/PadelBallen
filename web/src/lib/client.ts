// Browsercode die bij elke paginaweergave draait. Doel: een te oude prijs (bol: ouder dan 24 uur)
// nooit tonen, ook niet als de feed of een nieuwe build uitvalt en de pagina dus oud is.

export type CardOffer = { s: string; n: string; k: string; l: string; pb: number; p: number; sh: number | null; f: number | null; st: boolean; u: string; sa: string | null; d: string };

export const isStale = (staleAt: string | null | undefined, now = Date.now()) => !!staleAt && Date.parse(staleAt) <= now;

const fmt = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });

// Elementen met data-stale-at: na dat moment vervangen door data-stale-text (als link naar data-stale-href), of verbergen.
export function applyStale(root: ParentNode = document, now = Date.now()) {
  root.querySelectorAll<HTMLElement>("[data-stale-at]").forEach((el) => {
    if (!isStale(el.dataset.staleAt, now)) return;
    const text = el.dataset.staleText;
    if (!text) {
      // Tabelcellen leegmaken in plaats van verbergen, anders verschuiven de kolommen.
      if (el.tagName === "TD") { el.replaceChildren(); el.removeAttribute("data-stale-at"); } else el.hidden = true;
      return;
    }
    if (el.dataset.staleHref) {
      const a = document.createElement("a");
      a.href = el.dataset.staleHref; a.target = "_blank"; a.rel = "sponsored nofollow noopener"; a.textContent = text; a.className = "stale-link";
      el.replaceChildren(a);
    } else el.textContent = text;
    el.removeAttribute("data-stale-at");
    el.classList.add("is-stale");
  });
}

// Toont op een productkaart de beste aanbieding uit `pool`, of de melding "Bekijk actuele prijs" als er alleen te oude zijn.
export function showOnCard(card: HTMLElement, best: CardOffer | null, fallback: CardOffer | null, opts: { per?: (o: CardOffer) => number; shipText?: (o: CardOffer) => string } = {}) {
  const per = opts.per ?? ((o: CardOffer) => o.pb);
  const priceBox = card.querySelector<HTMLElement>("[data-pricebox]")!;
  const staleBox = card.querySelector<HTMLElement>("[data-stalebox]")!;
  const deal = card.querySelector<HTMLAnchorElement>("[data-link]")!;
  if (!best) {
    priceBox.hidden = true; staleBox.hidden = false;
    const o = fallback!;
    const a = staleBox.querySelector<HTMLAnchorElement>("a")!;
    a.href = o.u; a.textContent = `Bekijk actuele prijs bij ${o.n}`;
    deal.href = o.u; deal.dataset.umamiEventWinkel = o.n;
    card.dataset.sort = "Infinity";
    return;
  }
  priceBox.hidden = false; staleBox.hidden = true;
  card.querySelector("[data-per]")!.textContent = fmt.format(per(best));
  card.querySelector("[data-pack]")!.textContent = best.l;
  card.querySelector("[data-total]")!.textContent = fmt.format(best.p);
  card.querySelector("[data-shop]")!.textContent = best.n;
  card.querySelector("[data-when]")!.textContent = best.d;
  const from = card.querySelector<HTMLElement>("[data-from]")!;
  from.hidden = !best.f; from.textContent = best.f ? fmt.format(best.f) : "";
  const ship = card.querySelector<HTMLElement>("[data-ship]")!;
  ship.hidden = !opts.shipText; ship.textContent = opts.shipText ? opts.shipText(best) : "";
  deal.href = best.u; deal.dataset.umamiEventWinkel = best.n;
  card.dataset.sort = String(per(best));
}

// Kaarten zonder eigen filterlogica (merk-, zoekwoord- en gidspagina's): alleen te oude prijzen vervangen.
export function refreshStaleCards(root: ParentNode = document, now = Date.now()) {
  root.querySelectorAll<HTMLElement>(".card[data-offers]:not([data-managed])").forEach((card) => {
    const all = JSON.parse(card.dataset.offers!) as CardOffer[];
    if (!all.some((o) => isStale(o.sa, now))) return;
    const fresh = all.filter((o) => !isStale(o.sa, now));
    const pool = fresh.filter((o) => o.st).length ? fresh.filter((o) => o.st) : fresh;
    const best = pool.length ? pool.reduce((a, b) => (b.pb < a.pb ? b : a)) : null;
    showOnCard(card, best, all[0]);
  });
}
