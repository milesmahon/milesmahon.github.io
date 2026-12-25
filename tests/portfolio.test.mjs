import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../worker.mjs';

test('built homepage contains visible content and local responsive assets', async () => {
  const html = await readFile('dist/index.html', 'utf8');
  assert.match(html, /<h1[^>]*>Miles, programmer<\/h1>/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|node_modules|posthog/i);
  const srcset = html.match(/\ssrcset="([^"]+)"/i)?.[1];
  assert.ok(srcset);
  const images = srcset.split(',').map((entry) => entry.trim().split(' ')[0]);
  assert.ok(images.length >= 2);
  for (const image of images) {
    assert.ok((await readFile('dist' + image)).length < 350_000);
  }
});

test('Terrapin waits for playback and supports video seeking', async () => {
  const html = await readFile('dist/terrapin/index.html', 'utf8');
  assert.match(html, /<video[^>]+preload="none"/);
  const url = 'https://milesmahon.com/terrapin/terrapin-desktop-ios.mp4';
  const env = {
    ASSETS: {
      fetch: () => new Response('0123456789', { headers: { 'Content-Type': 'video/mp4' } }),
    },
  };
  for (const [range, status, contentRange, body] of [
    [null, 200, null, '0123456789'],
    ['bytes=0-1', 206, 'bytes 0-1/10', '01'],
    ['bytes=3-5', 206, 'bytes 3-5/10', '345'],
    ['bytes=8-', 206, 'bytes 8-9/10', '89'],
    ['bytes=-3', 206, 'bytes 7-9/10', '789'],
    ['bytes=8-20', 206, 'bytes 8-9/10', '89'],
    ['bytes=10-', 416, 'bytes */10', ''],
  ]) {
    const request = new Request(url, { headers: range ? { Range: range } : {} });
    const response = await worker.fetch(request, env);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('Content-Range'), contentRange);
    assert.equal(await response.text(), body);
  }
});
