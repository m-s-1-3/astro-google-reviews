import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edges, stepDistance } from '../src/slider.ts';

test('a strip at rest on the left is at its start, not its end', () => {
  assert.deepEqual(edges(0, 1000, 400), { start: true, end: false });
});

test('a strip scrolled to the right edge is at its end', () => {
  assert.deepEqual(edges(600, 1000, 400), { start: false, end: true });
  // Fractional positions on zoomed or high-density screens still count.
  assert.deepEqual(edges(598.6, 1000, 400), { start: false, end: true });
});

test('a strip in the middle is at neither edge', () => {
  assert.deepEqual(edges(300, 1000, 400), { start: false, end: false });
});

test('a strip that fits as a whole is at both edges', () => {
  assert.deepEqual(edges(0, 400, 400), { start: true, end: true });
});

test('one step moves as many whole cards as are fully in view', () => {
  // 3 cards of 352 px with 24 px gaps fit into 1128 px.
  assert.equal(stepDistance(1128, 352, 24), 3 * 376);
});

test('one step moves at least one card, even when a card is wider than the view', () => {
  assert.equal(stepDistance(300, 320, 16), 336);
  assert.equal(stepDistance(366, 311, 24), 335);
});

test('without a measurable card one step is the width of the view', () => {
  assert.equal(stepDistance(500, 0, 0), 500);
});
