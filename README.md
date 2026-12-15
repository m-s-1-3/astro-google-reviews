# @ms/astro-google-reviews

Google rating and reviews for Astro sites. **One** query and **one** component
for every project — the counterpart to `@ms/astro-gallery`.

Two parts that can be used on their own:

- **`fetch`** asks the Places API (New) about a place: average, count and the
  reviews Google hands out.
- **`Reviews.astro`** shows them: rating with stars, the reviews as cards
  (a wrapping grid, or since 1.2.0 a strip that scrolls sideways), the
  attribution to Google.

## Installation

```
npm i git+https://github.com/m-s-1-3/astro-google-reviews.git#v1.2.0
```

```astro
---
import Reviews from '@ms/astro-google-reviews/Reviews.astro';
import { fetchPlaceReviews } from '@ms/astro-google-reviews/fetch';

const place = await fetchPlaceReviews({
  placeId: import.meta.env.GOOGLE_PLACE_ID,
  apiKey: import.meta.env.GOOGLE_PLACES_API_KEY,
  language: 'en',
});
---
<Reviews place={place} locale="en-GB" labels={{
  stars: '{rating} out of 5 stars',
  count: '{count} reviews on Google',
  more: 'View on Google',
  source: 'Reviews from Google',
}} />
```

The labels are the site's own texts, so a German site passes German ones
(`'{rating} von 5 Sternen'`, `'Bewertungen von Google'`, …).

**Over HTTPS, not SSH, and the repository public** — for the same reason as
the gallery: the containers build without keys and without tokens. Nothing
here is secret; the Google key is in no file of the package.

The version is pinned to a tag (`#v1.2.0`), not a branch.

## Two sources — which one?

| | `fetchPlaceReviews` | `fetchServiceReviews` |
|---|---|---|
| Talks to | Google's Places API (New) directly | our central service grapi (`https://grapi.seeland.dev`) |
| Site needs | a Google API key + place id | a site token + place id(s) — **no Google key** |
| Reviews | at most the five Google hands out | everything grapi has collected over time (more than five), filterable |
| Use for | stand-alone projects without access to grapi | all our customer sites |

Both return the same `PlaceReviews`, so `<Reviews>` works with either.

### Reading from grapi

Env names a site should use (build variables, never in the repository):

```
REVIEWS_API_URL=https://grapi.seeland.dev
REVIEWS_API_TOKEN=…        # the site token; secret
GOOGLE_PLACE_ID=ChIJ…
```

```astro
---
import Reviews from '@ms/astro-google-reviews/Reviews.astro';
import { fetchServiceReviews } from '@ms/astro-google-reviews/fetch';

const place = await fetchServiceReviews({
  baseUrl: import.meta.env.REVIEWS_API_URL,
  token: import.meta.env.REVIEWS_API_TOKEN,
  placeId: import.meta.env.GOOGLE_PLACE_ID,
  limit: 12,
  language: 'en',
});
---
```

```ts
fetchServiceReviews({ baseUrl, token, placeId | placeIds, limit?, minRating?, withText?, sort?, language?, avatars?, timeoutMs?, fetch? })
```

| Option | Default | Purpose |
|---|---|---|
| `placeId` / `placeIds` | — | one place gives one `PlaceReviews`; `placeIds` gives an array, one per place in the order asked, each with its own reviews |
| `limit` | service: 10 | 1 to 100 (the service's limit applies to the whole answer) |
| `minRating` | service: 1 | 1 to 5; the average is never touched |
| `withText` | service: `true` | leave out reviews without text |
| `sort` | service: `newest` | `newest`, `rating`, `random` (one order per day) |
| `language` | `de` | language of "3 months ago" — grapi has no such text, it is worked out from `publishedAt` |
| `avatars` | `false` | absolute avatar URLs on the service; see below |
| `timeoutMs` | `10000` | give up after this |

Errors are `GoogleReviewsError` with the status and the service's message
(`401 site token is not valid`, `403 place … is not allowed for this site`,
5xx, timeout, an answer that is not JSON). **The token never appears in an
error message.** As ever, whether a build fails on it is the site's decision.

**Avatars:** grapi serves reviewers' pictures itself, but a site must neither
hot-link nor commit them. `authorPhoto` stays empty unless `avatars: true`
(then it is an absolute URL on the service, and `<Reviews photos>` shows it).

## What you need from Google (direct source only)

| | Where from |
|---|---|
| **Place ID** (`ChIJ…`) | [Place ID Finder](https://developers.google.com/maps/documentation/places/web-service/place-id) |
| **API key** | Google Cloud Console: enable "Places API (New)" and restrict the key to exactly that API |

Both belong in `.env` or the build variables, **never in the repository**.

## The query

```ts
fetchPlaceReviews({ placeId, apiKey, language?, minRating?, max?, textOnly?, endpoint?, timeoutMs?, fetch? })
```

| Option | Default | Purpose |
|---|---|---|
| `language` | `de` | language of the texts and of "3 months ago" |
| `minRating` | `1` | leave out reviews below this |
| `max` | `5` | show at most this many |
| `textOnly` | `true` | leave out reviews without text |
| `endpoint` | Google's | another origin of the same API: a proxy, or a stand-in for tests |
| `timeoutMs` | `10000` | give up after this |

It returns `PlaceReviews`: `name`, `rating`, `total`, `url`, `writeUrl`
("write a review") and `reviews`.

**It runs where the site is built or rendered — never in the browser.** The
key travels in a header, not in the URL, and appears in no file that is
served.

**Errors are reported, not swallowed.** If Google cannot be reached or
refuses, the query throws `GoogleReviewsError` — with Google's own reason
("API key not valid", "Places API (New) has not been used in project …"),
because the bare status is a riddle. Whether the build should fail on it or
carry on without reviews is up to the site:

```ts
try { return await fetchPlaceReviews({ … }); }
catch (error) { console.warn(String(error)); return null; }
```

## Three things that are deliberate

**The average is never touched.** `minRating` and `max` shorten the list, not
the rating. `rating` and `total` are Google's figures over **all** reviews. A
rating that averaged only the cards shown would be a different number under
Google's name.

**Reviewers' photos are off.** Google serves the images; loading them tells
Google who visits the page and, on a German site, needs consent. Without
`photos` every person gets a circle with their initial, and the page makes
**not a single request to third parties**. If you want the photos and have
sorted out consent: `<Reviews photos … />`.

**At most five reviews from Google directly.** The Places API hands out no
more, and Google decides which five. grapi collects daily and keeps every
review it has seen, so with `fetchServiceReviews` you can show more; for
"all reviews" there is always the link to Google (`place.url`).

## Slider layout (since 1.2.0)

`layout="slider"` puts the cards side by side in one row that scrolls
sideways. The default stays `grid`: without the prop nothing changes, not the
markup and not the absence of any script.

```astro
---
import Icon from '../components/Icon.astro';
---
<Reviews place={place} layout="slider" labels={{
  stars: '{rating} von 5 Sternen',
  count: '{count} Bewertungen auf Google',
  more: 'Auf Google ansehen',
  source: 'Bewertungen von Google',
  prev: 'Vorherige Bewertungen',
  next: 'Nächste Bewertungen',
  readMore: 'Weiterlesen',
  readLess: 'Weniger anzeigen',
}}>
  <Icon slot="prev" name="chevron-left" />
  <Icon slot="next" name="chevron-right" />
</Reviews>
```

- **Scrolling is native.** Swipe, trackpad and (once the strip has the focus)
  the arrow keys move it; it snaps to the cards. No autoplay. The next card is
  cut off at the edge, which shows that there is more. Without JavaScript all
  of this still works.
- **Arrow buttons** appear only with a mouse or trackpad
  (`hover: hover` and `pointer: fine`), only once the script runs and only
  when the cards do not fit. At the start and at the end they are
  `aria-disabled` (not `disabled`, so the keyboard focus stays where it is).
  They lie over the edges of the strip, so showing them moves nothing.
- **Icons are the site's:** slots `prev` and `next`. Without them the buttons
  draw a plain chevron.
- **Long texts** are cut after `--gr-lines` lines. Where a text really was cut,
  the script shows "read more" (`labels.readMore` / `labels.readLess`) next to
  the link to Google, in a foot row every card has anyway. Cards in the row
  are equally high.
- **Reduced motion:** with `prefers-reduced-motion: reduce` the arrows jump
  instead of gliding.
- **Script and CSP:** one small module script, written into the page only
  where a slider is rendered; no inline handlers. If the site lists script
  hashes in its CSP, the hash of this script has to be added (and renewed when
  the package changes it). It also runs after Astro's client-side navigation
  (`astro:page-load`).
- **No visible scrollbar** on the strip.

Labels for the slider (all optional; English fallbacks): `prev`, `next`,
`list` (name of the strip for screen readers, defaults to `source`),
`readMore`, `readLess`.

## Styling

Everything hangs on CSS variables. The defaults sit in the `var()` fallbacks,
not on `.gr` — so you can set them on `.gr` itself **or on any element around
it**:

| Variable | Default | Purpose |
|---|---|---|
| `--gr-accent` | `#1a73e8` | links, circle with the initial |
| `--gr-star` | `#f5a623` | filled stars |
| `--gr-star-off` | `rgb(0 0 0 / .14)` | empty stars |
| `--gr-card` | `#fff` | card background |
| `--gr-card-border` | `1px solid rgb(0 0 0 / .08)` | card border |
| `--gr-card-shadow` | `none` | card shadow |
| `--gr-radius` | `1rem` | corners |
| `--gr-gap` | `1.5rem` | spacing |
| `--gr-card-min` | `18rem` | minimum card width before wrapping |
| `--gr-lines` | `7` | lines after which a text is cut short |
| `--gr-muted` | `rgb(0 0 0 / .6)` | date and attribution |
| `--gr-slide` | `min(85%, 22rem)` | slider: width of one card |
| `--gr-step-size` | `3rem` | slider: arrow buttons |
| `--gr-step-bg` | `#fff` | slider: button background |
| `--gr-step-color` | `currentColor` | slider: button icon |
| `--gr-step-border` | `1px solid rgb(0 0 0 / .12)` | slider: button border |
| `--gr-step-shadow` | `0 2px 8px rgb(0 0 0 / .15)` | slider: button shadow |

```css
.my-reviews { --gr-accent: #3f7d1f; --gr-radius: 1.5rem; }
```

The component inherits typeface and font size from the page. The grid
animates nothing and ships no script; the slider ships the one script
described above.

## Google's terms

- The reviews must be recognisable as Google's — that is what `labels.source`
  is for ("Reviews from Google"). Do not leave it out.
- Show texts unchanged. Cutting them short via `--gr-lines` is presentation;
  the link below leads to the full text.
- A statically built site shows the state of its last build. If you want
  current reviews, rebuild regularly (a nightly build is enough); Google does
  not allow keeping the content for arbitrarily long.

## Testing

```
npm test
```

Cases against a mocked `fetch` (`test/fetch.test.ts` for Google, `test/service.test.ts` for grapi): URL and headers of the request, the
mapping to `PlaceReviews`, the filters, a place without reviews, refusal and
outage. `test/slider.test.ts` covers the arithmetic of the slider (edges,
step width); `test/render.test.ts` builds the fixture site in `test/fixture/`
with Astro and checks the rendered grid (unchanged, no script) and slider
(strip, labels, slots, one script). The names in the test data are placeholders on purpose ("Testperson
A") — nothing in them may be mistaken for a real review.

## Used by

- `zap_ambroz` — fetched while building; without a key or without reviews the
  site shows statements from the practice instead
- `dl-lehmann` — via grapi, as a slider on the home page
- `lvm-stephan` — two places, fetched while building, with recorded reviews as
  fallback
