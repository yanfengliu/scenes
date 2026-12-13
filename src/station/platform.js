import { mulberry32 } from '../random.js';
import { add, scale, effect } from './brush.js';

const up = [0, 1, 0],
  front = [0, 0, 1];
const rail = 0x82939a,
  rust = 0x614135;

// The slab top sits at the reflection plane y=0. Its facing and the
// ballast below it are separate layers visible from track level.
export function platform(b) {
  const rand = mulberry32(512);
  const stone = [0x78888e, 0x88959d, 0x63707c, 0x798691];
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 0.6;
    b.box([x, -0.318, -0.14], [0.585, 0.515, 2.54], 0x454d54, 0.061);
    for (let j = 0; j < 4; j++) {
      b.plane(
        [x, -0.025, (j - 1.5) * 0.64 - 0.14],
        [0.575, 0, 0],
        [0, 0, 0.612],
        up,
        stone[Math.floor(rand() * 4)],
        0.032,
        0.94,
        effect.wet,
      );
    }
    b.box([x, -0.057, 1.097], [0.59, 0.084, 0.135], 0xb2afa1, 0.032);
    b.line([x - 0.275, 0.01, 0.991], [x + 0.275, 0.01, 0.991], 0.012, 0xf5e8cd);
    // Two ribbed tactile tiles and a fine joint per paving slab.
    for (const offset of [-0.15, 0.15]) {
      b.plane([x + offset, 0.005, 0.777], [0.278, 0, 0], [0, 0, 0.247], up, 0xffb82d, 0.028);
      for (let row = 0; row < 4; row++) {
        b.line(
          [x + offset - 0.13, 0.027, 0.688 + row * 0.056],
          [x + offset + 0.13, 0.027, 0.688 + row * 0.056],
          0.009,
          0xffd754,
        );
      }
    }
    for (let j = 0; j < 4; j++)
      b.line([x - 0.252 + j * 0.032, -0.18, 1.136], [x - 0.252 + j * 0.032, -0.27, 1.136], 0.01, 0x242c30, front);
  }
  for (let i = 0; i < 10600; i++) {
    const x = rand() * 6.9 - 3.45;
    const z = 1.05 + rand() * 1.85;
    if (Math.abs(x) > 3.23 + 0.22 * rand() || z > 2.65 + 0.25 * rand()) continue;
    const n = [rand() - 0.5, 1, rand() - 0.5];
    b.dot(
      [x, -0.55 + rand() * 0.088, z],
      0.011 + rand() * 0.025,
      stone[i % 4],
      n,
      0.19 + rand() * 0.55,
      [(rand() - 0.5) * 0.05, 0, 0.014],
      1.4,
    );
  }
  for (let i = -8; i <= 8; i++) {
    const x = 0.386 * i;
    b.box([x, -0.473, 1.97], [0.174, 0.105, 1.51], 0x694d3d, 0.043, 0.82 + rand() * 0.36);
    for (const z of [1.48, 2.48]) {
      for (const side of [-1, 1]) {
        b.dot([x, -0.39, z + side * 0.092], 0.021, rail, up, 0.8, [0.034, 0, 0], 1.7);
        b.dot([x, -0.361, z + side * 0.096], 0.014, 0xb9aa91);
      }
    }
    for (let j = 0; j < 7; j++) {
      const u = x + (rand() - 0.5) * 0.142;
      const z = 1.24 + rand() * 1.23;
      b.line([u, -0.401, z], [u, -0.401, z + 0.163], 0.006, 0x302c2e);
    }
  }
  for (const z of [1.48, 2.48]) {
    b.box([0, -0.376, z], [6.68, 0.11, 0.087], rust, 0.038);
    b.box([0, -0.313, z], [6.7, 0.042, 0.111], rail, 0.027);
    b.line([-3.35, -0.287, z], [3.35, -0.287, z], 0.014, 0xc4d1d1, up, 1.48);
  }
}

function bush(b, rand, x, z, h) {
  const colors = [0x3c634e, 0x667b42, 0x698c61, 0x285c53, 0x83a259];
  const base = [x, -0.07, z];
  for (let k = 0; k < 10; k++) {
    const a = rand() * 6.28;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const axis = [dx * h * 0.48, h * (0.5 + 0.66 * rand()), dz * h * 0.48];
    b.dot(add(base, scale(axis, 0.5)), 0.009, 0x534e38, up, 1, scale(axis, 0.29));
    for (let j = 0; j < 12; j++) {
      const side = j % 2 ? 1 : -1;
      const t = 0.18 + 0.072 * j;
      const dir = [dx * 0.55 - dz * side, rand() - 0.26, dz * 0.55 + dx * side];
      const leaf = scale(dir, 0.021 + 0.028 * rand());
      const p = add(add(base, scale(axis, t)), scale(leaf, 1.32));
      b.dot(
        p,
        0.01 + 0.015 * rand(),
        colors[k % 5],
        [dir[0], 0.8, dir[2]],
        0.43 + 0.75 * t,
        leaf,
        1.6,
        t * h * 0.051,
      );
    }
  }
}

export function verge(b) {
  const rand = mulberry32(9472);
  // Fence along the back, with wild hydrangeas growing through it.
  for (let k = 0; k < 9; k++) {
    b.line([k * 0.73 - 2.92, -0.2, -1.42], [k * 0.73 - 2.92, 0.82, -1.42], 0.033, 0x597365);
  }
  for (const y of [0.34, 0.71]) b.line([-2.94, y, -1.42], [2.94, y, -1.42], 0.021, 0x88a087);
  for (let j = 0; j < 126; j++) {
    const x = rand() * 6 - 3;
    const z = -1.44 - rand() * 0.45;
    bush(b, rand, x, z, 0.42 + rand() * 0.98);
    b.dot([x, -0.16, z], 0.131, 0x36453b);
    b.dot([x, -0.384, z], 0.147, 0x293c39);
  }
  for (let i = 0; i < 58; i++) {
    const x = i < 18 ? -2.8 - rand() * 0.25 : 0.82 + rand() * 2.14;
    const z = -0.24 - rand() * 1.13;
    const h = 0.21 + rand() * 0.42;
    bush(b, rand, x, z, h);
    if (i % 2) continue;
    const bloom = i % 4 ? 0x9c91e7 : 0x7eb5ea;
    for (let j = 0; j < 54; j++) {
      const a = rand() * 6.28,
        r = 0.112 * Math.sqrt(rand());
      const n = [Math.cos(a) * r, 0.123 - r * 0.65, Math.sin(a) * r];
      b.dot(
        add([x, h - 0.017, z], n),
        0.015 + rand() * 0.012,
        bloom,
        n,
        0.72 + 0.48 * rand(),
        undefined,
        1.35,
        h * 0.041,
      );
    }
  }
  for (let j = 0; j < 1350; j++) {
    const x = rand() * 6.6 - 3.3;
    const z = rand() > 0.6 ? 2.78 + rand() * 0.23 : 1.16 + rand() * 0.15;
    const h = rand() * 0.21 * (0.61 + 0.39 * Math.sin(6 * x));
    b.dot([x, -0.545, z], 0.042, 0x474d51, up, 0.86);
    b.dot(
      [x, -0.51 + h * 0.47, z],
      0.007,
      0x8da761,
      up,
      0.81,
      [(rand() - 0.5) * 0.078, 0.34 * h, 0],
      1.3,
      h * 0.18,
    );
  }
}
