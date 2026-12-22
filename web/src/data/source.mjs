// Handmatig gecontroleerde prijzen. Bron per aanbieding: de productpagina of categoriepagina van de winkel.
// Formaat aanbieding: [winkel, aantal ballen, prijs, url, { from: adviesprijs, soldOut: true }]
export const checked = "2026-12-14";

// shipping: verzendkosten naar een NL-huisadres (Decathlon en Padelshop.com gecontroleerd in winkelmand op 2026-12-22). cost null = onbekend (site rekent dan met een schatting), freeFrom null = geen gratis-grens.
export const shops = [
  { id: "decathlon", name: "Decathlon", color: "#0082c3", url: "https://www.decathlon.nl/sporten/padel/padelballen", shipping: { cost: 3.95, freeFrom: null } },
  { id: "padelshop", name: "Padelshop.com", color: "#111827", url: "https://padelshop.com/nl", shipping: { cost: 6.95, freeFrom: 75 } },
  { id: "padelreference", name: "Padel Reference", color: "#e4572e", url: "https://www.padelreference.com/nl", shipping: { cost: null, freeFrom: null } },
];

const D = "https://www.decathlon.nl/p/";
const PS = "https://padelshop.com/nl/collections/";
const PR = "https://www.padelreference.com/nl/";

export const products = [
  { brand: "Head", model: "Pro S+", offers: [
    ["decathlon", 3, 6.49, D + "gasgevulde-padelballen-pro-s-koker-van-3-ballen/352468/c9m8942802"],
    ["decathlon", 72, 119.99, D + "gasgevulde-padelballen-pro-s-doos-met-24-kokers-met-elk-3-ballen/356348/m8961091"],
    ["padelreference", 9, 15.9, PR + "padelballen/p/3-kokers-head-pro-s-plus-ballen"],
    ["padelshop", 72, 129.95, PS + "padelballen-doos/products/head-padel-pro-s-24x3-pc", { from: 166.95, soldOut: true }],
  ] },
  { brand: "Head", model: "Pro+", offers: [
    ["decathlon", 3, 6.49, D + "gasgevulde-padelballen-pro-koker-van-3-ballen/354912/m8942797"],
    ["decathlon", 72, 119.99, D + "gasgevulde-padelballen-padel-pro-doos-met-24-kokers-met-elk-3-ballen/356305/m8961090"],
    ["padelreference", 3, 5.9, PR + "balles-de-padel/p/head-pro-plus-padelballen"],
    ["padelreference", 9, 15.9, PR + "padelballen/p/3-kokers-head-pro-plus-padelballen"],
    ["padelreference", 15, 28.9, PR + "padelballen/p/5-kokers-head-pro-plus-padelballen"],
    ["padelreference", 30, 57.9, PR + "padelballen/p/10-kokers-head-pro-plus-padelballen"],
    ["padelshop", 72, 124.95, PS + "head-padelballen/products/head-padel-pro-s-balls-doos-padel-ballen", { from: 166.8 }],
  ] },
  { brand: "Head", model: "Padel Team", offers: [
    ["padelreference", 3, 4.3, PR + "padel-balls/p/padelballen-head-padelteam"],
    ["padelreference", 9, 12.2, PR + "padelbollar/p/3-kokers-padelballen-head-padel-team"],
    ["padelreference", 15, 23.6, PR + "padelballen/p/5-kokers-met-padelballen-head-padel-team"],
    ["padelreference", 30, 43.9, PR + "padelballen/p/10-kokers-padelballen-head-padel-team"],
  ] },
  { brand: "Bullpadel", model: "Premium Pro", offers: [
    ["decathlon", 3, 5.49, D + "gasgevulde-padelballen-premium-pro-koker-met-3-ballen/X8819028/m8819028"],
    ["decathlon", 72, 109.99, D + "gasgevulde-padelballen-premium-pro-doos-met-24-kokers-met-elk-3-ballen/X8849916/m8849916"],
    ["padelshop", 3, 5.95, PS + "padelballen-1-blik/products/bullpadel-premium-pro-padel-balls-1-can", { from: 6.95 }],
    ["padelshop", 9, 15.95, PS + "padelballen-3x3/products/dunlop-premium-pro-3x3-pc", { from: 17.85 }],
    ["padelshop", 72, 119.95, PS + "padelballen-doos/products/bullpadel-premium-pro-24x3-st", { from: 142.95 }],
    ["padelreference", 3, 4.9, PR + "padelballen/p/bullpadel-premium-pro"],
    ["padelreference", 9, 14.5, PR + "padelbollar/p/3-kokers-bullpadel-premium-pro-ballen"],
  ] },
  { brand: "Bullpadel", model: "Next Pro", offers: [
    ["padelshop", 9, 18.95, PS + "padelballen-3x3/products/bullpadel-next-pro-3x3-pc", { from: 20.85 }],
    ["padelreference", 3, 5.2, PR + "padelballen/p/bullpadel-next-pro-padelballen"],
    ["padelreference", 9, 15.6, PR + "padelballen/p/3-kokers-bullpadel-next-pro-padelballen"],
    ["padelreference", 15, 28.4, PR + "padelballen/p/5-kokers-bullpadel-next-pro-padelballen"],
    ["padelreference", 30, 56.9, PR + "padel-balls/p/10-kokers-bullpadel-next-pro-padelballen"],
  ] },
  { brand: "Bullpadel", model: "Next", offers: [
    ["padelshop", 3, 5.5, PS + "padelballen-1-blik/products/bullpadel-next-padel-balls-1-can-1", { from: 5.95 }],
    ["padelshop", 9, 14.95, PS + "padelballen-3x3/products/bullpadel-next-padel-balls-3x3-pc", { from: 16.35 }],
  ] },
  { brand: "Wilson", model: "Premier Padel Speed", offers: [
    ["decathlon", 3, 6.49, D + "gasgevulde-padelballen-premier-padel-speed-koker-met-3-ballen/359246/m8919576"],
  ] },
  { brand: "Wilson", model: "Premier Padel", offers: [
    ["decathlon", 3, 6.49, D + "gasgevulde-padelballen-premier-padel-koker-met-3-ballen/365147/m8940946"],
    ["padelshop", 3, 7.95, PS + "wilson-padelballen", { from: 8.95 }],
    ["padelreference", 3, 6.4, PR + "padelballen/p/wilson-premier-padel-padel-ballen"],
    ["padelreference", 9, 19.0, PR + "palle-da-padel/p/3-kokers-wilson-premier-padel"],
    ["padelreference", 15, 34.5, PR + "padel-balls/p/5-kokers-wilson-premier-padel"],
    ["padelreference", 30, 68.9, PR + "padelballen/p/10-kokers-wilson-premier-padel"],
  ] },
  { brand: "Adidas", model: "Speed RX", offers: [
    ["decathlon", 3, 5.49, D + "gasgevulde-padelballen-speed-rx-koker-met-3-ballen/X8836439/m8836439"],
    ["padelshop", 3, 6.95, PS + "padelballen-1-blik/products/adidas-speed-rx-padel-balls-1-can", { from: 7.95 }],
    ["padelshop", 9, 18.95, PS + "padelballen-3x3/products/adidas-speed-rx-3x3-pc", { from: 20.85 }],
    ["padelshop", 72, 139.95, PS + "padelballen-doos/products/adidas-speed-rx-24x3-st", { from: 190.95, soldOut: true }],
  ] },
  { brand: "Babolat", model: "Ace", offers: [
    ["decathlon", 3, 5.49, D + "gasgevulde-padelballen-padel-ace-koker-van-3-ballen/365190/m8940947"],
    ["padelshop", 3, 6.95, PS + "padelballen-1-blik/products/babolat-ace-padel-balls-1-can", { from: 8.95 }],
    ["padelshop", 9, 15.95, PS + "padelballen-3x3/products/babolat-ace-padel-3x3-pc", { from: 17.85 }],
    ["padelshop", 72, 129.95, PS + "padelballen-doos/products/babolat-ace-padel-24x3-st", { from: 180 }],
    ["padelreference", 9, 17.7, PR + "padelballen/p/3-kokers-babolat-ace-padelballen"],
    ["padelreference", 15, 29.9, PR + "padelballen/p/5-kokers-babolat-ace-padelballen"],
  ] },
  { brand: "Babolat", model: "Court", offers: [
    ["padelshop", 3, 4.95, PS + "padelballen-1-blik/products/babolat-court-padel-balls", { from: 6.5 }],
    ["padelshop", 9, 14.95, PS + "padelballen-3x3/products/babolat-court-padel-3x3-pc", { from: 21.95 }],
    ["padelshop", 72, 109.95, PS + "padelballen-doos/products/babolat-court-padel-24x3-st", { from: 156, soldOut: true }],
  ] },
  { brand: "Kuikma", model: "PB Club", color: "#d6f53c", offers: [
    ["decathlon", 3, 4.49, D + "gasgevulde-padelballen-pb-club-koker-van-3-ballen/347487/m8806720"],
    ["decathlon", 72, 89.99, D + "gasgevulde-padelballen-pb-club-doos-met-18-kokers-met-elk-4-ballen/347532/m8806716"],
  ] },
  { brand: "Kuikma", model: "PB Speed", color: "#d6f53c", offers: [
    ["decathlon", 3, 4.99, D + "gasgevulde-padelballen-pb-speed-koker-van-3-ballen/345162/c165m8788980"],
    ["decathlon", 9, 13.99, D + "gasgevulde-padelballen-pb-speed-tripack/347273/m8804642"],
  ] },
  { brand: "Kuikma", model: "PB Control", color: "#d6f53c", offers: [
    ["decathlon", 3, 4.99, D + "gasgevulde-padelballen-pb-control-koker-van-3-ballen/342362/c165m8750703"],
    ["decathlon", 9, 13.99, D + "gasgevulde-padelballen-control-tripack/342411/c263m8750713"],
  ] },
  { brand: "Dunlop", model: "Pro", color: "#fff04a", offers: [
    ["padelshop", 3, 5.95, PS + "padelballen-1-blik/products/dunlop-pro-padel-balls-1-can", { from: 7.95 }],
    ["padelshop", 9, 15.95, PS + "padelballen-3x3/products/dunlop-pro-padel-balls-3x3-pc", { from: 17.85 }],
    ["padelshop", 72, 129.95, PS + "padelballen-doos/products/dunlop-pro-padel-24x3-st", { from: 190.95 }],
  ] },
  { brand: "Dunlop", model: "Fort", color: "#fff04a", offers: [
    ["padelshop", 3, 8.95, PS + "padelballen-1-blik/products/dunlop-fort-padel-balls-1-can", { from: 9.95 }],
    ["padelshop", 9, 19.95, PS + "padelballen-3x3/products/dunlop-fort-padel-balls-3x3-pc", { from: 22.35 }],
    ["padelshop", 72, 134.95, PS + "padelballen-doos/products/dunlop-fort-padel-24x3-st", { from: 215.95 }],
    ["padelreference", 3, 5.9, PR + "padelballen/p/dunlop-fort-padel"],
    ["padelreference", 9, 17.9, PR + "padelbollar/p/3-kokers-dunlop-fort-padelballen"],
  ] },
  { brand: "Black Crown", model: "Pro", color: "#f0ff5c", offers: [
    ["padelshop", 9, 15.95, PS + "padelballen-3x3/products/black-crown-pro-padel-ball-3x3-pc", { from: 17.85 }],
    ["padelshop", 72, 99.95, PS + "padelballen-doos/products/black-crown-pro-padel-ball-24x3-st", { from: 130 }],
  ] },
  { brand: "Black Crown", model: "One", color: "#f0ff5c", offers: [
    ["padelshop", 3, 5.45, PS + "padelballen-1-blik/products/black-crown-one-padel-balls-1-can"],
    ["padelshop", 9, 15.95, PS + "padelballen-3x3/products/black-crown-one-3x3-pc", { from: 17.85 }],
    ["padelshop", 72, 119.95, PS + "padelballen-doos/products/black-crown-one-padel-ball-24x3-st", { from: 130 }],
    ["padelreference", 3, 5.95, PR + "padelballen/p/buis-met-3-black-crown-one-ballen"],
  ] },
  { brand: "Dunlop", model: "Eco", color: "#fff04a", offers: [
    ["padelshop", 3, 9.95, PS + "padelballen-1-blik/products/dunlop-eco-padel-balls-1-can", { from: 11.95 }],
    ["padelshop", 9, 21.95, PS + "padelballen-3x3/products/dunlop-eco-padel-3x3-pc", { from: 23.85 }],
    ["padelshop", 72, 129.95, PS + "padelballen-doos/products/dunlop-eco-padel-24x3-st", { from: 215.95, soldOut: true }],
    ["padelreference", 9, 23.9, PR + "padelballe/p/3-kokers-dunlop-eco-padelballen"],
  ] },
  { brand: "Wilson", model: "X3", offers: [
    ["padelreference", 3, 6.3, PR + "padelballen/p/wilson-padelballen-x3"],
    ["padelreference", 9, 16.8, PR + "padelballen/p/3-kokers-wilson-x3-padelballen"],
    ["padelreference", 15, 28.4, PR + "padelballen/p/5-kokers-wilson-x3-padelballen"],
    ["padelreference", 30, 59.9, PR + "padelballen/p/10-kokers-wilson-x3-padelballen"],
  ] },
  { brand: "Siux", model: "Neo", color: "#f0ff5c", offers: [
    ["padelreference", 3, 5.6, PR + "padelballen/p/siux-neo-padelballen"],
    ["padelreference", 9, 15.4, PR + "padelballen/p/3-kokers-siux-neo-padelballen"],
    ["padelreference", 15, 26.5, PR + "padelballen/p/5-kokers-siux-neo-padelballen"],
  ] },
  { brand: "Tecnifibre", model: "X-One", color: "#e8f84a", offers: [
    ["padelreference", 3, 6.9, PR + "padelballen/p/tecnifibre-x-one"],
    ["padelreference", 15, 31.9, PR + "pelotas-de-padel/p/tecnifibre-x-one-x5"],
    ["padelreference", 30, 61.9, PR + "padelballen/p/tecnifibre-x-one-x10"],
  ] },
  { brand: "Pallap", model: "Competition 01", color: "#e4ff3a", offers: [
    ["padelreference", 3, 6.9, PR + "padelballen/p/pallap-competition-01"],
    ["padelreference", 9, 20.9, PR + "padelballen/p/3-bussen-pallap-competition-01-padelballen"],
    ["padelreference", 15, 33.9, PR + "padelballen/p/5-bussen-pallap-competition-01-padelballen"],
  ] },
  { brand: "Joma", model: "Tournament", color: "#fae84a", offers: [
    ["padelreference", 3, 6.5, PR + "padelballen/p/joma-tournament-padelballen"],
  ] },
];
