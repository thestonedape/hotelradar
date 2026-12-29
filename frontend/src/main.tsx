import { useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

type Rate = { hotelId: string; name: string; price: number; currency: "INR" | "USD"; supplier: "A" | "B" };

const destinations = {
  India: ["New Delhi", "Mumbai", "Bengaluru", "Jaipur"],
  International: ["Singapore", "Dubai", "Bangkok", "London", "Paris"],
};

function dateValue(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function nextDay(value: string) {
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() + 1);
  return dateValue(date);
}

function App() {
  const today = dateValue();
  const [city, setCity] = useState("");
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(() => nextDay(today));
  const [rate, setRate] = useState<Rate | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);

  function clearResult() {
    setRate(null);
    setMessage("");
  }

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    clearResult();
    if (!city || !checkIn || !checkOut || checkIn >= checkOut) {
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
        body: JSON.stringify({ city, checkIn, checkOut }),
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
    <>
      <header className="site-header">
        <div className="header-inner">
          <span className="brand">Hotel<span>Radar</span></span>
        </div>
      </header>
      <main>
        <h1>Find a hotel</h1>
        <p className="intro">Compare nightly hotel rates from two suppliers.</p>
        <form onSubmit={search}>
          <label>Destination
            <select required value={city} onChange={e => { setCity(e.target.value); clearResult(); }} disabled={loading}>
              <option value="" disabled>Choose a city</option>
              {Object.entries(destinations).map(([region, cities]) =>
                <optgroup key={region} label={region}>
                  {cities.map(city => <option key={city}>{city}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <label>Check-in
            <input required type="date" min={today} value={checkIn} disabled={loading}
              onChange={e => {
                const value = e.target.value;
                setCheckIn(value);
                if (value && checkOut <= value) setCheckOut(nextDay(value));
                clearResult();
              }} />
          </label>
          <label>Check-out
            <input required type="date" value={checkOut} min={checkIn ? nextDay(checkIn) : today}
              onChange={e => { setCheckOut(e.target.value); clearResult(); }} disabled={loading} />
          </label>
          {loading
            ? <button key="cancel" type="button" className="cancel" onClick={e => { e.preventDefault(); request.current?.abort(); }}>Cancel search</button>
            : <button key="search" type="submit">Search hotels</button>}
        </form>
        <section aria-live="polite" className="results">
          {loading && <p className="status"><span className="spinner" aria-hidden="true" /> Comparing hotel rates…</p>}
          {message && <p className={message === "Search cancelled." ? "status" : "status error"}>{message}</p>}
          {rate && <>
            <div className="result-heading">
              <h2>Lowest available rate</h2>
              <span>{city}</span>
            </div>
            <article className="result">
              <div className="hotel">
                <h3>{rate.name}</h3>
                <p>Supplier {rate.supplier}</p>
              </div>
              <div className="price">
                <strong>{new Intl.NumberFormat(rate.currency === "INR" ? "en-IN" : "en-US", {
                  style: "currency", currency: rate.currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
                }).format(rate.price)}</strong>
                <span>per night · {rate.currency}</span>
              </div>
            </article>
          </>}
        </section>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
