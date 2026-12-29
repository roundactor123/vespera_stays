import { Context } from '@temporalio/activity';
import type { HotelRate, SearchInput } from '../types/hotel';
async function fetchHotels(s: 'A' | 'B', input: SearchInput, requestId: string): Promise<HotelRate[]> {
  const ctx = Context.current();
  const { scenario } = input;
  let behavior = '';
  if (scenario === 'empty') behavior = 'empty';
  if (scenario === 'fail') behavior = 'error';
  if (s === 'A' && scenario === 'slow') behavior = 'timeout';
  if (s === 'A' && scenario === 'flaky') behavior = 'flaky';
  const query = new URLSearchParams({ city: input.city, behavior, requestId });
  const base = process.env.SUPPLIER_URL ?? 'http://localhost:4000';
  const beat = setInterval(() => ctx.heartbeat(), 500); // heartbeats deliver cancellation
  try {
    const res = await fetch(`${base}/supplier${s}/hotels?${query}`, { signal: ctx.cancellationSignal });
    if (!res.ok) throw new Error(`Supplier ${s} returned ${res.status}`);
    return (await res.json()) as HotelRate[];
  } finally {
    clearInterval(beat);
  }
}
export const fetchSupplierA = (i: SearchInput, id: string) => fetchHotels('A', i, id);
export const fetchSupplierB = (i: SearchInput, id: string) => fetchHotels('B', i, id);
