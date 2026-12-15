import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchServiceReviews, GoogleReviewsError } from '../src/fetch.ts';

/** Shaped like the answers of grapi (/v1). Names are placeholders on purpose. */
const place = {
  id: 'ChIJtest', name: 'Testpraxis', rating: 4.8, total: 1234,
  url: 'https://maps.google.com/?cid=1',
  writeUrl: 'https://search.google.com/local/writereview?placeid=ChIJtest',
  fetchedAt: '2026-10-01T03:00:00Z',
};
const review = {
  placeId: 'ChIJtest', author: 'Testperson A', authorUrl: 'https://maps.google.com/contrib/1',
  avatar: '/api/files/reviews/abc/pic.gif?thumb=112x112', rating: 5, text: 'Erster Testtext.',
  publishedAt: '2026-08-01T10:00:00Z', url: 'https://maps.google.com/review/1',
};
const single = { place, reviews: [review, { placeId: 'ChIJtest', author: 'Testperson B', rating: 4, text: 'Zweiter Testtext.' }] };
const other = { ...place, id: 'ChIJother', name: 'Testfiliale', rating: 4.2, total: 7 };
const many = {
  places: [place, other],
  reviews: [review, { placeId: 'ChIJother', author: 'Testperson C', rating: 3, text: 'Dritter Testtext.' }],
};

const respond = (body: unknown, status = 200) => {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), headers: init?.headers as Record<string, string> });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as typeof globalThis.fetch;
  return { fetch, calls };
};
const base = { baseUrl: 'https://grapi.example/', token: 'tok-secret-123', now: new Date('2026-10-01T10:00:00Z') };

test('asks the single-place route with the token in a header', async () => {
  const { fetch, calls } = respond(single);
  await fetchServiceReviews({ ...base, placeId: 'ChIJ test/1', limit: 20, minRating: 4, withText: false, sort: 'rating', fetch });
  assert.equal(calls[0]!.url, 'https://grapi.example/v1/places/ChIJ%20test%2F1/reviews?limit=20&minRating=4&withText=false&sort=rating');
  assert.equal(calls[0]!.headers.Authorization, 'Bearer tok-secret-123');
  assert.ok(!calls[0]!.url.includes('tok-secret'));
});

test('sends no parameters that were not asked for', async () => {
  const { fetch, calls } = respond(single);
  await fetchServiceReviews({ ...base, placeId: 'p', fetch });
  assert.equal(calls[0]!.url, 'https://grapi.example/v1/places/p/reviews');
});

test('maps the place and the reviews to PlaceReviews, without avatars', async () => {
  const result = await fetchServiceReviews({ ...base, placeId: 'ChIJtest', language: 'de', fetch: respond(single).fetch });
  assert.equal(result.name, 'Testpraxis');
  assert.equal(result.rating, 4.8);
  assert.equal(result.total, 1234);
  assert.equal(result.url, 'https://maps.google.com/?cid=1');
  assert.equal(result.writeUrl, 'https://search.google.com/local/writereview?placeid=ChIJtest');
  assert.deepEqual(result.reviews[0], {
    author: 'Testperson A', authorUrl: 'https://maps.google.com/contrib/1', authorPhoto: undefined,
    rating: 5, text: 'Erster Testtext.', relativeTime: 'vor 2 Monaten',
    publishedAt: '2026-08-01T10:00:00Z', url: 'https://maps.google.com/review/1',
  });
  assert.equal(result.reviews[1]!.relativeTime, '');
});

test('relative time follows the language', async () => {
  const result = await fetchServiceReviews({ ...base, placeId: 'p', language: 'en', fetch: respond(single).fetch });
  assert.equal(result.reviews[0]!.relativeTime, '2 months ago');
});

test('avatars are absolute URLs only when asked for', async () => {
  const result = await fetchServiceReviews({ ...base, placeId: 'p', avatars: true, fetch: respond(single).fetch });
  assert.equal(result.reviews[0]!.authorPhoto, 'https://grapi.example/api/files/reviews/abc/pic.gif?thumb=112x112');
  assert.equal(result.reviews[1]!.authorPhoto, undefined);
});

test('several places: one PlaceReviews each, reviews grouped by place', async () => {
  const { fetch, calls } = respond(many);
  const result = await fetchServiceReviews({ ...base, placeIds: ['ChIJtest', 'ChIJother'], fetch });
  assert.equal(calls[0]!.url, 'https://grapi.example/v1/reviews?places=ChIJtest%2CChIJother');
  assert.deepEqual(result.map((p) => p.name), ['Testpraxis', 'Testfiliale']);
  assert.deepEqual(result[0]!.reviews.map((r) => r.author), ['Testperson A']);
  assert.deepEqual(result[1]!.reviews.map((r) => r.author), ['Testperson C']);
  assert.equal(result[1]!.rating, 4.2);
});

test('errors: 401, 404, 5xx carry status and the service message', async () => {
  for (const [status, message] of [[401, 'site token is not valid'], [404, 'not found'], [503, 'down']] as const) {
    await assert.rejects(
      fetchServiceReviews({ ...base, placeId: 'p', fetch: respond({ error: message }, status).fetch }),
      (e: unknown) => e instanceof GoogleReviewsError && e.status === status && e.message.includes(message),
    );
  }
  await assert.rejects(
    fetchServiceReviews({ ...base, placeId: 'p', fetch: respond('<html>bad gateway</html>', 502).fetch }),
    (e: unknown) => e instanceof GoogleReviewsError && e.status === 502 && /bad gateway/.test(e.message),
  );
});

test('unreachable, timeout and malformed JSON are reported', async () => {
  const down = (async () => { throw new Error('getaddrinfo ENOTFOUND'); }) as typeof globalThis.fetch;
  await assert.rejects(fetchServiceReviews({ ...base, placeId: 'p', fetch: down }), /not reachable: getaddrinfo ENOTFOUND/);
  const slow = ((_: unknown, init?: RequestInit) => new Promise((_res, rej) => {
    init?.signal?.addEventListener('abort', () => rej(init.signal!.reason));
  })) as typeof globalThis.fetch;
  await assert.rejects(fetchServiceReviews({ ...base, placeId: 'p', timeoutMs: 20, fetch: slow }), GoogleReviewsError);
  await assert.rejects(
    fetchServiceReviews({ ...base, placeId: 'p', fetch: respond('{not json').fetch }),
    (e: unknown) => e instanceof GoogleReviewsError && /not valid JSON/.test(e.message),
  );
  await assert.rejects(
    fetchServiceReviews({ ...base, placeId: 'p', fetch: respond({ nope: 1 }).fetch }),
    (e: unknown) => e instanceof GoogleReviewsError && /unexpected/.test(e.message),
  );
});

test('the token never appears in an error message', async () => {
  const leaky = (async (_: unknown, init?: RequestInit) => { throw new Error(`failed with ${(init?.headers as Record<string, string>).Authorization}`); }) as typeof globalThis.fetch;
  const cases = [
    fetchServiceReviews({ ...base, placeId: 'p', fetch: leaky }),
    fetchServiceReviews({ ...base, placeId: 'p', fetch: respond('echo Bearer tok-secret-123', 500).fetch }),
    fetchServiceReviews({ ...base, placeId: 'p', fetch: respond('{bad tok-secret-123').fetch }),
  ];
  for (const c of cases) {
    await assert.rejects(c, (e: unknown) => e instanceof Error && !e.message.includes('tok-secret-123') && !String(e.stack).includes('tok-secret-123'));
  }
});

test('missing settings are reported', async () => {
  await assert.rejects(fetchServiceReviews({ ...base, placeId: '' }), /placeId is missing/);
  await assert.rejects(fetchServiceReviews({ ...base, placeId: 'p', token: '' }), /token is missing/);
  await assert.rejects(fetchServiceReviews({ ...base, placeId: 'p', baseUrl: '' }), /baseUrl is missing/);
  await assert.rejects(fetchServiceReviews({ ...base, placeIds: [] }), /placeId is missing/);
});
