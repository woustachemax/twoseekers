export const CURRENCIES = ["USD", "INR", "GBP", "EUR", "SGD", "CHF", "DKK", "CAD", "AUD", "HKD", "AED"] as const;

export type CurrencyCode = (typeof CURRENCIES)[number];

export const COUNTRIES = [
  { id: "in", label: "India", currency: "INR" },
  { id: "us", label: "United States", currency: "USD" },
  { id: "gb", label: "United Kingdom", currency: "GBP" },
  { id: "de", label: "Germany", currency: "EUR" },
  { id: "nl", label: "Netherlands", currency: "EUR" },
  { id: "sg", label: "Singapore", currency: "SGD" },
  { id: "ch", label: "Switzerland", currency: "CHF" },
  { id: "dk", label: "Denmark", currency: "DKK" },
  { id: "fi", label: "Finland", currency: "EUR" },
  { id: "ca", label: "Canada", currency: "CAD" },
  { id: "au", label: "Australia", currency: "AUD" },
  { id: "hk", label: "Hong Kong", currency: "HKD" },
  { id: "ae", label: "UAE", currency: "AED" },
  { id: "other", label: "Other", currency: "USD" },
] as const satisfies readonly { id: string; label: string; currency: CurrencyCode }[];

export type CountryId = (typeof COUNTRIES)[number]["id"];

export function countryById(id: CountryId) {
  return COUNTRIES.find((c) => c.id === id)!;
}
