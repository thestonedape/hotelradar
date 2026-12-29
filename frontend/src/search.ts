export type SearchInput = { city: string; checkIn: string; checkOut: string };
export type Rate = { hotelId: string; name: string; price: number; currency: "INR" | "USD"; supplier: "A" | "B" };

export const destinations = {
  India: ["New Delhi", "Mumbai", "Bengaluru", "Jaipur"],
  International: ["Singapore", "Dubai", "Bangkok", "London", "Paris"],
};

export function dateValue(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function nextDay(value: string) {
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() + 1);
  return dateValue(date);
}

export function defaultSearch(): SearchInput {
  const today = dateValue();
  return { city: "", checkIn: today, checkOut: nextDay(today) };
}

export function readSearch(): SearchInput | null {
  const params = new URLSearchParams(window.location.search);
  const city = params.get("city") ?? "";
  const checkIn = params.get("checkIn") ?? "";
  const checkOut = params.get("checkOut") ?? "";
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  return Object.values(destinations).flat().includes(city) && validDate(checkIn)
    && validDate(checkOut) && checkIn >= dateValue() && checkIn < checkOut
    ? { city, checkIn, checkOut } : null;
}

export function formatPrice(price: number, currency: Rate["currency"]) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(price);
}

export function stayNights(input: SearchInput) {
  return (Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86400000;
}

export function formatStay(input: SearchInput) {
  const date = (value: string) => new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(value));
  return date(input.checkIn) + " – " + date(input.checkOut);
}
