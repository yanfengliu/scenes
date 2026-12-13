import { mulberry32 } from '../random.js';
import { mix, effect } from './brush.js';

const { sin, cos, PI } = Math;
const cotton = 0xfff6db,
  skin = 0xf6b28c,
  hair = 0x2c292c;
const navy = 0x334764,
  leather = 0x523931,
  scarf = 0xd84221;
const front = [0, 0, 1];

// Horizontal sections [height, half width, half depth, forward offset].
// The slope between sections turns the normals at hems, cuffs and shoulders.
function garment(b, sections, color, pleats = 0, step = 0.011) {
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      c = sections[i];
    const rows = Math.ceil((c[0] - a[0]) / step);
    const cols = Math.ceil((2 * PI * Math.max(a[1], c[1])) / step);
    for (let row = 0; row < rows; row++) {
      const [y, w, d, z] = mix(a, c, (row + 0.5) / rows);
      for (let col = 0; col < cols; col++) {
        const t = ((col + (row % 2) * 0.5) * 2 * PI) / cols;
        const fluting = sin(pleats * t + y * 2);
        const r = pleats ? 1 + 0.043 * fluting : 1;
        const lean =
          ((a[1] - c[1]) * sin(t) ** 2 + (a[2] - c[2]) * cos(t) ** 2 + (a[3] - c[3]) * cos(t)) / (c[0] - a[0]);
        const n = t - (pleats ? 0.45 * cos(pleats * t + y * 2) : 0);
        const wind = pleats ? Math.max(0, 1 - y) ** 2 * 0.11 : 0;
        b.dot(
          [w * r * sin(t), y, z + d * r * cos(t)],
          0.8 * step,
          color,
          [sin(n), lean, (cos(n) * w) / d],
          pleats ? 0.91 + 0.14 * fluting : 1,
          undefined,
          1,
          wind,
        );
      }
    }
  }
}

function head(b, torso) {
  const skull = b.part(torso, [0, 0.447, 0.018]);
  b.oval([0, 0.134, 0.014], [0.115, 0.143, 0.114], skin, 0.008);
  b.oval([0, 0.072, 0.055], [0.081, 0.078, 0.079], skin, 0.008);
  b.oval([0, 0.087, 0.134], [0.013, 0.017, 0.014], 0xe7a783, 0.006);
  b.line([-0.016, 0.05, 0.13], [0.016, 0.051, 0.13], 0.004, 0x954e45, front);
  const eyes = b.part(skull, [0, 0.115, 0.121]);
  for (const s of [-1, 1]) {
    b.oval([s * 0.048, 0, 0], [0.011, 0.014, 0.007], 0x322627, 0.005);
    b.dot([s * 0.046, 0.005, 0.008], 0.003, 0xffebd9);
    b.line([s * 0.031, 0.011, 0.003], [s * 0.065, 0.012, -0.005], 0.004, hair, front);
    b.line([s * 0.029, 0.032, -0.001], [s * 0.064, 0.034, -0.009], 0.005, hair, front);
  }
  b.joint = skull;
  b.oval([0, 0.174, -0.033], [0.134, 0.138, 0.128], hair, 0.01);
  b.oval([0, 0.082, -0.076], [0.121, 0.107, 0.086], hair, 0.012);
  const random = mulberry32(823);
  // Locks descend from the crown to different lengths around the face.
  for (let j = 0; j < 93; j++) {
    const t = (2 * PI * j) / 93;
    const fringe = cos(t) > 0.49;
    const end = fringe ? 0.171 + random() * 0.056 : -0.017 + random() * 0.072;
    const color = random() < 0.36 ? 0x423734 : hair;
    const r = 0.139 + random() * 0.009;
    for (let i = 0; i < 27; i++) {
      const u = i / 26;
      const w = r * Math.min(1, Math.sqrt(u * 2.7)) * (1 + 0.04 * sin(u * 7 + t));
      const a = t - 0.19 * (1 - u) + 0.13 * sin(u * 3 + t);
      const y = 0.306 - (0.306 - end) * u;
      const z = w * cos(a) - 0.012 + (fringe ? 0.009 : -0.015);
      const n = [sin(a), 0.85 - 1.5 * u, cos(a)];
      b.dot([w * sin(a), y, z], 0.009 * (1 - 0.56 * u ** 6), color, n, 1, [0, 0.011, 0], 1, 0.013 * u ** 3);
    }
  }
  return { skull: b.joints[skull], eyes: b.joints[eyes] };
}

function legs(b, root) {
  for (const s of [-1, 1]) {
    const z = s * 0.052;
    b.part(root, [s * 0.099, 0, z], s * 0.16);
    garment(
      b,
      [
        [0.11, 0.029, 0.033, 0],
        [0.34, 0.043, 0.047, -0.014],
        [0.51, 0.042, 0.046, 0.006],
        [0.77, 0.071, 0.075, -z],
      ],
      skin,
      0,
      0.014,
    );
    garment(
      b,
      [
        [0.085, 0.033, 0.04, 0],
        [0.326, 0.045, 0.052, -0.01],
        [0.395, 0.046, 0.052, -0.01],
      ],
      navy,
    );
    b.oval([0, 0.094, 0], [0.048, 0.067, 0.06], leather);
    b.oval([0, 0.063, 0.062], [0.053, 0.046, 0.105], leather);
    b.oval([0, 0.026, 0.05], [0.058, 0.024, 0.119], 0x2a2525);
    for (let j = 0; j < 3; j++) {
      b.line(
        [-0.035, 0.107 + 0.01 * j, 0.088 - 0.02 * j],
        [0.035, 0.107 + 0.01 * j, 0.088 - 0.02 * j],
        0.005,
        0x9d805b,
      );
    }
  }
  b.joint = root;
  garment(
    b,
    [
      [0.553, 0.24, 0.186, 0.006],
      [0.746, 0.196, 0.141, 0],
      [0.93, 0.146, 0.115, 0],
      [1.05, 0.126, 0.09, 0],
    ],
    navy,
    18,
  );
  b.oval([0, 0.569, 0.005], [0.227, 0.016, 0.174], 0x161c29, 0.017);
  garment(
    b,
    [
      [1.01, 0.129, 0.095, 0],
      [1.054, 0.128, 0.093, 0],
    ],
    0x262c38,
  );
}

function umbrella(b, parent) {
  const shaft = b.part(parent, [-0.2, 0.173, 0.19]);
  const steel = 0x7894a0;
  b.line([0, -0.144, 0], [0, 0.986, 0], 0.005, steel);
  b.line([0, -0.054, 0], [0, -0.162, 0], 0.017, navy);
  b.line([0, -0.162, 0], [0.059, -0.156, 0], 0.017, navy);
  b.line([0.059, -0.156, 0], [0.059, -0.111, 0], 0.014, navy);
  const rand = mulberry32(3778);
  const panels = 8;
  function canopy(angle, fraction, distance) {
    const sag = sin(PI * fraction);
    const r = (0.664 - 0.035 * sag) * distance;
    return [sin(angle) * r, 0.975 - (0.32 - 0.035 * sag) * distance ** 2, cos(angle) * r];
  }
  for (let i = 0; i < panels; i++) {
    const angle = (2 * PI * i) / panels;
    let last = canopy(angle, 0, 0);
    for (let k = 1; k <= 10; k++) {
      const p = canopy(angle, 0, k / 10);
      b.line(last, p, 0.005, steel);
      last = p;
    }
    b.dot(last, 0.014, cream);
    b.line([0, 0.731, 0], canopy(angle, 0, 0.49), 0.004, steel);
    let rim = last;
    for (let j = 0; j < 22; j++) {
      const f = (j + 1) / 22;
      const t = ((i + f) * 2 * PI) / panels;
      const tip = canopy(t, f, 1);
      b.line(rim, tip, 0.007, 0xc0e3e9);
      rim = tip;
      for (let k = 0; k < 31; k++) {
        const d = (k + 0.5) / 31;
        const p = canopy(t, f, d);
        const n = [sin(t) * d, 1, cos(t) * d];
        // Vary coverage with the panel width so the transparent sheets
        // don't turn opaque where the ribs meet at the ferrule.
        b.dot(p, 0.019, 0x9ee6f4, n, 1, undefined, 0.061 * d, effect.glass);
        if (rand() < 0.036) b.dot(p, 0.0056, 0xd4fbff, n, 1, undefined, 0.89, effect.light);
      }
    }
  }
  b.line([0, 0.979, 0], [0, 1.035, 0], 0.014, navy);
  return b.joints[shaft];
}

const cream = 0xe2eddc;
export function passenger(b) {
  const root = b.part(0, [0.23, 0.012, 0.373], 0.21);
  const scale = 0.938;
  b.joints[root].scale.setScalar(scale);
  legs(b, root);
  const torso = b.part(root, [0, 1.024, 0]);
  garment(
    b,
    [
      [0, 0.117, 0.081, 0],
      [0.04, 0.144, 0.108, 0],
      [0.14, 0.132, 0.094, 0],
      [0.29, 0.164, 0.114, 0.013],
      [0.367, 0.181, 0.098, 0],
      [0.402, 0.149, 0.076, 0],
      [0.416, 0.058, 0.057, 0],
    ],
    cotton,
  );
  b.oval([0, 0.431, 0.01], [0.058, 0.09, 0.059], skin);
  // Sailor collar, tie and sleeves.
  b.box([0, 0.334, -0.099], [0.261, 0.168, 0.039], navy, 0.014);
  for (const s of [-1, 1]) {
    b.line([s * 0.13, 0.412, -0.112], [s * 0.13, 0.412, 0.074], 0.028, navy);
    b.line([s * 0.13, 0.412, 0.074], [0, 0.265, 0.122], 0.027, navy, front);
    b.line([s * 0.137, 0.4, 0.104], [s * 0.02, 0.265, 0.151], 0.004, cotton, front);
    b.line([0, 0.279, 0.151], [s * 0.042, 0.191, 0.128], 0.017, scarf, front);
    b.oval([s * 0.168, 0.344, 0], [0.064, 0.061, 0.06], cotton);
  }
  b.dot([0, 0.279, 0.156], 0.022, scarf);
  function sleeve(a, c, r) {
    for (let i = 0; i <= 7; i++) b.oval(mix(a, c, i / 7), [r, r, r], cotton, 0.017);
  }
  sleeve([-0.182, 0.34, 0], [-0.224, 0.097, 0.032], 0.054);
  sleeve([-0.224, 0.097, 0.032], [-0.205, 0.153, 0.141], 0.044);
  b.oval([-0.206, 0.157, 0.15], [0.05, 0.049, 0.041], navy);
  b.oval([-0.201, 0.173, 0.195], [0.041, 0.04, 0.042], skin);
  sleeve([0.178, 0.346, 0], [0.231, 0.109, -0.025], 0.054);
  sleeve([0.231, 0.115, -0.025], [0.262, -0.109, 0.02], 0.044);
  b.oval([0.26, -0.105, 0.018], [0.046, 0.043, 0.044], navy);
  b.oval([0.26, -0.153, 0.025], [0.034, 0.046, 0.042], skin);
  const bag = b.part(torso, [0.261, -0.151, 0.027]);
  for (const s of [-1, 1]) {
    b.line([0, 0, 0], [0, -0.125, 0.096 * s], 0.012, leather);
    b.line([0.068, -0.162, s * 0.12], [0.068, -0.267, s * 0.12], 0.014, leather);
  }
  b.box([0, -0.243, 0], [0.122, 0.234, 0.349], 0x52392a, 0.017);
  b.box([0, -0.17, 0], [0.138, 0.096, 0.368], 0x855231, 0.018);
  b.dot([0.081, -0.214, 0], 0.018, 0xf2bc5b);
  const { skull, eyes } = head(b, torso);
  const canopy = umbrella(b, torso);
  b.joint = 0;

  return (time) => {
    b.joints[torso].position.y = 1.024 + 0.008 * sin(time * 2.21);
    b.joints[torso].rotation.y = 0.071 * sin(time * 1.12);
    skull.rotation.y = -0.49 + 0.61 * sin(0.76 * time) - 0.13 * cos(1.51 * time);
    skull.rotation.x = -0.045 + 0.093 * cos(0.95 * time);
    eyes.scale.y = 1 - 0.95 * Math.pow(Math.max(0, cos(time * 2.64 + 1.1)), 180);
    canopy.rotation.z = -0.218 + 0.04 * sin(time * 1.86);
    canopy.rotation.x = -0.265 + 0.042 * cos(time * 1.27);
    b.joints[bag].rotation.x = 0.055 * cos(time * 1.45);
  };
}
