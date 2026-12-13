import { Object3D } from 'three';

// Fourth pigment channel. Positive values are wind amplitudes in metres,
// zero is still, and negative values select a material or animated effect.
export const effect = { light: -1, wet: -2, rain: -3, glass: -4, ripple: -5 };
export const rainRate = 1.61;

// Each stroke is a line of ellipsoids. Radius is one standard deviation,
// with a second, directed spread along the stroke. Colours are display RGB.
export const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const scale = (a, s) => a.map((x) => x * s);
const length = (a) => Math.hypot(...a);
const up = [0, 1, 0];
const zero = [0, 0, 0];

export class Brush {
  data = [];
  joints = [new Object3D()];
  joint = 0;

  // Each part is sampled once in local coordinates. Its joint can then
  // move a cloud of samples without rebuilding or re-uploading the cloud.
  part(parent, offset, yaw = 0) {
    const node = new Object3D();
    this.joints[parent].add(node);
    node.position.set(...offset);
    node.rotation.y = yaw;
    this.joint = this.joints.push(node) - 1;
    return this.joint;
  }

  dot(p, r, color, n = up, light = 1, axis = zero, alpha = 1, motion = 0) {
    const k = light / 255;
    this.data.push(
      ...p,
      r,
      ...axis,
      alpha,
      ...n,
      this.joint,
      (color >> 16) * k,
      ((color >> 8) & 255) * k,
      (color & 255) * k,
      motion,
    );
  }

  line(a, b, r, color, n = up, light = 1, motion = 0) {
    const v = add(b, scale(a, -1));
    const count = Math.max(1, Math.ceil(length(v) / (r * 3.5)));
    const axis = scale(v, 0.68 / count);
    for (let i = 0; i < count; i++) {
      this.dot(mix(a, b, (i + 0.5) / count), r, color, n, light, axis, 1, motion);
    }
  }

  // Sample a rectangular surface on a staggered lattice, with a known
  // outward normal. Thin layers like the sign need only the exposed face.
  plane(center, u, v, normal, color, step, light = 1, motion = 0) {
    const cols = Math.ceil(length(u) / step);
    const rows = Math.ceil(length(v) / step);
    for (let j = 0; j < rows; j++) {
      const row = add(center, scale(v, (j + 0.5) / rows - 0.5));
      for (let i = 0; i < cols; i++) {
        const x = (i + (j % 2 ? 0.6 : 0.4)) / cols - 0.5;
        this.dot(add(row, scale(u, x)), step * 0.76, color, normal, light, zero, 1, motion);
      }
    }
  }

  box(center, size, color, step = 0.014, light = 1) {
    const axes = size.map((s, i) => [0, 1, 2].map((j) => (i === j ? s : 0)));
    for (let i = 0; i < 3; i++) {
      for (const sign of [-1, 1]) {
        const normal = scale(axes[i], sign / size[i]);
        this.plane(
          add(center, scale(axes[i], sign / 2)),
          axes[(i + 1) % 3],
          axes[(i + 2) % 3],
          normal,
          color,
          step,
          light,
        );
      }
    }
  }

  // Fibonacci sampling keeps the density even at the poles. The gradient
  // of the ellipsoid gives the normal, including on nonuniform scales.
  oval(center, size, color, step = 0.012, light = 1) {
    const [x, y, z] = size;
    const count = Math.ceil((4 * Math.PI * (x * y + y * z + x * z)) / (3 * step * step));
    for (let i = 0; i < count; i++) {
      const h = (2 * (i + 0.5)) / count - 1;
      const w = Math.sqrt(1 - h * h);
      const a = i * 2.39996323;
      const unit = [w * Math.cos(a), h, w * Math.sin(a)];
      const pos = unit.map((v, j) => v * size[j]);
      this.dot(
        add(center, pos),
        step * 0.8,
        color,
        unit.map((v, j) => v / size[j]),
        light,
      );
    }
  }
}
