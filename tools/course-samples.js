// Sample the same three-dimensional path used by the tyre contact model.
// Integer millimetres avoid drift and keep the Blender input small.
import { selectCircuit, frame, length } from '../src/circuit.js'
import { calendar } from '../src/circuits/index.js'

const courses = calendar.map(({ name }, i) => {
  selectCircuit(i)
  const count = Math.ceil(length / 2)
  const samples = Array.from({ length: count }, (_, k) => {
    const { p, r } = frame((length * k) / count)
    return [p.x, p.y, p.z, r.x, r.z].map((v, i) =>
      Math.round(v * (i < 3 ? 1000 : 1000000)),
    )
  })
  return { name, samples, length }
})
process.stdout.write(JSON.stringify(courses))
