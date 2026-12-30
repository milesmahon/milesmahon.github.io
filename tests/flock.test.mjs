import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cameraDistance, eyeHeight, Flock, textPlane } from '../src/components/flock.ts';

test('a close pass crosses both sides of the headline and rejoins the flock', () => {
  let seed = 123;
  const flock = new Flock(320, () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  let front = false;
  let behind = false;
  let largest = 0;
  for (let frame = 0; frame < 450; frame++) {
    flock.step(1 / 30);
    for (const bird of flock.birds) {
      assert.ok(cameraDistance + bird.z > 38);
      const depth = cameraDistance / (cameraDistance + bird.z);
      largest = Math.max(largest, depth);
      if (Math.abs(bird.x * depth) > 100 || Math.abs((bird.y - eyeHeight) * depth) > 25) continue;
      if (bird.z < textPlane) front = true;
      else behind = true;
    }
  }
  assert.ok(front && behind);
  assert.ok(largest > 5);
  assert.ok(flock.birds.every((bird) => bird.z > textPlane));
});

test('birds separate, align and cohere across cells in depth', () => {
  const acceleration = (distance, speed = 0) => {
    const flock = new Flock(2, () => 0.5);
    const [a, b] = flock.birds;
    Object.assign(a, { x: 0, y: 0, z: -1, vx: 0, vy: 0, vz: 0, lag: 0, orbit: 0, group: 1 });
    Object.assign(b, { x: 0, y: 0, z: distance - 1, vx: speed, vy: 0, vz: 0 });
    flock.step(1 / 30);
    return a;
  };
  const alone = acceleration(100);
  assert.ok(acceleration(6).az < alone.az);
  assert.ok(acceleration(22).az > alone.az);
  assert.ok(acceleration(22, 30).ax > alone.ax);
  // A full grid wrap aliases a near cell but must not affect steering.
  assert.equal(acceleration(16 * 32 + 6).az, alone.az);
});

test('each route varies while birds alternate between flapping and gliding', () => {
  const a = new Flock(1, () => 0.2);
  const b = new Flock(1, () => 0.7);
  // Match the individual bird so only the route differs.
  Object.assign(b.birds[0], a.birds[0]);
  a.step(1 / 30);
  b.step(1 / 30);
  assert.notEqual(a.birds[0].ax, b.birds[0].ax);
  let gliding = 0;
  for (let i = 0; i < 180; i++) {
    a.step(1 / 30);
    if (a.birds[0].phase <= 0) gliding++;
  }
  assert.ok(gliding > 90 && gliding < 160);
});

test('the flock stays finite through tight turns and a reduced bird budget', () => {
  const flock = new Flock(320);
  for (let i = 0; i < 480; i++) {
    if (i === 240) flock.count = 180;
    flock.step(i % 2 ? 1 / 30 : 0.05);
    for (let j = 0; j < flock.count; j++) {
      const b = flock.birds[j];
      assert.ok(Math.abs(b.x) < 600 && Math.abs(b.y - eyeHeight) < 220 && Math.abs(b.z) < 500);
      assert.ok(Math.abs(b.bank) <= 1);
    }
  }
});
