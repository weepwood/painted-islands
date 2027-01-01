import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector4 } from 'three'
import { riverCamera } from '../src/worlds/river-perspective.js'

const { cos, sin } = Math

function depth(view, [x, y, z]) {
  const rotated = view.x * z - view.y * x
  return view.w * y + view.z * rotated
}

test('river lens makes the far quay smaller than the near couple and resets at overview', () => {
  const view = new Vector4(1, 0, cos(.356), sin(.356))
  const lens = riverCamera(new Vector4(), view, 1)
  const scale = point => 1 / (lens.z - lens.w * depth(view, point))
  const quay = scale([0, 28, -300])
  const boat = scale([-81, 8, 59])
  const couple = scale([147, 80, 372])
  assert.ok(quay < boat && boat < couple)
  assert.ok(Math.abs(quay - .784) < .02)
  assert.ok(Math.abs(couple - 1.56) < .05)
  assert.ok(riverCamera(new Vector4(), view, 0).toArray().every((value, i) => i === 2 ? value === 1 : value === 0))
})

test('river lens pulls back around the side and reverse views', () => {
  const front = riverCamera(new Vector4(), new Vector4(1, 0, cos(.356), sin(.356)), 1)
  const side = riverCamera(new Vector4(), new Vector4(0, 1, cos(.356), sin(.356)), 1)
  const back = riverCamera(new Vector4(), new Vector4(-1, 0, cos(.356), sin(.356)), 1)
  assert.ok(side.w < front.w)
  assert.ok(back.w < side.w)
  assert.ok(side.y < 0 && back.y === 0)
})
