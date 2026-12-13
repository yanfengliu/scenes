import { effect } from './brush.js';
import { mulberry32 } from '../random.js';

export function rain(b) {
  const rand = mulberry32(916);
  // Drops and their impacts occupy the same world as the station. Keep
  // the dry footprint under the eaves and the umbrella out of the rings.
  for (let i = 0; i < 950; i++) {
    const x = (rand() - 0.5) * 7.2,
      z = rand() * 5.34 - 2.14;
    const roof = x > -2.91 && x < 0.77 && z > -1.56 && z < 0.19;
    const umbrella = Math.hypot(x - 0.23, z - 0.37) < 0.66;
    const bottom = roof ? 2.44 : umbrella ? 1.91 : z > 1.18 ? -0.34 : 0.035;
    const phase = rand();
    const size = 0.021 + 0.039 * rand();
    b.dot(
      [x, bottom, z],
      0.004 + rand() * 0.003,
      0xc0eaff,
      [phase, 1, 0],
      1,
      [size * 0.16, size, 0],
      0.18 + 0.29 * rand(),
      effect.rain,
    );
    if (x < -2.9 || x > 2.9 || z < -0.92 || z > 1.12 || roof || umbrella || rand() > 0.27) continue;
    // The axis stores the fully expanded ring's radial displacement.
    for (let j = 0; j < 14; j++) {
      const a = (2 * Math.PI * j) / 14;
      b.dot(
        [x, phase, z],
        0.007,
        0xa0d5e3,
        [0, 1, 0],
        1,
        [0.11 * Math.cos(a), 0, 0.11 * Math.sin(a)],
        0.76,
        effect.ripple,
      );
    }
  }
}
