import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { makeGarden } from './garden.js'
import { createRenderer } from './render.js'
import { loadSurfaceMaps } from './materials.js'
import { mountGarden } from './ui.js'

await mountGarden()
const $ = (selector) => document.querySelector(selector)
const canvas = $('#scene')
canvas.setAttribute('aria-label', 'Interactive Japanese garden')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const camera = new PerspectiveCamera(44, 1, 0.06, 50)
const views = [
  {
    name: 'Sakura Bridge',
    eye: [0, 2.18, 9.65],
    at: [0, 1.36, -0.8],
    fov: 44,
  },
  {
    name: 'Stone Lantern',
    eye: [0.9, 1.85, 6.6],
    at: [-2.53, 1.48, 3.42],
    fov: 39,
  },
  {
    name: 'Water Lilies',
    eye: [-0.68, 1.26, 5.55],
    at: [1.35, 0.25, 2.64],
    fov: 37,
  },
  {
    name: 'Cherry Canopy',
    eye: [-2.3, 2.96, 3.5],
    at: [3.34, 3.22, 2.25],
    fov: 55,
  },
]
function pose(view) {
  const [x, y, z] = view.at
  const delta = new Vector3(...view.eye).sub(new Vector3(x, y, z))
  return {
    x,
    y,
    z,
    yaw: Math.atan2(delta.x, delta.z),
    pitch: Math.asin(delta.y / delta.length()),
    radius: delta.length(),
    fov: view.fov,
  }
}
let index = 0
let current = pose(views[0])
let destination = { ...current }
let flight
let lighting = 0
let changed = true
let touring = false
let nextStop = 0
const pointers = new Map()
const renderer = createRenderer(canvas, makeGarden(loadSurfaceMaps()))

function resize() {
  renderer.resize(camera)
  changed = true
}
window.addEventListener('resize', resize)
canvas.addEventListener('webglcontextrestored', resize)
resize()

function move(duration) {
  flight = { start: performance.now(), duration: reduceMotion.matches ? 0 : duration, from: { ...current } }
}

function goTo(number) {
  pointers.clear()
  index = (number + views.length) % views.length
  destination = pose(views[index])
  // Follow the short arc even after several complete turns.
  const turn = Math.PI * 2
  destination.yaw += turn * Math.round((current.yaw - destination.yaw) / turn)
  $('#index').textContent = String(index + 1).padStart(2, '0')
  $('#progress').style.width = ((index + 1) * 100) / views.length + '%'
  $('h1').textContent = views[index].name
  move(1350)
}

function tour(active) {
  touring = active
  $('#tour span').textContent = active ? 'Pause tour' : 'Start tour'
  $('#tour use').setAttribute('href', active ? '#pause' : '#play')
  if (active) {
    goTo(index + 1)
    nextStop = performance.now() + 6500
  }
}
function select(offset) {
  tour(false)
  goTo(index + offset)
}
function zoom(factor) {
  tour(false)
  if (flight && !flight.manualZoom) {
    flight.manualZoom = true
    destination.fov = current.fov
  }
  destination.fov = MathUtils.clamp(destination.fov * factor, 19, 62)
}

$('#prev').onclick = () => select(-1)
$('#next').onclick = () => select(1)
$('#reset').onclick = () => select(0)
$('#in').onclick = () => zoom(0.82)
$('#out').onclick = () => zoom(1 / 0.82)
$('#tour').onclick = () => tour(!touring)
canvas.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault()
    zoom(Math.exp(MathUtils.clamp(event.deltaY * 0.0015, -0.32, 0.32)))
  },
  { passive: false },
)
function span() {
  const [a, b] = pointers.values()
  return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
}
canvas.onpointerdown = (event) => {
  if (event.button !== 0 || pointers.size >= 2) return
  canvas.setPointerCapture(event.pointerId)
  tour(false)
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
}
function release(event) {
  if (pointers.delete(event.pointerId)) changed = true
}
canvas.onlostpointercapture = canvas.onpointercancel = canvas.onpointerup = release
canvas.onpointermove = (event) => {
  const drag = pointers.get(event.pointerId)
  if (!drag) return
  const before = pointers.size === 2 ? span() : 0
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y
  drag.x = event.clientX
  drag.y = event.clientY
  if (before) {
    zoom(before / span())
    return
  }
  const touch = event.pointerType === 'touch'
  const turn = touch ? Math.min(720, canvas.clientWidth * 1.25) : 900
  destination.yaw -= dx * Math.PI / turn
  const pitch = destination.pitch + dy * (touch ? 1.9 / canvas.clientHeight : 0.003)
  const waterline = Math.asin((0.72 - destination.y) / destination.radius)
  destination.pitch = MathUtils.clamp(pitch, waterline, Math.PI / 2 - 0.01)
  if (!flight) {
    current.yaw = destination.yaw
    current.pitch = destination.pitch
    changed = true
  }
}

function showLights(open) {
  $('#choices').hidden = !open
  $('#light').setAttribute('aria-expanded', String(open))
}
$('#light').onclick = () => showLights($('#choices').hidden)
const choices = Array.from(document.querySelectorAll('#choices button'))
choices.forEach((button, i) => {
  button.onclick = () => {
    lighting = i
    changed = true
    choices.forEach((option) => option.setAttribute('aria-pressed', String(option === button)))
    $('#light span').textContent = button.textContent
    $('#light use').setAttribute('href', button.querySelector('use').getAttribute('href'))
    showLights(false)
    $('#light').focus()
  }
})
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.picker')) showLights(false)
})
$('#help').onclick = () => {
  tour(false)
  $('dialog').showModal()
}
$('#close').onclick = () => $('dialog').close()
$('#fullscreen').hidden = !document.fullscreenEnabled
let noticeTimer
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    const notice = $('#status')
    notice.textContent = 'The browser blocked the fullscreen change.'
    notice.hidden = false
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
      notice.hidden = true
    }, 3500)
  }
}
document.onfullscreenchange = () => {
  const full = Boolean(document.fullscreenElement)
  const label = full ? 'Exit fullscreen' : 'Enter fullscreen'
  $('#fullscreen').setAttribute('aria-label', label)
  $('#fullscreen').title = label
  $('#fullscreen use').setAttribute('href', full ? '#shrink' : '#expand')
}
window.addEventListener('keydown', (event) => {
  if (event.target.closest?.('select')) return
  if (event.metaKey || event.ctrlKey || event.altKey || $('dialog').open) return
  switch (event.key.toLowerCase()) {
    case 'escape':
      showLights(false)
      break
    case 'arrowleft':
      select(-1)
      break
    case 'arrowright':
      select(1)
      break
    case 'r':
      select(0)
      break
    case '+':
    case '=':
      zoom(0.82)
      break
    case '-':
      zoom(1 / 0.82)
      break
    case ' ':
      if (event.target.closest('button')) return
      event.preventDefault()
      if (!event.repeat) tour(!touring)
  }
})

let fixedTime
const target = new Vector3()
function positionCamera() {
  const { x, y, z, yaw, pitch, radius, fov } = current
  target.set(x, y, z)
  camera.position.setFromSphericalCoords(radius, Math.PI / 2 - pitch, yaw).add(target)
  camera.lookAt(target)
  // Give the bridge room on a narrow phone while keeping zoom continuous.
  const widen = MathUtils.clamp(1 / camera.aspect, 1, 1.78)
  camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov / 2)) * widen))
  camera.updateProjectionMatrix()
  $('#in').disabled = fov <= 19
  $('#out').disabled = fov >= 62
}
const api = {
  camera, scene: renderer.world, renderer: renderer.renderer, controls: { target },
  resetView() {
    tour(false)
    flight = null
    pointers.clear()
    current = pose(views[index])
    destination = { ...current }
    positionCamera()
    changed = true
  },
  setTime(seconds) { fixedTime = seconds },
  render() { renderer.draw(camera, lighting, fixedTime ?? 0, true, false, current.radius) },
  describe() {
    const gl = renderer.renderer.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      pixelRatio: canvas.width / canvas.clientWidth,
      view: views[index].name,
      fov: camera.fov,
      yaw: current.yaw,
      pitch: current.pitch,
    }
  },
}
let lastDraw = -Infinity
function frame(now) {
  requestAnimationFrame(frame)
  if (touring && now >= nextStop) {
    goTo(index + 1)
    nextStop = now + 6500
  }
  if (flight) {
    const fraction = flight.duration ? MathUtils.clamp((now - flight.start) / flight.duration, 0, 1) : 1
    const t = fraction * fraction * (3 - 2 * fraction)
    for (const key in destination) {
      if (key === 'fov' && flight.manualZoom) continue
      current[key] = MathUtils.lerp(flight.from[key], destination[key], t)
    }
    if (fraction === 1) flight = null
    changed = true
  }
  // Track wheel input continuously, even on a stream of events with no gap.
  if ((!flight || flight.manualZoom) && current.fov !== destination.fov) {
    const elapsed = Math.min(50, now - lastDraw)
    const t = 1 - Math.exp(-elapsed / 58)
    current.fov = MathUtils.lerp(current.fov, destination.fov, t)
    if (reduceMotion.matches || Math.abs(current.fov - destination.fov) < 0.06) {
      current.fov = destination.fov
    }
    changed = true
  }
  if (!changed && (reduceMotion.matches || now - lastDraw < 32)) return
  if (changed) positionCamera()
  const pondTime = fixedTime ?? (reduceMotion.matches ? 0 : now / 1000)
  renderer.draw(camera, lighting, pondTime, changed, Boolean(flight), current.radius)
  if (lastDraw === -Infinity) {
    window.__scene = api
    window.__sceneResolve(api)
  }
  lastDraw = now
  changed = false
}
requestAnimationFrame(frame)
