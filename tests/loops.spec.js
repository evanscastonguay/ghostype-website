// @ts-check
// Silent loops: the home page's gesture loop and the Tutorial's motion steps (Tab, hotkey, Undo).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { currentTime, WALKTHROUGHS, MEDIA } = require('./helpers');

const ROOT = path.resolve(__dirname, '..');
const KB = 1024;
const LOOP_BUDGET = 400 * KB; // per loop file, and per page for the one encoding a browser fetches
const POSTER_BUDGET = 60 * KB;

// Where the loops go. The other Tutorial steps keep their screenshots.
const LOOPS = { '/': ['.hero'], '/tutorial': ['#what', '#triggers', '#organise'] };
for (const w of WALKTHROUGHS) LOOPS[w.path] = ['.hero'];
// The pause control speaks the page's language: English, or the Walkthrough's own.
const ENGLISH_LABELS = { pause: 'Pause the animation', play: 'Play the animation' };
const labels = pagePath => WALKTHROUGHS.find(w => w.path === pagePath)?.loop ?? ENGLISH_LABELS;
const STILLS = ['#create', '#skills'];

/** Records the loop files (.mp4) the page fetches. */
function recordVideo(page) {
  const urls = new Set();
  page.on('request', r => { if (r.url().endsWith('.mp4')) urls.add(new URL(r.url()).pathname); });
  return urls;
}

const bytes = urlPath => fs.statSync(path.join(ROOT, urlPath)).size;

for (const [pagePath, places] of Object.entries(LOOPS)) {
  for (const place of places) {
    test(`${pagePath} ${place}: a silent loop that autoplays muted and loops`, async ({ page }) => {
      await page.goto(pagePath);
      const video = page.locator(`${place} .loop video`);
      await expect(video).toHaveCount(1);
      await video.scrollIntoViewIfNeeded();
      await expect(video).toHaveJSProperty('muted', true);
      await expect(video).toHaveJSProperty('loop', true);
      await expect(video).toHaveAttribute('playsinline', '');
      await expect(video).toHaveAttribute('aria-label', /.{20,}/);
      await expect.poll(() => currentTime(video)).toBeGreaterThan(0.3);
      await expect(video).toHaveJSProperty('paused', false);
    });

    test(`${pagePath} ${place}: the loop can be paused and played again`, async ({ page }) => {
      await page.goto(pagePath);
      const loop = page.locator(`${place} .loop`);
      await loop.scrollIntoViewIfNeeded();
      const video = loop.locator('video');
      await expect(video).toHaveJSProperty('paused', false);
      await loop.getByRole('button', { name: labels(pagePath).pause }).click();
      await expect(video).toHaveJSProperty('paused', true);
      const at = await currentTime(video);
      await page.waitForTimeout(400);
      expect(await currentTime(video)).toBe(at);
      await loop.getByRole('button', { name: labels(pagePath).play }).click();
      await expect(video).toHaveJSProperty('paused', false);
    });
  }

  test(`${pagePath}: with reduced motion the posters show and nothing animates`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const fetched = recordVideo(page);
    await page.goto(pagePath);
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const videos = page.locator('.loop video');
    await expect(videos).toHaveCount(places.length);
    for (const video of await videos.all()) {
      await expect(video).toHaveJSProperty('paused', true);
      expect(await currentTime(video)).toBe(0);
      const poster = await video.getAttribute('poster');
      expect(poster).toBeTruthy();
      const response = await page.request.get(String(poster));
      expect(response.ok()).toBe(true);
    }
    expect([...fetched]).toEqual([]);
    // No CSS animation or transition runs either.
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test(`${pagePath}: page weight — one encoding per loop, at most 400 KB of loops`, async ({ page }) => {
    const fetched = recordVideo(page);
    await page.goto(pagePath);
    for (const place of places) {
      const loop = page.locator(`${place} .loop`);
      await loop.scrollIntoViewIfNeeded();
      await expect.poll(() => currentTime(loop.locator('video'))).toBeGreaterThan(0);
    }
    // Chromium plays AV1, so it fetches the AV1 file of each loop and never the H.264 one.
    expect([...fetched].every(u => u.endsWith('.av1.mp4')), [...fetched].join(', ')).toBe(true);
    const sources = await page.locator('.loop video').evaluateAll(vs => vs.map(v => new URL(/** @type {HTMLVideoElement} */ (v).currentSrc).pathname));
    expect([...fetched].sort()).toEqual([...new Set(sources)].sort());
    expect([...fetched].reduce((sum, u) => sum + bytes(u), 0)).toBeLessThanOrEqual(places.length * LOOP_BUDGET);
  });
}

test('every loop is AV1 with an H.264 fallback and a poster, silent, and within budget', async ({ page }) => {
  for (const pagePath of Object.keys(LOOPS)) {
    await page.goto(pagePath);
    const loops = await page.locator('.loop video').evaluateAll(vs => vs.map(v => ({
      poster: v.getAttribute('poster'),
      width: Number(v.getAttribute('width')),
      height: Number(v.getAttribute('height')),
      sources: [...v.querySelectorAll('source')].map(s => ({ src: s.getAttribute('src'), type: s.getAttribute('type') }))
    })));
    expect(loops.length).toBeGreaterThan(0);
    for (const loop of loops) {
      expect(loop.sources).toHaveLength(2);
      const [av1, h264] = loop.sources;
      expect(av1.type).toMatch(/^video\/mp4; codecs="?av01/);
      expect(h264.type).toMatch(/^video\/mp4; codecs="?avc1/);
      for (const { src } of loop.sources) {
        const file = fs.readFileSync(path.join(ROOT, String(src)));
        expect(file.length, String(src)).toBeLessThanOrEqual(LOOP_BUDGET);
        expect(file.includes('mp4a'), `${src} has no audio track`).toBe(false);
        expect(file.includes('moov') && file.indexOf('moov') < file.indexOf('mdat'), `${src} is fast-start`).toBe(true);
      }
      expect(fs.readFileSync(path.join(ROOT, String(av1.src))).includes('av01')).toBe(true);
      expect(fs.readFileSync(path.join(ROOT, String(h264.src))).includes('avc1')).toBe(true);
      expect(bytes(String(loop.poster)), String(loop.poster)).toBeLessThanOrEqual(POSTER_BUDGET);
      // The poster is a frame of the loop, at the loop's size.
      const size = await page.evaluate(async src => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }, String(loop.poster));
      expect(size).toEqual([loop.width, loop.height]);
    }
  }
});

test('/tutorial: the Tab, hotkey and Undo steps use loops; the other steps keep their screenshots', async ({ page }) => {
  await page.goto('/tutorial');
  for (const place of LOOPS['/tutorial']) {
    await expect(page.locator(`${place} .chapter-picture video`)).toHaveCount(1);
    await expect(page.locator(`${place} .chapter-picture img`)).toHaveCount(0);
  }
  for (const place of STILLS) {
    await expect(page.locator(`${place} .chapter-picture img`)).toHaveCount(1);
    await expect(page.locator(`${place} .chapter-picture video`)).toHaveCount(0);
  }
});

test('every Loop file, poster and step image in the Media record is in assets/', () => {
  const files = [...MEDIA.loops.flatMap(l => [...l.files, l.poster]), ...MEDIA.images, MEDIA.promo.thumbnail, MEDIA.tutorial.thumbnail];
  for (const file of files) expect(fs.existsSync(path.join(ROOT, 'assets', file)), file).toBe(true);
});
