import type { Request, Response } from "express";
import { currencyForCity, type Hotel, type Supplier } from "./types";

// Reproducible synthetic nightly rates: each supplier quotes two hotels per city.
const rates = new Map<string, Record<Supplier, [number, number]>>([
  ["new delhi", { A: [7800, 11200], B: [10500, 9200] }],
  ["mumbai", { A: [12500, 10800], B: [10200, 13200] }],
  ["bengaluru", { A: [8200, 12000], B: [10800, 9500] }],
  ["jaipur", { A: [6200, 8700], B: [8300, 7000] }],
  ["singapore", { A: [120, 155], B: [135, 110] }],
  ["dubai", { A: [125, 170], B: [160, 140] }],
  ["bangkok", { A: [110, 95], B: [120, 85] }],
  ["london", { A: [180, 195], B: [165, 155] }],
  ["paris", { A: [150, 185], B: [170, 165] }],
]);

export function supplierEndpoint(supplier: Supplier) {
  return (req: Request, res: Response) => {
    const city = String(req.query.city ?? "Demo");
    const key = city.trim().toLowerCase();
    const quotes = rates.get(key === "delhi" ? "new delhi" : key) ?? rates.get("singapore")!;
    const currency = currencyForCity(city);
    const behavior = req.query.behavior ?? "normal";
    const attempt = Number(req.query.attempt ?? 1);
    const timer = setTimeout(() => {
      if (behavior === "timeout") {
        res.status(504).json({ error: "Simulated supplier timeout" });
        return;
      }
      if (behavior === "malformed") {
        res.json({ unexpected: true });
        return;
      }
      if (behavior === "error" || (behavior === "flaky" && attempt < 3)) {
        res.status(503).json({ error: "Simulated supplier failure" });
        return;
      }
      if (behavior === "empty") {
        res.json([]);
        return;
      }
      const prices = behavior === "cheap" ? (currency === "INR" ? [5000, 6000] : [90, 100])
        : behavior === "tie" ? (currency === "INR" ? [9000, 12000] : [110, 150])
        : quotes[supplier];
      const hotels: Hotel[] = [
        { hotelId: "1", name: `${city} Grand`, price: prices[0], currency },
        { hotelId: "2", name: `${city} Garden Hotel`, price: prices[1], currency },
      ];
      res.json(hotels);
    }, behavior === "timeout" ? 30000 : behavior === "slow" ? 8000 : supplier === "A" ? 150 : 300);
    res.once("close", () => clearTimeout(timer));
  };
}
