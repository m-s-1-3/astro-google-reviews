/** The behaviour of `<Reviews layout="slider">`, run in the browser.
 *
 *  The strip itself is plain CSS: it scrolls sideways, snaps to the cards and
 *  can be swiped or scrolled with the arrow keys without any of this. The
 *  script only adds what CSS cannot do: the arrow buttons (with their state at
 *  the start and the end) and "read more" on texts that were cut short.
 *
 *  It binds to markup that is already on the page, marks each slider it has
 *  set up (`data-gr-ready`) and can therefore run any number of times — once
 *  on load and again after every client-side navigation.
 */

/** A strip that has a pixel or two left is at its end: scroll positions are
 *  fractional on zoomed and high-density screens. */
const SLACK = 2;

/** Where a strip stands: at its start, at its end, or (both) it fits as a whole. */
export function edges(left: number, scrollWidth: number, clientWidth: number): { start: boolean; end: boolean } {
  return { start: left <= SLACK, end: left + clientWidth >= scrollWidth - SLACK };
}

/** How far one press of an arrow moves: as many whole cards as are fully in
 *  view, at least one. Snapping then lines the next card up with the start. */
export function stepDistance(clientWidth: number, cardWidth: number, gap: number): number {
  const pitch = cardWidth + gap;
  if (pitch <= 0) return clientWidth;
  return Math.max(1, Math.floor((clientWidth + gap) / pitch)) * pitch;
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function setup(root: HTMLElement): void {
  const strip = root.querySelector<HTMLElement>('[data-gr-strip]');
  if (!strip) return;
  root.setAttribute('data-gr-ready', '');

  const prev = root.querySelector<HTMLButtonElement>('[data-gr-step="-1"]');
  const next = root.querySelector<HTMLButtonElement>('[data-gr-step="1"]');

  /** `aria-disabled`, not `disabled`: a disabled button loses the focus, and
   *  the keyboard user would be thrown back to the top of the page. */
  const mark = (button: HTMLButtonElement | null, off: boolean) => button?.setAttribute('aria-disabled', String(off));

  let queued = false;
  const update = () => {
    queued = false;
    const at = edges(strip.scrollLeft, strip.scrollWidth, strip.clientWidth);
    mark(prev, at.start);
    mark(next, at.end);
    root.toggleAttribute('data-gr-fits', at.start && at.end);
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  const step = (direction: number) => {
    const card = strip.querySelector<HTMLElement>('.gr-card');
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
    const distance = stepDistance(strip.clientWidth, card?.offsetWidth ?? strip.clientWidth, gap);
    strip.scrollBy({ left: direction * distance, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  for (const button of [prev, next]) {
    button?.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      step(Number(button.dataset.grStep));
    });
  }

  /** "Read more" only where the text really was cut short. The button sits in
   *  the card's foot row, which is there anyway, so showing it moves nothing. */
  const measure = () => {
    for (const card of strip.querySelectorAll<HTMLElement>('.gr-card')) {
      const text = card.querySelector<HTMLElement>('.gr-text');
      const toggle = card.querySelector<HTMLButtonElement>('[data-gr-toggle]');
      if (!text || !toggle || card.hasAttribute('data-gr-open')) continue;
      toggle.hidden = text.scrollHeight <= text.clientHeight + 1;
    }
  };

  strip.addEventListener('click', (event) => {
    const toggle = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-gr-toggle]');
    const card = toggle?.closest<HTMLElement>('.gr-card');
    if (!toggle || !card) return;
    const open = !card.hasAttribute('data-gr-open');
    card.toggleAttribute('data-gr-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = (open ? toggle.dataset.grLess : toggle.dataset.grMore) ?? toggle.textContent;
  });

  strip.addEventListener('scroll', schedule, { passive: true });
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      schedule();
      measure();
    }).observe(strip);
  }
  update();
  measure();
}

/** Sets up every slider on the page that is not set up yet. */
export function init(doc: Document = document): void {
  for (const root of doc.querySelectorAll<HTMLElement>('[data-gr-slider]:not([data-gr-ready])')) setup(root);
}
