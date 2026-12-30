import { photoCover, type Photo } from './flockScene';
import { canopyDepth, cameraDistance, eyeHeight, Flock, textPlane } from './flock';

let far: OffscreenCanvasRenderingContext2D;
let near: OffscreenCanvasRenderingContext2D;
let hadNearBirds = false;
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

let cover: ReturnType<typeof photoCover>;
let portrait = false;
const masks = new Map<boolean, ImageBitmap | null>();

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

function draw() {
  far.clearRect(0, 0, width, height);
  if (hadNearBirds) near.clearRect(0, 0, width, height);
  hadNearBirds = false;
  far.fillStyle = 'rgba(24, 27, 35, 0.87)';
  near.fillStyle = '#101219';
  const mask = masks.get(portrait);
  if (mask && flightTime < 9) {
    drawLayer(true);
    // The canopy mask only occludes birds that are still beyond the trees.
    far.globalAlpha = 1;
    far.globalCompositeOperation = 'destination-out';
    far.drawImage(
      mask,
      cover.left,
      cover.top + cover.height * 0.505,
      cover.width,
      (cover.height * mask.height) / 1200,
    );
    far.globalCompositeOperation = 'source-over';
  }
  drawLayer(false);
}

function drawLayer(behindTrees: boolean) {
  const compact = width < 768;
  const scale = width / (compact ? 930 : 1100);
  const vertical = height / (compact ? 675 : 560);
  const size = min(6, max(3.5, scale * 4.6), height / 58);
  far.globalAlpha = 1;
  far.beginPath();
  const entering = flightTime < stagger + fade;
  let opacity = 1;
  for (let i = 0; i < flock.count; i++) {
    const b = flock.birds[i];
    const occludedByTrees = b.z > canopyDepth;
    if (occludedByTrees !== behindTrees) continue;
    // Array order is independent of position. Stagger by index so entrances
    // scatter across the sky, with adjacent opacity levels batched together.
    if (entering) {
      const age = flightTime - (i / flock.birds.length) * stagger;
      if (age <= 0) break;
      const alpha = Math.round(min(1, age / fade) * 24) / 24;
      if (alpha !== opacity) {
        if (i > 0) far.fill();
        far.beginPath();
        far.globalAlpha = opacity = alpha;
      }
    }
    const depth = cameraDistance / max(38, cameraDistance + b.z);
    let x = width / 2 + scale * depth * b.x;
    let y = height / 2 + vertical * depth * (b.y - eyeHeight);
    let span = size * depth;
    // Anchor distant birds to the cropped photo. Ease into the camera's
    // perspective as they leave the canopy and approach the headline.
    if (b.z > 150) {
      const u = min(1, (b.z - 150) / 135);
      const blend = u * u * (3 - 2 * u);
      x += (cover.left + cover.width * (0.5 + b.x / 1100) - x) * blend;
      y += (cover.top + cover.height * (0.5 + (b.y - eyeHeight) / 560) - y) * blend;
      span *= 1 - 0.2 * blend;
    }
    if (behindTrees && y > cover.top + cover.height * 0.68) continue;
    if (x < -2 * span || x > width + 2 * span || y < -2 * span || y > height + 2 * span) continue;

    // Project forward and banked wing axes onto the camera plane.
    const speed = sqrt(b.vx * b.vx + b.vz * b.vz + 0.01);
    const forward = span / sqrt(speed * speed + b.vy * b.vy);
    const fx = (b.vx - (b.vz * b.x * depth) / cameraDistance) * forward;
    const fy = (b.vy - (b.vz * (b.y - eyeHeight) * depth) / cameraDistance) * forward;
    const side = (b.vz + (b.vx * b.x * depth) / cameraDistance) / speed;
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
    if (b.z < textPlane) {
      hadNearBirds = true;
      near.globalAlpha = opacity;
      drawCloseBird(x, y, span, fx, fy, wx, wy, lx - x, ly - y);
      continue;
    }
    const ctx = far;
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
  far.fill();
}

// The close silhouettes need a curved leading edge, a head and a fanned
// tail. Use separate paths so overlapping wings never punch holes in the body.
function drawCloseBird(
  x: number,
  y: number,
  span: number,
  fx: number,
  fy: number,
  wx: number,
  wy: number,
  liftX: number,
  liftY: number,
) {
  const angle = Math.atan2(fy, fx);
  const nx = -sin(angle) * span,
    ny = cos(angle) * span;
  const length = sqrt(fx * fx + fy * fy);
  near.beginPath();
  near.ellipse(x, y, 0.36 * length + 0.08 * span, 0.092 * span, angle, 0, 2 * Math.PI);
  near.fill();
  near.beginPath();
  near.arc(x + 0.37 * fx, y + 0.37 * fy, span * 0.082, 0, Math.PI * 2);
  near.fill();
  near.beginPath();
  near.moveTo(x + 0.34 * fx - 0.05 * nx, y + 0.34 * fy - 0.05 * ny);
  near.lineTo(x + 0.57 * fx, y + 0.57 * fy);
  near.lineTo(x + 0.34 * fx + 0.05 * nx, y + 0.34 * fy + 0.05 * ny);
  near.moveTo(x - 0.18 * fx, y - 0.18 * fy);
  near.lineTo(x - 0.62 * fx + 0.12 * nx, y - 0.62 * fy + 0.12 * ny);
  near.lineTo(x - 0.58 * fx, y - 0.58 * fy);
  near.lineTo(x - 0.62 * fx - 0.12 * nx, y - 0.62 * fy - 0.12 * ny);
  near.fill();

  for (let sign = -1; sign <= 1; sign += 2) {
    const dx = sign * wx,
      dy = sign * wy;
    const elbowX = x + dx * 0.46 + liftX * 0.32;
    const elbowY = y + dy * 0.46 + liftY * 0.32 - span * 0.15;
    near.beginPath();
    near.moveTo(x + fx * 0.19, y + fy * 0.19);
    near.quadraticCurveTo(
      elbowX + fx * 0.43,
      elbowY + fy * 0.43,
      x + dx + liftX - fx * 0.35,
      y + dy + liftY - fy * 0.35,
    );
    near.quadraticCurveTo(
      elbowX + dx * 0.21 - fx * 0.16,
      elbowY + dy * 0.21 - fy * 0.16 + span * 0.17,
      x - fx * 0.22,
      y - fy * 0.22 + span * 0.07,
    );
    near.fill();
  }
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
  | { surface: OffscreenCanvas; near: OffscreenCanvas; paused: boolean }
  | { width: number; height: number; scale: number; photo: Photo }
  | { paused: boolean };

self.onmessage = ({ data }: MessageEvent<Command>) => {
  clearTimeout(timer);
  last = 0;
  if ('surface' in data) {
    const background = data.surface.getContext('2d');
    const foreground = data.near.getContext('2d');
    if (!background || !foreground) throw new Error('Offscreen 2D canvas unavailable');
    far = background;
    near = foreground;
    paused = data.paused;
    return;
  }
  if ('width' in data) {
    width = data.width;
    height = data.height;
    if (!width || !height) return;
    cover = photoCover(data.photo);
    portrait = data.photo.portrait;
    if (flightTime < 9) loadMask(portrait);
    const dpr = min(data.scale, sqrt(1100000 / (width * height)));
    for (const ctx of [far, near]) {
      ctx.canvas.width = Math.round(width * dpr);
      ctx.canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    flock ??= new Flock(min(820, max(320, Math.round(width * 0.74))));
    frame();
  } else {
    paused = data.paused;
    if (flock && !paused && width && height) frame();
  }
};
