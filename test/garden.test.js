import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { startServer } from '../tools/serve.js'
import { launch } from '../tools/lib/browser.js'
import { sceneUrl } from '../tools/lib/scene.js'
import { createDepthOrder } from '../src/garden/order.js'

test('overlapping splats draw farthest first even at sub-millimeter separation', () => {
  const { depths, sort } = createDepthOrder(6)
  depths.set([7.06655, 7.06697, 15, 7.06655, 0.51, 30])
  const indices = new Float32Array([3, 0, 1, 2, 4, 5])
  sort(indices, 5)
  assert.deepEqual([...indices], [2, 1, 3, 0, 4, 5])
  sort(indices, 2)
  assert.deepEqual([...indices], [2, 1, 3, 0, 4, 5])
})

// Sample the displayed WebGL surface. Reading the default drawing buffer
// after compositing can return black even when the user sees the garden.
async function pixels(page) {
  const png = await page.screenshot({ clip: { x: 140, y: 130, width: 800, height: 350 } })
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + base64
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 80
    canvas.height = 35
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 80, 35)
    return Array.from(ctx.getImageData(0, 0, 80, 35).data)
  }, png.toString('base64'))
}

// Evaluate contrast at native resolution inside the garden, away from the UI.
async function edgeDensity(page) {
  const png = await page.screenshot({ clip: { x: 60, y: 120, width: 960, height: 360 } })
  return page.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const { width, height } = canvas
    const pixels = ctx.getImageData(0, 0, width, height).data
    const luma = (i) => 0.21 * pixels[i] + 0.72 * pixels[i + 1] + 0.07 * pixels[i + 2]
    let edges = 0
    for (let y = 1; y < height; y++) {
      for (let x = 1; x < width; x++) {
        const i = (y * width + x) * 4
        const v = luma(i)
        if (Math.max(Math.abs(v - luma(i - 4)), Math.abs(v - luma(i - 4 * width))) > 38) edges++
      }
    }
    return edges / (width * height)
  }, png.toString('base64'))
}

function difference(a, b) {
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length
}

async function drag(page, dx, dy = 0) {
  const { width, height } = page.viewportSize()
  const x = (width - dx) / 2
  const y = (height - dy) / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy)
  await page.mouse.up()
}

async function openBrowser(t) {
  // The garden has no reference photo. Use the GPU for interaction checks.
  const browser = await launch({ gpu: process.env.GATES_GPU !== '0' })
  t.after(() => browser.close())
  return browser
}

async function probePage(t) {
  const server = await startServer({ port: 0, quiet: true })
  t.after(() => server.close())
  const browser = await openBrowser(t)
  const page = await browser.newPage()
  await page.route('**/probe.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: readFileSync('index.html', 'utf8').replace(/<script type="module".*<\/script>/, '') }),
  )
  await page.goto(server.url + '/probe.html')
  return page
}

test('each generated material adds visible surface variation in WebGL', async (t) => {
  const page = await probePage(t)
  const counts = await page.evaluate(async () => {
    const { createSurfaces } = await import('/src/garden/surfaces.js')
    const { loadSurfaceMaps } = await import('/src/garden/materials.js')
    const { PerspectiveCamera, WebGLRenderer, CanvasTexture, FrontSide, Vector3 } =
      await import('three')
    const renderer = new WebGLRenderer({ canvas: document.querySelector('canvas') })
    renderer.setSize(640, 400)
    const camera = new PerspectiveCamera(45, 1.6, 0.06, 50)
    camera.position.set(0, 2.85, 8)
    camera.lookAt(0, 1, 0)
    const maps = await loadSurfaceMaps()
    const surfaces = createSurfaces(maps)
    surfaces.limb([0, 0, 2], [0.15, 2, 2.2], [0.5, 4, 2], 0.38)
    surfaces.lantern(-2, 0.6, 2, 1)
    surfaces.rock(-2, 0, 2, 1.1)
    const scene = surfaces.finish()
    scene.bake(renderer)
    scene.prepare(1, 0, 7)
    function render() {
      renderer.render(scene.mesh, camera)
      const gl = renderer.getContext()
      const data = new Uint8Array(640 * 400 * 4)
      gl.readPixels(0, 0, 640, 400, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data
    }
    // Mirroring the eye instead of the world must give the same highlights.
    scene.prepare(-1, 0, 7)
    camera.position.y = 1
    camera.lookAt(0, -1, 0)
    const mirror = render()
    camera.position.y = -1
    camera.lookAt(0, 1, 0)
    scene.prepare(1, 0, 7)
    const physical = render()
    camera.position.set(0, 2.85, 8)
    camera.lookAt(0, 1, 0)
    let mismatch = 0
    for (let y = 0; y < 400; y++) {
      for (let x = 0; x < 640; x++) {
        const a = physical[4 * (640 * y + x)]
        const b = mirror[4 * (640 * (399 - y) + x)]
        if (Math.abs(a - b) > 3) mismatch++
      }
    }
    if (mismatch > 30) throw Error('reflection highlights disagree at ' + mismatch + ' pixels')
    const { geometry, material } = scene.mesh
    if (scene.sunDirection !== material.uniforms.sunDirection) throw Error('missing shared sun')
    const { default: pondShader } = await import('/src/garden/pond.frag.js')
    if (!pondShader.includes('sunDirection')) throw Error('pond highlights need the same sun')
    const { normal, pigment, uv } = geometry.attributes
    const indices = geometry.index.array
    const reference = geometry.clone()
    reference.computeVertexNormals()
    const vector = (attr, i) => new Vector3().fromBufferAttribute(attr, i)
    let seams = 0
    for (let i = 0; i < pigment.count && pigment.getW(i) === 4; i++) {
      const n = vector(normal, i)
      if (uv.getX(i) === 0) {
        let end = i + 1
        while (uv.getY(end) === uv.getY(i)) end++
        if (n.distanceTo(vector(normal, end - 1)) > 0.0001) throw Error('bark lighting seam')
        seams++
      } else if (uv.getY(i + 1) === uv.getY(i)) {
        if (n.distanceTo(vector(reference.attributes.normal, i)) > 0.0001) throw Error('stale branch normal')
      }
    }
    if (seams < 2) throw Error('missing branch rings')
    const changed = {}
    const regions = { barkMap: 4, woodMap: 1, rockMap: 0, mossMap: 6 }
    for (const [name, type] of Object.entries(regions)) {
      geometry.setIndex(Array.from(indices.filter((i) => pigment.getW(i) === type)))
      const uniform = maps[name]
      const original = render()
      // Collapse the material to its mean colour, keeping the same geometry and light.
      const texture = uniform.value
      const canvas = document.createElement('canvas')
      canvas.width = texture.image.width
      canvas.height = texture.image.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(texture.image, 0, 0)
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const rgb = [0, 0, 0]
      for (let i = 0; i < pixels.length; i += 4) {
        for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c]
      }
      canvas.width = canvas.height = 1
      ctx.fillStyle = 'rgb(' + rgb.map((sum) => Math.round(sum * 4 / pixels.length)).join(',') + ')'
      ctx.fillRect(0, 0, 1, 1)
      uniform.value = new CanvasTexture(canvas)
      const flat = render()
      uniform.value.dispose()
      uniform.value = texture
      // A single off-average texel can shift the entire surface in one direction.
      // Require both light and dark detail within this material alone.
      let light = 0, dark = 0
      for (let i = 0; i < original.length; i += 4) {
        if (original[i] - flat[i] > 8) light++
        if (flat[i] - original[i] > 8) dark++
      }
      changed[name] = Math.min(light, dark)
    }
    // Partial camera clearance must leave the surviving bark pixels unchanged.
    geometry.setIndex(Array.from(indices.filter((i) => pigment.getW(i) === regions.barkMap)))
    material.side = FrontSide
    material.needsUpdate = true
    const solid = render()
    scene.prepare(1, 0, 12)
    const faded = render()
    let kept = 0, hidden = 0
    for (let i = 0; i < solid.length; i += 4) {
      if (solid[i] < 10) continue
      if (!faded[i]) hidden++
      else if (Math.abs(faded[i] - solid[i]) > 1) throw Error('unstable shading during bark fade')
      else kept++
    }
    if (kept < 100 || hidden < 100) throw Error('missing partial bark fade')
    return changed
  })
  for (const key of ['barkMap', 'woodMap', 'rockMap', 'mossMap']) {
    assert.ok(counts[key] > 350, JSON.stringify(counts))
  }
})

test('an asymmetric leaf spray stays oriented when its projected axis passes vertical', async (t) => {
  const page = await probePage(t)
  const result = await page.evaluate(async () => {
    const { Splats } = await import('/src/garden/splats.js')
    const { PerspectiveCamera, WebGLRenderer } = await import('three')
    const canvas = document.querySelector('canvas')
    const renderer = new WebGLRenderer({ canvas })
    renderer.setSize(128, 128)
    const camera = new PerspectiveCamera(45, 1, 0.06, 50)
    const splats = new Splats()
    splats.add(0, 0, -3, 0.28, 0xffffff, 1, 0, 0.48, 0, 1, 1)
    const cloud = splats.finish()
    function render(angle) {
      camera.rotation.z = angle
      camera.updateMatrixWorld()
      cloud.prepare(camera, canvas, 1, 0, 3)
      renderer.render(cloud.mesh, camera)
      const gl = renderer.getContext()
      const data = new Uint8Array(128 * 128 * 4)
      gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data.filter((value, i) => i % 4 === 0)
    }
    const a = render(-0.0001),
      b = render(0.0001)
    const leaf = new Splats()
    leaf.add(0.1, 0.62, -3, 0.22, 0x888888, 1)
    const spray = leaf.finish()
    function brightness(sign) {
      camera.rotation.z = 0
      camera.updateMatrixWorld()
      spray.prepare(camera, canvas, sign, 0, 3)
      renderer.render(spray.mesh, camera)
      const gl = renderer.getContext()
      const data = new Uint8Array(128 * 128 * 4)
      gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data.reduce((sum, v, i) => sum + (i % 4 === 0 ? v : 0), 0)
    }
    const lit = brightness(1)
    if (!lit || Math.abs(brightness(-1) / lit - 1) > 0.01) throw Error('mirror changed leaf brightness')
    return {
      lit: a.filter((v) => v > 60).length,
      change: a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length,
    }
  })
  assert.ok(result.lit > 300 && result.change < 1, JSON.stringify(result))
})

test('production garden renders and responds to the desktop controls', { timeout: 240000 }, async (t) => {
  const server = await startServer({ port: 0, quiet: true })
  t.after(() => server.close())
  const browser = await openBrowser(t)
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await page.goto(sceneUrl(server))
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#scene-picker').inputValue(), 'garden')
  console.log('scene: garden, renderer:', await page.evaluate(() => window.__scene.describe().renderer))
  const opening = await pixels(page)
  const red = opening.filter(
    (r, i) => i % 4 === 0 && r > 150 && r > opening[i + 1] * 1.6 && r > opening[i + 2] * 1.5,
  )
  assert.ok(red.length > 80, 'the red bridge should be visible in the opening view')

  await page.mouse.move(550, 350)
  await page.mouse.down()
  await page.mouse.move(551, 350)
  assert.ok((await edgeDensity(page)) > 0.048, 'the bridge should retain fine detail during drag')
  assert.ok(difference(opening, await pixels(page)) < 5, 'a tiny drag should keep the bridge in frame')
  await page.mouse.move(667, 300)
  await page.mouse.up()
  assert.ok(difference(opening, await pixels(page)) > 8, 'orbit')
  await click('Reset view')
  assert.ok(difference(opening, await pixels(page)) < 1, 'reset')
  await page.mouse.move(540, 360)
  await page.evaluate(() => {
    window.zoomed = new Promise((resolve) =>
      window.addEventListener('wheel', () => requestAnimationFrame(() => resolve(true)), { once: true }),
    )
  })
  await page.mouse.wheel(0, -250)
  await page.evaluate(() => window.zoomed)
  assert.ok(difference(opening, await pixels(page)) > 8, 'wheel zoom')
  await page.keyboard.press('r')

  let previous = opening
  for (const name of ['Stone Lantern', 'Water Lilies', 'Cherry Canopy', 'Sakura Bridge']) {
    await click('Next view')
    assert.equal(await page.locator('h1').innerText(), name)
    const frame = await pixels(page)
    const threshold = name === 'Sakura Bridge' ? 0.048 : 0.022
    assert.ok((await edgeDensity(page)) > threshold, name + ' should have crisp detail')
    assert.ok(difference(previous, frame) > 12, name)
    await page.mouse.move(540, 350)
    await page.mouse.down()
    await page.mouse.move(569, 350)
    const before = await pixels(page)
    await page.mouse.move(568, 350)
    const after = await pixels(page)
    assert.ok(difference(before, after) < 6, name + ' should move smoothly on a one-pixel drag')
    await page.mouse.up()
    await click('Reset view')
    const sides = []
    for (const direction of [-1, 1]) {
      await click('Reset view')
      await drag(page, direction * 450)
      const side = await pixels(page)
      sides.push(side)
      await drag(page, direction * 450)
      const back = await pixels(page)
      assert.ok(difference(side, back) > 8, name + ' should continue around to the reverse side')
      await drag(page, direction * 900)
      assert.ok(difference(frame, await pixels(page)) < 1, name + ' should complete a full orbit')
      await drag(page, direction * 450)
      assert.ok(difference(side, await pixels(page)) < 1, name + ' should keep turning past 360°')
    }
    assert.ok(difference(sides[0], sides[1]) > 8, name + ' should reach opposite sides from reset')
    await click('Reset view')
    previous = frame
  }
  await drag(page, 0, 341)
  const elevated = await pixels(page)
  await drag(page, 0, 195)
  assert.ok(difference(elevated, await pixels(page)) > 10, 'continue upward to a near-overhead view')
  await click('Reset view')
  await click('Daylight')
  await click('Moonlight')
  const night = await pixels(page)
  assert.ok(difference(opening, night) > 25, 'moonlight')
  await drag(page, 120, 51)
  const lantern = await pixels(page)
  const windows = lantern.filter(
    (r, i) => i % 4 === 0 && r > 165 && lantern[i + 1] > 110 && lantern[i + 2] < 140,
  )
  assert.ok(windows.length >= 5, 'the near lantern should retain its glowing panels during orbit')
  await click('Start tour')
  await page.getByRole('heading', { name: 'Water Lilies' }).waitFor({ timeout: 12000 })
  await click('Pause tour')
  await click('Previous view')
  assert.equal(await page.locator('h1').innerText(), 'Stone Lantern')
  await click('Garden controls')
  assert.ok(await page.locator('dialog').isVisible())
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await click('Enter fullscreen')
  await page.getByText('The browser blocked the fullscreen change.').waitFor()
  assert.ok(await page.getByRole('button', { name: 'Enter fullscreen' }).isVisible())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // Dispatch wheel events just before every render. Capture the visible
  // composition mid-stream, before input pauses and interpolation settles.
  const zoomChange = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')
    const sample = document.createElement('canvas')
    sample.width = 80
    sample.height = 40
    const ctx = sample.getContext('2d', { willReadFrequently: true })
    const capture = () => {
      ctx.drawImage(canvas, 0, 0, 80, 40)
      return ctx.getImageData(0, 0, 80, 40).data
    }
    let initial
    for (let i = 0; i < 10; i++) {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -55 }))
      await new Promise(requestAnimationFrame)
      if (i === 0) initial = capture()
    }
    const end = capture()
    return initial.reduce((sum, value, i) => sum + Math.abs(value - end[i]), 0) / end.length
  })
  assert.ok(zoomChange > 5, 'continuous wheel input should move the camera before the final event')

  // Freeze time just before a flight lands. Manual zoom should ease toward
  // its own target across the landing, independent of the flight's progress.
  const start = new Date('2026-01-01T10:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(new Date(start.getTime() + 60000))
  await page.reload()
  await page.waitForFunction(() => Boolean(document.querySelector('#next')?.onclick), null, { polling: 50 })
  await page.clock.fastForward(32)
  await page.clock.fastForward(500)
  await page.keyboard.press('ArrowRight')
  await page.clock.fastForward(1320)
  const approaching = await pixels(page)
  await page.keyboard.press('+')
  await page.clock.fastForward(16)
  const midway = await pixels(page)
  await page.clock.fastForward(16)
  const landed = await pixels(page)
  await page.clock.runFor(384)
  const settled = await pixels(page)
  assert.ok(difference(approaching, midway) > 1, 'manual zoom starts before arrival')
  assert.ok(difference(midway, settled) > 6, 'zoom continues past the initial frame')
  assert.ok(difference(landed, settled) > 5, 'zoom continues after the transition lands')
  assert.deepEqual(errors, [])
  console.log('garden controls passed')
})

test('mobile drag, pinch, rotation and scene selection', { timeout: 120000 }, async (t) => {
  const server = await startServer({ port: 0, quiet: true })
  t.after(() => server.close())
  const browser = await openBrowser(t)
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', deviceScaleFactor: 3,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400 || /\.(webp|jpg|png|woff2?)$/i.test(response.url())) errors.push(response.url())
  })
  await page.goto(sceneUrl(server))
  await page.locator('#loading').waitFor({ state: 'hidden' })
  const state = () => page.evaluate(() => window.__scene.describe())
  const initial = await state()
  console.log('mobile renderer:', initial.renderer)
  const driver = await page.context().newCDPSession(page)
  const touch = async (type, ...points) => {
    await driver.send('Input.dispatchTouchEvent', {
      type, touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  await touch('touchStart', [105, 350])
  await touch('touchMove', [235, 440])
  const orbit = await state()
  assert.ok(Math.abs(initial.yaw - orbit.yaw) > 0.5 && orbit.pitch > initial.pitch + 0.1)
  await touch('touchStart', [235, 440], [145, 440])
  await touch('touchMove', [300, 440], [80, 440])
  const zoom = await state()
  assert.ok(zoom.fov < orbit.fov * 0.7)
  assert.equal(orbit.yaw, zoom.yaw, 'pinching does not rotate')
  await touch('touchEnd')
  await page.locator('#reset').tap()
  await page.waitForFunction((fov) => window.__scene.describe().fov === fov, initial.fov, { timeout: 2500 })
  assert.equal((await state()).fov, initial.fov)
  await page.locator('#next').tap()
  await page.getByRole('heading', { name: 'Stone Lantern' }).waitFor({ timeout: 2500 })
  assert.equal((await state()).view, 'Stone Lantern')
  await page.locator('#light').tap()
  await page.getByRole('button', { name: 'Sunset', exact: true }).tap()
  await page.locator('#help').tap()
  assert.match(await page.locator('dialog').innerText(), /Pinch/)
  await page.locator('#close').tap()
  for (const [width, height] of [[320, 568], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => Math.abs(window.__scene.camera.aspect - innerWidth / innerHeight) < 0.01)
    const report = await page.evaluate(() => {
      const covered = [...document.querySelectorAll('#hud button, #scene-picker')].flatMap((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        if (!width || !height) return []
        const top = document.elementFromPoint(x + width / 2, y + height / 2)
        return x < 0 || y < 0 || x + width > innerWidth + 1 || y + height > innerHeight + 1 ||
          width < 44 || height < 44 || !el.contains(top) ? [el.id] : []
      })
      const s = window.__scene
      const height = s.renderer.domElement.getBoundingClientRect().height
      if (Math.abs(height - visualViewport.height) > 1) throw Error('canvas does not fit the visible viewport')
      s.render()
      const gl = s.renderer.getContext()
      const pixels = new Uint8Array(96 * 96 * 4)
      gl.readPixels(gl.drawingBufferWidth / 2 - 48, gl.drawingBufferHeight / 2 - 48, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      const reds = pixels.filter((_, i) => i % 4 === 0)
      return { covered, contrast: Math.max(...reds) - Math.min(...reds), error: gl.getError() }
    })
    assert.deepEqual(report.covered, [], width + ' px')
    assert.ok(report.contrast > 24 && !report.error, JSON.stringify(report))
  }
  assert.deepEqual(errors, [])
  await Promise.all([
    page.waitForURL('**/?scene=whitehouse', { waitUntil: 'commit' }),
    page.selectOption('#scene-picker', 'whitehouse'),
  ])
  assert.equal(new URL(page.url()).searchParams.get('scene'), 'whitehouse')
  console.log('mobile gestures passed')
})
