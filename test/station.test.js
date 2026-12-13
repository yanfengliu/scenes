import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../tools/serve.js';
import { collectErrors, launch, openInspector, openScene, rendererTag, wantsGpu } from '../tools/lib/browser.js';
import { sceneUrl } from '../tools/lib/scene.js';

// Score the displayed image away from the HUD. At 1152x768 each art pixel
// must cover exactly 2x2 screen pixels. A blank frame would also pass that
// check, so measure the landmarks and the edges *between* the blocks too.
async function capture(page, inspector) {
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1152, height: 668 } });
  return inspector.evaluate(async (encoded) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + encoded;
    await img.decode();
    const canvas = document.createElement('canvas');
    const w = (canvas.width = img.width);
    const h = (canvas.height = img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let split = 0,
      edges = 0,
      red = 0,
      umbrella = 0,
      uniform = 0,
      sign = 0;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];
        if (x > 218 && x < 420 && y > 210 && y < 462 && r > 135 && r > g * 1.85 && r > b * 1.45) red++;
        if (x > 508 && x < 678 && y > 204 && y < 276 && b > 150 && g > 141 && b > r * 1.08) umbrella++;
        if (x > 568 && x < 626 && y > 292 && y < 336 && r > 172 && g > 142 && b > 125) uniform++;
        if (x > 675 && x < 880 && y > 106 && y < 224 && r > 205 && g > 185 && r > b) sign++;
        if (g !== data[i + 5] || g !== data[i + w * 4 + 1] || g !== data[i + w * 4 + 5]) split++;
        if (x > 0 && Math.abs(g - data[i - 7]) > 27) edges++;
      }
    }
    ctx.drawImage(img, 0, 0, 144, 84);
    return { split, edges, red, umbrella, uniform, sign, sample: [...ctx.getImageData(0, 0, 144, 84).data] };
  }, png.toString('base64'));
}
function change(a, b) {
  return a.sample.reduce((v, x, i) => v + Math.abs(x - b.sample[i]), 0) / a.sample.length;
}

test(
  'station renders its splats, pixel grid, motion and orbit in the production page',
  { timeout: 180000 },
  async (t) => {
    const server = await startServer({ port: 0, quiet: true });
    t.after(() => server.close());
    // No scored reference image. Use the real GPU where available.
    const gpu = wantsGpu('STATION');
    const browser = await launch({ gpu });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport: { width: 1152, height: 768 }, reducedMotion: 'reduce' });
    const errors = collectErrors(page);
    const inspector = await openInspector(browser, errors);
    const start = new Date('2026-01-01T12:00:00Z');
    await page.clock.install({ time: start });
    const state = await openScene(page, sceneUrl(server));
    await page.locator('#loading').waitFor({ state: 'hidden' });
    const id = await page.locator('#scene-picker').inputValue();
    assert.equal(id, 'station');
    console.log('scene:', id, 'renderer:', rendererTag(state.renderer, gpu));
    const shot = () => capture(page, inspector);
    const click = (name) => page.getByRole('button', { name, exact: true }).click();
    assert.ok(state.paused && state.mode === 'pixel');
    const first = await shot();
    const { split, edges, red, umbrella, uniform, sign } = first;
    console.log({ split, edges, red, umbrella, uniform, sign });
    assert.equal(split, 0);
    assert.ok(
      edges > 5000 && red > 550 && umbrella > 180 && uniform > 120 && sign > 650,
      'platform, machine, umbrella, passenger and station sign',
    );
    await click('Splats');
    const smooth = await shot();
    assert.ok(smooth.split > 12000 && change(first, smooth) > 1, 'full-resolution splats');
    await click('Points');
    assert.ok(change(smooth, await shot()) > 5, 'point centres');
    await click('Pixels');
    assert.equal(change(first, await shot()), 0);

    await page.mouse.move(230, 346);
    await page.mouse.down();
    await page.mouse.move(928, 346);
    await page.mouse.up();
    const rear = await shot();
    assert.ok(
      rear.red < red * 0.15 && rear.edges > 1700 && change(first, rear) > 10,
      'back of shelter hides the machine',
    );
    await click('Reset view');
    assert.ok(change(first, await shot()) < 0.1, 'button reset');
    await page.mouse.move(560, 362);
    await page.mouse.wheel(0, -448);
    await page.waitForFunction(() => window.__scene.camera.zoom > 1.1);
    assert.ok(change(first, await shot()) > 7, 'wheel zoom');
    await page.keyboard.press('r');
    assert.ok(change(first, await shot()) < 0.1, 'R reset');

    // A query of the WebGL context can stall behind several frames on
    // SwiftShader. Advance only three frames, at the animation's 100 ms cap.
    await page.clock.pauseAt(new Date(start.getTime() + 300000));
    await click('Play');
    for (let frame = 0; frame < 3; frame++) await page.clock.fastForward(100);
    await click('Pause');
    const played = await page.evaluate(() => window.__scene.describe());
    assert.ok(played.paused && Math.abs(played.time - 0.3) < 0.001, 'three animation steps');
    const stopped = await shot();
    assert.ok(change(first, stopped) > 0.1, 'visible rainfall and movement');
    await page.clock.fastForward(100);
    assert.equal(change(stopped, await shot()), 0, 'paused frame');
    await page.clock.resume();
    await page.evaluate(() => window.__scene.setTime(0));
    assert.ok(change(first, await shot()) < 0.1, 'replaying the same time');
    await page.setViewportSize({ width: 1309, height: 849 });
    await page.waitForFunction(() => document.querySelector('#scene').width === 1309);
    assert.ok((await shot()).edges > 3000, 'scene after resize');
    assert.deepEqual(errors, []);
    console.log('station rendering and controls passed');
  },
);
