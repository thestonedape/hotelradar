import { dateValue, destinations, nextDay, type SearchInput } from "./search";

type Props = {
  value: SearchInput;
  onChange: (input: SearchInput) => void;
  loading?: boolean;
  onCancel?: () => void;
};

export function SearchForm({ value, onChange, loading, onCancel }: Props) {
  const { city, checkIn, checkOut } = value;
  const today = dateValue();

  return (
    <form id="hotel-search" className="search-form" action="/results" method="get">
      <label>Destination
        <select name="city" required value={city} disabled={loading}
          onChange={e => onChange({ ...value, city: e.target.value })}>
          <option value="" disabled>Choose a city</option>
          {Object.entries(destinations).map(([region, cities]) =>
            <optgroup key={region} label={region}>
              {cities.map(city => <option key={city}>{city}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      <label>Check-in
        <input name="checkIn" type="date" required min={today} value={checkIn} disabled={loading}
          onChange={e => {
            const date = e.target.value;
            onChange({ ...value, checkIn: date, checkOut: date && checkOut <= date ? nextDay(date) : checkOut });
          }} />
      </label>
      <label>Check-out
        <input name="checkOut" type="date" required value={checkOut} disabled={loading}
          min={checkIn ? nextDay(checkIn) : today}
          onChange={e => onChange({ ...value, checkOut: e.target.value })} />
      </label>
      {loading
        ? <button key="cancel" type="button" className="primary-button cancel" onClick={onCancel}>Cancel search</button>
        : <button key="search" type="submit" className="primary-button">Search hotels</button>}
    </form>
  );
}
