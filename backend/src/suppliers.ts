import type { Request, Response } from "express";
import type { Hotel, Supplier } from "./types";

// Reproducible synthetic nightly rates: each supplier quotes two hotels per city.
const rates = new Map<string, Record<Supplier, [number, number]>>([
  ["new delhi", { A: [95, 135], B: [125, 110] }],
  ["mumbai", { A: [150, 130], B: [125, 160] }],
  ["bengaluru", { A: [100, 145], B: [130, 115] }],
  ["jaipur", { A: [75, 105], B: [100, 85] }],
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
      const prices = behavior === "cheap" ? [90, 100]
        : behavior === "tie" ? [110, 150]
        : quotes[supplier];
      const hotels: Hotel[] = [
        { hotelId: "1", name: `${city} Grand`, price: prices[0] },
        { hotelId: "2", name: `${city} Garden Hotel`, price: prices[1] },
      ];
      res.json(hotels);
    }, behavior === "timeout" ? 30000 : behavior === "slow" ? 8000 : supplier === "A" ? 150 : 300);
    res.once("close", () => clearTimeout(timer));
  };
}
