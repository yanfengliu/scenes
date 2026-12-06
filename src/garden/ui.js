// Mount only for this route. Keep every control inside the collection's shared HUD.
export function mountGarden() {
  const hud = document.querySelector('#hud')
  const picker = document.querySelector('#scene-picker')
  const panel = document.createElement('div')
  panel.id = 'garden-ui'
  panel.innerHTML = `
    <div id="status" hidden role="status"></div>
    <header>
      <div class="brand"><span aria-hidden="true">✿</span></div>
      <nav aria-label="Garden settings">
        <div class="picker">
          <button id="light" aria-expanded="false" aria-controls="choices">
            <svg viewBox="0 0 24 24"><use href="#sun" /></svg>
            <span>Daylight</span>
            <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div id="choices" hidden>
            <button aria-pressed="true">
              <svg viewBox="0 0 24 24"><use href="#sun" /></svg>Daylight
            </button>
            <button aria-pressed="false">
              <svg viewBox="0 0 24 24"><use href="#sunset" /></svg>Sunset
            </button>
            <button aria-pressed="false">
              <svg viewBox="0 0 24 24"><use href="#moon" /></svg>Moonlight
            </button>
          </div>
        </div>
        <button id="help" aria-label="Garden controls" title="Garden controls">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.4 9a2.7 2.7 0 1 1 4 2.35C12.4 12 12 12.3 12 13.5M12 17v-.25" />
          </svg>
        </button>
        <button id="fullscreen" aria-label="Enter fullscreen" title="Enter fullscreen">
          <svg viewBox="0 0 24 24"><use href="#expand" /></svg>
        </button>
      </nav>
    </header>
    <footer>
      <div class="counter">
        <span id="index">01</span>
        <div class="track"><div id="progress"></div></div>
        <span>04</span>
      </div>
      <h1 aria-live="polite">Sakura Bridge</h1>
      <div class="actions">
        <button id="prev" aria-label="Previous view" title="Previous view (←)">
          <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        </button>
        <button id="next" aria-label="Next view" title="Next view (→)">
          <svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </button>
        <button id="tour">
          <svg viewBox="0 0 24 24"><use href="#play" /></svg><span>Start tour</span>
        </button>
      </div>
    </footer>
    <div class="hint" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <rect x="5" y="1" width="14" height="22" rx="7" />
        <path d="M12 6v4" />
      </svg>
      Drag to orbit <span></span> Scroll to zoom
    </div>
    <div id="camera">
      <div id="zoom">
        <button id="in" aria-label="Zoom in" title="Zoom in">
          <svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14" /></svg>
        </button>
        <div></div>
        <button id="out" aria-label="Zoom out" title="Zoom out">
          <svg viewBox="0 0 24 24"><path d="M5 12h14" /></svg>
        </button>
      </div>
      <button id="reset" aria-label="Reset view" title="Reset view (R)">
        <svg viewBox="0 0 24 24"><path d="M4 4v6h6M4.4 10a8 8 0 1 1 .7 6" /></svg>
      </button>
    </div>
    <dialog aria-labelledby="controls">
      <div class="row">
        <h2 id="controls">Garden controls</h2>
        <button id="close" aria-label="Close">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18 18 6" /></svg>
        </button>
      </div>
      <dl>
        <div class="row">
          <dt>Orbit the view</dt>
          <dd>Click and drag</dd>
        </div>
        <div class="row">
          <dt>Zoom</dt>
          <dd>Scroll or + / −</dd>
        </div>
        <div class="row">
          <dt>Change view</dt>
          <dd>← / →</dd>
        </div>
        <div class="row">
          <dt>Reset view</dt>
          <dd>R</dd>
        </div>
        <div class="row">
          <dt>Start or pause tour</dt>
          <dd>Space</dd>
        </div>
      </dl>
    </dialog>
    <svg width="0" height="0" style="display: none" aria-hidden="true">
      <defs>
        <g id="sun">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M17.8 6.2 20 4" />
        </g>
        <path id="sunset" d="M2 17h20M6 21h12M6 17a6 6 0 1 1 12 0M12 4v3M3 8l2 2m14 0 2-2" />
        <path id="moon" d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z" />
        <path id="play" d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z" />
        <path id="pause" d="M5 4h4v16H5zM15 4h4v16h-4z" />
        <path id="expand" d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5" />
        <path id="shrink" d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5" />
      </defs>
    </svg>
  `
  panel.querySelector('.brand').append(picker)
  hud.replaceChildren(panel)
  const style = document.createElement('link')
  style.rel = 'stylesheet'
  style.href = new URL('./style.css', import.meta.url)
  return new Promise((resolve, reject) => {
    if (matchMedia('(pointer: coarse)').matches) {
      const tips = ['Drag one finger', 'Pinch or tap + / −', 'Tap ← / →', 'Tap ↺', 'Tap the tour button']
      panel.querySelectorAll('dd').forEach((label, i) => { label.textContent = tips[i] })
    }
    style.onload = () => resolve()
    style.onerror = () => reject(new Error('Garden styles failed to load'))
    document.head.append(style)
  })
}
