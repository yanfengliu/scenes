// Positive float32 depths have the same ordering as their unsigned bit patterns.
// Two stable counting passes keep the GPU's full depth precision without a
// comparison sort or frame-by-frame allocations.
export function createDepthOrder(count) {
  const depths = new Float32Array(count)
  const bits = new Uint32Array(depths.buffer)
  const scratch = new Uint32Array(count)
  const low = new Uint32Array(65536)
  const high = new Uint32Array(65536)

  function offsets(histogram) {
    let cursor = 0
    for (let i = histogram.length - 1; i >= 0; i--) {
      const size = histogram[i]
      histogram[i] = cursor
      cursor += size
    }
  }

  // The input is the visible prefix of the instanced index buffer.
  function sort(indices, visible) {
    low.fill(0)
    high.fill(0)
    for (let i = 0; i < visible; i++) {
      const key = bits[indices[i]]
      low[key & 65535]++
      high[key >>> 16]++
    }
    offsets(low)
    offsets(high)
    for (let i = 0; i < visible; i++) {
      const index = indices[i]
      scratch[low[bits[index] & 65535]++] = index
    }
    for (let i = 0; i < visible; i++) {
      const index = scratch[i]
      indices[high[bits[index] >>> 16]++] = index
    }
  }
  return { depths, sort }
}
