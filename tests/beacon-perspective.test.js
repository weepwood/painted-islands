import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector4 } from 'three'
import { beaconCamera } from '../src/worlds/beacon-perspective.js'

const { cos, sin } = Math

function depth(view, [x, y, z]) {
  // Match the shader's spin * p.xz followed by tilt * p.yz.
  const rotated = view.x * z - view.y * x
  return view.w * y + view.z * rotated
}

test('beacon lens scales the far tower and near shed by depth and resets at overview', () => {
  const view = new Vector4(1, 0, cos(.38), sin(.38))
  const lens = beaconCamera(new Vector4(), view, 1)
  const scale = point => 1 / (lens.z - lens.w * depth(view, point))
  const tower = scale([-31, 22, -260])
  const shed = scale([257, 122, 56])
  assert.ok(Math.abs(tower - .794) < .001)
  assert.ok(Math.abs(shed - 1.121) < .001)
  assert.deepEqual(beaconCamera(new Vector4(), view, 0).toArray(), [0, 0, 1, 0])
})

test('beacon lens pulls back for side views without changing model scale', () => {
  const front = beaconCamera(new Vector4(), new Vector4(1, 0, cos(.38), sin(.38)), 1)
  const side = beaconCamera(new Vector4(), new Vector4(0, 1, cos(.38), sin(.38)), 1)
  const back = beaconCamera(new Vector4(), new Vector4(-1, 0, cos(.38), sin(.38)), 1)
  assert.ok(side.w < front.w)
  assert.ok(back.w < side.w)
  assert.equal(side.z, front.z)
})
