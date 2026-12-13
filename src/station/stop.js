import { effect } from './brush.js';
import { mulberry32 } from '../random.js';

const cream = 0xffeadd,
  frame = 0x355353,
  wood = 0xaa6335;
const front = [0, 0, 1],
  up = [0, 1, 0];

function machine(b) {
  b.part(0, [-1.91, 0, -0.784], -0.14);
  const red = 0xe22d24;
  const dark = 0x30272c;
  b.box([0, 0.068, 0], [0.769, 0.101, 0.593], dark, 0.039);
  b.box([0, 0.926, 0], [0.86, 1.68, 0.62], red, 0.029);
  b.box([0, 1.271, 0.322], [0.78, 0.823, 0.036], 0x791515, 0.021);
  b.plane([0, 1.276, 0.353], [0.737, 0, 0], [0, 0.771, 0], front, 0xbaf2ff, 0.018, 1, effect.light);
  const drinks = [0x389eda, 0xd85430, 0x91c849, 0xffbc46, 0x374077, 0xe65550, 0x72b49f, 0xf29b32];
  for (let j = 0; j < 3; j++) {
    const y = 0.936 + j * 0.246;
    b.line([-0.36, y, 0.386], [0.36, y, 0.386], 0.017, 0x2a3944, front);
    for (let i = 0; i < 8; i++) {
      const x = (i - 3.5) * 0.088;
      const color = drinks[(i + 3 * j) % 8];
      const tall = (i + j) % 3 === 0;
      const h = tall ? 0.144 : 0.119;
      b.line([x, y + 0.062, 0.379], [x, y + h, 0.379], 0.022, color, front);
      b.dot([x, y + h + 0.02, 0.379], 0.012, tall ? 0x286cb8 : cream);
      b.dot([x, y + 0.092, 0.4], 0.012, cream, front, 1, [0.009, 0, 0]);
      b.dot([x, y, 0.403], 0.009, i % 5 === 3 ? 0xff6834 : 0x97fbff, up, 1, [0.008, 0, 0], 1.4, effect.light);
    }
  }
  // Side lightning stripe, payment panel, collection flap and kick grille.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      b.dot(
        [s * 0.449, 0.54 + 0.7 * t, 0.26 - 0.52 * t + 0.076 * Math.sin(6.28 * t)],
        0.024,
        cream,
        [s, 0, 0],
        1,
        [0, 0.06, 0],
        1.4,
      );
    }
    b.line([s * 0.424, 0.124, 0.321], [s * 0.424, 1.739, 0.321], 0.008, 0xff6c43);
  }
  b.box([0.204, 0.668, 0.342], [0.259, 0.299, 0.041], dark, 0.018);
  b.dot([0.234, 0.663, 0.38], 0.035, 0x8a9698, front);
  b.line([0.122, 0.756, 0.368], [0.246, 0.756, 0.368], 0.012, 0x81ebdc, up, 1, effect.light);
  b.line([0.125, 0.592, 0.372], [0.273, 0.592, 0.372], 0.009, cream);
  b.box([0, 0.331, 0.342], [0.638, 0.195, 0.042], 0x551c20, 0.025);
  b.box([0, 0.32, 0.368], [0.54, 0.144, 0.028], 0x202f34, 0.019);
  b.line([-0.272, 0.381, 0.384], [0.272, 0.381, 0.384], 0.011, 0xbda795);
  for (let i = 0; i < 14; i++) {
    const x = -0.321 + i * 0.024;
    b.line([x, 0.139, 0.334], [x, 0.192, 0.334], 0.007, dark, front);
  }
  b.joint = 0;
}

function shelter(b) {
  const rust = 0x714531;
  for (const x of [-2.66, 0.52]) {
    b.box([x, 1.14, -1.174], [0.105, 2.34, 0.112], frame, 0.028);
    b.line([x, 1.676, -1.154], [x, 2.305, -0.214], 0.036, frame);
    b.line([x, 2.316, -1.48], [x, 2.316, 0.09], 0.044, frame);
  }
  for (let i = 0; i < 18; i++) {
    const x = -2.52 + i * 0.17;
    b.box([x, 1.138, -1.197], [0.154, 1.973, 0.056], i % 3 === 0 ? 0x30504e : 0x476360, 0.041);
  }
  for (const y of [0.18, 0.942, 2.084]) b.line([-2.65, y, -1.143], [0.526, y, -1.143], 0.034, frame);
  // Sloping sheet metal with individual folded seams, a weathered fascia
  // and a rain gutter draining down the left post.
  b.plane([-1.064, 2.411, -0.704], [3.73, 0, 0], [0, -0.172, 1.778], [0, 1, 0.1], 0x376767, 0.038);
  for (let i = 0; i < 36; i++) {
    const x = -2.891 + 0.104 * i;
    b.line([x, 2.533, -1.58], [x, 2.365, 0.17], 0.019, 0x618384);
  }
  b.box([-1.064, 2.307, 0.171], [3.736, 0.124, 0.086], frame, 0.025);
  b.line([-2.93, 2.336, 0.226], [0.79, 2.336, 0.226], 0.016, 0x7f9b91);
  b.line([-2.93, 2.268, 0.217], [0.79, 2.268, 0.217], 0.013, rust);
  b.line([-2.817, 0.044, 0.161], [-2.817, 2.31, 0.161], 0.029, frame);
  b.line([-2.815, 0.064, 0.161], [-2.815, 0.059, 0.345], 0.034, rust);
  // A lit tube below the overhang.
  b.box([-0.572, 2.194, -0.288], [1.58, 0.096, 0.189], frame, 0.029);
  b.line([-1.292, 2.126, -0.232], [0.14, 2.126, -0.232], 0.028, 0xffe9a8, [0, -1, 0], 1, effect.light);
  b.line([-1.255, 2.191, 0.21], [0.19, 2.191, 0.21], 0.018, 0xffdc88, front, 1, effect.light);
  for (const x of [-1.29, 0.224]) b.dot([x, 2.217, 0.185], 0.033, frame);

  for (const x of [-1.012, 0.041]) {
    for (const z of [-0.471, -0.874]) b.line([x, 0, z], [x, 0.43, z], 0.025, frame);
    b.line([x, 0.407, -0.903], [x, 0.941, -1.01], 0.025, frame);
  }
  for (let i = 0; i < 4; i++) {
    b.box([-0.496, 0.46, -0.874 + i * 0.124], [1.434, 0.055, 0.1], wood, 0.024, 0.92 + i * 0.04);
  }
  for (const y of [0.691, 0.844]) b.box([-0.496, y, -0.947], [1.431, 0.115, 0.042], wood, 0.022);

  // The paper departure board hangs just above the seat back.
  b.box([-0.663, 1.486, -1.097], [0.892, 0.73, 0.07], frame, 0.027);
  b.plane([-0.663, 1.486, -1.045], [0.816, 0, 0], [0, 0.655, 0], front, 0xe4daba, 0.019);
  b.line([-1.04, 1.734, -1.024], [-0.29, 1.734, -1.024], 0.023, 0x336672, front);
  const rand = mulberry32(4105);
  for (let i = 0; i < 10; i++) {
    const y = 1.218 + i * 0.047;
    for (let j = 0; j < 3; j++) {
      const x = -1.019 + j * 0.251;
      b.line([x, y, -1.016], [x + 0.074 + 0.137 * rand(), y, -1.016], 0.008, i % 4 ? frame : rust, front);
    }
  }
  b.box([0.111, 1.466, -1.108], [0.383, 0.598, 0.052], 0x89702e, 0.022);
  b.plane([0.111, 1.496, -1.058], [0.284, 0, 0], [0, 0.436, 0], front, 0xf2be58, 0.02);
  b.oval([0.111, 1.556, -1.038], [0.093, 0.089, 0.009], 0xe45f38);
}

function sign(b) {
  b.part(0, [2.104, 0, -0.472], -0.17);
  for (const x of [-0.652, 0.652]) b.line([x, 0, 0], [x, 2.117, 0], 0.034, frame);
  b.box([0, 1.782, 0], [1.712, 0.804, 0.094], frame, 0.032);
  for (const y of [1.519, 2.05]) b.line([-0.776, y, -0.073], [0.776, y, -0.073], 0.02, 0x839598);
  b.plane([0, 1.784, 0.064], [1.634, 0, 0], [0, 0.726, 0], front, 0xf7e8bb, 0.024, 1, effect.light);
  b.plane([0, 1.546, 0.089], [1.616, 0, 0], [0, 0.116, 0], front, 0x20936b, 0.017);
  b.line([0.495, 1.548, 0.111], [0.684, 1.548, 0.111], 0.012, cream, front, 1, effect.light);
  for (const s of [-1, 1])
    b.line([0.71, 1.548, 0.111], [0.647, 1.548 + s * 0.041, 0.111], 0.012, cream, front, 1, effect.light);
  // Strokes of 雨宮 on the enamel sign, drawn in its local XY plane.
  const ink = 0x17282b;
  function glyph(x, strokes) {
    const point = (u, v) => [x + (u - 5) * 0.042, 2.093 - v * 0.041, 0.106];
    for (const [a, c, d, e] of strokes) b.line(point(a, c), point(d, e), 0.011, ink, front);
  }
  glyph(-0.313, [
    [0, 0, 10, 0],
    [5, 0, 5, 10],
    [1, 2.6, 9, 2.6],
    [1, 2.6, 1, 10],
    [9, 2.6, 9, 10],
    [9, 10, 7.5, 10],
    [2.25, 4.1, 3.62, 5.2],
    [6.2, 4.1, 7.62, 5.2],
    [2.25, 6.9, 3.62, 8],
    [6.2, 6.9, 7.62, 8],
  ]);
  glyph(0.312, [
    [4.6, -0.3, 5.2, 1],
    [0.4, 1, 9.6, 1],
    [0.4, 1, 0.4, 3],
    [9.6, 1, 9.6, 3],
    [2.35, 2.98, 7.65, 2.98],
    [2.35, 2.98, 2.35, 5.3],
    [7.65, 2.98, 7.65, 5.3],
    [2.35, 5.3, 7.65, 5.3],
    [4.95, 5.3, 4.32, 6.97],
    [1.5, 6.97, 8.5, 6.97],
    [1.5, 6.97, 1.5, 10],
    [8.5, 6.97, 8.5, 10],
    [1.5, 10, 8.5, 10],
  ]);
  b.joint = 0;
}

export function station(b) {
  machine(b);
  shelter(b);
  sign(b);
}
