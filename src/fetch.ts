/** The query: one place, its rating and its reviews, from the Places API (New).
 *
 *  Runs wherever the site builds or renders — never in the browser, the key
 *  must not get there. What comes back is plain data (`PlaceReviews`), so the
 *  site may cache it, filter it or hand it straight to `<Reviews>`.
 */
import type { PlaceReviews, Review } from './types.ts';

export interface FetchOptions {
  /** `ChIJ…` — from the Place ID Finder. */
  placeId: string;
  /** A key with the "Places API (New)" enabled. */
  apiKey: string;
  /** Language of the texts and of "vor 3 Monaten". */
  language?: string;
  /** Leave out reviews below this many stars. The average stays untouched —
   *  it is Google's figure for all reviews, and shading it would be a lie. */
  minRating?: number;
  /** Show at most this many. Google returns five at the most. */
  max?: number;
  /** A star rating without a word says nothing on a page; such reviews are
   *  dropped unless this is switched off. */
  textOnly?: boolean;
  /** Another origin for the same API: a proxy, or a stand-in while testing. */
  endpoint?: string;
  /** Give up after this long. A build must not hang on Google. */
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

export class GoogleReviewsError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = 'GoogleReviewsError';
  }
}

/** Only what is used. The field mask decides what Google bills. */
const FIELDS = ['id', 'displayName', 'rating', 'userRatingCount', 'googleMapsUri', 'reviews'].join(',');

interface ApiText { text?: string }
interface ApiReview {
  rating?: number;
  text?: ApiText;
  originalText?: ApiText;
  relativePublishTimeDescription?: string;
  publishTime?: string;
  googleMapsUri?: string;
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
}
interface ApiPlace {
  id?: string;
  displayName?: ApiText;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: ApiReview[];
}

const toReview = (r: ApiReview): Review => ({
  author: r.authorAttribution?.displayName?.trim() || '',
  authorUrl: r.authorAttribution?.uri || undefined,
  authorPhoto: r.authorAttribution?.photoUri || undefined,
  rating: Math.round(r.rating ?? 0),
  text: (r.text?.text ?? r.originalText?.text ?? '').trim(),
  relativeTime: r.relativePublishTimeDescription ?? '',
  publishedAt: r.publishTime || undefined,
  url: r.googleMapsUri || undefined,
});

/** Throws `GoogleReviewsError` when Google cannot be reached or refuses.
 *  Whether a build should fail on that or go on without reviews is the
 *  site's decision, so it is not made here. */
export async function fetchPlaceReviews(options: FetchOptions): Promise<PlaceReviews> {
  const {
    placeId, apiKey, language = 'de', minRating = 1, max = 5, textOnly = true,
    endpoint = 'https://places.googleapis.com/v1', timeoutMs = 10_000,
    fetch: request = globalThis.fetch,
  } = options;
  if (!placeId) throw new GoogleReviewsError('placeId is missing');
  if (!apiKey) throw new GoogleReviewsError('apiKey is missing');

  const address = `${endpoint.replace(/\/$/, '')}/places/${encodeURIComponent(placeId)}?languageCode=${encodeURIComponent(language)}`;
  let response: Response;
  try {
    response = await request(address, {
      headers: { 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': FIELDS },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new GoogleReviewsError(`Places API not reachable: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
  if (!response.ok) {
    // Google explains itself in the body ("API key not valid", "Places API
    // (New) has not been used in project …"); without it the status is a riddle.
    const body = await response.text().catch(() => '');
    let reason = body.slice(0, 300);
    try { reason = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? reason; } catch { /* not JSON */ }
    throw new GoogleReviewsError(`Places API answered ${response.status}: ${reason}`, response.status);
  }

  const place = (await response.json()) as ApiPlace;
  const reviews = (place.reviews ?? [])
    .map(toReview)
    .filter((r) => r.rating >= minRating && (!textOnly || r.text !== ''))
    .slice(0, Math.max(0, max));

  return {
    name: place.displayName?.text ?? '',
    rating: place.rating ?? 0,
    total: place.userRatingCount ?? 0,
    url: place.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`,
    writeUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`,
    reviews,
  };
}

// ---------------------------------------------------------------------------
// Second source: our own collection service (grapi). Sites need a site token
// and place ids, no Google key. Same result type, so `<Reviews>` is unchanged.
// ---------------------------------------------------------------------------

export interface ServiceOptionsBase {
  /** Origin of the service, e.g. `https://grapi.seeland.dev`. */
  baseUrl: string;
  /** The site token. Travels in a header; never in the URL or in an error. */
  token: string;
  /** 1 to 100; the service defaults to 10. */
  limit?: number;
  /** 1 to 5; the service defaults to 1. */
  minRating?: number;
  /** Leave out reviews without text (service default: true). */
  withText?: boolean;
  sort?: 'newest' | 'rating' | 'random';
  /** Language of "vor 3 Monaten", which is worked out here (default `de`). */
  language?: string;
  /** Return absolute avatar URLs on the service. Off by default: sites must
   *  not hot-link or commit reviewers' photos. */
  avatars?: boolean;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  /** The clock for `relativeTime`; for tests. */
  now?: Date;
}
export type ServiceOptions =
  | (ServiceOptionsBase & { placeId: string; placeIds?: undefined })
  | (ServiceOptionsBase & { placeIds: string[]; placeId?: undefined });

interface ServicePlace { id?: string; name?: string; rating?: number; total?: number; url?: string; writeUrl?: string }
interface ServiceReview {
  placeId?: string; author?: string; authorUrl?: string; avatar?: string;
  rating?: number; text?: string; publishedAt?: string; url?: string;
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86400], ['month', 30 * 86400], ['week', 7 * 86400], ['day', 86400], ['hour', 3600], ['minute', 60],
];
const relative = (iso: string | undefined, language: string, now: Date): string => {
  const then = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(then)) return '';
  const seconds = Math.round((then - now.getTime()) / 1000);
  const [unit, size] = UNITS.find(([, s]) => Math.abs(seconds) >= s) ?? ['minute', 60];
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(Math.round(seconds / size), unit);
};

/** Strips the token from anything that ends up in a message. */
const scrub = (text: string, token: string) => text.split(token).join('***');

export async function fetchServiceReviews(options: ServiceOptionsBase & { placeId: string; placeIds?: undefined }): Promise<PlaceReviews>;
export async function fetchServiceReviews(options: ServiceOptionsBase & { placeIds: string[]; placeId?: undefined }): Promise<PlaceReviews[]>;
/** One place gives one `PlaceReviews`; `placeIds` gives one per place, in the
 *  order asked, each with its own reviews. Throws `GoogleReviewsError` like
 *  `fetchPlaceReviews`. */
export async function fetchServiceReviews(options: ServiceOptions): Promise<PlaceReviews | PlaceReviews[]> {
  const {
    baseUrl, token, limit, minRating, withText, sort, language = 'de', avatars = false,
    timeoutMs = 10_000, fetch: request = globalThis.fetch, now = new Date(),
  } = options;
  const many = options.placeIds !== undefined;
  const ids = many ? options.placeIds : [options.placeId];
  if (ids.length === 0 || ids.some((id) => !id)) throw new GoogleReviewsError('placeId is missing');
  if (!baseUrl) throw new GoogleReviewsError('baseUrl is missing');
  if (!token) throw new GoogleReviewsError('token is missing');

  const params = new URLSearchParams();
  if (many) params.set('places', ids.join(','));
  if (limit !== undefined) params.set('limit', String(limit));
  if (minRating !== undefined) params.set('minRating', String(minRating));
  if (withText !== undefined) params.set('withText', String(withText));
  if (sort !== undefined) params.set('sort', sort);
  const origin = baseUrl.replace(/\/$/, '');
  const path = many ? '/v1/reviews' : `/v1/places/${encodeURIComponent(ids[0]!)}/reviews`;
  const query = params.toString();
  const address = `${origin}${path}${query ? `?${query}` : ''}`;

  let response: Response;
  try {
    response = await request(address, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new GoogleReviewsError(scrub(`Reviews service not reachable: ${cause instanceof Error ? cause.message : String(cause)}`, token));
  }
  const body = await response.text().catch(() => '');
  if (!response.ok) {
    let reason = body.slice(0, 300);
    try { reason = (JSON.parse(body) as { error?: string }).error ?? reason; } catch { /* not JSON */ }
    throw new GoogleReviewsError(scrub(`Reviews service answered ${response.status}: ${reason}`, token), response.status);
  }
  let data: { place?: ServicePlace; places?: ServicePlace[]; reviews?: ServiceReview[] };
  try { data = JSON.parse(body); } catch { throw new GoogleReviewsError('Reviews service answer is not valid JSON'); }
  const places = many ? data?.places : data?.place ? [data.place] : undefined;
  if (!Array.isArray(places) || !Array.isArray(data.reviews)) {
    throw new GoogleReviewsError('Reviews service answer has an unexpected shape');
  }

  const toServiceReview = (r: ServiceReview): Review => ({
    author: r.author?.trim() || '',
    authorUrl: r.authorUrl || undefined,
    authorPhoto: avatars && r.avatar ? new URL(r.avatar, `${origin}/`).href : undefined,
    rating: Math.round(r.rating ?? 0),
    text: (r.text ?? '').trim(),
    relativeTime: relative(r.publishedAt, language, now),
    publishedAt: r.publishedAt || undefined,
    url: r.url || undefined,
  });
  const result = places.map((p, i): PlaceReviews => {
    const id = p.id ?? ids[i] ?? '';
    return {
      name: p.name ?? '',
      rating: p.rating ?? 0,
      total: p.total ?? 0,
      url: p.url || `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(id)}`,
      writeUrl: p.writeUrl || `https://search.google.com/local/writereview?placeid=${encodeURIComponent(id)}`,
      reviews: data.reviews!.filter((r) => (many ? r.placeId === id : true)).map(toServiceReview),
    };
  });
  return many ? result : result[0]!;
}
