import { generate } from './generate.js'

self.onmessage = ({ data }) => {
  const result = generate(data)
  const buffers = result.pieces.flatMap(piece => Object.values(piece.buffers).map(array => array.buffer))
  self.postMessage({ ...result, request: data.request }, buffers)
}
