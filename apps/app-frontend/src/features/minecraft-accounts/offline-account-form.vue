<script setup lang="ts">
import { Button, defineMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { ref } from 'vue'

import { addOfflineUser } from '@/platform/app-lib/accounts/offline'

const emit = defineEmits<{
	added: [account: { profile: { id: string; name: string } }]
}>()
const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const expanded = ref(false)
const name = ref('')
const busy = ref(false)
const messages = defineMessages({
	offline: { id: 'cacon.account.offline', defaultMessage: 'Add offline account' },
	username: { id: 'cacon.account.username', defaultMessage: 'Minecraft username' },
	add: { id: 'cacon.account.add', defaultMessage: 'Add account' },
	hint: {
		id: 'cacon.account.offline-hint',
		defaultMessage:
			'For singleplayer and servers that allow offline accounts. Use 3–16 letters, digits or underscores.',
	},
})
async function add() {
	if (busy.value) return
	busy.value = true
	try {
		const account = await addOfflineUser(name.value.trim())
		emit('added', account)
		expanded.value = false
		name.value = ''
	} catch (error) {
		handleError(error)
	} finally {
		busy.value = false
	}
}
</script>

<template>
	<div class="flex flex-col gap-2 mt-2">
		<Button class="w-full" @click="expanded = !expanded">{{
			formatMessage(messages.offline)
		}}</Button>
		<form
			v-if="expanded"
			class="card-surface flex flex-col gap-2 rounded-xl p-3"
			@submit.prevent="add"
		>
			<input
				v-model="name"
				:aria-label="formatMessage(messages.username)"
				:placeholder="formatMessage(messages.username)"
				class="w-full min-w-0 box-border rounded-lg border border-solid border-surface-5 bg-bg-input p-2 text-contrast"
				autocomplete="off"
				maxlength="16"
				pattern="[A-Za-z0-9_]{3,16}"
				required
			/>
			<span class="text-xs text-secondary">{{ formatMessage(messages.hint) }}</span>
			<Button
				type="colored"
				color="brand"
				:disabled="busy || !/^[A-Za-z0-9_]{3,16}$/.test(name.trim())"
				@click="add"
				>{{ formatMessage(messages.add) }}</Button
			>
		</form>
	</div>
</template>
