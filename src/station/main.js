import { OrthographicCamera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Brush } from './brush.js';
import { createRenderer } from './render.js';
import { platform, verge } from './platform.js';
import { station } from './stop.js';
import { passenger } from './passenger.js';
import { rain } from './rain.js';

const css = document.createElement('link');
css.rel = 'stylesheet';
css.href = new URL('./style.css', import.meta.url);
document.head.append(css);

const canvas = document.getElementById('scene');
canvas.setAttribute('aria-label', 'A schoolgirl under an umbrella at a rainy Japanese train stop');
const brush = new Brush();
platform(brush);
verge(brush);
station(brush);
const pose = passenger(brush);
rain(brush);
const world = createRenderer(canvas, brush);
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
camera.position.set(-4.12, 4.98, 9.45);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.57, 0.49);
controls.enablePan = false;
controls.maxPolarAngle = Math.PI / 2 - 0.09;
controls.minPolarAngle = 0.025;
controls.minZoom = 0.7;
controls.maxZoom = 3.8;
controls.rotateSpeed = 0.55;
controls.update();
controls.saveState();

const hud = document.getElementById('hud');
const picker = document.getElementById('scene-picker');
const label = document.createElement('label');
const icon = (path) =>
  `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
label.textContent = document.title;
label.insertAdjacentHTML('beforeend', icon('M5 8l5 5 5-5'));
label.append(picker);
hud.prepend(label);
const reset = document.getElementById('reset');
const play = document.createElement('button');
play.className = reset.className = 'icon';
const modes = document.createElement('div');
modes.setAttribute('role', 'group');
modes.setAttribute('aria-label', 'Rendering');
hud.insertBefore(modes, reset);
hud.insertBefore(play, reset);
let mode = 'pixel';
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
let time = 0;
let changed = true;
for (const [value, label] of [
  ['pixel', 'Pixels'],
  ['smooth', 'Splats'],
  ['points', 'Points'],
]) {
  const button = document.createElement('button');
  button.textContent = label;
  button.setAttribute('aria-pressed', String(value === mode));
  button.onclick = () => {
    mode = value;
    for (const b of modes.children) b.setAttribute('aria-pressed', String(b === button));
    changed = true;
  };
  modes.append(button);
}
function resetView() {
  controls.reset();
  changed = true;
}
reset.onclick = resetView;
reset.title = 'Reset view (R)';
reset.setAttribute('aria-label', 'Reset view');
reset.innerHTML = icon('M3.5 8a6.7 6.7 0 1 1 1.2 6.3 M3 3v5h5');
function updatePlay() {
  const name = paused ? 'Play' : 'Pause';
  play.setAttribute('aria-label', name);
  play.title = name + ' (Space)';
  play.innerHTML = icon(paused ? 'M6 3l10 7-10 7z' : 'M7 4v12M13 4v12');
}
function toggle() {
  paused = !paused;
  updatePlay();
}
updatePlay();
play.onclick = toggle;
window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.target.closest('select')) return;
  if (event.key.toLowerCase() === 'r') resetView();
  if (event.key === ' ' && !event.target.closest('button')) {
    event.preventDefault();
    toggle();
  }
});

function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const half = Math.max(3.39, (4.71 * h) / w);
  camera.left = (-half * w) / h;
  camera.right = -camera.left;
  camera.top = half;
  camera.bottom = -half;
  camera.updateProjectionMatrix();
  world.resize(w, h);
  changed = true;
}
window.addEventListener('resize', resize);
canvas.addEventListener('webglcontextrestored', resize);
controls.addEventListener('change', () => {
  changed = true;
});
resize();

function render() {
  pose(time);
  world.draw(camera, time, mode);
  changed = false;
}
const api = {
  camera,
  controls,
  scene: world.scene,
  renderer: world.renderer,
  resetView,
  render,
  setTime(t) {
    paused = t != null;
    updatePlay();
    if (paused) time = t;
    render();
  },
  describe() {
    const gl = world.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      splats: world.count,
      mode,
      time,
      paused,
      zoom: camera.zoom,
      calls: world.renderer.info.render.calls,
    };
  },
};
let previous;
function animate(now) {
  if (!paused && previous != null) {
    time += Math.min(100, now - previous) / 1000;
    changed = true;
  }
  previous = now;
  if (changed) render();
  requestAnimationFrame(animate);
}
render();
window.__scene = api;
window.__sceneResolve(api);
requestAnimationFrame(animate);
