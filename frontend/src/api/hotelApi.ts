import type { SearchInput, ComparisonResult } from '../types/hotel';
export async function searchHotels(input: SearchInput, signal: AbortSignal): Promise<ComparisonResult> {
  const res = await fetch('http://localhost:4000/api/search-hotels', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}
