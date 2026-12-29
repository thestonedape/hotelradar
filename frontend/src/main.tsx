import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { SearchForm } from "./SearchForm";
import { defaultSearch, readSearch, formatPrice, formatStay, stayNights, type Rate } from "./search";
import "./styles.css";

const popular = [
  { city: "New Delhi", country: "India", image: "delhi.webp" },
  { city: "Mumbai", country: "India", image: "mumbai.webp" },
  { city: "Singapore", country: "Singapore", image: "singapore.webp" },
  { city: "Dubai", country: "United Arab Emirates", image: "dubai.webp" },
];

function Header() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="/" aria-label="HotelRadar home">Hotel<span>Radar</span></a>
        <nav aria-label="Main navigation">
          <a href="/#hotel-search">Find hotels</a>
          <a href="/#destinations">Destinations</a>
        </nav>
      </div>
    </header>
  );
}

function Home() {
  const [input, setInput] = useState(defaultSearch);

  function chooseCity(city: string) {
    setInput(previous => ({ ...previous, city }));
    document.getElementById("hotel-search")?.scrollIntoView({ block: "center" });
    document.querySelector<HTMLSelectElement>("select[name=city]")?.focus({ preventScroll: true });
  }

  return (
    <main className="home page">
      <section className="hero">
        <div className="hero-copy">
          <h1>Find a hotel at the right price.</h1>
          <p>Compare nightly rates from two suppliers in one search.</p>
        </div>
        <img src="/images/hero.webp" alt="Sunlit hotel courtyard and swimming pool" fetchPriority="high" />
      </section>
      <div className="home-search"><SearchForm value={input} onChange={setInput} /></div>
      <section id="destinations" className="destinations">
        <h2>Popular destinations</h2>
        <div className="destination-grid">
          {popular.map(({ city, country, image }) => (
            <button key={city} type="button" className="destination-card" onClick={() => chooseCity(city)}>
              <img src={`/images/${image}`} alt="" loading="lazy" />
              <span className="destination-copy"><strong>{city}</strong><span>{country}</span></span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}

function LoadingResult({ onCancel }: { onCancel: () => void }) {
  return (
    <>
      <div className="loading-status">
        <p>Comparing hotel rates…</p>
        <button type="button" className="mobile-cancel" onClick={onCancel}>Cancel search</button>
      </div>
      <div className="result-card skeleton-card" aria-hidden="true">
        <div className="skeleton-image" />
        <div className="result-details">
          <div className="skeleton-hotel"><span /><span /><span /><span /></div>
          <div className="skeleton-price"><span /><span /></div>
        </div>
      </div>
    </>
  );
}

function Results() {
  const [query] = useState(readSearch);
  const [input, setInput] = useState(() => query ?? defaultSearch());
  const [rate, setRate] = useState<Rate | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(Boolean(query));
  const [editing, setEditing] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!query) return;
    document.title = `Hotels in ${query.city} | HotelRadar`;
    const controller = new AbortController();
    request.current = controller;
    let active = true;

    async function search() {
      try {
        const response = await fetch("/api/search-hotels", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(query),
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data) throw new Error(data?.error ?? "Search service unavailable. Please try again.");
        if (active) setRate(data);
      } catch (error) {
        if (active) setMessage(controller.signal.aborted ? "Search cancelled."
          : error instanceof Error ? error.message : "Search failed.");
      } finally {
        if (active) { request.current = null; setLoading(false); }
      }
    }

    void search();
    return () => { active = false; controller.abort(); };
  }, [query]);

  const nights = query ? stayNights(query) : 0;
  return (
    <main className="results-page page">
      <a className="back-link" href="/">← New search</a>
      <h1>{query ? `Hotels in ${query.city}` : "Search hotels"}</h1>
      {query && <p className="stay-summary">{formatStay(query)} · {nights} {nights === 1 ? "night" : "nights"}</p>}
      {query && !loading && (
        <button type="button" className="edit-search" aria-expanded={editing} aria-controls="result-search"
          onClick={() => setEditing(!editing)}>{editing ? "Hide search" : "Edit search"}</button>
      )}
      <div id="result-search" className={editing || !query ? "result-search expanded" : "result-search"}>
        <SearchForm value={input} onChange={setInput} loading={loading} onCancel={() => request.current?.abort()} />
      </div>
      <section className="results" aria-live="polite">
        {loading && <LoadingResult onCancel={() => request.current?.abort()} />}
        {!query && <p className="status">Choose a destination and valid travel dates to search.</p>}
        {message && <p className={message === "Search cancelled." ? "status" : "status error"}>{message}</p>}
        {rate && query && (
          <article className="result-card">
            <img src={rate.hotelId === "2" ? "/images/garden.webp" : "/images/grand.webp"} alt="Representative hotel room" />
            <div className="result-details">
              <div className="hotel">
                <p className="rate-label">Lowest available rate</p>
                <h2>{rate.name}</h2>
                <p>{query.city}</p>
                <p className="supplier">Supplier {rate.supplier}</p>
              </div>
              <div className="price">
                <strong>{formatPrice(rate.price, rate.currency)}</strong>
                <span>per night · {rate.currency}</span>
                {nights > 1 && <p className="room-total">{formatPrice(rate.price * nights, rate.currency)} for {nights} nights</p>}
              </div>
            </div>
          </article>
        )}
      </section>
    </main>
  );
}

function App() {
  return <><Header />{window.location.pathname.replace(/\/$/, "") === "/results" ? <Results /> : <Home />}</>;
}

createRoot(document.getElementById("root")!).render(<App />);
