<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { HeartHandshakeIcon } from '@modrinth/assets'
import { NewModal, defineMessages, useVIntl } from '@modrinth/ui'
import NavButton from '@/components/ui/NavButton.vue'
import CreditsSettings from './system/credits-settings.vue'
const modal = ref<InstanceType<typeof NewModal> | null>(null)
const opened = ref(false)
const { formatMessage } = useVIntl()
const messages = defineMessages({ title: { id: 'cacon.credits.title', defaultMessage: 'Credits' } })
async function open() {
	opened.value = true
	await nextTick()
	modal.value?.show()
}
</script>
<template>
	<NavButton
		v-tooltip.right="formatMessage(messages.title)"
		:aria-label="formatMessage(messages.title)"
		:to="open"
		><HeartHandshakeIcon
	/></NavButton>
	<NewModal
		ref="modal"
		:header="formatMessage(messages.title)"
		:on-hide="
			() => {
				opened = false
			}
		"
	>
		<div
			v-if="opened"
			class="max-h-[calc(100vh-8rem)] w-[min(56rem,calc(100vw-3rem))] overflow-y-auto p-5"
		>
			<CreditsSettings />
		</div>
	</NewModal>
</template>
