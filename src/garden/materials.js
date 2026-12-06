import { CanvasTexture, RepeatWrapping } from 'three'

// Periodic value noise. Integer frequencies make both ends of every tile meet.
function lattice() {
  let seed = 87352
  const grid = Float32Array.from({ length: 256 * 256 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  })
  const at = (x, y) => grid[((y & 255) << 8) + (x & 255)]
  return (u, v, w, h = w) => {
    const x = (u - Math.floor(u)) * w
    const y = (v - Math.floor(v)) * h
    const i = Math.floor(x), j = Math.floor(y)
    const k = (i + 1) % w, l = (j + 1) % h
    const a = x - i, b = y - j
    const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b)
    return (at(i, j) * (1 - s) + at(k, j) * s) * (1 - t)
      + (at(i, l) * (1 - s) + at(k, l) * s) * t
  }
}

export function loadSurfaceMaps() {
  const noise = lattice()
  const size = 512
  const names = ['woodMap', 'barkMap', 'rockMap', 'mossMap']
  const layers = names.map(() => new ImageData(size, size))
  const [wood, bark, rock, moss] = layers.map((layer) => layer.data)
  const clamp = (v) => Math.min(1, Math.max(0, v))
  const tau = Math.PI * 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + size * y) * 4, u = x / size, v = y / size
      const hill = noise(u, v, 4), cloud = noise(u, v, 9)
      const fine = noise(u, v, 61), grit = noise(u, v, 152), dust = noise(u, v, 256)
      const warp = u + 0.023 * hill + 0.009 * cloud + 0.002 * fine
      // Growth rings bend around knots. The narrow latewood bands absorb more stain.
      const rings = tau * (warp * 26 + 0.33 * noise(warp, v, 9, 3))
      const fibres = noise(warp, v, 180, 8)
      const timber = 65 + 19 * noise(warp, v, 15, 3) + 13 * fibres + 6 * grit
        - 24 * Math.pow(0.5 + 0.5 * Math.cos(rings), 6)
      wood[i] = timber
      wood[i + 1] = timber * 0.56
      wood[i + 2] = timber * 0.28

      const split = Math.abs(noise(warp, v, 22, 4) + 0.21 * noise(warp, v, 75, 22))
      const furrow = Math.exp(-split * 12)
      const scale = 106 + 29 * noise(warp, v, 32, 8) + 20 * fibres + 12 * grit + 17 * dust
        + 13 * cloud - 62 * furrow
      bark[i] = scale
      bark[i + 1] = scale * 0.91 + 16 * Math.max(0, hill)
      bark[i + 2] = scale * 0.68

      // Mineral inclusions and lichen occupy irregular islands at several scales.
      const field = cloud * 0.55 + noise(warp, v, 21) * 0.39 + fine * 0.27 + grit * 0.16 + dust * 0.12
      const islands = clamp((field - 0.23) * 10)
      const grain = 53 + 11 * hill + 15 * fine + 22 * grit + 21 * dust + 39 * islands
      rock[i] = grain * 1.13
      rock[i + 1] = grain
      rock[i + 2] = grain * 0.85
      const leaf = clamp((field + hill * 0.35 + 0.1) * 4)
      const fleck = 107 + 29 * cloud + 21 * fine + 29 * grit + 34 * dust
      moss[i] = fleck - 23 * leaf
      moss[i + 1] = fleck + 12 * leaf
      moss[i + 2] = fleck * 0.85 - 48 * leaf
      wood[i + 3] = bark[i + 3] = rock[i + 3] = moss[i + 3] = 255
    }
  }
  return Object.fromEntries(layers.map((layer, i) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    canvas.getContext('2d').putImageData(layer, 0, 0)
    const texture = new CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.anisotropy = 4
    return [names[i], { value: texture }]
  }))
}
