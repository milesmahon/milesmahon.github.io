import { Flock } from './flock';

let ctx: OffscreenCanvasRenderingContext2D;
let flock: Flock;
let timer: number | undefined;
let last = 0;
let paused = false;
let interval = 1000 / 30;
let cost = 0;
let ready = false;
let flightTime = 0;
const stagger = 2.6;
const fade = 0.7;
let width = 0,
  height = 0;
const { sin, cos, sqrt, min, max } = Math;

function draw() {
  const compact = width < 768;
  const center = height * 0.55;
  const scale = width / (compact ? 840 : 1000);
  const vertical = min(scale * (compact ? 1.8 : 1), height / 350);
  const size = min(5, max(2.8, scale * 3.4), height / 34);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#171a22';
  ctx.globalAlpha = 1;
  ctx.beginPath();
  const entering = flightTime < stagger + fade;
  let opacity = 1;
  for (let i = 0; i < flock.count; i++) {
    // Array order is independent of position. Stagger by index so entrances
    // scatter across the sky, with adjacent opacity levels batched together.
    if (entering) {
      const age = flightTime - (i / flock.birds.length) * stagger;
      if (age <= 0) break;
      const alpha = Math.round(min(1, age / fade) * 24) / 24;
      if (alpha !== opacity) {
        if (i > 0) ctx.fill();
        ctx.beginPath();
        ctx.globalAlpha = opacity = alpha;
      }
    }
    const b = flock.birds[i];
    const depth = 820 / (820 + b.z);
    const x = width / 2 + scale * depth * b.x;
    const y = center + vertical * depth * b.y;
    const span = size * depth;

    // Project forward and banked wing axes onto the camera plane.
    const speed = sqrt(b.vx * b.vx + b.vz * b.vz + 0.01);
    const forward = span / sqrt(speed * speed + b.vy * b.vy);
    const fx = (b.vx - (b.vz * b.x * depth) / 820) * forward;
    const fy = (b.vy - (b.vz * b.y * depth) / 820) * forward;
    const side = (b.vz + (b.vx * b.x * depth) / 820) / speed;
    // Gliders hold their wings open. Only flapping birds need a sine.
    const stroke = b.phase > 0 ? 0.56 * sin(b.phase) - 0.22 : -0.22;
    const reach = sqrt(1 - stroke * stroke) * span;
    const lift = stroke * span;
    const roll = sin(b.bank),
      level = cos(b.bank);
    const wx = reach * side * level;
    const wy = reach * roll;
    const lx = x - lift * side * roll;
    const ly = y + lift * level;
    const hx = x + fx * 0.17,
      hy = y + fy * 0.17;
    // Swept wingtips, a bent leading edge and a tapered tail.
    ctx.moveTo(x + fx * 0.59, y + fy * 0.59);
    ctx.lineTo(hx + wx * 0.43, hy + wy * 0.43 + lift * 0.25 - span * 0.13);
    ctx.lineTo(lx + wx - fx * 0.3, ly + wy - fy * 0.3);
    ctx.lineTo(x + wx * 0.27 - fx * 0.2, y + wy * 0.27 - fy * 0.2 + span * 0.12);
    ctx.lineTo(x - fx * 0.66, y - fy * 0.66 + span * 0.1);
    ctx.lineTo(x - wx * 0.27 - fx * 0.2, y - wy * 0.27 - fy * 0.2 + span * 0.12);
    ctx.lineTo(lx - wx - fx * 0.3, ly - wy - fy * 0.3);
    ctx.lineTo(hx - wx * 0.43, hy - wy * 0.43 + lift * 0.25 - span * 0.13);
  }
  // fill closes all the subpaths. Calling closePath per bird repeatedly
  // recomputes bounds for the entire growing path in some browsers.
  ctx.fill();
}

function frame() {
  const now = performance.now();
  if (last && !paused) {
    const dt = min(0.05, (now - last) / 1000);
    flightTime += dt;
    flock.step(dt);
  }
  draw();
  if (!ready) {
    self.postMessage('ready');
    ready = true;
  }
  if (paused) return;
  last = now;
  const elapsed = performance.now() - now;
  cost += (elapsed - cost) * 0.05;
  // Leave room for compositing on devices with slow software canvases.
  if (cost > 7 && flock.count > 180) {
    flock.count = max(180, Math.floor(flock.count * 0.8));
    interval = 1000 / 24;
    cost = 0;
  }
  timer = self.setTimeout(frame, max(1, interval - elapsed));
}

type Command =
  | { surface: OffscreenCanvas; paused: boolean }
  | { width: number; height: number; scale: number }
  | { paused: boolean };

self.onmessage = ({ data }: MessageEvent<Command>) => {
  clearTimeout(timer);
  last = 0;
  if ('surface' in data) {
    const context = data.surface.getContext('2d');
    if (!context) throw new Error('Offscreen 2D canvas unavailable');
    ctx = context;
    paused = data.paused;
    return;
  }
  if ('width' in data) {
    width = data.width;
    height = data.height;
    if (!width || !height) return;
    const dpr = min(data.scale, sqrt(1100000 / (width * height)));
    ctx.canvas.width = Math.round(width * dpr);
    ctx.canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    flock ??= new Flock(min(820, max(320, Math.round(width * 0.74))));
    frame();
  } else {
    paused = data.paused;
    if (flock && !paused && width && height) frame();
  }
};
