import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edges, stepDistance, stripTarget, wrap, slideLook, canDrag, dragPast, dragLeft, snapTarget } from '../src/slider.ts';

test('a strip at rest on the left is at its start, not its end', () => {
  assert.deepEqual(edges(0, 1000, 400), { start: true, end: false });
});

test('a strip scrolled to the right edge is at its end, also on fractional positions', () => {
  assert.deepEqual(edges(600, 1000, 400), { start: false, end: true });
  assert.deepEqual(edges(598.6, 1000, 400), { start: false, end: true });
});

test('a strip that fits as a whole is at both edges', () => {
  assert.deepEqual(edges(0, 400, 400), { start: true, end: true });
});

test('one step moves as many whole cards as are fully in view, at least one', () => {
  assert.equal(stepDistance(1128, 352, 24), 3 * 376);
  assert.equal(stepDistance(300, 320, 16), 336);
  assert.equal(stepDistance(500, 0, 0), 500);
});

test('the strip arrows step on, and go round from either end', () => {
  assert.equal(stripTarget(1, 0, 1000, 400, 300), 300);
  assert.equal(stripTarget(1, 500, 1000, 400, 300), 600, 'not past the end');
  assert.equal(stripTarget(1, 600, 1000, 400, 300), 0, 'from the end back to the start');
  assert.equal(stripTarget(-1, 600, 1000, 400, 300), 300);
  assert.equal(stripTarget(-1, 0, 1000, 400, 300), 600, 'from the start round to the end');
});

test('indices wrap round in both directions', () => {
  assert.equal(wrap(5, 5), 0);
  assert.equal(wrap(-1, 5), 4);
  assert.equal(wrap(7, 5), 2);
  assert.equal(wrap(3, 0), 0);
});

test('the review in the middle is whole; neighbours are smaller, lower and fainter', () => {
  assert.deepEqual(slideLook(2, 2, 2), { transform: 'translate3d(0%, 0, 0) translate3d(0, 0px, 0) scale(1)', opacity: '1' });
  assert.deepEqual(slideLook(3, 3, 2), { transform: 'translate3d(0%, 0, 0) translate3d(0, 16px, 0) scale(0.84)', opacity: '0.72' });
  // Borrowed place while crossing the loop: slide 0 stands after the last one.
  assert.match(slideLook(0, 5, 5).transform, /^translate3d\(500%, 0, 0\)/);
  // Far away is capped, so the outer slides do not vanish into nothing.
  assert.deepEqual(slideLook(0, 0, 4).opacity, slideLook(0, 0, 9).opacity);
});

test('only a mouse with the primary button drags the strip; touch and pen keep their native swipe', () => {
  assert.equal(canDrag('mouse', 0), true);
  assert.equal(canDrag('mouse', 2), false);
  assert.equal(canDrag('touch', 0), false);
  assert.equal(canDrag('pen', 0), false);
});

test('a press becomes a drag only past about five pixels', () => {
  assert.equal(dragPast(3, 3), false);
  assert.equal(dragPast(4, 0), false);
  assert.equal(dragPast(-6, 1), true);
  assert.equal(dragPast(0, 6), true);
});

test('the strip follows the pointer, held inside its own range', () => {
  assert.equal(dragLeft(100, 500, 450, 600), 150);
  assert.equal(dragLeft(100, 500, 700, 600), 0, 'not before the start');
  assert.equal(dragLeft(500, 500, 300, 600), 600, 'not past the end');
});

test('on release the strip settles on the nearest card, never past the end', () => {
  const starts = [0, 376, 752, 1128];
  assert.equal(snapTarget(starts, 150, 900), 0);
  assert.equal(snapTarget(starts, 250, 900), 376);
  assert.equal(snapTarget(starts, 1000, 900), 900, 'clamped to the end');
  assert.equal(snapTarget([], 40, 900), 40);
});
