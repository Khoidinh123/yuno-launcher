<script setup lang="ts">
import { Button, defineMessages, useVIntl } from '@modrinth/ui'
import { openCaconCommunity, openCaconTikTok } from '@/platform/app-lib/cacon-pack/commands'
const { formatMessage } = useVIntl()
const reviewBuild = import.meta.env.VITE_YUNO_PRIVACY_REVIEW === '1'
const messages = defineMessages({
 title: { id: 'cacon.credits.title', defaultMessage: 'Credits' },
 developer: { id: 'cacon.credits.developer', defaultMessage: 'DEVELOPER' },
 role: { id: 'cacon.credits.role', defaultMessage: 'Launcher & mod development' },
 author: { id: 'cacon.credits.author', defaultMessage: 'Author' },
 profile: { id: 'cacon.credits.profile', defaultMessage: 'DISCORD PROFILE · Fishcon by Cá Con' },
 community: { id: 'cacon.credits.community', defaultMessage: 'Discord community' },
 proposer: { id: 'cacon.credits.proposer', defaultMessage: 'Idea proposer' },
 tiktok: { id: 'cacon.credits.tiktok', defaultMessage: 'Official TikTok' },
})
</script>
<template>
 <div class="flex flex-col gap-4">
  <h2 class="m-0 text-contrast">{{ formatMessage(messages.title) }} · Cá Con</h2>
  <div class="credits-grid">
   <section class="credit-card">
    <p class="m-0 text-sm text-secondary">{{ formatMessage(messages.developer) }}</p>
    <div class="flex items-center gap-4">
     <img v-if="!reviewBuild" src="/credits/face.png" alt="Fishcon" class="h-24 w-24 rounded-xl border border-solid border-surface-5 [image-rendering:pixelated]" />
     <div><strong class="text-lg text-contrast">Fishcon</strong><div>by Cá Con</div><div class="text-secondary">{{ formatMessage(messages.role) }}</div><span class="mt-2 inline-block rounded-full bg-surface-5 px-3 py-1 text-xs">{{ formatMessage(messages.author) }}</span></div>
    </div>
   </section>
   <section class="credit-card">
    <p class="m-0 text-sm text-secondary">{{ formatMessage(messages.profile) }}</p>
    <a href="https://discord.gg/cacontaydu" @click.prevent="openCaconCommunity()" class="self-center"><img v-if="!reviewBuild" src="/credits/discord.png" alt="Discord Cá Con" class="h-40 max-w-full rounded-xl object-contain" /></a>
   </section>
   <section class="credit-card" style="grid-column: 1 / -1">
    <p class="m-0 text-sm text-secondary">{{ formatMessage(messages.proposer) }}</p>
    <div class="flex flex-wrap items-center gap-5">
     <img v-if="!reviewBuild" src="/credits/yuno.png" alt="Discord Yuno" class="max-h-80 max-w-full rounded-xl object-contain" />
     <div><strong class="text-xl text-contrast">Yuno</strong><div class="text-secondary">iwyunouwu</div><span class="mt-3 inline-block rounded-full bg-surface-5 px-3 py-1 text-sm">{{ formatMessage(messages.proposer) }}</span></div>
    </div>
   </section>
   <Button class="!h-auto !justify-start !p-4" @click="openCaconCommunity()"><div class="text-left">{{ formatMessage(messages.community) }}<div class="text-sm font-normal text-secondary">discord.gg/cacontaydu ↗</div></div></Button>
   <Button class="!h-auto !justify-start !p-4" @click="openCaconTikTok()"><div class="text-left">{{ formatMessage(messages.tiktok) }}<div class="text-sm font-normal text-secondary">@cachiengion59 ↗</div></div></Button>
  </div>
 </div>
</template>
<style scoped>
.credits-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.credit-card { display:flex; flex-direction:column; gap:1.25rem; border:1px solid var(--color-surface-5); border-radius:1rem; padding:1rem; background:linear-gradient(135deg,var(--color-surface-2),var(--color-surface-3)); }
@media(max-width: 700px) { .credits-grid { grid-template-columns: 1fr; } }
</style>
