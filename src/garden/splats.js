import * as THREE from 'three'
import { foliageAtlas } from './foliage.js'
import { createDepthOrder } from './order.js'
import vertexShader from './splat.vert.js'
import fragmentShader from './splat.frag.js'

// Each ellipsoid has covariance radius² I + axis axisᵀ. The second term
// stretches it along the branch, blade or petal's long direction.
export class Splats {
  // Grow in typed blocks to avoid a second full-size array of JS numbers
  // while the initial GPU upload is being assembled on a phone.
  blocks = []
  count = 0

  add(x, y, z, radius, color, light = 1, dx = 0, dy = 0, dz = 0, opacity = 0.97, shape = 0) {
    const scale = light / 255
    const offset = (this.count++ % 8192) * 12
    if (!offset) this.blocks.push(new Float32Array(8192 * 12))
    const data = this.blocks[this.blocks.length - 1]
    data[offset] = x
    data[offset + 1] = y
    data[offset + 2] = z
    data[offset + 3] = radius
    data[offset + 4] = dx
    data[offset + 5] = dy
    data[offset + 6] = dz
    data[offset + 7] = opacity
    data[offset + 8] = (color >> 16) * scale
    data[offset + 9] = ((color >> 8) & 255) * scale
    data[offset + 10] = (color & 255) * scale
    data[offset + 11] = shape
  }

  finish() {
    const count = this.count
    const width = 2048
    const height = Math.ceil((count * 3) / width)
    const packed = new Float32Array(width * height * 4)
    let offset = 0
    for (const block of this.blocks) {
      packed.set(block.subarray(0, count * 12 - offset), offset)
      offset += block.length
    }
    this.blocks = []
    const texture = new THREE.DataTexture(packed, width, height, THREE.RGBAFormat, THREE.FloatType)
    texture.needsUpdate = true
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
    )
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    geometry.instanceCount = count
    const order = new THREE.InstancedBufferAttribute(new Float32Array(count), 1)
    order.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('splatIndex', order)
    const uniforms = {
      splats: { value: texture },
      foliage: { value: foliageAtlas() },
      reflection: { value: 1 },
      resolution: { value: new THREE.Vector2() },
      lighting: { value: 0 },
      focusDistance: { value: 0 },
    }
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = 'Garden planting'
    mesh.frustumCulled = false

    // Counting sort visible centers by view-space z. Reflections use the
    // mirrored center for both culling and sorting.
    const { depths, sort } = createDepthOrder(count)
    function prepare(camera, target, sign, lighting, focusDistance) {
      const m = camera.matrixWorldInverse.elements
      const tanY = 1 / camera.projectionMatrix.elements[5]
      const tanX = tanY * camera.aspect
      let visible = 0
      for (let i = 0, p = 0; i < count; i++, p += 12) {
        const x = packed[p],
          y = sign * packed[p + 1],
          z = packed[p + 2]
        const depth = -(m[2] * x + m[6] * y + m[10] * z + m[14])
        const margin =
          3 * (packed[p + 3] + Math.abs(packed[p + 4]) + Math.abs(packed[p + 5]) + Math.abs(packed[p + 6]))
        if (
          depth < Math.max(0.44, packed[p + 3] * 4) ||
          depth > camera.far ||
          Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) > depth * tanX + margin ||
          Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) > depth * tanY + margin
        ) {
          continue
        }
        depths[i] = depth
        order.array[visible++] = i
      }
      sort(order.array, visible)
      geometry.instanceCount = visible
      order.clearUpdateRanges()
      order.addUpdateRange(0, visible)
      order.needsUpdate = true
      uniforms.reflection.value = sign
      uniforms.resolution.value.set(target.width, target.height)
      uniforms.lighting.value = lighting
      uniforms.focusDistance.value = focusDistance
    }
    return { mesh, prepare, count }
  }
}
