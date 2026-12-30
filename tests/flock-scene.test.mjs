import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  cameraDistance,
  canopyDepth,
  eyeHeight,
  Flock,
  textPlane,
} from '../src/components/flock.ts';
import { photoCover } from '../src/components/flockScene.ts';

test('centered cover keeps masks and flight in the same coordinate space as the hero', () => {
  const desktop = photoCover({
    left: 0,
    top: 0,
    width: 1088,
    height: 588,
    naturalWidth: 1600,
    naturalHeight: 1200,
    portrait: false,
  });
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(desktop).map(([key, value]) => [key, Math.round(value * 100) / 100]),
    ),
    { left: 0, top: -114, width: 1088, height: 816 },
  );
  const phone = photoCover({
    left: 0,
    top: -88,
    width: 390,
    height: 844,
    naturalWidth: 900,
    naturalHeight: 1200,
    portrait: true,
  });
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(phone).map(([key, value]) => [key, Math.round(value * 100) / 100]),
    ),
    { left: -121.5, top: -88, width: 633, height: 844 },
  );
  for (const [variant, w, h] of [
    ['1600', 1600, 210],
    ['portrait', 900, 211],
  ]) {
    const asset = readFileSync(
      new URL('../public/img/canopy-' + variant + '.png', import.meta.url),
    );
    assert.equal(asset.readUInt32BE(16), w);
    assert.equal(asset.readUInt32BE(20), h);
    assert.equal(asset[25], 6, 'mask uses RGBA');
  }
});

test('one flock emerges from the trees, passes the viewer once and stays behind the title', () => {
  let seed = 197912;
  const flock = new Flock(320, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  assert.ok(flock.birds.every((b) => b.z > canopyDepth));
  const mean = (axis) => flock.birds.reduce((sum, b) => sum + b[axis], 0) / flock.count;
  assert.ok(mean('x') > 150 && mean('y') > eyeHeight + 40);

  let closest = 0;
  let behindTitle = 0;
  let turnsLeft = false;
  let turnsRight = false;
  for (let frame = 0; frame < 40 * 30; frame++) {
    flock.step(1 / 30);
    const settled = frame >= 15 * 30;
    for (const bird of flock.birds) {
      const depth = cameraDistance / (cameraDistance + bird.z);
      closest = Math.max(closest, depth);
      if (settled) {
        assert.ok(bird.z > textPlane && bird.z < canopyDepth);
        if (Math.abs(bird.x * depth) < 100 && Math.abs((bird.y - eyeHeight) * depth) < 25)
          behindTitle++;
      }
    }
    if (settled && frame % 30 === 0) {
      turnsLeft ||= mean('vx') < -20;
      turnsRight ||= mean('vx') > 20;
    }
  }
  assert.ok(closest > 5 && behindTitle > 0 && turnsLeft && turnsRight);
});
