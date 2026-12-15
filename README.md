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
sideways, and each card opens the whole review in a large view. The default
stays `grid`: without the prop nothing changes, not the markup and not the
absence of any script.

```astro
---
import Icon from '../components/Icon.astro';
---
<Reviews place={place} layout="slider" summary={false} labels={{
  stars: '{rating} von 5 Sternen',
  count: '{count} Bewertungen auf Google',
  more: 'Auf Google ansehen',
  source: 'Bewertungen von Google',
  prev: 'Vorherige Bewertung',
  next: 'Nächste Bewertung',
  close: 'Schließen',
  dialog: 'Kundenbewertung',
}}>
  <Icon slot="prev" name="chevron-left" />
  <Icon slot="next" name="chevron-right" />
  <Icon slot="close" name="x" />
</Reviews>
```

**The strip**

- Scrolling is native: swipe, trackpad and (once the strip has the focus) the
  arrow keys; it snaps to the cards. No autoplay, no visible scrollbar. The
  next card is cut off at the edge, which shows that there is more.
- Arrow buttons come as one pair that never lies over the cards: centred
  under the strip on phones, above the strip and flush right from 40rem
  (`--gr-steps-room` is the room kept free for it, `--gr-step-lift` the
  distance from the cards' top edge to the buttons, so a site can move the
  pair into the row of its own heading). They appear only once the script
  runs and only when the cards do not fit. They go round: from the last card
  back to the first and the other way. The look is quiet: transparent, a
  fine line, no shadow; the accent colour shows on hover and keyboard focus
  only. The hit area is 44px.
  Swiping itself has ends; an endless strip like the gallery's (`loop`) needs
  copies of every card and repositioning in the middle of gestures, which was
  not worth it for a handful of reviews.
- Every card is one button (no link inside), cut after `--gr-lines` lines,
  all cards equally high. With a mouse it grows a little on hover
  (`--gr-hover-scale`, 1.03); there is room around the cards for that
  (`--gr-room`), so nothing is cut at the edges and nothing moves. No zoom
  for reduced motion, none on touch screens.
- A click, a tap, Enter or Space opens the large view; the end of a swipe
  does not.

**The large view** looks and behaves like the lightbox of
`@ms/astro-gallery`: near-black backdrop, square outlined close button top
right, arrows at the sides (hidden on touch screens and narrow windows), the
counter on the accent colour at the bottom. The review grows out of its card
and goes back into it. Arrow buttons, arrow keys and a sideways swipe leaf
through the reviews, round and round with the same soft step at the end as
anywhere else; with only one review there are no arrows and no counter. It
shows name, stars, the date (`publishedAt`, else Google's relative time), the
whole text and the link to Google (new tab). A long text scrolls inside the
sheet without a visible scrollbar while the link stays in view; vertical
scrolling and sideways swiping do not get in each other's way. Escape, a click
beside the review and the close button close it; the strip then stands at the
review shown last and the focus is on its card.

It is a native `<dialog>` (Escape, focus trap, inert page from the browser);
the gallery's code is not reused, because it is an inline script bound to its
picture markup.

**Without JavaScript** the strip still scrolls and the cards show their whole
text with the link to Google under it.

**`summary={false}`** (any layout) leaves out the line with average, stars
and count; the source line then links to the place on Google.

**Dragging:** with a mouse the strip can be dragged sideways while the left
button is held (cursor `grab`/`grabbing`); on release it settles softly on the
nearest card (instantly under `prefers-reduced-motion`). A drag of more than
about 5 px never opens the large view; a plain click, Enter and Space do.
Touch and pen keep the native swipe, and a strip whose cards all fit is not
draggable.

**Script and CSP:** one module script, written into the page only where a
slider is rendered; no inline handlers. Astro inlines it or emits it as a
same-origin file depending on its size; inlined, its hash belongs in the
site's CSP.

Labels for the slider (all optional; English fallbacks): `prev`, `next`,
`close`, `list` (name of the strip, defaults to `source`), `dialog` (name of
the large view, defaults to `source`).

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
| `--gr-step-size` | `2.75rem` | slider: arrow buttons (hit area) |
| `--gr-step-bg` | `transparent` | slider: button background |
| `--gr-step-color` | `currentColor` | slider: button icon |
| `--gr-step-border` | `1px solid rgb(0 0 0 / .16)` | slider: button border |
| `--gr-step-shadow` | `none` | slider: button shadow |
| `--gr-step-hover-bg` | `--gr-accent` | slider: button background on hover and focus |
| `--gr-step-hover-color` | `#fff` | slider: button icon on hover and focus |
| `--gr-step-lift` | `.75rem` | slider: from 40rem, gap between strip and pair |
| `--gr-steps-room` | step size + `--gr-gap` | slider: from 40rem, room above the strip for the pair |
| `--gr-room` | `.75rem` | slider: room around the cards for the hover zoom |
| `--gr-hover-scale` | `1.03` | slider: card size on hover |
| `--gr-hover-shadow` | `0 12px 30px rgb(0 0 0 / .25)` | slider: card shadow on hover |
| `--gr-big-backdrop` | `rgb(12 12 13 / .96)` | large view: background |
| `--gr-big-accent` | `--gr-accent` | large view: sheet border, counter, button hover |
| `--gr-big-on-accent` | `#fff` | large view: text on the accent |
| `--gr-big-color` | `#fff` | large view: buttons |
| `--gr-big-radius` | `0` | large view: corners of sheet, buttons, counter |
| `--gr-big-border` | `4px` | large view: sheet border width |
| `--gr-big-width` | `40rem` | large view: sheet width |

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
outage. `test/slider.test.ts` covers the arithmetic of the slider (edges, step width,
going round, the look of neighbouring slides); `test/render.test.ts` builds
the fixture site in `test/fixture/` with Astro and checks the rendered grid
(unchanged, no script) and slider (cards as buttons without links, large view
with full texts and links, labels, slots, a single review, the fallback
without script, one script). The names in the test data are placeholders on purpose ("Testperson
A") — nothing in them may be mistaken for a real review.

## Used by

- `zap_ambroz` — fetched while building; without a key or without reviews the
  site shows statements from the practice instead
- `dl-lehmann` — via grapi, as a slider without the summary on the home page
- `lvm-stephan` — two places, fetched while building, with recorded reviews as
  fallback
