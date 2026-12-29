import type { Hotel, Rate, Supplier } from "./types";

export type Comparison =
  | { rate: Rate }
  | { error: string; code: "NO_HOTELS" | "SUPPLIERS_UNAVAILABLE" };

// null means the supplier failed; [] means it answered successfully, with no hotels.
export function compareRates(a: Hotel[] | null, b: Hotel[] | null): Comparison {
  let best: Rate | undefined;
  const sources: [Supplier, Hotel[] | null][] = [["A", a], ["B", b]];
  for (const [supplier, hotels] of sources) {
    for (const hotel of hotels ?? []) {
      if (!best || hotel.price < best.price) best = { ...hotel, supplier };
    }
  }
  if (best) return { rate: best };
  return a === null || b === null
    ? { error: "No available rates; a supplier could not be reached.", code: "SUPPLIERS_UNAVAILABLE" }
    : { error: "No hotels found", code: "NO_HOTELS" };
}
