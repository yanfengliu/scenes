import * as THREE from 'three'
import fragmentShader from './pond.frag.js'

export function createRenderer(canvas, { cloud, surfaces }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: false })
  const garden = new THREE.WebGLRenderTarget(1, 1)
  const mirror = new THREE.WebGLRenderTarget(1, 1)
  const world = new THREE.Scene()
  world.add(surfaces.mesh, cloud.mesh)
  surfaces.bake(renderer)
  canvas.addEventListener('webglcontextrestored', () => surfaces.bake(renderer))
  const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    garden: { value: garden.texture },
    sunDirection: surfaces.sunDirection,
    mirror: { value: mirror.texture },
    viewBasis: { value: new THREE.Matrix3() },
    field: { value: new THREE.Vector2() },
    eyeHeight: { value: 1 },
    eyeXZ: { value: new THREE.Vector2() },
    time: { value: 0 },
    lighting: { value: 0 },
  }
  const pond = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      fragmentShader,
      vertexShader: `
      varying vec2 uvScreen;
      void main() {
        uvScreen = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    }),
  )
  pond.name = 'Reflecting pond'
  renderer.setClearColor(0, 0)

  function resize(camera) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    const budget = matchMedia('(pointer: coarse)').matches ? 960000 : 3600000
    const scale = Math.min(devicePixelRatio, 1.5, 2400 / width, Math.sqrt(budget / (width * height)))
    renderer.setSize(Math.round(width * scale), Math.round(height * scale), false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  // Only the ripples move at rest. Cache both layers between camera changes.
  function draw(camera, lighting, time, changed, inFlight, focusDistance) {
    if (changed) {
      // Bound overdraw during travel. Rebuild the full-size cache on arrival.
      const scale = inFlight ? Math.min(1, 1280 / canvas.width) : 1
      garden.setSize(Math.ceil(canvas.width * scale), Math.ceil(canvas.height * scale))
      mirror.setSize(Math.ceil(garden.width / 2), Math.ceil(garden.height / 2))
      camera.updateMatrixWorld()
      for (const [target, sign] of [
        [mirror, -1],
        [garden, 1],
      ]) {
        cloud.prepare(camera, target, sign, lighting, focusDistance)
        surfaces.prepare(sign, lighting, focusDistance)
        renderer.setRenderTarget(target)
        renderer.render(world, camera)
      }
      renderer.setRenderTarget(null)
      uniforms.viewBasis.value.setFromMatrix4(camera.matrixWorld)
      uniforms.field.value.set(
        1 / camera.projectionMatrix.elements[0],
        1 / camera.projectionMatrix.elements[5],
      )
      uniforms.eyeHeight.value = camera.position.y
      uniforms.eyeXZ.value.set(camera.position.x, camera.position.z)
      uniforms.lighting.value = lighting
    }
    uniforms.time.value = time
    renderer.render(pond, screenCamera)
  }
  return { resize, draw, renderer, world }
}
