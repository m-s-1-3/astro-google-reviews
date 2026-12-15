import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';

/** Builds the fixture site once and reads the pages it wrote. */
const root = fileURLToPath(new URL('./fixture/', import.meta.url));
let outDir = '';
const page = (name: string) => readFile(join(outDir, name, 'index.html'), 'utf8');
const count = (html: string, needle: string) => html.split(needle).length - 1;

before(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'gr-fixture-'));
  await build({ root, outDir, logLevel: 'error', telemetry: false } as Parameters<typeof build>[0]);
});
after(() => rm(outDir, { recursive: true, force: true }));

test('the default grid is unchanged: no strip, no buttons, no script', async () => {
  const html = await page('grid');
  assert.match(html, /<ul class="gr-list"/);
  assert.equal(count(html, 'class="gr-card"'), 5);
  assert.ok(!html.includes('data-gr-slider'));
  assert.ok(!html.includes('class="gr-step'));
  assert.ok(!html.includes('data-gr-toggle '));
  assert.ok(!/<script/.test(html), 'the grid ships no script');
});

test('the slider renders one focusable, labelled strip with every review as a button', async () => {
  const html = await page('slider');
  assert.match(html, /class="gr gr-slider" data-gr-slider/);
  assert.match(html, /<ul class="gr-list gr-strip" id="gr-strip-\d+" data-gr-strip tabindex="0" aria-label="Bewertungen von Google"/);
  assert.equal(count(html, 'class="gr-card"'), 5);
  for (let i = 0; i < 5; i++) assert.match(html, new RegExp(`<button type="button" class="gr-open" data-gr-open="${i}" aria-haspopup="dialog">`));
});

test('cards hold no link: no anchor inside a card button', async () => {
  const html = await page('slider');
  for (const [, inner] of html.matchAll(/<button type="button" class="gr-open"[^>]*>([\s\S]*?)<\/button>/g)) {
    assert.ok(!inner!.includes('<a '), 'nested link in a card');
  }
});

test('summary={false} drops the rating line and links the source line to the place', async () => {
  const html = await page('slider');
  assert.ok(!html.includes('class="gr-summary"'));
  assert.ok(!html.includes('class="gr-count"'));
  assert.match(html, /<p class="gr-source"><a href="https:\/\/maps.google.com\/\?cid=1" target="_blank" rel="noopener">Bewertungen von Google<\/a><\/p>/);
});

test('the summary stays by default, also in the slider', async () => {
  const html = await page('slider-default-icons');
  assert.match(html, /<span class="gr-score">4,9<\/span>/);
  assert.match(html, /<a class="gr-count" href="https:\/\/maps.google.com\/\?cid=1"[^>]*>16 Bewertungen auf Google<\/a>/);
  assert.match(html, /<p class="gr-source">Bewertungen von Google<\/p>/);
});

test('the large view is a native dialog with every review in full and its Google link', async () => {
  const html = await page('slider');
  const dialog = html.match(/<dialog class="gr-big" data-gr-big aria-label="Bewertung">([\s\S]*?)<\/dialog>/)?.[1];
  assert.ok(dialog, 'dialog missing');
  assert.equal(count(dialog, '<article class="gr-sheet">'), 5);
  assert.match(dialog, /<p class="gr-full">(Testtext 5\. ){50}<\/p>/);
  assert.match(dialog, /<a class="gr-more" href="https:\/\/maps.google.com\/review\/1" target="_blank" rel="noopener">Auf Google ansehen<\/a>/);
  assert.equal(count(dialog, 'class="gr-more"'), 4, 'an unsafe review URL gets no link');
  assert.match(dialog, /<time datetime="2026-10-01T10:00:00Z">1. Oktober 2026<\/time>/);
  assert.match(dialog, /<span class="gr-when">vor 2 Monaten<\/span>/);
  assert.match(dialog, /data-gr-close aria-label="Schließen"><span class="site-icon-close">/);
  assert.match(dialog, /data-gr-go="-1" aria-label="Vorherige Bewertung"><span class="site-icon-prev">/);
  assert.match(dialog, /data-gr-go="1" aria-label="Nächste Bewertung"><span class="site-icon-next">/);
  assert.match(dialog, /<p class="gr-at" aria-live="polite"><span data-gr-at>1<\/span> \/ <span>5<\/span><\/p>/);
});

test('arrow buttons of the strip carry the site labels and icons', async () => {
  const html = await page('slider');
  const id = html.match(/id="(gr-strip-\d+)"/)![1];
  assert.match(html, new RegExp(`data-gr-step="-1" aria-controls="${id}" aria-label="Vorherige Bewertung"><span class="site-icon-prev">`));
  assert.match(html, new RegExp(`data-gr-step="1" aria-controls="${id}" aria-label="Nächste Bewertung"><span class="site-icon-next">`));
});

test('without slots the buttons draw their own icons and say English words', async () => {
  const html = await page('slider-default-icons');
  assert.equal(count(html, '<path d="M15 18l-6-6 6-6"'), 2);
  assert.equal(count(html, '<path d="M9 18l6-6-6-6"'), 2);
  assert.equal(count(html, '<path d="M6 6l12 12M18 6L6 18"'), 1);
  assert.match(html, /aria-label="Previous reviews"/);
  assert.match(html, /aria-label="Close"/);
});

test('a single review gets no arrows and no counter in the large view', async () => {
  const html = await page('slider-single');
  const dialog = html.match(/<dialog[^>]*>([\s\S]*?)<\/dialog>/)![1]!;
  assert.ok(!dialog.includes('data-gr-go'));
  assert.ok(!dialog.includes('gr-at'));
  assert.match(dialog, /data-gr-close/);
});

test('without script the full text and the Google link are still there', async () => {
  const html = await page('slider');
  assert.equal(count(html, '<noscript><a class="gr-more gr-nojs" href="https://maps.google.com/review/'), 4);
  assert.match(html, /<noscript><style>\.gr-slider \.gr-text\{display:block;-webkit-line-clamp:unset;line-clamp:none;overflow:visible\}<\/style><\/noscript>/);
});

test('the slider ships its script once, without inline handlers', async () => {
  const html = await page('slider');
  const scripts = html.match(/<script\b[^>]*>/g) ?? [];
  assert.equal(scripts.length, 1);
  assert.match(scripts[0]!, /type="module"/);
  const inline = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
  const source = inline ?? (await readFile(join(outDir, html.match(/<script type="module" src="\/([^"]+)"/)![1]!), 'utf8'));
  assert.match(source, /data-gr-slider/);
  assert.match(source, /astro:page-load/);
  assert.ok(!/\bon[a-z]+="/.test(html), 'no inline event handlers (CSP)');
  assert.ok((await readdir(outDir)).length > 0);
});

test('the strip arrows are one pair in their own wrapper, outside the strip', async () => {
  const html = await page('slider');
  const pair = html.match(/<\/ul>[\s\S]*?<div class="gr-steps">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(pair, 'pair wrapper missing');
  assert.equal(count(pair, 'data-gr-step='), 2);
  assert.ok(pair.indexOf('data-gr-step="-1"') < pair.indexOf('data-gr-step="1"'));
});

test('the arrows never lie over the cards: pair above the strip, or below it on phones', async () => {
  const src = await readFile(fileURLToPath(new URL('../src/Reviews.astro', import.meta.url)), 'utf8');
  const rule = (sel: string) => src.match(new RegExp(`${sel.replace(/[.[\]]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  const step = rule('.gr-step');
  assert.ok(!/position:\s*absolute/.test(step) && !/top:\s*50%/.test(step), 'a single arrow must not be placed over the strip');
  assert.ok(!/gr-step-(prev|next)\s*\{[^}]*(left|right):/.test(src), 'no arrow hangs over the strip edges');
  assert.match(src, /@media \(min-width: 40rem\)[\s\S]*\.gr-steps \{[^}]*bottom: calc\(100% \+ var\(--gr-step-lift/);
  assert.match(step, /min-width|width: var\(--gr-step-size, 2\.75rem\)/);
  assert.match(step, /box-shadow: none|var\(--gr-step-shadow, none\)/);
  assert.match(src, /\.gr-step:focus-visible/);
  assert.match(src, /\.gr-step:hover[^{]*\{[^}]*var\(--gr-step-hover-bg/);
});
