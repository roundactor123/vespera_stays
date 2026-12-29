import { useState, FormEvent } from 'react';
import type { SearchInput, Scenario } from '../types/hotel';
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA'); // local YYYY-MM-DD
};
export function SearchForm({ busy, onSearch }: { busy: boolean; onSearch: (i: SearchInput) => void }) {
  const [f, setF] = useState<SearchInput>({ city: '', checkIn: day(1), checkOut: day(3), scenario: 'normal' });
  const [error, setError] = useState('');
  const set = (patch: Partial<SearchInput>) => setF(prev => ({ ...prev, ...patch }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const msg = !f.city.trim() ? 'Enter a city.' : !f.checkIn || f.checkOut <= f.checkIn ? 'Check-out must be after check-in.' : '';
    setError(msg);
    if (!msg) onSearch(f);
  };
  return (
    <form className="search" onSubmit={submit} noValidate>
      <div className="fields">
        <label>City<input value={f.city} onChange={e => set({ city: e.target.value })} placeholder="Where to?" /></label>
        <label>Check-in<input type="date" value={f.checkIn} onChange={e => set({ checkIn: e.target.value })} /></label>
        <label>Check-out<input type="date" value={f.checkOut} onChange={e => set({ checkOut: e.target.value })} /></label>
        <button className="cta" disabled={busy}>Compare rates</button>
      </div>
      {error && <p role="alert" className="invalid">{error}</p>}
      <div className="pills">{['Goa', 'Jaipur', 'Paris', 'Tokyo', 'Zurich'].map(c =>
        <button type="button" key={c} onClick={() => set({ city: c })}>{c}</button>)}</div>
      <details><summary>Test supplier scenarios</summary>
        <select aria-label="Scenario" value={f.scenario} onChange={e => set({ scenario: e.target.value as Scenario })}>
          <option value="normal">Normal</option><option value="slow">Supplier A slower than 5s</option>
          <option value="flaky">Supplier A fails twice</option><option value="empty">Empty results</option><option value="fail">Both fail</option>
        </select>
      </details>
    </form>
  );
}
