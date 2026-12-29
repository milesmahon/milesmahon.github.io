import { Flock } from './flock';
import {
  canopyDepth,
  depthScale,
  guideFlock,
  photoCover,
  preflight,
  type Photo,
} from './flockScene';

let ctx: OffscreenCanvasRenderingContext2D;
let flock: Flock;
let timer: number | undefined;
let last = 0;
let paused = false;
let interval = 1000 / 30;
let cost = 0;
let ready = false;
let flightTime = 0;
let width = 0,
  height = 0;
let cover: ReturnType<typeof photoCover>;
let portrait = false;
const masks = new Map<boolean, ImageBitmap | null>();
const { sin, sqrt, min, max } = Math;

function loadMask(portrait: boolean) {
  if (masks.has(portrait)) return;
  masks.set(portrait, null);
  fetch(portrait ? '/img/canopy-portrait.png' : '/img/canopy-1600.png')
    .then((response) => {
      if (!response.ok) throw new Error('Canopy mask unavailable');
      return response.blob();
    })
    .then((blob) => createImageBitmap(blob))
    .then((bitmap) => {
      masks.set(portrait, bitmap);
    })
    .catch(() => {
      // Near birds are still safe to draw if the far layer cannot be masked.
    });
}

function drawLayer(far: boolean, count: number, opacity: number) {
  const px = cover.width / 1040,
    py = cover.height / 1010;
  const centerX = cover.left + cover.width * 0.5;
  const centerY = cover.top + cover.height * 0.56;
  const size = width < 768 ? 1.28 : 1.7;
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const b = flock.birds[i];
    if (b.z > canopyDepth !== far) continue;
    const x = centerX + px * b.x,
      y = centerY + py * b.y;
    const span = size * depthScale(b.z);
    if (x < -span || y < -span || x > width + span || y > height + span) continue;

    const vx = b.vx * px,
      vy = b.vy * py;
    const speed = sqrt(vx * vx + vy * vy + 0.01);
    const fx = (vx * span) / speed,
      fy = (vy * span) / speed;
    const stroke = b.phase > 0 ? 0.56 * sin(b.phase) - 0.22 : -0.22;
    const reach = sqrt(1 - stroke * stroke) * (0.65 + (0.35 * Math.abs(vx)) / speed);
    const wx = -fy * reach;
    const wy = fx * reach * 0.74 + span * sin(b.bank) * 0.63;
    const lift = span * stroke * 0.61;
    ctx.moveTo(x + fx * 0.59, y + fy * 0.59);
    ctx.lineTo(x + fx * 0.17 + wx * 0.43, y + fy * 0.17 + wy * 0.43 + lift * 0.43 - span * 0.1);
    ctx.lineTo(x - fx * 0.29 + wx, y - fy * 0.29 + wy + lift);
    ctx.lineTo(x - fx * 0.2 + wx * 0.27, y - fy * 0.2 + wy * 0.27 + lift * 0.27 + span * 0.12);
    ctx.lineTo(x - fx * 0.66, y - fy * 0.66 + span * 0.1);
    ctx.lineTo(x - fx * 0.2 - wx * 0.27, y - fy * 0.2 - wy * 0.27 + lift * 0.27 + span * 0.12);
    ctx.lineTo(x - fx * 0.29 - wx, y - fy * 0.29 - wy + lift);
    ctx.lineTo(x + fx * 0.17 - wx * 0.43, y + fy * 0.17 - wy * 0.43 + lift * 0.43 - span * 0.1);
  }
  ctx.fill();
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#171a22';
  const opacity = min(1, flightTime / 0.8);
  const count = min(flock.count, Math.ceil((flock.count * flightTime) / 1.8));
  const mask = masks.get(portrait);
  if (mask) {
    drawLayer(true, count, opacity * 0.82);
    // Erase only distant birds, not the foreground flock or the photo.
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(
      mask,
      cover.left,
      cover.top + cover.height * 0.505,
      cover.width,
      (cover.height * mask.height) / 1200,
    );
    ctx.globalCompositeOperation = 'source-over';
  }
  drawLayer(false, count, opacity);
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
  if (cost > 7 && flock.count > 150) {
    flock.count = max(150, Math.floor(flock.count * 0.8));
    interval = 1000 / 24;
    cost = 0;
  }
  timer = self.setTimeout(frame, max(1, interval - elapsed));
}

type Command =
  | { surface: OffscreenCanvas; paused: boolean }
  | { width: number; height: number; scale: number; photo: Photo }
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
    if (!width || !height || !data.photo.width || !data.photo.height) return;
    cover = photoCover(data.photo);
    portrait = data.photo.portrait;
    loadMask(portrait);
    const dpr = min(data.scale, sqrt(1100000 / (width * height)));
    ctx.canvas.width = Math.round(width * dpr);
    ctx.canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!flock) {
      flock = new Flock(min(270, max(200, Math.round(width * 0.54))));
      flock.shapeRoute = guideFlock;
      // Settle the flock offscreen so the first visible birds are already in flight.
      for (let i = 0; i < preflight * 48; i++) flock.step(1 / 48);
    }
    frame();
  } else {
    paused = data.paused;
    if (flock && !paused && width && height) frame();
  }
};
