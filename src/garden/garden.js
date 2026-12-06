import { createSurfaces } from './surfaces.js'
import { Splats } from './splats.js'

const { sin, cos, sqrt, PI, hypot, abs, max } = Math
const tau = 2 * PI
const leaves = 1,
  blossoms = 2,
  blade = 5,
  petal = 6

export function makeGarden(maps) {
  const surfaces = createSurfaces(maps)
  const cloud = new Splats()
  const add = cloud.add.bind(cloud)
  const mobile = matchMedia('(pointer: coarse)').matches
  const skip = () => {}
  let seed = 90123
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const range = (a, b) => a + (b - a) * random()
  const jitter = () => random() - random()
  const pick = (colors) => colors[Math.floor(random() * colors.length)]

  function stroke(a, b, radius, color, light = 1) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const steps = Math.ceil(hypot(dx, dy, dz) / max(0.035, radius * 1.7))
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps
      add(
        a[0] + dx * t,
        a[1] + dy * t,
        a[2] + dz * t,
        radius,
        color,
        light * range(0.92, 1.07),
        (dx / steps) * 0.84,
        (dy / steps) * 0.84,
        (dz / steps) * 0.84,
      )
    }
  }

  // A canopy consists of overlapping sprays. The lower side of each spray
  // is darker and coarser than its sunlit outer leaves.
  const pine = [0x102e21, 0x284e2d, 0x507637, 0x91a958]
  const maple = [0x1e3922, 0x42692a, 0x739539, 0xb2c95b]
  const cherry = [0x813b50, 0xc5607b, 0xf09aaf, 0xfbd7d9]
  const blush = [0x94526a, 0xd18ca0, 0xf5bccc, 0xffe6e3]
  function spray(x, y, z, size, palette, detail, light = 1) {
    const pink = palette === cherry || palette === blush
    const height = pink ? 0.65 : 0.49
    for (let i = 0; i < detail; i++) {
      const a = random() * tau,
        h = range(-1, 1)
      const d = sqrt(1 - h * h) * sqrt(random())
      const dx = cos(a) * d,
        dz = sin(a) * d
      const sun = h * 0.52 - dx * 0.3 + jitter() * 0.35
      const shade = sun < -0.42 ? 0 : sun < -0.05 ? 1 : sun < 0.34 ? 2 : 3
      const core = i < detail * 0.18
      const r = size * (core ? range(0.105, 0.19) : range(0.032, 0.074))
      const spread = core ? 0.65 : 1
      const u = x + dx * size * spread,
        v = y + (h * height + dx * 0.16) * size * spread,
        w = z + dz * size * spread
      add(
        u,
        v,
        w,
        r,
        palette[shade],
        light * range(0.69, 1.19),
        r * range(-1.5, 1.5),
        r * range(-0.9, 0.9),
        r * 0.6,
        core ? 0.95 : 0.98,
        (pink ? blossoms : leaves) + (core ? 2 : 0),
      )
      if (!core && z > -10 && abs(x) < 8 && dz > -0.36) {
        // A finer fringe gives individual leaves a silhouette against the sky.
        for (let j = 0; j < 3; j++) {
          const leaf = r * range(0.16, 0.43)
          // Keep one fine fringe per spray on touch screens. Evaluate all
          // random samples so every device places the same trees and shrubs.
          const fringe = mobile && j > 0 ? skip : add
          fringe(
            u + r * jitter() * 2,
            v + r * jitter() * 2,
            w + r * range(1, 3),
            leaf,
            palette[Math.min(3, shade + (j === 0 ? 1 : 0))],
            light * range(0.68, 1.31),
            leaf * range(-1.8, 1.8),
            leaf * range(-1.2, 1.2),
            0,
            0.99,
            pink ? petal : blade,
          )
        }
      }
    }
  }

  function branch(a, b, width, level, palette, scale) {
    const [x, y, z] = b
    const [dx, dy, dz] = b.map((value, i) => value - a[i])
    const mid = [
      x - dx * 0.55 + jitter() * width,
      y - dy * 0.55 + jitter() * width,
      z - dz * 0.55 + jitter() * width,
    ]
    surfaces.limb(a, mid, b, width)
    if (level > 0) {
      for (let i = 0; i < 3; i++) {
        const angle = (i * tau) / 3 + range(-0.76, 0.76) + y
        const length = scale * range(0.78, 1.34)
        const end = [
          x + dx * 0.44 + length * cos(angle),
          y + dy * 0.32 + length * range(-0.42, 0.83),
          z + dz * 0.45 + length * sin(angle),
        ]
        branch(b, end, width * 0.56, level - 1, palette, scale * 0.64)
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const sx = x + jitter() * scale * 1.9,
          sy = y + jitter() * scale,
          sz = z + jitter() * scale * 1.9
        stroke(b, [sx, sy, sz], 0.009, 0x452832)
        spray(sx, sy, sz, scale * range(0.72, 1.64), palette, 55)
        if (random() < 0.32) spray(sx, sy - scale * 0.73, sz, scale * 0.66, palette, 26, 0.94)
      }
    }
  }

  function conifer(x, z, h, near) {
    const lean = jitter() * h * 0.14
    surfaces.cylinder([x, 0, z], [x + lean, h, z], h * 0.023, h * 0.004, 0x584437)
    const layers = near ? 13 : 8
    for (let i = 0; i < layers; i++) {
      const t = 0.29 + (0.71 * i) / layers
      const a = 2.4 * i,
        r = h * (1.14 - t) * range(0.13, 0.31)
      const tip = [x + lean * t + cos(a) * r, h * t, z + sin(a) * r]
      surfaces.cylinder([x + lean * t, h * t - 0.32, z], tip, h * 0.006, 0.014, 0x46322a)
      spray(...tip, 0.29 + r * 0.68, pine, near ? 146 : 42, range(0.66, 1))
    }
  }

  function woodland() {
    for (let i = 0; i < 100; i++) {
      const a = i * 2.4,
        d = range(13, 28)
      const x = sin(a) * d,
        z = cos(a) * d
      const h = range(7, 16)
      if (z > 4 && abs(x) < 12) continue
      if (z < 0 && x > -8 && x < 0.4) continue
      stroke([x, 0, z], [x + jitter(), h, z], range(0.1, 0.27), 0x354338)
      for (let j = 0; j < 13; j++) {
        add(
          x + jitter() * 2,
          random() * h,
          z + jitter() * 2,
          range(0.6, 1.8),
          pick([0x405a46, 0x607552, 0x708156]),
          range(0.7, 1.08),
          0,
          0.9,
          0,
          0.94,
        )
      }
    }
    for (let i = 0; i < 36; i++) {
      const a = i * 2.4,
        d = range(8, 15)
      if (cos(a) > 0 && abs(sin(a) * d) < 7) continue
      if (cos(a) < 0 && sin(a) > -0.56 && sin(a) < 0.08) continue
      conifer(sin(a) * d, cos(a) * d, range(5, 12), false)
    }
    for (const [x, z, h] of [
      [-6, 1, 8],
      [-4, -5, 7.4],
      [4, -5, 8],
      [6, 0, 7],
      [-5, 8, 9],
      [6, 8, 8],
    ]) {
      conifer(x, z, h, true)
    }
    for (let i = 0; i < 28; i++) {
      const x = range(-12, 6),
        z = range(-24, -14)
      const h = range(5, 12)
      stroke([x, 0, z], [x + jitter(), h, z], range(0.052, 0.16), 0x283f37)
      for (let j = 0; j < 8; j++) spray(x + jitter(), h - j * 0.62, z, 0.65 + j * 0.094, pine, 38)
    }
    branch([4.35, 0.24, 3.1], [3.85, 2.5, 3], 0.265, 3, cherry, 1.52)
    branch([3.85, 2.5, 3], [2.62, 3.55, 3.2], 0.137, 3, blush, 1.02)
    branch([-4, 0.25, 2.2], [-4.45, 3.15, 2.3], 0.212, 3, blush, 1.5)
    branch([-4.45, 3.15, 2.3], [-2.84, 4.17, 2], 0.13, 2, cherry, 1.28)
    branch([2.33, 0.32, -6.8], [2.95, 2.65, -7.1], 0.185, 3, cherry, 1.55)
    branch([-6, 0, -7.4], [-5.78, 2.5, -7], 0.185, 3, maple, 1.18)
    branch([-0.5, 0.2, 11], [0.6, 3.36, 11.6], 0.195, 3, blush, 1.7)
  }

  function iris(x, y, z) {
    const h = range(0.23, 0.68)
    for (let j = 0; j < 9; j++) {
      const a = random() * tau,
        r = random() * 0.12,
        rise = h * range(0.14, 0.38)
      add(
        x + r * cos(a),
        y + rise,
        z + r * sin(a),
        0.014,
        pick([0x5c8524, 0x34571c, 0x92b83a]),
        1,
        r * cos(a) * 0.52,
        rise * 0.53,
        r * sin(a) * 0.52,
        0.99,
        blade,
      )
    }
    if (random() < 0.38) {
      stroke([x, y, z], [x, y + h, z], 0.008, 0x739236)
      const c = pick([0x9583f6, 0x6c50bd, 0xe4deff, 0x7854d1])
      surfaces.iris(x, y + h, z, c, Array.from({ length: 6 }, () => range(0.78, 1.18)))
    }
  }

  function banks() {
    for (let i = 0; i < 300; i++) {
      const a = i * 2.4,
        d = range(1.18, 2.9)
      const x = cos(a) * 3.76 * d,
        z = 1 + sin(a) * 6.45 * d
      if (z > 3 && z < 13 && abs(x) < 5.4) continue
      if (z < -4 && abs(x) < 3.9) continue
      if (abs(z + 1.41) < 1.28) continue
      spray(x, 0.52, z, range(0.6, 1.72), pick([pine, maple, pine]), 90, range(0.64, 1))
    }
    for (let i = 0; i < 158; i++) {
      const a = (tau * i) / 158
      const r = 1 + 0.08 * sin(a * 6) + 0.05 * cos(a * 9)
      const x = 3.78 * cos(a) * r,
        z = 1 + 6.93 * sin(a) * r
      if (z > 5.9 && abs(x) < 2.95) continue
      const atBridge = abs(z + 1.4) < 1.1
      const size = range(0.36, 0.95)
      surfaces.rock(x, 0, z, atBridge ? 0.46 : size)
      if (atBridge) continue
      for (let j = 0; j < 4; j++) {
        const u = x + cos(a) * random() * 1.68,
          w = z + sin(a) * random() * 1.8
        spray(u, range(0.32, 0.87), w, range(0.32, 0.69), random() < 0.69 ? pine : maple, 64)
        if (sin(6 * a) > 0.32) {
          spray(u, 0.84, w, 0.37, pick([cherry, blush]), 36)
        }
      }
      for (let j = 0; j < 9; j++) {
        iris(x + jitter() * 0.55 - cos(a) * size, 0.01, z + jitter() * 0.46 - sin(a) * size * 0.7)
      }
    }
    surfaces.rock(-2.66, 0, 3.55, 0.8)
    surfaces.lantern(-2.66, 0.56, 3.55, 1)
    surfaces.lantern(3.43, 0.54, -3.85, 0.82)
  }

  function pond() {
    for (const [cx, cz] of [
      [1.57, 2.4],
      [1.1, 3.2],
      [1.89, 4.3],
      [-1.76, 2.1],
      [-1.4, 4.5],
      [-0.62, 6.7],
      [1.13, -3.2],
      [-1.32, -3.7],
    ]) {
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4
        const r = 0.154 * sqrt(i)
        const x = cx + cos(a) * r,
          z = cz + sin(a) * r
        const color = pick([0x588347, 0x759747, 0x548650, 0x89a449, 0x518959])
        surfaces.lily(x, z, range(0.096, 0.184), color, i === 0 || (i === 12 && random() < 0.48))
      }
    }
    for (let i = 0; i < 295; i++) {
      const x = range(-3.3, 3.3),
        z = range(-4, 7.6)
      add(x, 0.016, z, range(0.005, 0.011), 0xffc6d4, 1, 0.012, 0, 0.01, 0.93, petal)
    }
    for (let i = 0; i < 95; i++) {
      const x = range(-5, 5),
        y = range(0.27, 5.7),
        z = range(-4, 7.5)
      add(
        x,
        y,
        z,
        range(0.006, 0.018),
        pick([0xffd2d7, 0xffeece, 0xffacc4]),
        1.13,
        jitter() * 0.02,
        jitter() * 0.018,
        0,
        0.87,
      )
    }
  }
  woodland()
  seed = 9943
  banks()
  seed = 1852
  pond()
  return { cloud: cloud.finish(), surfaces: surfaces.finish() }
}
