import { compareRates } from '../../src/logic/rateComparator';
const h = (hotelId: string, price: number) => ({ hotelId, name: hotelId, price });
const pick = (a: ReturnType<typeof h>[], b: ReturnType<typeof h>[]) => {
  const r = compareRates(a, b);
  return r.status === 'FOUND' ? `${r.hotel.supplier}:${r.hotel.hotelId}` : r.message;
};
test.each([
  ['A cheaper', [h('a', 1)], [h('b', 2)], 'Supplier A:a'],
  ['B cheaper', [h('a', 2)], [h('b', 1)], 'Supplier B:b'],
  ['tie goes to A', [h('z', 1)], [h('a', 1)], 'Supplier A:z'],
  ['tie within supplier', [h('b', 1), h('a', 1)], [], 'Supplier A:a'],
  ['one empty', [], [h('b', 3)], 'Supplier B:b'],
  ['both empty', [], [], 'No hotels found'],
])('%s', (_n, a, b, expected) => expect(pick(a, b)).toBe(expected));
