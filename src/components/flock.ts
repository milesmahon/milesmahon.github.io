// Each cell is one interaction radius wide. Wrapped indices keep the table
// fixed-size. The 3D distance check rejects birds in aliased cells.
const radius = 32;
const cell = (x: number, y: number, z: number) => (x & 31) | ((y & 15) << 5) | ((z & 15) << 9);
const { sin, cos, sqrt, random, floor } = Math;

export class Flock {
  private heads = new Int32Array(32 * 16 * 16);
  private next: Int32Array;
  private time = 0;
  readonly birds;
  count: number;

  constructor(count: number) {
    this.next = new Int32Array(count);
    this.count = count;
    this.birds = Array.from({ length: count }, () => {
      const lag = (random() + random() - 1) * 2;
      const group = random() < 0.38 ? -1 : 1;
      return {
        x: 250 * sin(lag * 0.47 - 0.65) + (random() - 0.5) * 88,
        y: 35 * sin(lag * 1.6) + (random() - 0.5) * 54,
        z: 165 * sin(lag * 0.68) + (random() - 0.5) * 90,
        vx: 100,
        vy: 20 * cos(lag * 1.6),
        vz: 85,
        ax: 0,
        ay: 0,
        az: 0,
        bank: 0,
        lag,
        group,
        orbit: random() * 6.28,
        phase: random() * 6.28,
        beat: 22 + random() * 9,
      };
    });
  }

  step(dt: number) {
    this.time += dt;
    const { birds, count, heads, next } = this;
    heads.fill(-1);
    for (let i = 0; i < count; i++) {
      const b = birds[i];
      const key = cell(floor(b.x / radius), floor(b.y / radius), floor(b.z / radius));
      next[i] = heads[key];
      heads[key] = i;
    }

    for (let i = 0; i < count; i++) {
      const b = birds[i];
      const cx = floor(b.x / radius),
        cy = floor(b.y / radius),
        cz = floor(b.z / radius);
      let sx = 0,
        sy = 0,
        sz = 0,
        vx = 0,
        vy = 0,
        vz = 0,
        n = 0;
      let checks = 0;
      // Bound work even during a tight turn when many birds share one cell.
      neighbors: for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy - 1; y <= cy + 1; y++) {
          for (let z = cz - 1; z <= cz + 1; z++) {
            for (let j = heads[cell(x, y, z)]; j !== -1; j = next[j]) {
              if (i === j) continue;
              if (++checks > 128) break neighbors;
              const other = birds[j];
              const dx = other.x - b.x,
                dy = other.y - b.y,
                dz = other.z - b.z;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= radius * radius) continue;
              // Cohesion at distance, stronger separation within 13 units.
              const pull = d2 < 169 ? 1 - 76 * (13 / sqrt(d2 + 0.01) - 1) : 1;
              sx += dx * pull;
              sy += dy * pull;
              sz += dz * pull;
              vx += other.vx - b.vx;
              vy += other.vy - b.vy;
              vz += other.vz - b.vz;
              n++;
            }
          }
        }
      }
      // A shared long-range heading keeps the flock in the sky. Two
      // currents diverge and rejoin, with the turn rippling down the flock.
      const t = this.time * 0.84 + b.lag;
      const split = b.group * (1 - cos(t * 0.76)) * 0.5;
      const swirl = b.orbit + t * 1.3;
      const tx = 245 * sin(t * 0.47 - 0.65) + 62 * split * cos(t * 1.3) + 42 * cos(swirl);
      const ty = 36 * sin(t * 1.6) + 38 * split * sin(t * 1.9) + 34 * sin(swirl);
      const tz = 165 * sin(t * 0.68) + 96 * split + 52 * cos(swirl + t);
      const weight = 1 / Math.max(1, n);
      b.ax = (sx * 1.8 + vx * 2) * weight + 3.8 * (tx - b.x) - 2.7 * b.vx;
      b.ay = (sy * 1.8 + vy * 2) * weight + 3.8 * (ty - b.y) - 2.7 * b.vy;
      b.az = (sz * 1.8 + vz * 2) * weight + 3.8 * (tz - b.z) - 2.7 * b.vz;
    }

    // Integrate only after all birds have seen the same snapshot.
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
      b.phase += dt * b.beat;
    }
  }
}
