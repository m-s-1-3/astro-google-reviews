/** The behaviour of `<Reviews layout="slider">`, run in the browser.
 *
 *  The strip itself is plain CSS: it scrolls sideways, snaps to the cards and
 *  can be swiped or scrolled with the arrow keys without any of this. The
 *  script adds what CSS cannot do: the arrow buttons of the strip (they go
 *  round) and the large view of one review.
 *
 *  THE LARGE VIEW is modelled on the lightbox of `@ms/astro-gallery`: same
 *  backdrop, same buttons, same counter, the neighbours small and faded to
 *  either side, leafing round with a soft step instead of a rewind, swipe and
 *  arrow keys. Its code is not reused: the gallery's lives in an inline
 *  script bound to its own picture markup (flying thumbnails, pinch zoom,
 *  lazy files), and taking it apart would mean rebuilding both packages. What
 *  a review needs is the small part of it, rebuilt here on a native
 *  <dialog>, which brings Escape, the focus trap and the inert page.
 *
 *  It binds to markup that is already on the page, marks each slider it has
 *  set up (`data-gr-ready`) and can therefore run any number of times — once
 *  on load and again after every client-side navigation.
 */

/** A strip that has a pixel or two left is at its end: scroll positions are
 *  fractional on zoomed and high-density screens. */
const SLACK = 2;
/** Movement after which a press is a swipe and no longer a click. */
const TAP = 8;
/** Movement after which a mouse press on the strip is a drag. */
const DRAG = 5;
const EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
const STEP_MS = 300;
const OPEN_MS = 380;
const CLOSE_MS = 300;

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

/** Where one press of a strip arrow goes: one step on, and round to the other
 *  end from an end. */
export function stripTarget(direction: number, left: number, scrollWidth: number, clientWidth: number, distance: number): number {
  const max = Math.max(0, scrollWidth - clientWidth);
  const at = edges(left, scrollWidth, clientWidth);
  if (direction > 0) return at.end ? 0 : Math.min(max, left + distance);
  return at.start ? max : Math.max(0, left - distance);
}

/** Only a mouse drags the strip; touch and pen keep the native swipe. */
export function canDrag(pointerType: string, button: number): boolean {
  return pointerType === 'mouse' && button === 0;
}

/** Whether a press has moved far enough to be a drag and not a click. */
export function dragPast(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) > DRAG;
}

/** Where the strip stands while dragged: it follows the pointer, inside its range. */
export function dragLeft(startLeft: number, startX: number, x: number, max: number): number {
  return Math.max(0, Math.min(Math.max(0, max), startLeft - (x - startX)));
}

/** The card start nearest to `left` (at most `max`): where a released drag settles. */
export function snapTarget(starts: number[], left: number, max: number): number {
  let best = left;
  let dist = Infinity;
  for (const s of starts) {
    const d = Math.abs(s - left);
    if (d < dist) { dist = d; best = s; }
  }
  return Math.max(0, Math.min(Math.max(0, max), best));
}

/** Index `i` brought back into `0 … n-1`. */
export function wrap(i: number, n: number): number {
  return n > 0 ? ((i % n) + n) % n : 0;
}

/** How a slide standing at place `v` looks while place `focus` is in the
 *  middle: the further away, the smaller, lower and fainter (as the gallery). */
export function slideLook(i: number, v: number, focus: number): { transform: string; opacity: string } {
  const off = Math.min(1.2, Math.abs(v - focus));
  return {
    transform: `translate3d(${(v - i) * 100}%, 0, 0) translate3d(0, ${+(16 * off).toFixed(3)}px, 0) scale(${+(1 - 0.16 * off).toFixed(4)})`,
    opacity: String(+Math.max(0, Math.min(1, 1 - 0.28 * off)).toFixed(4)),
  };
}

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The transform that makes something laid out at `at` look like `as`. */
const morph = (at: DOMRect, as: DOMRect) =>
  `translate(${as.left - at.left}px, ${as.top - at.top}px) scale(${as.width / at.width}, ${as.height / at.height})`;

function setup(root: HTMLElement): void {
  const strip = root.querySelector<HTMLElement>('[data-gr-strip]');
  if (!strip) return;
  root.setAttribute('data-gr-ready', '');
  const cards = [...strip.querySelectorAll<HTMLButtonElement>('[data-gr-open]')];

  /* ── The strip ── */

  let queued = false;
  const update = () => {
    queued = false;
    const at = edges(strip.scrollLeft, strip.scrollWidth, strip.clientWidth);
    root.toggleAttribute('data-gr-fits', at.start && at.end);
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  strip.addEventListener('scroll', schedule, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(schedule).observe(strip);
  update();

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-gr-step]')) {
    button.addEventListener('click', () => {
      const card = strip.querySelector<HTMLElement>('.gr-card');
      const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
      const distance = stepDistance(strip.clientWidth, card?.offsetWidth ?? strip.clientWidth, gap);
      const left = stripTarget(Number(button.dataset.grStep), strip.scrollLeft, strip.scrollWidth, strip.clientWidth, distance);
      strip.scrollTo({ left, behavior: calm() ? 'instant' : 'smooth' });
    });
  }

  /* Mouse drag: the cards follow the pointer while the primary button is
     held. Touch and pen keep the native swipe. Snapping and smooth scrolling
     are switched off while dragging (`data-gr-drag`) and the strip settles on
     the nearest card on release. */
  let dragId: number | null = null, dragX = 0, dragY = 0, dragFrom = 0, dragging = false, dragged = false;
  const endDrag = (settle: boolean) => {
    const was = dragging;
    if (dragId !== null && strip.hasPointerCapture?.(dragId)) strip.releasePointerCapture(dragId);
    dragId = null; dragging = false;
    root.removeAttribute('data-gr-drag');
    if (!was) return;
    if (settle) {
      const s = strip.getBoundingClientRect();
      const room = parseFloat(getComputedStyle(strip).paddingLeft) || 0;
      const starts = cards.map((b) => {
        const c = b.closest<HTMLElement>('.gr-card')!.getBoundingClientRect();
        return strip.scrollLeft + c.left - s.left - room;
      });
      const left = snapTarget(starts, strip.scrollLeft, strip.scrollWidth - strip.clientWidth);
      strip.scrollTo({ left, behavior: calm() ? 'instant' : 'smooth' });
    }
    // The click that ends a drag comes right after the release.
    window.setTimeout(() => { dragged = false; }, 0);
  };
  strip.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (!canDrag(e.pointerType, e.button) || root.hasAttribute('data-gr-fits')) return;
    dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY; dragFrom = strip.scrollLeft; dragging = false;
  });
  strip.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    if (!(e.buttons & 1)) { endDrag(true); return; }
    if (!dragging) {
      if (!dragPast(e.clientX - dragX, e.clientY - dragY)) return;
      dragging = true; dragged = true;
      root.setAttribute('data-gr-drag', '');
      strip.setPointerCapture(e.pointerId);
      getSelection()?.removeAllRanges();
    }
    strip.scrollLeft = dragLeft(dragFrom, dragX, e.clientX, strip.scrollWidth - strip.clientWidth);
  });
  strip.addEventListener('pointerup', (e) => { if (e.pointerId === dragId) endDrag(true); });
  strip.addEventListener('pointercancel', (e) => { if (e.pointerId === dragId) endDrag(true); });
  strip.addEventListener('lostpointercapture', (e) => { if (e.pointerId === dragId) endDrag(true); });
  strip.addEventListener('dragstart', (e) => { if (dragId !== null) e.preventDefault(); });
  strip.addEventListener('click', (e) => {
    if (!dragged) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', () => endDrag(true));

  /** Brings card `i` into the strip if it is not wholly in view — at once,
   *  nobody sees the strip while the large view covers it. */
  const reveal = (i: number) => {
    const card = cards[i]?.closest<HTMLElement>('.gr-card');
    if (!card) return;
    const s = strip.getBoundingClientRect(), c = card.getBoundingClientRect();
    const room = parseFloat(getComputedStyle(strip).paddingLeft) || 0;
    if (c.left >= s.left + room - SLACK && c.right <= s.right - room + SLACK) return;
    strip.scrollTo({ left: strip.scrollLeft + c.left - s.left - room, behavior: 'instant' });
  };

  /* ── The large view ── */

  const big = root.querySelector<HTMLDialogElement>('[data-gr-big]');
  if (!big || typeof big.showModal !== 'function') return;
  const view = big.querySelector<HTMLElement>('[data-gr-view]')!;
  const track = big.querySelector<HTMLElement>('[data-gr-track]')!;
  const slides = [...track.querySelectorAll<HTMLElement>('.gr-slide')];
  const counter = big.querySelector<HTMLElement>('[data-gr-at]');
  const n = slides.length;
  let index = 0;
  let crossing = false;
  let closing = false;
  /** Slides standing somewhere other than their own place while the loop is
   *  crossed: the review that comes round is put in the neighbouring slot. */
  const shift = new Map<number, number>();

  const place = (i: number, v: number, focus: number, anim: boolean) => {
    const slide = slides[i]!;
    const look = slideLook(i, v, focus);
    slide.style.transition = anim ? `transform ${STEP_MS}ms ${EASE}, opacity ${STEP_MS}ms ease` : 'none';
    slide.style.transform = look.transform;
    slide.style.opacity = look.opacity;
  };
  /** Only the review in the middle can be reached: the others are inert. */
  const current = () => {
    slides.forEach((slide, i) => slide.toggleAttribute('inert', i !== index));
    if (counter) counter.textContent = String(index + 1);
  };
  const draw = (drag: number, anim: boolean) => {
    const width = view.clientWidth || 1;
    const focus = index + drag / width;
    track.style.transition = anim ? `transform ${STEP_MS}ms ${EASE}` : 'none';
    track.style.transform = `translate3d(calc(${-index * 100}% + ${drag}px), 0, 0)`;
    // Dragged past an end, the review that would come round already stands
    // in the empty slot, so the preview shows no gap.
    if (n > 1) {
      if (focus < 0) shift.set(n - 1, -1); else shift.delete(n - 1);
      if (focus > n - 1) shift.set(0, n); else shift.delete(0);
    }
    for (let i = 0; i < n; i++) place(i, shift.get(i) ?? i, focus, anim);
  };
  /** Over the end and round, with the same movement as any other step: the
   *  track glides to a place one past the end, where the review coming round
   *  has been put, and the real place is restored where nobody can see it. */
  const cross = (dir: number, fromDrag: number) => {
    const target = dir > 0 ? 0 : n - 1;
    const borrowed = dir > 0 ? n : -1;
    crossing = true;
    shift.clear();
    shift.set(target, borrowed);
    const from = index + fromDrag / (view.clientWidth || 1);
    track.style.transition = 'none';
    track.style.transform = `translate3d(calc(${-index * 100}% + ${fromDrag}px), 0, 0)`;
    for (let i = 0; i < n; i++) place(i, shift.get(i) ?? i, from, false);
    const finish = () => {
      crossing = false;
      shift.clear();
      index = target;
      current();
      draw(0, false);
    };
    if (calm()) { finish(); return; }
    requestAnimationFrame(() => {
      track.style.transition = `transform ${STEP_MS}ms ${EASE}`;
      track.style.transform = `translate3d(${-borrowed * 100}%, 0, 0)`;
      for (let i = 0; i < n; i++) place(i, shift.get(i) ?? i, borrowed, true);
    });
    window.setTimeout(finish, STEP_MS + 30);
  };
  const step = (dir: number, fromDrag = 0) => {
    if (crossing || n < 2) { draw(0, !calm()); return; }
    const next = index + dir;
    if (next < 0 || next >= n) { cross(dir, fromDrag); return; }
    index = next;
    current();
    draw(0, !calm());
  };

  /** Backdrop, buttons and counter fading with the sheet's journey. */
  const fade = (dir: 1 | -1, ms: number) => {
    const opts: KeyframeAnimationOptions = { duration: ms, easing: 'ease', fill: 'forwards', direction: dir > 0 ? 'normal' : 'reverse' };
    const color = getComputedStyle(big).backgroundColor;
    return [
      big.animate({ backgroundColor: ['rgba(0, 0, 0, 0)', color] }, opts),
      ...[...big.querySelectorAll<HTMLElement>('.gr-btn, .gr-at')].map((el) => el.animate({ opacity: [0, 1] }, opts)),
      ...slides.filter((_, i) => i !== index).map((el) => el.animate({ opacity: [0, Number(el.style.opacity) || 0] }, opts)),
    ];
  };
  const sheetOf = (i: number) => slides[i]?.querySelector<HTMLElement>('.gr-sheet') ?? null;
  const cardRect = (i: number) => cards[i]?.closest<HTMLElement>('.gr-card')?.getBoundingClientRect() ?? null;

  const open = (i: number) => {
    if (big.open) return;
    index = wrap(i, n);
    const from = cardRect(index);
    big.showModal();
    current();
    draw(0, false);
    big.querySelector<HTMLElement>('[data-gr-close]')?.focus({ preventScroll: true });
    // The sheet grows out of the card, as the gallery's picture grows out of
    // its thumbnail.
    const sheet = sheetOf(index);
    if (calm() || !from || !sheet || typeof sheet.animate !== 'function') return;
    const to = sheet.getBoundingClientRect();
    if (!to.width || !to.height || !from.width) return;
    const fades = fade(1, OPEN_MS);
    sheet.style.transformOrigin = '0 0';
    sheet.animate({ transform: [morph(to, from), 'none'] }, { duration: OPEN_MS, easing: EASE })
      .finished.then(() => fades.forEach((f) => f.cancel()), () => {});
  };

  /** Closed onto the card of the review shown LAST, not the one that opened
   *  the view: the strip is moved there first (unseen) and the focus lands
   *  on that card. */
  const close = () => {
    if (!big.open || closing) return;
    reveal(index);
    const done = () => {
      closing = false;
      for (const a of big.getAnimations({ subtree: true })) a.cancel();
      big.close();
      cards[index]?.focus({ preventScroll: true });
    };
    const sheet = sheetOf(index);
    const to = cardRect(index);
    if (calm() || !sheet || !to || typeof sheet.animate !== 'function') { done(); return; }
    const from = sheet.getBoundingClientRect();
    if (!from.width || !to.width) { done(); return; }
    closing = true;
    sheet.style.transformOrigin = '0 0';
    fade(-1, CLOSE_MS);
    sheet.animate({ transform: ['none', morph(from, to)] }, { duration: CLOSE_MS, easing: EASE, fill: 'forwards' })
      .finished.then(done, done);
  };

  /* A card opens the view on a click, a tap, Enter or Space — but not at the
     end of a swipe or drag across the strip. */
  let downX = 0, downY = 0;
  strip.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; }, { passive: true });
  strip.addEventListener('click', (e) => {
    const card = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-gr-open]');
    if (!card) return;
    if (e.detail > 0 && Math.hypot(e.clientX - downX, e.clientY - downY) > TAP) return;
    open(Number(card.dataset.grOpen) || 0);
  });

  big.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  big.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else return;
    e.preventDefault();
  });
  big.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (swiped) { swiped = false; return; }
    if (target.closest('[data-gr-close]')) { close(); return; }
    const go = target.closest<HTMLElement>('[data-gr-go]');
    if (go) { step(Number(go.dataset.grGo) || 1); return; }
    // Beside the review: the backdrop.
    if (!target.closest('.gr-sheet, .gr-btn, .gr-at')) close();
  });

  /* Swipe: sideways only. Up and down belong to the browser (`touch-action:
     pan-y`), which scrolls a long text; once it does, it cancels the pointer
     and the swipe is off. */
  let id: number | null = null, sx = 0, sy = 0, drag = 0, sideways = false, swiped = false;
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || crossing || n < 2) return;
    id = e.pointerId; sx = e.clientX; sy = e.clientY; drag = 0; sideways = false;
  });
  view.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!sideways) {
      if (Math.abs(dx) < TAP || Math.abs(dx) < Math.abs(dy)) {
        if (Math.abs(dy) > TAP) id = null; // a vertical gesture: not ours
        return;
      }
      sideways = true;
      view.setPointerCapture(e.pointerId);
    }
    drag = dx;
    draw(drag, false);
  });
  const let_go = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    if (!sideways) return;
    swiped = true;
    window.setTimeout(() => { swiped = false; }, 0);
    const threshold = Math.min(90, view.clientWidth * 0.16);
    if (drag <= -threshold) step(1, drag);
    else if (drag >= threshold) step(-1, drag);
    else draw(0, !calm());
    drag = 0;
  };
  view.addEventListener('pointerup', let_go);
  view.addEventListener('pointercancel', (e) => { if (e.pointerId === id && sideways) let_go(e); else id = null; });
  window.addEventListener('resize', () => { if (big.open) draw(0, false); });
}

/** Sets up every slider on the page that is not set up yet. */
export function init(doc: Document = document): void {
  for (const root of doc.querySelectorAll<HTMLElement>('[data-gr-slider]:not([data-gr-ready])')) setup(root);
}
