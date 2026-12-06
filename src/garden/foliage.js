import { CanvasTexture } from 'three'

// Four variants per row. The alpha shapes break up broad Gaussian footprints,
// and the grey values model the folds in each leaf and petal.
export function foliageAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  let seed = 5088
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const grey = (value) => `rgb(${value},${value},${value})`

  function leaf() {
    const value = 144 + random() * 106
    const fill = ctx.createLinearGradient(0, -0.4, 0, 0.36)
    for (const [pos, scale] of [[0, 0.86], [0.36, 0.61], [0.46, 1.05], [1, 0.74]]) {
      fill.addColorStop(pos, grey(value * scale))
    }
    ctx.beginPath()
    ctx.moveTo(-1, 0)
    ctx.quadraticCurveTo(-0.12, -0.79, 1, -0.12)
    ctx.quadraticCurveTo(0.13, 0.64, -1, 0)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.clip()
    ctx.beginPath()
    ctx.moveTo(-1, 0)
    ctx.lineTo(1, -0.12)
    for (let j = -0.9; j < 0.7; j += 0.23) {
      for (const sign of [-1, 1]) {
        ctx.moveTo(j, -0.06 * (1 + j))
        ctx.quadraticCurveTo(j + 0.28, sign * 0.16, j + 0.37, sign * 0.44)
      }
    }
    ctx.strokeStyle = grey(value * 1.19)
    ctx.lineWidth = 0.014
    ctx.stroke()
  }
  function blossom() {
    const value = 170 + random() * 83
    const fill = ctx.createLinearGradient(-0.38, 0, 0.4, -0.17)
    fill.addColorStop(0, grey(0.72 * value))
    fill.addColorStop(0.52, grey(0.89 * value))
    fill.addColorStop(0.74, grey(1.05 * value))
    fill.addColorStop(1, grey(0.81 * value))
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5)
      const length = 0.82 + random() * 0.19
      ctx.save()
      ctx.scale(1, length)
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-0.95, -0.79, -0.15, -1.19, 0, -0.87)
      ctx.bezierCurveTo(0.21, -1.18, 0.84, -0.88, 0, 0)
      ctx.fill()
      ctx.restore()
    }
    ctx.fillStyle = '#ac5458'
    ctx.beginPath()
    ctx.arc(0, 0, 0.18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffe490'
    for (let i = 0; i < 9; i++) {
      ctx.rotate((Math.PI * 2) / 9)
      ctx.beginPath()
      ctx.arc(0, 0.15 + 0.06 * Math.sin(i * 4), 0.037, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  for (let row = 0; row < 4; row++) {
    const dense = row >= 2
    const count = dense ? 230 : 13
    for (let column = 0; column < 4; column++) {
      ctx.save()
      ctx.translate(column * 256 + 128, row * 256 + 128)
      for (let i = 0; i < count; i++) {
        const angle = random() * Math.PI * 2
        const r = Math.sqrt(random()) * (dense ? 107 : 79)
        const size = (0.62 + random() * 0.68) * (dense ? 13 : 34)
        ctx.save()
        ctx.translate(Math.cos(angle) * r, Math.sin(angle) * r)
        ctx.rotate(angle + random() * 1.9)
        ctx.scale(size, size * (0.57 + random() * 0.51))
        if (row % 2 === 1) blossom()
        else leaf()
        ctx.restore()
      }
      ctx.restore()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  texture.premultiplyAlpha = true
  return texture
}
