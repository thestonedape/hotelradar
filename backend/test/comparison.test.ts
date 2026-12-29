import assert from "node:assert/strict";
import { test } from "node:test";
import { compareRates } from "../src/comparison";
import type { Hotel } from "../src/types";

const hotel = (price: number): Hotel => ({ hotelId: "1", name: "Grand Hotel", price, currency: "USD" });

const cases = [
  { name: "A cheaper", a: [hotel(80)], b: [hotel(100)], supplier: "A" },
  { name: "B cheaper", a: [hotel(100)], b: [hotel(80)], supplier: "B" },
  { name: "tie prefers A", a: [hotel(80)], b: [hotel(80)], supplier: "A" },
  { name: "A fails", a: null, b: [hotel(80)], supplier: "B" },
  { name: "B fails", a: [hotel(80)], b: null, supplier: "A" },
  { name: "A empty", a: [], b: [hotel(80)], supplier: "B" },
  { name: "B empty", a: [hotel(80)], b: [], supplier: "A" },
] as const;

for (const { name, a, b, supplier } of cases) {
  test(name, () => {
    const result = compareRates(a && [...a], b && [...b]);
    assert.ok("rate" in result);
    assert.equal(result.rate.supplier, supplier);
  });
}

test("finds the cheapest hotel in the entire list", () => {
  assert.deepEqual(compareRates([hotel(100), hotel(80)], [hotel(90)]), { rate: { ...hotel(80), supplier: "A" } });
});
test("both fail", () => {
  const result = compareRates(null, null);
  assert.ok("error" in result);
  assert.equal(result.code, "SUPPLIERS_UNAVAILABLE");
});
test("both empty", () => assert.deepEqual(compareRates([], []), { code: "NO_HOTELS", error: "No hotels found" }));
test("failed + empty is an incomplete search", () => {
  const result = compareRates(null, []);
  assert.ok("error" in result);
  assert.equal(result.code, "SUPPLIERS_UNAVAILABLE");
});
