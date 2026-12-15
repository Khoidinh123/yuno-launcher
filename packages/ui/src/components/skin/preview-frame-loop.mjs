// One pending animation frame at most; no polling while hidden or offscreen.
export function createPreviewLoop({ request, cancel, render, maxFps = 60 }) {
	let frame = null
	let active = false
	let last = -Infinity
	const interval = 1000 / maxFps
	function tick(now) {
		frame = null
		if (!active) return
		if (now - last >= interval - 0.5) {
			last = now
			render()
		}
		if (active) frame = request(tick)
	}
	return {
		setActive(value) {
			if (active === value) return
			active = value
			if (frame !== null) cancel(frame)
			frame = null
			if (active) {
				last = -Infinity
				frame = request(tick)
			}
		},
		dispose() {
			active = false
			if (frame !== null) cancel(frame)
			frame = null
		},
	}
}
