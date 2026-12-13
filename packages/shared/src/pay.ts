import { COUNTRIES, countryById, type CountryId, type CurrencyCode } from "./countries";

export type PayBand = {
  id: string;
  country: CountryId;
  currency: CurrencyCode;
  min: number;
  max: number | null;
  label: string;
  sublabel?: string;
};

export const USD_RATES_AS_OF = "2026-12-13";

export const USD_PER_UNIT: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 0.0115,
  GBP: 1.3,
  EUR: 1.12,
  SGD: 0.76,
  CHF: 1.2,
  DKK: 0.15,
  CAD: 0.72,
  AUD: 0.65,
  HKD: 0.128,
  AED: 0.2723,
};

const K = 1_000;
const M = 1_000_000;
const LAKH = 100_000;

const EDGES: Record<CountryId, number[]> = {
  in: [5, 10, 20, 35, 50, 75, 100].map((n) => n * LAKH),
  us: [80 * K, 120 * K, 160 * K, 200 * K, 250 * K, 350 * K],
  gb: [35 * K, 50 * K, 70 * K, 90 * K, 120 * K, 160 * K],
  de: [45 * K, 60 * K, 75 * K, 90 * K, 110 * K, 140 * K],
  nl: [40 * K, 55 * K, 70 * K, 85 * K, 105 * K, 130 * K],
  sg: [60 * K, 90 * K, 120 * K, 160 * K, 220 * K, 300 * K],
  ch: [80 * K, 100 * K, 120 * K, 145 * K, 175 * K, 220 * K],
  dk: [450 * K, 550 * K, 650 * K, 800 * K, 1 * M, 1.3 * M],
  fi: [35 * K, 45 * K, 55 * K, 70 * K, 85 * K, 110 * K],
  ca: [60 * K, 85 * K, 110 * K, 140 * K, 180 * K, 230 * K],
  au: [80 * K, 110 * K, 140 * K, 170 * K, 210 * K, 260 * K],
  hk: [300 * K, 450 * K, 650 * K, 900 * K, 1.2 * M, 1.6 * M],
  ae: [120 * K, 200 * K, 300 * K, 420 * K, 560 * K, 750 * K],
  other: [30 * K, 60 * K, 90 * K, 130 * K, 180 * K],
};

const compactFormatters = new Map<CurrencyCode, Intl.NumberFormat>();

function compact(currency: CurrencyCode, n: number) {
  let f = compactFormatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat("en", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 });
    compactFormatters.set(currency, f);
  }
  return f.format(n);
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function label(currency: CurrencyCode, min: number, max: number | null) {
  if (currency === "INR") {
    const l = (n: number) => `${n / LAKH}`;
    if (min === 0 && max !== null) return `Under ₹${l(max)} LPA`;
    if (max === null) return `₹${l(min)}+ LPA`;
    return `₹${l(min)}–${l(max)} LPA`;
  }
  if (min === 0 && max !== null) return `Under ${compact(currency, max)}`;
  if (max === null) return `${compact(currency, min)}+`;
  return `${compact(currency, min)}–${compact(currency, max)}`;
}

function sublabel(currency: CurrencyCode, min: number, max: number | null) {
  if (currency !== "INR") return undefined;
  if (min === 0 && max !== null) return `Under ${rupees.format(max)}`;
  if (max === null) return `${rupees.format(min)}+`;
  return `${rupees.format(min)} – ${rupees.format(max)}`;
}

function build(country: CountryId): PayBand[] {
  const { currency } = countryById(country);
  const edges = [0, ...EDGES[country]];
  return edges.map((min, i) => {
    const max = edges[i + 1] ?? null;
    return {
      id: `${country}_${min}_${max ?? "plus"}`,
      country,
      currency,
      min,
      max,
      label: label(currency, min, max),
      sublabel: sublabel(currency, min, max),
    };
  });
}

export const PAY_BANDS = Object.fromEntries(COUNTRIES.map((c) => [c.id, build(c.id)])) as Record<CountryId, PayBand[]>;

export function bandsFor(country: CountryId) {
  return PAY_BANDS[country];
}

export function findBand(country: CountryId, id: string) {
  return PAY_BANDS[country].find((b) => b.id === id);
}

export function toUsd(amount: number, currency: CurrencyCode) {
  return Math.round(amount * USD_PER_UNIT[currency]);
}

export function bandToUsd(band: PayBand) {
  return {
    min: toUsd(band.min, band.currency),
    max: band.max === null ? null : toUsd(band.max, band.currency),
  };
}
