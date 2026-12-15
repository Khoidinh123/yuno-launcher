import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPreviewLoop } from '../../packages/ui/src/components/skin/preview-frame-loop.mjs'

test('30 FPS budget and suspended previews issue no background frames', () => {
	let next = 0,
		rendered = 0
	const pending = new Map()
	const loop = createPreviewLoop({
		maxFps: 30,
		request: (cb) => {
			pending.set(++next, cb)
			return next
		},
		cancel: (id) => pending.delete(id),
		render: () => rendered++,
	})
	loop.setActive(true)
	loop.setActive(true)
	assert.equal(pending.size, 1)
	for (let t = 0; t < 1000; t += 1000 / 120) {
		const [id, cb] = pending.entries().next().value
		pending.delete(id)
		cb(t)
	}
	assert.ok(rendered >= 29 && rendered <= 31, `rendered ${rendered}`)
	loop.setActive(false)
	assert.equal(pending.size, 0)
	const previous = rendered
	loop.setActive(true)
	const [id, cb] = pending.entries().next().value
	pending.delete(id)
	cb(5000)
	assert.equal(rendered, previous + 1)
	loop.dispose()
	assert.equal(pending.size, 0)
})
