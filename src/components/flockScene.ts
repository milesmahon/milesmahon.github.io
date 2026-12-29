export interface Photo {
  left: number;
  top: number;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
  portrait: boolean;
}

// The route and canopy are registered to the original image, not the viewport.
export function photoCover(photo: Photo) {
  const scale = Math.max(photo.width / photo.naturalWidth, photo.height / photo.naturalHeight);
  const width = photo.naturalWidth * scale;
  const height = photo.naturalHeight * scale;
  return {
    left: photo.left + (photo.width - width) / 2,
    top: photo.top + (photo.height - height) / 2,
    width,
    height,
  };
}

export const preflight = 9;
export const canopyDepth = 195;

type Point = readonly [number, number, number, number];
type BirdTarget = { x: number; y: number; z: number };
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const smooth = (n: number) => {
  n = clamp(n);
  return n * n * (3 - 2 * n);
};

// Time, image x, image y, distance. The entrance starts out over the canopy;
// the later turns stay above the water, without restarting the entrance.
const route: readonly Point[] = [
  [-9, 1.65, 0.416, 1],
  [-4, 1.37, 0.444, 1],
  [-1, 1.04, 0.468, 1],
  [1, 0.86, 0.495, 1],
  [2.8, 0.72, 0.546, 1],
  [4.4, 0.61, 0.58, 1],
  [5.6, 0.525, 0.585, 0.96],
  [6.65, 0.424, 0.615, 0.81],
  [7.85, 0.352, 0.697, 0.53],
  [9.2, 0.27, 0.744, 0.36],
  [10.5, 0.31, 0.783, 0.27],
  [12, 0.49, 0.773, 0.31],
  [13.5, 0.59, 0.708, 0.45],
  [14.6, 0.49, 0.69, 0.52],
  [16.25, 0.335, 0.735, 0.34],
  [17.9, 0.38, 0.779, 0.27],
  [19, 0.49, 0.773, 0.31],
  [20.5, 0.59, 0.708, 0.45],
  [21.6, 0.49, 0.69, 0.52],
];

function coordinate(t: number, axis: 1 | 2 | 3, i: number) {
  const a = route[i],
    b = route[i + 1];
  const p = route[Math.max(0, i - 1)],
    q = route[Math.min(route.length - 1, i + 2)];
  const step = b[0] - a[0],
    u = clamp((t - a[0]) / step);
  const u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * a[axis] +
    ((u3 - 2 * u2 + u) * step * (b[axis] - p[axis])) / (b[0] - p[0]) +
    (-2 * u3 + 3 * u2) * b[axis] +
    ((u3 - u2) * step * (q[axis] - a[axis])) / (q[0] - a[0])
  );
}

export function guideFlock(target: BirdTarget, elapsed: number) {
  const t = elapsed - 8;
  const loopTime = t < 20.5 ? t : 13.5 + ((t - 13.5) % 7);
  let section = 0;
  while (section < route.length - 2 && loopTime >= route[section + 1][0]) section++;
  const near = smooth((t - 6.7) / 2.1);
  // Independent lags and steering still drive the birds. These offsets let two
  // parts of the flock peel away and come together as it banks.
  const fold = smooth((t - 8.3) / 1.7) * (0.5 - 0.5 * Math.cos((t - 8.3) * 1.25));
  const lobe = Math.tanh(target.z / 45);
  const angle = 0.52 * Math.sin(t * 1.4);
  const rx = target.x / 240,
    ry = target.y / 70;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  target.x =
    (coordinate(loopTime, 1, section) - 0.5) * 1040 +
    (rx * c - ry * s) * (9 + near * 46) +
    fold * lobe * 57;
  target.y =
    (coordinate(loopTime, 2, section) - 0.56) * 1010 +
    (ry * c + rx * s) * (14 + near * 18) +
    fold * lobe * (13 + 10 * Math.sin(t * 1.1));
  target.z = coordinate(loopTime, 3, section) * 290 + target.z * (0.27 + near * 0.28);
}

export const depthScale = (z: number) => 1 / (0.23 + 0.77 * clamp(z / 290, 0.19, 1.25));
