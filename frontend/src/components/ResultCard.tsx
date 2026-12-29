import type { ComparisonResult, SearchInput } from '../types/hotel';
import { photoFor } from '../data/hotelVisuals';
import { Photo } from './Photo';
export function ResultCard({ result, input }: { result: ComparisonResult; input: SearchInput }) {
  if (result.status === 'NOT_FOUND')
    return <section className="card note"><h2>No hotels found</h2><p>Try another city or different dates.</p></section>;
  const { hotel } = result;
  const nights = Math.round((Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86400000);
  const inr = (n: number) => n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  return (
    <article className="card result">
      <div className="frame"><Photo key={hotel.hotelId} src={photoFor(hotel.hotelId)} alt={hotel.name} /><span className="badge">Best rate found</span></div>
      <div className="info">
        <h2>{hotel.name}</h2>
        <code>{hotel.supplier}</code>
        <p className="price">{inr(hotel.price)} <small>per night</small></p>
        <p>{inr(hotel.price * nights)} for {nights} {nights === 1 ? 'night' : 'nights'}</p>
      </div>
    </article>
  );
}
