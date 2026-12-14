<script setup lang="ts">
import { computed, ref } from 'vue'
import {
	defineMessages,
	useFileDropTarget,
	useVIntl,
	injectNotificationManager,
} from '@modrinth/ui'
const props = defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ paths: [paths: string[]]; pick: [] }>()
const target = ref<HTMLElement | null>(null)
const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const messages = defineMessages({
	hint: {
		id: 'yuno.content.drop-hint',
		defaultMessage: 'Drop mod (.jar) or resource pack / shader (.zip) files here',
	},
	drop: { id: 'yuno.content.drop-active', defaultMessage: 'Release to add files to this instance' },
})
const { isDragging, isProcessing, dropTargetProps } = useFileDropTarget({
	target,
	disabled: computed(() => props.disabled),
	onLocalFiles: async (files) => {
		emit(
			'paths',
			files.filter((file) => /\.(jar|zip)$/i.test(file.name)).map((file) => file.path),
		)
	},
	onFiles: () => emit('pick'),
	onError: (error) => handleError(error as Error),
})
</script>
<template>
	<div ref="target" v-bind="dropTargetProps" class="relative min-h-48" :aria-busy="isProcessing">
		<p class="m-0 mb-2 rounded-lg border border-dashed border-surface-5 p-2 text-sm text-secondary">
			{{ formatMessage(messages.hint) }}
		</p>
		<slot />
		<div
			v-if="isDragging"
			class="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-xl border-2 border-solid border-brand bg-surface-2/95 p-6 text-center font-bold text-contrast"
		>
			{{ formatMessage(messages.drop) }}
		</div>
	</div>
</template>
