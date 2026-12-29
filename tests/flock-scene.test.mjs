import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Flock } from '../src/components/flock.ts';
import {
  canopyDepth,
  depthScale,
  guideFlock,
  photoCover,
  preflight,
} from '../src/components/flockScene.ts';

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

test('the entrance passes behind the canopy before the flock grows over the water', () => {
  const entering = { x: 0, y: 0, z: 0 },
    foreground = { ...entering };
  guideFlock(entering, 11);
  guideFlock(foreground, 18);
  assert.ok(entering.x > 104 && entering.z > canopyDepth);
  assert.ok(foreground.y > 160 && foreground.z < canopyDepth);
  assert.ok(depthScale(foreground.z) > 2 * depthScale(entering.z));
});

test('successive passes stay in the water and do not jump at the loop seam', () => {
  function sample(t) {
    const point = { x: 0, y: 0, z: 0 };
    guideFlock(point, t);
    return point;
  }
  for (let t = 22; t < 50; t += 0.1) {
    const point = sample(t);
    assert.ok(point.y > 120 && point.y < 230 && point.z < canopyDepth);
    assert.ok(Math.abs(sample(t + 0.01).x - point.x) < 3);
  }
});

test('the live flock turns in both directions after coming forward', () => {
  let seed = 197912;
  const flock = new Flock(270, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  flock.shapeRoute = guideFlock;
  let approaching = false,
    turnsRight = false,
    turnsLeft = false;
  for (let i = 0; i < (preflight + 20) * 48; i++) {
    flock.step(1 / 48);
    if (i % 48 || i < 17 * 48) continue;
    const mean = (axis) => flock.birds.reduce((total, bird) => total + bird[axis], 0) / flock.count;
    if (mean('y') > 140 && mean('z') < canopyDepth) {
      approaching = true;
      turnsRight ||= mean('vx') > 40;
      turnsLeft ||= mean('vx') < -40;
    }
  }
  assert.ok(approaching && turnsRight && turnsLeft);
});
