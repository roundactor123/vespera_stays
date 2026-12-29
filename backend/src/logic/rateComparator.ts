import type { HotelRate, ComparisonResult, Supplier } from '../types/hotel';
export function compareRates(a: HotelRate[], b: HotelRate[]): ComparisonResult {
  const tag = (list: HotelRate[], supplier: Supplier) =>
    list.filter(h => Number.isFinite(h.price) && h.price > 0).map(h => ({ ...h, supplier }));
  // price, then Supplier A before B, then hotelId (plain comparison, locale independent)
  const [best] = [...tag(a, 'Supplier A'), ...tag(b, 'Supplier B')].sort((x, y) =>
    x.price - y.price || (x.supplier < y.supplier ? -1 : x.supplier > y.supplier ? 1 : x.hotelId < y.hotelId ? -1 : x.hotelId > y.hotelId ? 1 : 0));
  return best ? { status: 'FOUND', hotel: best } : { status: 'NOT_FOUND', message: 'No hotels found' };
}
