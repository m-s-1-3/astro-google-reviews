import type { PlaceReviews } from '../../../src/types.ts';

/** Placeholders on purpose: nothing here may be mistaken for a real review. */
export const place: PlaceReviews = {
  name: 'Testbetrieb',
  rating: 4.9,
  total: 16,
  url: 'https://maps.google.com/?cid=1',
  writeUrl: 'https://search.google.com/local/writereview?placeid=test',
  reviews: [1, 2, 3, 4, 5].map((n) => ({
    author: `Testperson ${n}`,
    rating: n === 1 ? 4 : 5,
    text: `Testtext ${n}. `.repeat(n * 10),
    relativeTime: 'vor 2 Monaten',
    publishedAt: n === 1 ? '2026-10-01T10:00:00Z' : undefined,
    url: n === 5 ? 'javascript:alert(1)' : `https://maps.google.com/review/${n}`,
  })),
};

export const labels = {
  stars: '{rating} von 5 Sternen',
  count: '{count} Bewertungen auf Google',
  more: 'Auf Google ansehen',
  source: 'Bewertungen von Google',
};
