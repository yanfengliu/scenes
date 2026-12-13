import * as THREE from 'three';
import { effect, rainRate } from './brush.js';
import { createDepthOrder } from '../garden/order.js';
import { vertex, fragment, pixelPass } from './shaders.js';

const span = 11;
const light = new THREE.Vector3(1.1, 1.48, 0.4).normalize();

export function createRenderer(canvas, brush) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(new THREE.Color(23 / 255, 35 / 255, 44 / 255));
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const { joints } = brush;
  const count = brush.data.length / 16;
  const width = 2048;
  const height = Math.ceil((count * 4) / width);
  const data = new Float32Array(width * height * 4);
  data.set(brush.data);
  brush.data = [];
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;

  const sun = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0.1, 12);
  sun.position.copy(light).multiplyScalar(6);
  sun.lookAt(0, 0, 0);
  sun.updateMatrixWorld();
  const shadow = new THREE.WebGLRenderTarget(768, 768);
  shadow.depthTexture = new THREE.DepthTexture(shadow.width, shadow.height);
  shadow.depthTexture.compareFunction = THREE.LessEqualCompare;
  shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = THREE.LinearFilter;

  const reflection = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uniforms = {
    reflection: { value: reflection.texture },
    splats: { value: texture },
    bones: { value: joints.map((j) => j.matrixWorld) },
    density: { value: 1 },
    clock: { value: 0 },
    light: { value: light },
    sunMatrix: { value: new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse) },
    shade: { value: shadow.depthTexture },
    points: { value: false },
  };
  const quad = new THREE.PlaneGeometry(2, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('normal', quad.attributes.normal);
  geometry.setIndex(quad.index);
  const order = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  order.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('indexInCloud', order);
  geometry.instanceCount = count;
  const material = (casting) =>
    new THREE.ShaderMaterial({
      defines: { JOINTS: joints.length, ...(casting ? { CAST: 1 } : {}) },
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: !casting,
      depthTest: casting,
      depthWrite: casting,
      colorWrite: !casting,
    });
  const cast = material(true);
  const paint = material(false);
  const cloud = new THREE.Mesh(geometry, paint);
  cloud.name = 'Amamiya Station splats';
  cloud.frustumCulled = false;
  scene.add(cloud);

  // Render only splats above the platform into a second, mirrored view.
  // The main shader reads it only on the wet paving, so there is no
  // mirrored scenery visible beyond the slab or through the track bed.
  const mirrorMaterial = material(false);
  mirrorMaterial.defines.MIRROR = 1;
  const mirror = new THREE.Mesh(geometry.clone(), mirrorMaterial);
  mirror.frustumCulled = false;
  mirror.name = 'Wet paving reflection';
  const mirrorOrder = mirror.geometry.attributes.indexInCloud;

  // Only the index buffer changes. Sort the transformed centres, including
  // the wind displacement, so the same splats interleave from either side.
  const { sort, depths } = createDepthOrder(count);
  const views = joints.map(() => new THREE.Matrix4());
  const reflected = new Float32Array(count);
  function orderCloud(camera, time) {
    const view = camera.matrixWorldInverse;
    for (let i = 0; i < joints.length; i++) {
      views[i].multiplyMatrices(view, joints[i].matrixWorld);
    }
    let visible = 0;
    for (let i = 0, p = 0; i < count; i++, p += 16) {
      const joint = data[p + 11];
      const m = views[joint].elements;
      let x = data[p],
        y = data[p + 1],
        z = data[p + 2];
      const motion = data[p + 15];
      if (motion > 0) {
        const phase = x * 2 + z * 1.5 + time * 1.9;
        // This displacement is along world x, even for a turned figure.
        depths[i] = -(x * m[2] + y * m[6] + z * m[10] + m[14] + motion * Math.sin(phase) * view.elements[2]);
      } else {
        if (motion === effect.rain) {
          const height = (3.62 - y) * (1 - ((data[p + 8] + time * rainRate) % 1));
          x += 0.16 * height;
          y += height;
        } else if (motion === effect.ripple) {
          const age = (y + time * rainRate) % 1;
          x += age * data[p + 4];
          z += age * data[p + 6];
          y = 0.036;
        }
        depths[i] = -(x * m[2] + y * m[6] + z * m[10] + m[14]);
      }
      // Mirroring across y=0 only changes the world y term of depth.
      const j = joints[joint].matrixWorld.elements;
      const worldY = x * j[1] + y * j[5] + z * j[9] + j[13];
      if (worldY > 0.045 && motion !== effect.rain) {
        mirrorOrder.array[visible++] = i;
        reflected[i] = depths[i] + 2 * worldY * view.elements[6];
      }
      order.array[i] = i;
    }
    sort(order.array, count);
    order.needsUpdate = true;
    depths.set(reflected);
    sort(mirrorOrder.array, visible);
    mirror.geometry.instanceCount = visible;
    mirrorOrder.clearUpdateRanges();
    mirrorOrder.addUpdateRange(0, visible);
    mirrorOrder.needsUpdate = true;
  }

  const target = new THREE.WebGLRenderTarget(1, 1, {
    magFilter: THREE.NearestFilter,
    minFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const display = new THREE.Mesh(
    quad,
    new THREE.ShaderMaterial({
      uniforms: { frame: { value: target.texture } },
      vertexShader: 'varying vec2 st; void main() { st = uv; gl_Position = vec4(position.xy,0.,1.); }',
      fragmentShader: pixelPass,
      depthTest: false,
      depthWrite: false,
    }),
  );
  display.name = 'Pixel finish';
  display.frustumCulled = false;

  function resize(w, h) {
    const ratio = Math.min(2, window.devicePixelRatio);
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    // Keep the same apparent grain on a Retina screen and a regular one.
    const step = Math.max(1, Math.round(Math.min(w, h) / 336));
    target.setSize(Math.max(1, Math.round(w / step)), Math.max(1, Math.round(h / step)));
    reflection.setSize(target.width, target.height);
  }

  function draw(camera, time, mode) {
    const pixel = mode === 'pixel';
    camera.updateMatrixWorld();
    joints[0].updateMatrixWorld();
    orderCloud(camera, time);
    renderer.info.reset();
    uniforms.clock.value = time;
    uniforms.points.value = mode === 'points';
    cloud.material = cast;
    renderer.setRenderTarget(shadow);
    uniforms.density.value = shadow.width / span;
    renderer.render(scene, sun);
    renderer.setRenderTarget(reflection);
    uniforms.density.value = (reflection.height * camera.projectionMatrix.elements[5]) / 2;
    renderer.render(mirror, camera);
    cloud.material = paint;
    renderer.setRenderTarget(pixel ? target : null);
    uniforms.density.value = ((pixel ? target.height : canvas.height) * camera.projectionMatrix.elements[5]) / 2;
    renderer.render(scene, camera);
    if (pixel) {
      renderer.setRenderTarget(null);
      renderer.render(display, camera);
    }
  }

  return { scene, renderer, count, resize, draw };
}
