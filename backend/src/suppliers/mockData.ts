import type { HotelRate } from '../types/hotel';
// name, Supplier A price, Supplier B price (INR per night)
const cities: Record<string, [string, number, number][]> = {
  goa: [['Alila Diwa Goa', 14500, 13800], ['Ahilya by the Sea', 19800, 20500]],
  jaipur: [['Rambagh Palace', 42000, 44500], ['Samode Haveli', 16800, 15900]],
  paris: [['Hotel Lutetia', 98000, 95500], ['Le Pavillon de la Reine', 52000, 54000]],
  tokyo: [['Aman Tokyo', 165000, 172000], ['Trunk Hotel', 48000, 46500]],
  zurich: [['Baur au Lac', 82000, 82000], ['Widder Hotel', 88000, 86000]],
  mumbai: [['The Taj Mahal Palace', 28500, 29900]],
};
export function hotelsFor(city: string, supplier: 'A' | 'B'): HotelRate[] {
  const key = city.trim().toLowerCase();
  const slug = key.replace(/\s+/g, '-');
  const list = cities[key] ?? [[`The ${city.trim()} House`, 9800, 10200], [`${city.trim()} Courtyard`, 12400, 11900]];
  return list.map(([name, a, b], i) => ({ hotelId: `${slug}-${i + 1}`, name, price: supplier === 'A' ? a : b }));
}
