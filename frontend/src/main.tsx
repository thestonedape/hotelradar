import { useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type Rate = { hotelId: string; name: string; price: number; supplier: "A" | "B" };

function App() {
  const [city, setCity] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [rate, setRate] = useState<Rate | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    setRate(null);
    setMessage("");
    if (!city.trim() || !checkIn || !checkOut || checkIn >= checkOut) {
      setMessage("Select a destination and a check-out date after check-in.");
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const response = await fetch("/api/search-hotels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city: city.trim(), checkIn, checkOut }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error ?? "Search service unavailable. Please try again.");
      setRate(data);
    } catch (error) {
      setMessage(controller.signal.aborted ? "Search cancelled."
        : error instanceof Error ? error.message : "Search failed.");
    } finally {
      request.current = null;
      setLoading(false);
    }
  }

  return (
    <main>
      <header className="brand">Hotel<span>Radar</span></header>
      <section className="intro">
        <h1>Find your best stay.</h1>
        <p>Compare hotel rates from two suppliers in one search.</p>
      </section>
      <form onSubmit={search}>
        <label>Destination
          <select required value={city} onChange={e => setCity(e.target.value)} disabled={loading}>
            <option value="" disabled>Select a destination</option>
            <optgroup label="India">
              {["New Delhi", "Mumbai", "Bengaluru", "Jaipur"].map(city => <option key={city}>{city}</option>)}
            </optgroup>
            <optgroup label="International">
              {["Singapore", "Dubai", "Bangkok", "London", "Paris"].map(city => <option key={city}>{city}</option>)}
            </optgroup>
          </select>
        </label>
        <div className="dates">
          <label>Check-in<input required type="date" value={checkIn}
            onChange={e => setCheckIn(e.target.value)} disabled={loading} /></label>
          <label>Check-out<input required type="date" value={checkOut} min={checkIn || undefined}
            onChange={e => setCheckOut(e.target.value)} disabled={loading} /></label>
        </div>
        <div className="actions">
          <button disabled={loading}>{loading ? "Comparing rates…" : "Search hotels"}</button>
          {loading && <button type="button" className="cancel" onClick={() => request.current?.abort()}>Cancel</button>}
        </div>
      </form>
      <section aria-live="polite" aria-busy={loading} className="results">
        {loading && <p className="status">Contacting both suppliers…</p>}
        {message && <p className="status" role="status">{message}</p>}
        {rate && <article className="result">
          <div><small>Best available rate</small><h2>{rate.name}</h2><p>Supplier {rate.supplier}</p></div>
          <div className="price"><strong>{new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(rate.price)}</strong><span>per night</span></div>
        </article>}
      </section>
      <footer>Mock supplier rates · USD per night</footer>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
