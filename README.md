# Scenes in Three.js

[Open Amamiya Station](https://yanfengliu.github.io/scenes/?scene=station) to see a schoolgirl waiting out the rain beside a vending machine. Drag to orbit, scroll to zoom, press `R` to reset, or pause to compare the same frame in three modes. **Pixels** adds a low-resolution grid, ordered dithering and stepped colour. **Splats** shows the smooth full-resolution render. **Points** marks the centre of each Gaussian.

The scene is an original test of [Eddie Lee's diorama technique](https://x.com/eddietree/status/2123920955353538711). Lee describes [parametric scene generation](https://x.com/eddietree/status/2124199314193039578) and [Gaussian splats with pixel post-processing](https://x.com/eddietree/status/2124199061771473143). Here the station, passenger and rain are generated from code. Each splat carries a centre, radius, axis, colour, opacity, normal and animation data. The camera sorts the projected ellipses back to front. A mirrored view supplies puddle reflections. Run `SCENE=station npm test` for the rendering and control checks.

[Open Hanami Garden](https://yanfengliu.github.io/scenes/?scene=garden) to explore a Japanese pond with Gaussian splat foliage, curved cherry trees, a stone lantern and a red footbridge. Drag with one finger to orbit and pinch to zoom. Use the arrows or start a tour of the four views. The light menu switches between daylight, sunset and moonlight.

The garden generates its own bark, stone, moss, timber and flowers from fixed seeds. It has no reference photo. Run `SCENE=garden npm test` for its rendering, orbit, touch and phone rotation checks.

`japan.webp` is a photograph of a stepped street in Kyoto's Higashiyama district at sunset: a weeping cherry in full bloom over stone steps, machiya townhouses with kawara roofs on both sides, a forested hill and hazy mountains behind, the sun low behind the ridge.

`whitehouse.webp` is a photograph of the White House's north front on a June midday: the columned and pedimented North Portico behind its lawn, the white fountain on the centre line, the red flower bed, the trees closing the frame's edges.

`index.html` rebuilds both photographs in Three.js. A scene loads framed exactly like the photograph it was built from. Drag to orbit, scroll or pinch to zoom, and press `R` (or the button) to return to the photo view.

The scene dropdown changes the view, and `?scene=<id>` in the URL names one directly. Each entry in `src/scenes.js` identifies its module, frame size, output paths and optional reference photo. Choose `japan` (the default), `whitehouse`, `garden` or `station`. In the garden the selector is the title at the top left. At the station it's the name in the bottom toolbar.

Everything in them is procedural. There are no downloaded models, no image assets beyond the two reference photographs, and no build step: the page is `index.html` plus the modules in `src/`, and the only runtime download is a pinned copy of Three.js from a CDN.

![The render](docs/render.webp)

The render above, against [the photograph](japan.webp) it was built from. The second scene's render and its photograph are compared the same way, by `SCENE=whitehouse npm run compare`.

## Run it

```bash
npm run dev
```

Then open http://localhost:8080. Nothing is installed to view the scene; `npm install` is only needed for the gates below.

## The gates

The scene is held to the photograph by measurement, not by eye.

```bash
npm install
npx playwright install chromium
npm test
```

`SCENE=<id>` names the scene a run is for; unset is `japan`, because every number recorded before the second scene existed is scene 1's. `SCENE=whitehouse npm test` is the same suite for the other scene, with its own photo, its own frame size, its own artifacts under `out/wh/`, and its own thresholds file. A gate that reads scene 1's own landmark lists cannot report a verdict about another scene, so it is **skipped with its reason printed**, and the verdict line names what was skipped — a run never reads as though a gate it did not run had passed.

`npm test` runs ten gates in this order: `import-inert`, `shot`, `compare`, `placement`, `namerules`, `clearance`, `animation`, `nudge`, `blackframe` and `record`, then asserts the scores against the scene's thresholds file. Each gate has to print its own summary line, so a tool that exits 0 without doing its work fails by name rather than passing in silence; a gate that applies to every scene must also print which scene it measured. Each gate is also a command of its own:

| Command | What it does |
| ------- | ------------ |
| `npm run import-inert` | Imports every tool in `tools/` in its own child process and fails unless each one loads and does nothing: exits 0, prints nothing, finishes fast. It opens no browser and runs first, because a tool that runs itself on import is a tool whose every other result is suspect. |
| `npm run shot` | Renders the photo view at the scene's own frame size (1200x1100 for `japan`, 1200x900 for `whitehouse`) to that scene's `render.png`. Fails on any console error, page error or failed request. |
| `npm run compare` | Scores that render against the scene's reference photo and writes `compare.png` (photo, render, 50% overlay, heat map), `overlay.png` and `scores.json` beside it. |
| `npm run placement` | Two checks the scores cannot make: a ray through 23 photo positions that must hit the object belonging there, and 10 objects whose own base must sit on the ground they claim to stand on. |
| `npm run namerules` | Every rule in the source that selects meshes by name (placement and grounding checks, the shadow-caster exclusion, clearance's lists, whole-name lookups) is evaluated against the built scene and its population pinned to `tools/name-manifest.json`; a rename that changes any population fails unless the manifest is updated with the reason. It exists because one rename silently moved 37 instances into the shadow pass through a second rule. |
| `npm run clearance` | What the walkable street keeps clear, measured on the built scene rather than on the constants it was built from: nothing the cherry hangs may come below 1.90 m over the street or the right terrace, and each half of the paved band must keep a 0.60 m run clear of anything built between 0.35 m and 2.0 m over the paving. It also checks its own sorting of meshes into paving, plants and buildings, because a new paving and a new plant once landed in the building set in silence. |
| `npm run animation` | Scores the photo view at seven points across the animation cycle, so a drift that only shows at t = 3 s cannot hide. |
| `npm run nudge` | Moves the camera two millimetres from three poses and fails if the frame changes more than a little. A still camera renders the same frame every time, so this is the only gate that sees the scene the way someone orbiting it does. |
| `npm run blackframe` | Loads the scene at six window sizes and device pixel ratios, including non-round ones, and fails when the post chain hands back a black, flat or nearly lightless frame. It is the counterpart to `nudge`: that one scores how much the frame *changes*, which rates a fully black frame as perfectly stable, and this one scores whether the frame is there at all. |
| `npm run record` | Drives the camera with real mouse events and checks every frame, failing when any one frame goes dark or when it caught fewer than 30 frames. It is the only gate that exercises the controls rather than posing the camera, and the only one that can see a flicker: the others sample moments. |
| `npm run perf` | Median frame time and draw calls over 5 s at 1920x1080. Budget: under 16 ms and under 400 draw calls. |
| `npm run probe -- u,v ...` | Names the mesh under each photo position, and the pixel there. |
| `npm run inspect -- pair u0 v0 u1 v1` | Writes a photograph-versus-render crop of a region. |
| `npm run webp` | Encodes `out/render.png` as `docs/render.webp`. |

`npm run perf` is not part of `npm test` and is not run in CI: it measures the machine it runs on, and a shared runner without a GPU would produce a number unrelated to the budget.

`views`, `probe`, `inspect`, `perf` and `try` are diagnostics rather than gates, and they are **still scene 1's**: they open the bare URL and read scene 1's landmarks. Run them with `SCENE` unset.

## The scores

Two metrics, both computed by `npm run compare` (see `tools/lib/metrics.js` for what each can and cannot see):

- **Cell colour distance**: the mean distance between the photograph's and the render's average colour over a 24x22 grid of cells. Lower is better.
- **Grayscale SSIM** at 64 px wide. Higher is better.

The table below is scene 1's; each scene has its own thresholds file and its own numbers.

| | Cell distance | SSIM |
| --- | --- | --- |
| First block-out (phase 1) | 0.1438 | 0.1368 |
| Architecture and stone (phase 2) | 0.0899 | 0.3273 |
| Vegetation and background (phase 3) | 0.0844 | 0.4159 |
| Light and atmosphere (phase 4) | 0.0820 | 0.4338 |
| Life and delivery (phase 5) | 0.0811 | 0.4411 |
| Realism loop, iteration 1 | 0.0768 | 0.4559 |
| Realism loop, iteration 2 | 0.0749 | 0.4733 |
| Realism loop, iteration 3 | 0.0660 | 0.5286 |
| Realism loop, iteration 4 | 0.0640 | 0.5403 |
| Realism loop, iteration 5 | 0.0596 | 0.5713 |
| **Current** | **0.0596** | **0.5713** |

The thresholds the tests assert live in `docs/PLAN-scores.md`, along with every intermediate measurement and what moved it.

## How it is put together

| File | What lives there |
| ---- | ---------------- |
| `src/boot.js`, `scenes.js`, `picker.js` | Which scene the URL asks for, the registry of them all, and the dropdown that switches between them. |
| `src/layout.js` | The camera model, every landmark's position in the photograph, and the colours sampled from it. The tools import this too, so the photograph's geometry has one home. |
| `src/scene.js` | Assembles the scene from the modules below. |
| `src/paving.js`, `walls.js`, `roofs.js`, `facades.js` | The street, the stone, the kawara roofs, the house fronts. Repeated pieces are instanced geometry, never painted on. |
| `src/vegetation.js`, `figures.js` | The cherry (spline limbs, hanging strands, about 30,000 instanced blossom cards), the pines, the ground plants, the person. |
| `src/background.js`, `sky.js` | The mountains, the hill, the far houses; the sky dome with the sun's glare and its clouds. |
| `src/lighting.js`, `materials.js`, `tonemap.js`, `post.js` | The light rig, the material factory, the tone curve and its inverse, and the post chain. |
| `src/animation.js` | The wind, the petals, the drift and the sway, and the clock the gates can pin. |
| `src/architecture.js` | What is still block-out: the roof undersides, the right house's roof mass, the paved bands of the right side. |
| `src/textures.js`, `instancing.js`, `primitives.js`, `random.js`, `photofield.js` | Procedural textures, instancing helpers, mesh helpers, the seeded random source, and the photograph's own colours over the canopy. |

Two ideas run through all of it. Every colour is a mean sampled from the photograph, and because the photograph's colours already contain the photograph's light, each material's albedo is derived by inverting the tone curve so the lit result lands back on the sampled mean. And the scene is built from fixed seeds, so the same render comes out every time.

`AGENTS.md` is the working brief; [the first work entry](docs/work/0_japan-street-scene/plan.md) records the phased build and links to the original plan it followed, and [the second](docs/work/1_realism-and-content/plan.md) records the realism loop the iteration rows above come from; `docs/devlog/` records what was tried, what it measured, and what turned out to be false.

## Deployment

The page is static. `.github/workflows/ci.yml` runs `npm test` on every push to `main` and on pull requests: the runner has no GPU, so every gate renders through SwiftShader (`GATES_GPU=0`, a choice the workflow states rather than one the runner imposes), which is what the scored shot has always used, and it reproduces the same scores this machine gets. It does not run `npm run perf`, it shoots three animation frames instead of seven (`ANIMATION_FRAMES`) and one of the six blackframe sizes (`BLACKFRAME_VIEWS`), because a frame takes minutes on a shared runner, and it skips `record` (`RECORD=0`), which drives real mouse input through a renderer that is mid-frame and had not finished after 19 minutes on SwiftShader locally. `blackframe` asks for the GPU and will not get one there, so on CI it proves the chain is sound on SwiftShader; the driver behaviour it was written for needs a machine with a GPU to see.

`.github/workflows/pages.yml` publishes `index.html`, `src/`, the photograph and the render to GitHub Pages on the same pushes. **It needs Pages switched on once before it can deploy**: in the repository's Settings, under Pages, set the source to GitHub Actions. Until then the workflow fails with "Resource not accessible by integration", because a workflow token cannot create the site by itself. Note what deploying does: it serves `japan.webp`, a third-party photograph, from a public URL. See the licence note below before turning it on.

## Licence

The code is MIT (see `LICENSE`). The photograph `japan.webp` is not: it is a third-party image included only as the reference the gates measure against, and the licence explicitly carves it out. It is published with the page because the scene is meaningless without the thing it was matched to; if you fork this, that is the file to think about first.
