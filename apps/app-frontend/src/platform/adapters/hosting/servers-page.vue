<script setup lang="ts">
import { Button, defineMessages, useVIntl } from '@modrinth/ui'
import { useRouter } from 'vue-router'
import CaconServerCard from '@/features/cacon-server/server-card.vue'
const router = useRouter()
const { formatMessage } = useVIntl()
const messages = defineMessages({
	title: { id: 'cacon.server.page-title', defaultMessage: 'Cá Con server' },
	guide: {
		id: 'cacon.server.guide',
		defaultMessage: 'Launch Minecraft, open Multiplayer → Add Server, and enter cacontaydu.online.',
	},
	library: { id: 'cacon.server.library', defaultMessage: 'Open library' },
})
</script>
<template>
	<main class="flex flex-col gap-6 p-8 max-w-3xl mx-auto">
		<h1 class="m-0 text-3xl font-bold text-contrast">{{ formatMessage(messages.title) }}</h1>
		<CaconServerCard />
		<p class="text-secondary">{{ formatMessage(messages.guide) }}</p>
		<Button @click="router.push('/')">{{ formatMessage(messages.library) }}</Button>
	</main>
</template>
