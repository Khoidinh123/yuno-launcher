<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, defineMessages, useVIntl, injectNotificationManager } from '@modrinth/ui'
import { installCaconPack, type PackInstallReport } from '@/platform/app-lib/cacon-pack/commands'
const props = defineProps<{ instanceId: string; gameVersion: string; loader: string; playing: boolean; locked: boolean; busy: boolean }>()
const emit = defineEmits<{ installed: [] }>()
const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const reviewBuild = import.meta.env.VITE_YUNO_PRIVACY_REVIEW === '1'
const installing = ref(false)
const report = ref<PackInstallReport>()
const messages = defineMessages({
 title: { id: 'cacon.pack.title', defaultMessage: 'Cá Con server performance mod bundle' },
 description: { id: 'cacon.pack.description', defaultMessage: '24 mods from caconmod.zip · For cacontaydu.online · Keeps existing mods.' },
 install: { id: 'cacon.pack.install', defaultMessage: 'Download & install' },
 installing: { id: 'cacon.pack.installing', defaultMessage: 'Installing mods…' },
 version: { id: 'cacon.pack.version', defaultMessage: 'Requires Minecraft 1.21.4 + Fabric. Select a matching instance to install.' },
 playing: { id: 'cacon.pack.playing', defaultMessage: 'Stop Minecraft before installing this bundle.' },
 locked: { id: 'cacon.pack.locked', defaultMessage: 'Content is locked or the instance is busy.' },
 result: { id: 'cacon.pack.result', defaultMessage: 'Installed: {installed, number} · Existing mods kept: {skipped, number} · Failed: {failed, number}' },
 note: { id: 'cacon.pack.note', defaultMessage: 'Includes recording and shader mods. FPS depends on your hardware and game settings.' },
})
const reason = computed(() => props.gameVersion !== '1.21.4' || props.loader !== 'fabric' ? messages.version : props.playing ? messages.playing : props.locked || props.busy ? messages.locked : undefined)
async function install() {
 if (installing.value || reason.value) return
 installing.value = true
 report.value = undefined
 try { report.value = await installCaconPack(props.instanceId) }
 catch (error) { handleError(error) }
 finally { installing.value = false; emit('installed') }
}
</script>
<template>
 <section v-if="!reviewBuild" class="my-3 flex flex-wrap items-center gap-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-3" aria-live="polite">
  <img src="/cacon-logo.png" alt="" class="h-11 w-11 rounded-lg" />
  <div class="min-w-0 flex-1">
   <strong class="text-contrast">{{ formatMessage(messages.title) }}</strong>
   <p class="m-0 text-sm text-secondary">{{ formatMessage(messages.description) }}</p>
   <p v-if="reason" class="m-0 text-sm text-secondary">{{ formatMessage(reason) }}</p>
   <p v-else class="m-0 text-xs text-secondary">{{ formatMessage(messages.note) }}</p>
  </div>
  <Button type="colored" color="brand" :disabled="installing || !!reason" @click="install">{{ formatMessage(installing ? messages.installing : messages.install) }}</Button>
  <div v-if="report" class="w-full text-sm text-secondary">
   {{ formatMessage(messages.result, { installed: report.installed.length, skipped: report.skipped.length, failed: report.failed.length }) }}
   <details v-if="report.skipped.length || report.failed.length" class="mt-2"><summary>{{ formatMessage(messages.result, { installed: report.installed.length, skipped: report.skipped.length, failed: report.failed.length }) }}</summary><p v-for="name in [...report.skipped, ...report.failed]" :key="name" class="m-0 break-all">{{ name }}</p></details>
  </div>
 </section>
</template>
