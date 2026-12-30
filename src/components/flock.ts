// Each cell is one interaction radius wide. Wrapped indices keep the table
// fixed-size. The 3D distance check rejects birds in aliased cells.
const radius = 32;
const cell = (x: number, y: number, z: number) => (x & 31) | ((y & 15) << 5) | ((z & 15) << 9);
const { sin, cos, sqrt, floor, PI } = Math;
const beatEnd = 4 * PI;
export const cameraDistance = 520;
export const textPlane = -250;
export const eyeHeight = 110;
export const canopyDepth = 195;
const passTime = 7.5;
type Lane = 'flock' | 'near' | 'middle';

function smooth(value: number) {
  const u = Math.min(1, Math.max(0, value));
  return u * u * (3 - 2 * u);
}

// The flock shares a route, but each bird samples it at a different time.
// Independent phases, speeds and a wandering heading vary the sweeps and turns.
function flightPath(random: () => number) {
  const angle = () => random() * 2 * PI;
  const heading = angle(),
    climb = angle(),
    depth = angle(),
    fork = angle(),
    drift = angle();
  const sweepRate = 0.33 + random() * 0.13;
  const climbRate = 1.04 + random() * 0.51;
  const depthRate = 0.48 + random() * 0.24;
  const direction = random() < 0.5 ? 1 : -1;

  return (
    t: number,
    group: number,
    orbit: number,
    lane: Lane,
    target: { x: number; y: number; z: number },
  ) => {
    const split = group * (1 - cos(t * 0.64 + fork)) * 0.5;
    const swirl = orbit + t * 1.1;
    const sweep = heading + t * sweepRate + 0.52 * sin(t * 0.43 + drift);
    // The settled flock banks around the title, always behind the text plane.
    target.x =
      150 * sin(sweep) + 35 * sin(t * 0.74 + climb) + 50 * split * cos(t + depth) + 42 * cos(swirl);
    target.y =
      eyeHeight -
      15 +
      28 * sin(t * climbRate + climb) +
      32 * split * sin(t * 1.6 + heading) +
      32 * sin(swirl);
    target.z = 84 * sin(t * depthRate + depth) + 55 * split + 35 * cos(swirl + t * 0.84);

    // One pass toward the viewer. Most birds bank just behind the letters,
    // while a few come close to the camera before rejoining the same flock.
    const offset = t - passTime;
    if (Math.abs(offset) < 4.5) {
      const approach = 0.5 + 0.5 * cos((PI * offset) / 4.5);
      if (lane === 'flock') {
        target.z += (-126 + 38 * cos(orbit) - target.z) * approach;
      } else {
        const close = lane === 'near';
        const x = direction * offset * (close ? 82 : 117) + 32 * cos(orbit);
        const y = eyeHeight + 34 * sin(orbit) + 17 * sin(offset * 1.3 + fork);
        const z = close ? -395 - 65 * cos(orbit + fork) : -86 - 70 * cos(orbit);
        target.x += (x - target.x) * approach;
        target.y += (y - target.y) * approach;
        target.z += (z - target.z) * approach;
      }
    }

    // Start within the right shoreline canopy, then rise above the treetops.
    // Each bird's lag carries this turn through the flock without a reset.
    if (t < 6) {
      const emerging = 1 - smooth((t - 2) / 4);
      const x = 240 + 18 * sin(drift) - 51 * t + 28 * cos(swirl);
      const y = eyeHeight + 78 - 120 * smooth((t + 0.25) / 4.5) + 16 * sin(swirl);
      const z = 335 + 32 * cos(orbit);
      target.x += (x - target.x) * emerging;
      target.y += (y - target.y) * emerging;
      target.z += (z - target.z) * emerging;
    }
  };
}

export class Flock {
  private heads = new Int32Array(32 * 16 * 16);
  private next: Int32Array;
  private time = 0;
  private nextSteer = 0;
  private route;
  private target = { x: 0, y: 0, z: 0 };
  readonly birds;
  count: number;

  constructor(count: number, random = Math.random) {
    this.next = new Int32Array(count);
    this.count = count;
    this.route = flightPath(random);
    this.birds = Array.from({ length: count }, (_, i) => {
      const lag = (random() + random() - 1) * 2.35;
      const group = random() < 0.38 ? -1 : 1;
      const orbit = random() * 2 * PI;
      // Keep the near group sparse so a pass only briefly obscures the text.
      const lane: Lane = i % 32 === 0 ? 'near' : i % 12 === 3 ? 'middle' : 'flock';
      // Start already moving along this visit's route.
      this.route(lag - 0.1, group, orbit, lane, this.target);
      const { x, y, z } = this.target;
      this.route(lag, group, orbit, lane, this.target);
      const glide = 14 + random() * 22;
      return {
        x: this.target.x + (random() - 0.5) * 70,
        y: this.target.y + (random() - 0.5) * 42,
        z: this.target.z + (random() - 0.5) * 70,
        vx: (this.target.x - x) * 10,
        vy: (this.target.y - y) * 10,
        vz: (this.target.z - z) * 10,
        ax: 0,
        ay: 0,
        az: 0,
        neighbors: 0,
        bank: 0,
        lag,
        group,
        lane,
        orbit,
        glide,
        phase: random() * (beatEnd + glide) - glide,
        beat: 17 + random() * 5,
      };
    });
  }

  private steer() {
    const { birds, count, heads, next } = this;
    heads.fill(-1);
    for (let i = 0; i < count; i++) {
      const b = birds[i];
      b.ax = b.ay = b.az = b.neighbors = 0;
      const cx = floor(b.x / radius),
        cy = floor(b.y / radius),
        cz = floor(b.z / radius);
      // Insert after searching. Each pair contributes equal and opposite
      // steering forces, so we only need to visit it once.
      let checks = 0;
      neighbors: for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          for (let z = cz - 1; z <= cz + 1; z++) {
            for (let j = heads[cell(x, y, z)]; j !== -1; j = next[j]) {
              if (++checks > 128) break neighbors;
              const other = birds[j];
              const dx = other.x - b.x,
                dy = other.y - b.y,
                dz = other.z - b.z;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= radius * radius) continue;
              // Cohesion and alignment, with stronger separation up close.
              const pull = d2 < 169 ? 1.8 * (1 - 76 * (13 / sqrt(d2 + 0.01) - 1)) : 1.8;
              const fx = dx * pull + 2 * (other.vx - b.vx);
              const fy = dy * pull + 2 * (other.vy - b.vy);
              const fz = dz * pull + 2 * (other.vz - b.vz);
              b.ax += fx;
              b.ay += fy;
              b.az += fz;
              other.ax -= fx;
              other.ay -= fy;
              other.az -= fz;
              b.neighbors++;
              other.neighbors++;
            }
          }
        }
      }
      const key = cell(cx, cy, cz);
      next[i] = heads[key];
      heads[key] = i;
    }
    for (let i = 0; i < count; i++) {
      const b = birds[i];
      const weight = 1 / Math.max(1, b.neighbors);
      this.route(this.time + b.lag, b.group, b.orbit, b.lane, this.target);
      b.ax = b.ax * weight + 3.8 * (this.target.x - b.x) - 2.7 * b.vx;
      b.ay = b.ay * weight + 3.8 * (this.target.y - b.y) - 2.7 * b.vy;
      b.az = b.az * weight + 3.8 * (this.target.z - b.z) - 2.7 * b.vz;
    }
  }

  step(dt: number) {
    this.time += dt;
    // Reuse steering between updates while integrating motion on every frame.
    if (this.time >= this.nextSteer) {
      this.steer();
      this.nextSteer += 1 / 15;
    }
    const { birds, count } = this;
    for (let i = 0; i < count; i++) {
      const b = birds[i];
      const turn = (b.vx * b.az - b.vz * b.ax) / (40 + sqrt(b.vx * b.vx + b.vz * b.vz));
      b.bank += (Math.max(-1, Math.min(1, turn * 0.009)) - b.bank) * dt * 5;
      const impulse = dt * Math.min(1, 320 / sqrt(b.ax * b.ax + b.ay * b.ay + b.az * b.az + 1));
      b.vx += b.ax * impulse;
      b.vy += b.ay * impulse;
      b.vz += b.az * impulse;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      // Two beats followed by an individual glide (negative phase).
      b.phase += dt * b.beat;
      if (b.phase >= beatEnd) b.phase -= beatEnd + b.glide;
    }
  }
}
