export const toDateOnly = (iso: string) => iso.split("T")[0];

export const formatTripDate = (iso: string) => {
  const date = new Date(iso);
  return date.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export type DateFormat = "DD/MM/YYYY" | "MM/DD/YYYY";

export const formatShortDate = (iso: string, dateFormat: DateFormat) => {
  const [year, month, day] = iso.split("T")[0].split("-");
  return dateFormat === "MM/DD/YYYY"
    ? `${month}/${day}/${year}`
    : `${day}/${month}/${year}`;
};

export type ClockFormat = "12hr" | "24hr";

export const formatClockTime = (
  hour: number,
  minute: number,
  clockFormat: ClockFormat,
) => {
  const mins = String(minute).padStart(2, "0");
  if (clockFormat === "24hr") {
    return `${String(hour).padStart(2, "0")}:${mins}`;
  }
  const period = hour >= 12 ? "pm" : "am";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${mins} ${period}`;
};

export type TempUnit = "C" | "F";

export const convertTemp = (celsius: number, tempUnit: TempUnit) => {
  const value = tempUnit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  return Math.round(value);
};

export const convertWindSpeed = (mps: number, tempUnit: TempUnit) => {
  const value = tempUnit === "F" ? mps * 2.23694 : mps;
  return Math.round(value);
};

// Symbols for the currencies Queued uses. Set explicitly because React Native's
// Intl ignores currencyDisplay "narrowSymbol" and shows "US$" on non-US phones.
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  HKD: "HK$",
  EUR: "€",
  JPY: "¥",
  CNY: "¥",
  SGD: "S$",
};

// Formats a price in its currency, e.g. formatPrice(8.5, "EUR") -> "€8.50",
// formatPrice(800, "JPY") -> "¥800", formatPrice(45, "HKD") -> "HK$45.00".
// Without a currency, shows the bare number.
export const formatPrice = (price: number, currency: string | null) => {
  if (!currency) return price.toFixed(2);
  const symbol = CURRENCY_SYMBOLS[currency];
  try {
    if (!symbol) {
      // A currency we haven't listed: let Intl choose the symbol
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(price);
    }
    // Intl still decides the decimals (none for yen) and thousands separators
    const decimals =
      new Intl.NumberFormat(undefined, { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
    const amount = new Intl.NumberFormat(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(price);
    return `${symbol}${amount}`;
  } catch {
    return `${currency} ${price.toFixed(2)}`; // unknown currency code
  }
};
