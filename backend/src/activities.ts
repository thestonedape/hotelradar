import { Context } from "@temporalio/activity";
import { currencyForCity, type Hotel, type SearchInput, type Supplier } from "./types";

export async function fetchHotels(supplier: Supplier, input: SearchInput): Promise<Hotel[]> {
  const context = Context.current();
  const base = process.env.SUPPLIER_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3001}`;
  const url = new URL(`/supplier${supplier}/hotels`, base);
  url.search = new URLSearchParams({
    city: input.city,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    behavior: (supplier === "A" ? input.scenarioA : input.scenarioB) ?? "normal",
    attempt: String(context.info.attempt),
  }).toString();

  // Temporal delivers activity cancellation through heartbeats.
  context.heartbeat();
  const timer = setInterval(() => context.heartbeat(), 250);
  try {
    const response = await fetch(url, { signal: context.cancellationSignal });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Supplier ${supplier}: HTTP ${response.status}`);
    }
    const hotels: unknown = await response.json();
    if (!Array.isArray(hotels) || hotels.some(hotel =>
      !hotel || typeof hotel.hotelId !== "string" || typeof hotel.name !== "string"
      || !Number.isFinite(hotel.price) || hotel.price < 0 || hotel.currency !== currencyForCity(input.city))) {
      throw new Error(`Supplier ${supplier}: invalid hotel response`);
    }
    return hotels;
  } finally {
    clearInterval(timer);
  }
}
