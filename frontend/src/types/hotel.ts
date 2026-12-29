export type Supplier = 'Supplier A' | 'Supplier B';
export type Scenario = 'normal' | 'slow' | 'flaky' | 'empty' | 'fail';
export interface HotelRate { hotelId: string; name: string; price: number }
export interface SearchInput { city: string; checkIn: string; checkOut: string; scenario?: Scenario }
export type ComparisonResult =
  | { status: 'FOUND'; hotel: HotelRate & { supplier: Supplier } }
  | { status: 'NOT_FOUND'; message: string };
