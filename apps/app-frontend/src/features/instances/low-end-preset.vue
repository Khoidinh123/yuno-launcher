<script setup lang="ts">
import { ref } from 'vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { Button, defineMessages, useVIntl, injectNotificationManager } from '@modrinth/ui'
import { applyLowEndPreset } from '@/platform/app-lib/performance/commands'
import { appSettingsKeys } from '@/helpers/settings'
import { useTheme } from '@/composables/use-theme'
const props = defineProps<{ instanceId: string; disabled: boolean }>()
const emit = defineEmits<{ applied: [] }>()
const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const queryClient = useQueryClient()
const theme = useTheme()
const result = ref<boolean | null>(null)

const messages = defineMessages({
	recording: {
		id: 'yuno.performance.recording',
		defaultMessage:
			'Disable Flashback recording mod if installed (keeps the file; enable it again in Mods)',
	},
	title: {
		id: 'yuno.performance.title',
		defaultMessage: 'Cấu hình nhẹ',
	},
	description: {
		id: 'yuno.performance.description',
		defaultMessage:
			'3 GB game RAM · 720p · 6 chunks / 60 FPS limit · fewer effects. Uses local video settings and hides the launcher while playing. Close Minecraft before applying.',
	},
	apply: { id: 'yuno.performance.apply', defaultMessage: 'Apply lightweight preset' },
	applying: { id: 'yuno.performance.applying', defaultMessage: 'Applying…' },
	applied: {
		id: 'yuno.performance.applied',
		defaultMessage:
			'Preset applied. You can change these options in instance settings and Minecraft video settings.',
	},
	pending: {
		id: 'yuno.performance.pending',
		defaultMessage:
			'Launcher, memory and window settings applied. Start and close Minecraft once, then apply again to set video options.',
	},
})
const mutation = useMutation({
	networkMode: 'always',
	mutationFn: () => applyLowEndPreset(props.instanceId, false),
	onSuccess: (data) => {
		result.value = data.videoApplied
		theme.advancedRendering = false
		emit('applied')
	},
	onError: handleError,
	onSettled: () => {
		void queryClient.invalidateQueries({ queryKey: appSettingsKeys.all })
	},
})
</script>
<template>
	<section
		class="my-3 flex flex-wrap items-center gap-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-3"
		aria-live="polite"
	>
		<div class="min-w-0 flex-1">
			<strong class="text-contrast">{{ formatMessage(messages.title) }}</strong>
			<p v-if="result !== null" class="m-0 text-sm text-secondary">
				{{ formatMessage(result ? messages.applied : messages.pending) }}
			</p>
		</div>
		<Button :disabled="disabled || mutation.isPending.value" @click="mutation.mutate()">{{
			formatMessage(mutation.isPending.value ? messages.applying : messages.apply)
		}}</Button>
	</section>
</template>
