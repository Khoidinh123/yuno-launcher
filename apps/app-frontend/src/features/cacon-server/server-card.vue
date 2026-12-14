<script setup lang="ts">
import { Button, defineMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { ref } from 'vue'

const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const copied = ref(false)
const messages = defineMessages({
	suggested: { id: 'cacon.server.suggested', defaultMessage: 'Suggested server' },
	copy: { id: 'cacon.server.copy', defaultMessage: 'Copy server address' },
	copied: { id: 'cacon.server.copied', defaultMessage: 'Address copied' },
	description: {
		id: 'cacon.server.description',
		defaultMessage: 'Join the Cá Con Minecraft community.',
	},
})
async function copyAddress() {
	try {
		await navigator.clipboard.writeText('cacontaydu.online')
		copied.value = true
	} catch (error) {
		handleError(error)
	}
}
</script>

<template>
	<section
		class="flex flex-col gap-3 rounded-2xl border border-solid border-surface-5 bg-surface-2 p-4"
	>
		<span class="text-sm text-secondary">{{ formatMessage(messages.suggested) }}</span>
		<div class="flex items-center gap-3">
			<img src="/cacon-logo.png" alt="" class="h-14 w-14 rounded-xl" />
			<div class="min-w-0">
				<h2 class="m-0 text-xl font-bold text-contrast">Cá Con</h2>
				<span class="text-brand break-all">cacontaydu.online</span>
			</div>
		</div>
		<p class="m-0 text-secondary">{{ formatMessage(messages.description) }}</p>
		<Button type="colored" color="brand" @click="copyAddress">{{
			formatMessage(copied ? messages.copied : messages.copy)
		}}</Button>
	</section>
</template>
