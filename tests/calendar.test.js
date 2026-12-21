import test from 'node:test'
import assert from 'node:assert/strict'
import { calendar } from '../src/circuits/index.js'
import { selectCircuit, frame, length, pace } from '../src/circuit.js'
test('five closed circuits with continuous distance and valid braking advice', () => {
  const lengths = new Set()
  for (let i = 0; i < calendar.length; i++) {
    selectCircuit(i)
    lengths.add(length)
    assert.ok(frame(-0.001).p.distanceTo(frame(0.001).p) < 0.01)
    for (let d = 0; d < length; d += 5) {
      assert.ok(Number.isFinite(frame(d).bank))
      assert.ok(pace(d) > 5)
    }
  }
  selectCircuit()
  assert.equal(lengths.size, 5)
})
