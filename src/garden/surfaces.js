import * as THREE from 'three'
import fragmentShader from './surface.frag.js'

const { cos, sin, PI } = Math
const up = new THREE.Vector3(0, 1, 0)
const stone = 0,
  timber = 1,
  bronze = 2,
  paper = 3,
  bark = 4,
  soil = 5,
  boulder = 6,
  pad = 7,
  petal = 8,
  irisFall = 9,
  irisStandard = 10

// Batch the opaque details into one draw. The same world coordinates drive
// material grain, sunlight and the vertically reflected pass.
export function createSurfaces(maps) {
  const positions = [],
    coords = [],
    normals = [],
    pigments = [],
    indices = []
  const block = new THREE.BoxGeometry()
  const ball = new THREE.SphereGeometry(1, 14, 10)
  const unitRock = new THREE.IcosahedronGeometry(1, 2)
  const point = new THREE.Vector3()
  const matrix = new THREE.Matrix4()
  const normalMatrix = new THREE.Matrix3()
  let seed = 292
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function add(shape, center, dims, color, type, rotation = new THREE.Quaternion()) {
    matrix.compose(new THREE.Vector3(...center), rotation, new THREE.Vector3(...dims))
    normalMatrix.getNormalMatrix(matrix)
    const base = positions.length / 3
    const { position, normal, uv } = shape.attributes
    const tube = shape.parameters
    const c = new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace)
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrix)
      positions.push(point.x, point.y, point.z)
      if (type === bark && shape.type === 'CylinderGeometry') {
        // Complete turns avoid seams. V follows each branch as it bends.
        const wraps = Math.max(1, Math.round(PI * (tube.radiusTop + tube.radiusBottom) / 1.2))
        coords.push(uv.getX(i) * wraps + center[0], uv.getY(i) * tube.height / 1.3 + center[2])
      } else if (type === timber) {
        // Follow the long axis of deck planks, upright posts and curved rails.
        if (dims[2] > 1.5) coords.push(point.x * 1.7, point.z * 0.63 + center[0])
        else if (dims[1] > 0.5 || shape !== block) coords.push((point.x + point.z) * 1.7, point.y * 0.7)
        else coords.push((point.y + point.z) * 1.7, point.x * 0.6)
      } else {
        coords.push(uv.getX(i), uv.getY(i))
      }
      point.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix)
      normals.push(point.x, point.y, point.z)
      pigments.push(c.r, c.g, c.b, type)
    }
    if (shape.index) {
      for (const i of shape.index.array) indices.push(base + i)
    } else {
      for (let i = 0; i < position.count; i++) indices.push(base + i)
    }
  }
  function box(x, y, z, w, h, d, color, type = timber, tilt = 0) {
    add(
      block,
      [x, y, z],
      [w, h, d],
      color,
      type,
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt),
    )
  }
  function cylinder(a, b, start, end, color, type = bark, sides = 9) {
    const delta = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    const center = a.map((v, i) => (v + b[i]) / 2)
    add(
      new THREE.CylinderGeometry(end, start, delta.length(), sides),
      center,
      [1, 1, 1],
      color,
      type,
      new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()),
    )
  }

  function limb(a, mid, b, width) {
    const path = new THREE.CatmullRomCurve3([a, mid, b].map((p) => new THREE.Vector3(...p)))
    const rings = 8
    const sides = width > 0.1 ? 16 : 9
    const shape = new THREE.TubeGeometry(path, rings, width, sides)
    const { position, uv } = shape.attributes
    const wraps = Math.max(1, Math.round(2 * PI * width / 1.2))
    const length = path.getLength()
    for (let row = 0; row <= rings; row++) {
      const t = row / rings
      const spine = path.getPointAt(t)
      for (let j = 0; j <= sides; j++) {
        const i = row * (sides + 1) + j
        const angle = (2 * PI * j) / sides
        const ridge = 0.064 * sin(5 * angle + t * 2) + 0.039 * cos(3 * angle - t * 4)
        point.fromBufferAttribute(position, i).sub(spine).multiplyScalar(1.28 - 0.56 * t + ridge).add(spine)
        position.setXYZ(i, point.x, point.y, point.z)
        uv.setXY(i, (j / sides) * wraps + a[0], (t * length) / 1.3 + a[2])
      }
    }
    shape.computeVertexNormals()
    // The two vertices at the texture seam share one lighting normal.
    const { normal } = shape.attributes
    const other = new THREE.Vector3()
    for (let row = 0; row <= rings; row++) {
      const i = row * (sides + 1)
      point.fromBufferAttribute(normal, i).add(other.fromBufferAttribute(normal, i + sides)).normalize()
      normal.setXYZ(i, point.x, point.y, point.z)
      normal.setXYZ(i + sides, point.x, point.y, point.z)
    }
    add(shape, [0, 0, 0], [1, 1, 1], 0x594137, bark)
  }

  function bridge() {
    const deck = (x) => 1.26 - 0.77 * (x / 3.5) ** 2
    const paint = 0xc5351c
    const iron = 0x343531
    for (let j = 0; j < 60; j++) {
      const width = 7.2 / 60
      const x = -3.6 + (j + 0.5) * width,
        y = deck(x)
      const slope = Math.atan(-0.126 * x)
      const length = width / cos(slope)
      box(x, y - 0.055, -1.41, length - 0.004, 0.11, 1.81, rand() > 0.45 ? 0x956044 : 0x875139, timber, slope)
      for (const z of [-2.19, -0.63]) {
        box(x, y - 0.21, z, length + 0.016, 0.235, 0.175, 0x732412, timber, slope)
        box(x, y - 0.11, z, length + 0.014, 0.05, 0.2, paint, timber, slope)
        box(x, y + 0.23, z, length + 0.01, 0.065, 0.077, paint, timber, slope)
        box(x, y + 0.76, z, length + 0.01, 0.105, 0.115, paint, timber, slope)
        box(x, y + 0.82, z, length + 0.01, 0.038, 0.145, 0xe34b27, timber, slope)
        if (j % 2 === 0) box(x, y + 0.36, z, 0.04, 0.74, 0.044, 0xa92e19)
      }
    }
    for (const z of [-2.19, -0.63]) {
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.865,
          y = deck(x)
        if (Math.abs(i) === 3) {
          cylinder([x, -0.04, z], [x, y - 0.18, z], 0.145, 0.115, 0x593828, timber)
          box(x, y - 0.39, z, 0.4, 0.16, 0.25, 0x4d3328)
        }
        box(x, y + 0.42, z, 0.147, 1.09, 0.147, paint)
        for (const h of [0.06, 0.9, 0.968]) box(x, y + h, z, 0.17, 0.044, 0.17, iron, bronze)
        cylinder([x, y + 0.985, z], [x, y + 1.05, z], 0.118, 0.077, iron, bronze, 16)
        add(ball, [x, y + 1.09, z], [0.07, 0.082, 0.07], 0x514636, bronze)
        cylinder([x, y + 1.15, z], [x, y + 1.207, z], 0.04, 0.005, 0x9a793d, bronze)
        for (const side of [-1, 1]) {
          add(ball, [x, y + 0.38, z + side * 0.076], [0.023, 0.023, 0.012], 0xdeac57, bronze)
        }
      }
    }
  }

  function lantern(x, y, z, s) {
    const granite = 0x999585
    function slab(h, w, thickness, color = granite) {
      box(x, y + h * s, z, w * s, thickness * s, w * s, color, stone)
    }
    function tier(h, top, bottomRadius, topRadius, sides = 12, color = granite) {
      cylinder([x, y + h * s, z], [x, y + top * s, z], bottomRadius * s, topRadius * s, color, stone, sides)
    }
    slab(0.055, 0.69, 0.13)
    tier(0.11, 0.23, 0.34, 0.195, 8)
    tier(0.23, 0.285, 0.205, 0.205)
    tier(0.285, 0.775, 0.153, 0.124)
    tier(0.775, 0.85, 0.19, 0.24)
    slab(0.88, 0.54, 0.09)
    slab(0.977, 0.704, 0.105)
    slab(1.043, 0.59, 0.035, 0x686459)
    box(x, y + 1.267 * s, z, 0.444 * s, 0.426 * s, 0.444 * s, 0xffc06f, paper)
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) {
        box(
          x + dx * 0.236 * s,
          y + 1.27 * s,
          z + dz * 0.236 * s,
          0.086 * s,
          0.46 * s,
          0.086 * s,
          granite,
          stone,
        )
      }
      for (const h of [1.144, 1.384]) {
        box(x + dx * 0.23 * s, y + h * s, z, 0.022 * s, 0.018 * s, 0.46 * s, 0x433829, bronze)
        box(x, y + h * s, z + dx * 0.23 * s, 0.46 * s, 0.018 * s, 0.022 * s, 0x433829, bronze)
      }
      for (const k of [-1, 1]) {
        box(
          x + dx * 0.23 * s,
          y + 1.27 * s,
          z + k * 0.082 * s,
          0.023 * s,
          0.43 * s,
          0.017 * s,
          0x433829,
          bronze,
        )
        box(
          x + k * 0.082 * s,
          y + 1.27 * s,
          z + dx * 0.23 * s,
          0.017 * s,
          0.43 * s,
          0.023 * s,
          0x433829,
          bronze,
        )
      }
    }
    slab(1.5, 0.68, 0.075)
    slab(1.552, 0.974, 0.065, 0x726f5b)
    // Four sloping courses form a gently concave stone roof.
    const roof = [
      [1.58, 0.7],
      [1.62, 0.59],
      [1.69, 0.41],
      [1.79, 0.24],
      [1.87, 0.15],
    ]
    for (let i = 1; i < roof.length; i++) {
      const [a, r] = roof[i - 1],
        [b, t] = roof[i]
      const shape = new THREE.CylinderGeometry(t, r, b - a, 4).rotateY(PI / 4)
      add(shape, [x, y + (a + b) * 0.5 * s, z], [s, s, s], 0x868474, stone)
    }
    tier(1.87, 1.94, 0.145, 0.124)
    add(ball, [x, y + 2.019 * s, z], [0.119 * s, 0.12 * s, 0.119 * s], granite, stone)
    tier(2.074, 2.21, 0.104, 0.008)
  }

  function rock(x, y, z, size) {
    const shape = unitRock.clone()
    const p = shape.attributes.position
    const slope = rand() * 0.52 - 0.26
    const phase = rand() * 6.28
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        w = p.getZ(i)
      const d =
        1 + 0.09 * sin(5 * u + 3 * w + phase) + 0.065 * cos(7 * w - 5 * v) + 0.04 * sin(14 * u + 7 * v)
      p.setXYZ(i, u * d, Math.min(0.83, v * d) + slope * u, w * d)
    }
    shape.computeVertexNormals()
    add(
      shape,
      [x, y, z],
      [size, size * (0.58 + rand() * 0.44), size * 0.82],
      rand() < 0.5 ? 0x64665e : 0x777568,
      boulder,
    )
  }

  // Three upright standards alternate with three wide, drooping falls.
  const irisPetal = new THREE.PlaneGeometry(1, 1, 6, 8)
  function iris(x, y, z, color, lengths) {
    const { position, uv } = irisPetal.attributes
    const phase = x * 23 + z * 5
    for (let j = 0; j < 6; j++) {
      const upright = j % 2 === 1
      const a = phase + j * PI / 3
      for (let i = 0; i < position.count; i++) {
        const t = uv.getY(i)
        const u = uv.getX(i) * 2 - 1
        const flare = Math.pow(Math.max(0, sin(PI * t)), 0.52)
        const fringe = sin(11 * u + 9 * t + phase) * t * t
        const spread = (upright ? 0.024 : 0.048) * flare * (0.47 + t) * u
        const forward = upright ? 0.041 * t : 0.103 * sin(t * 1.64)
        const rise = upright ? 0.094 * t : 0.051 * sin(t * PI) - 0.036 * t
        const fold = 0.014 * u * u * flare + 0.005 * fringe
        position.setXYZ(i, forward * cos(a) - spread * sin(a), rise + fold, forward * sin(a) + spread * cos(a))
      }
      irisPetal.computeVertexNormals()
      const s = lengths[j]
      add(irisPetal, [x, y, z], [s, s, s], color, upright ? irisStandard : irisFall)
    }
  }

  function lily(x, z, size, color, flower) {
    const angle = rand() * 2 * PI
    const y = 0.012 + rand() * 0.016
    const disk = new THREE.CircleGeometry(size, 40, angle, PI * 1.89).rotateX(-PI / 2)
    const p = disk.attributes.position
    for (let i = 1; i < p.count; i++) {
      const edge = 0.95 + 0.053 * sin(i * 1.2) + 0.022 * rand()
      p.setXYZ(i, p.getX(i) * edge, 0.006 * sin(i * 0.64), p.getZ(i) * edge)
    }
    disk.computeVertexNormals()
    add(disk, [x, y, z], [1, 1, 1], color, pad)
    if (!flower) return
    const scale = 0.65 + rand() * 0.6
    for (let j = 0; j < 23; j++) {
      const a = j * 2.39996 + angle
      const lift = 0.26 + j * 0.041 + rand() * 0.14
      const length = (0.166 - j * 0.0029) * scale
      const shape = new THREE.PlaneGeometry(1, 1, 4, 8)
      const vertex = shape.attributes.position
      for (let i = 0; i < vertex.count; i++) {
        const t = vertex.getY(i) + 0.5
        const u = vertex.getX(i)
        const radius = length * t * cos(lift)
        const width = 0.078 * scale * u * Math.pow(sin(PI * t), 0.69)
        const rise = length * (sin(lift) * t + 0.21 * t * t + u * u * 0.18 * sin(PI * t))
        vertex.setXYZ(i, cos(a) * radius - sin(a) * width, rise, sin(a) * radius + cos(a) * width)
      }
      shape.computeVertexNormals()
      add(shape, [x, y + 0.012, z], [1, 1, 1], j < 8 ? 0xe68296 : j < 16 ? 0xffb8c8 : 0xffe1e1, petal)
    }
    add(ball, [x, y + 0.065 * scale, z], [0.035 * scale, 0.026 * scale, 0.035 * scale], 0xffc047, petal)
  }

  function shoreline() {
    const land = new THREE.RingGeometry(1, 9, 160, 24)
    const vertices = land.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const u = vertices.getX(i),
        v = -vertices.getY(i)
      const a = Math.atan2(v, u)
      const edge = 1 + 0.08 * sin(a * 6) + 0.05 * cos(a * 9)
      const x = u * 3.78 * edge,
        z = 1 + v * 6.93 * edge
      const path = Math.exp(-((z + 1.41) ** 2) * 0.85)
      const h = 0.32 + 0.115 * sin(2 * x + z) * cos(z * 1.8) + 0.1 * cos(x - z)
      vertices.setXYZ(i, x, h * (1 - path) + 0.39 * path, z)
    }
    land.computeVertexNormals()
    add(land, [0, 0, 0], [1, 1, 1], 0x546636, soil)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        box(side * (3.87 + 0.55 * i), 0.415, -1.41, 0.526, 0.105, 1.69, 0x8a8272, stone)
      }
    }
    for (let i = 0; i < 24; i++) {
      const a = 0.82 + i * 0.064
      rock(cos(a) * 3.8, 0.02, 1 + sin(a) * 7.2, 0.35 + rand() * 0.32)
    }
  }

  function finish() {
    shoreline()
    bridge()
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geometry.setAttribute('pigment', new THREE.Float32BufferAttribute(pigments, 4))
    geometry.setIndex(indices)
    const sun = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 48)
    sun.position.set(-9, 16, 6)
    sun.lookAt(0, 0, 0)
    sun.updateMatrixWorld()
    const shadow = new THREE.WebGLRenderTarget(2048, 2048)
    shadow.depthTexture = new THREE.DepthTexture(2048, 2048)
    const uniforms = {
      ...maps,
      sunDirection: { value: sun.position.clone().normalize() },
      mirrorSign: { value: 1 },
      sunMatrix: {
        value: new THREE.Matrix4().multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse),
      },
      shadowMapDepth: { value: shadow.depthTexture },
      lighting: { value: 0 },
      focusDistance: { value: 0 },
    }
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms,
        fragmentShader,
        vertexShader: `
        attribute vec4 pigment;
        varying vec2 surfaceUV;
        varying vec4 tint;
        varying vec3 world;
        varying vec3 norm;
        varying vec3 eye;
        void main(){
          tint=pigment;
          surfaceUV=uv;
          world=position;
          norm=normal;
          eye=(modelViewMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*vec4(eye,1.);
        }
      `,
      }),
    )
    mesh.name = 'Garden surfaces'
    function bake(renderer) {
      const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
      renderer.setRenderTarget(shadow)
      renderer.render(new THREE.Mesh(geometry, depth), sun)
      renderer.setRenderTarget(null)
      depth.dispose()
    }
    function prepare(sign, lighting, focusDistance) {
      mesh.scale.y = sign
      uniforms.mirrorSign.value = sign
      uniforms.lighting.value = lighting
      uniforms.focusDistance.value = focusDistance
    }
    return { mesh, bake, prepare, sunDirection: uniforms.sunDirection }
  }
  return { rock, lantern, cylinder, limb, iris, lily, finish }
}
