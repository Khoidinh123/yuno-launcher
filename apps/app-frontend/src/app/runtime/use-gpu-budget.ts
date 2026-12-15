import { provideSkinRenderBudget } from '@modrinth/ui'
import { onMounted, onUnmounted, ref } from 'vue'

export function useGpuBudget() {
	const active = ref(false)
	provideSkinRenderBudget({ active, maxFps: 30, pixelRatio: 1 })
	const update = () => {
		active.value = !document.hidden && document.hasFocus()
		document.documentElement.classList.toggle('yuno-background', !active.value)
	}
	onMounted(() => {
		document.documentElement.classList.add('yuno-lightweight')
		document.addEventListener('visibilitychange', update)
		window.addEventListener('focus', update)
		window.addEventListener('blur', update)
		update()
	})
	onUnmounted(() => {
		document.removeEventListener('visibilitychange', update)
		window.removeEventListener('focus', update)
		window.removeEventListener('blur', update)
		document.documentElement.classList.remove('yuno-background', 'yuno-lightweight')
	})
}
