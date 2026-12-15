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

test('the slider renders one focusable, labelled strip with every review', async () => {
  const html = await page('slider');
  assert.match(html, /class="gr gr-slider" data-gr-slider/);
  assert.match(html, /<ul class="gr-list gr-strip" id="gr-strip-\d+" data-gr-strip tabindex="0" aria-label="Bewertungen von Google"/);
  assert.equal(count(html, 'class="gr-card"'), 5);
});

test('the slider keeps rating, count with the link to the place and the source', async () => {
  const html = await page('slider');
  assert.match(html, /<span class="gr-score">4,9<\/span>/);
  assert.match(html, /<a class="gr-count" href="https:\/\/maps.google.com\/\?cid=1"[^>]*>16 Bewertungen auf Google<\/a>/);
  assert.match(html, /<p class="gr-source">Bewertungen von Google<\/p>/);
});

test('arrow buttons carry the site labels and the site icons from the slots', async () => {
  const html = await page('slider');
  const id = html.match(/id="(gr-strip-\d+)"/)![1];
  assert.match(html, new RegExp(`data-gr-step="-1" aria-controls="${id}" aria-label="Vorherige Bewertungen"><span class="site-icon-prev">`));
  assert.match(html, new RegExp(`data-gr-step="1" aria-controls="${id}" aria-label="Nächste Bewertungen"><span class="site-icon-next">`));
});

test('without slots the arrow buttons draw their own chevrons', async () => {
  const html = await page('slider-default-icons');
  assert.equal(count(html, '<path d="M15 18l-6-6 6-6"'), 1);
  assert.equal(count(html, '<path d="M9 18l6-6-6-6"'), 1);
  assert.match(html, /aria-label="Previous reviews"/);
  assert.match(html, /aria-label="Next reviews"/);
});

test('"read more" is rendered hidden, with both words, for the script to switch', async () => {
  const html = await page('slider');
  assert.equal(count(html, 'data-gr-toggle aria-expanded="false" hidden data-gr-more="Weiterlesen" data-gr-less="Weniger anzeigen">Weiterlesen</button>'), 5);
});

test('the slider ships its script once and nothing inline that runs on load besides it', async () => {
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
