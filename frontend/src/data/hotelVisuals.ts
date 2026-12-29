const url = (id: string, width = 1000) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;

export interface HeroSlide {
  src: string;
  alt: string;
  label: string;
}

export const pageBackdrop = url('1571896349842-33c89424de2d', 1800);

export const heroSlides: HeroSlide[] = [
  { src: url('1566073771259-6a8506099945', 1400), alt: 'Hotel pool and timber courtyard pavilion', label: 'Coastal Retreats' },
  { src: url('1520250497591-112f2f40a3f4', 1400), alt: 'Infinity pool framed by palms overlooking the bay', label: 'Island Sanctuaries' },
  { src: url('1582719478250-c89cae4dc85b', 1400), alt: 'Sunlit boutique hotel suite and lounge', label: 'Boutique Suites' },
  { src: url('1542314831-068cd1dbfeeb', 1400), alt: 'Grand heritage hotel facade at twilight', label: 'Heritage Palaces' },
];

const photos = [url('1520250497591-112f2f40a3f4'), url('1551882547-ff40c63fe5fa'), url('1542314831-068cd1dbfeeb')];
export const photoFor = (id: string) => photos[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % photos.length];
