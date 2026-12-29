export type Supplier = "A" | "B";
export type Currency = "INR" | "USD";

export function currencyForCity(city: string): Currency {
  return ["new delhi", "delhi", "mumbai", "bengaluru", "jaipur"].includes(city.trim().toLowerCase()) ? "INR" : "USD";
}
export const behaviors = ["normal", "cheap", "tie", "error", "empty", "slow", "timeout", "flaky", "malformed"] as const;
export type Behavior = typeof behaviors[number];

export interface SearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
  scenarioA?: Behavior;
  scenarioB?: Behavior;
}

export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
  currency: Currency;
}

export interface Rate extends Hotel {
  supplier: Supplier;
}
