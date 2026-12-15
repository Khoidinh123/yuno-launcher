<script setup lang="ts">
import {onMounted,ref} from 'vue'
import {accountRequest} from '@/platform/app-lib/cacon-account'
import {Button,useVIntl} from '@modrinth/ui'
import {injectCaconAccount} from './context'
import {messages} from './messages'
import FriendsPanel from './friends-panel.vue'
import {openAccountWebsite} from '@/platform/app-lib/cacon-account'
const account=injectCaconAccount()
const {user,offline}=account
const {formatMessage}=useVIntl()
const badgeEnabled=ref(true)
const sharing=ref(false),sharingBusy=ref(true),sharingError=ref('')
onMounted(async()=>{try{const preferences=await accountRequest<{enabled:boolean;badgeEnabled:boolean}>('sharing-preference');sharing.value=preferences.enabled;badgeEnabled.value=preferences.badgeEnabled}catch(e){sharingError.value=String(e)}finally{sharingBusy.value=false}})
async function changeSharing(){sharingBusy.value=true;sharingError.value='';try{sharing.value=(await accountRequest<{enabled:boolean}>('sharing-preference',{enabled:!sharing.value})).enabled}catch(e){sharingError.value=String(e)}finally{sharingBusy.value=false}}
async function changeBadge(){sharingBusy.value=true;sharingError.value='';try{badgeEnabled.value=(await accountRequest<{badgeEnabled:boolean}>('sharing-preference',{badgeEnabled:!badgeEnabled.value})).badgeEnabled}catch(e){sharingError.value=String(e)}finally{sharingBusy.value=false}}
</script>
<template>
 <div class="mx-auto flex w-full max-w-[64rem] flex-col gap-6 p-6">
  <section v-if="user" class="flex flex-wrap items-center gap-5 rounded-2xl border border-solid border-surface-5 bg-surface-2 p-6"><div class="flex h-24 w-24 items-center justify-center rounded-full bg-surface-5 text-5xl font-bold">{{user.username.slice(0,1).toUpperCase()}}</div><div class="min-w-0 grow"><h1 class="m-0 break-all text-2xl font-bold">{{user.username}}</h1><p class="my-2 text-secondary">{{formatMessage(messages.member)}}</p><span class="text-sm text-secondary">{{formatMessage(messages.joined)}}: {{new Date(user.createdAt).toLocaleDateString()}} · {{formatMessage(offline?messages.offline:messages.online)}}</span></div><Button @click="openAccountWebsite()">{{formatMessage(messages.webProfile)}}</Button></section>
  <section v-else class="flex flex-col gap-4 rounded-2xl bg-surface-2 p-6"><p>{{formatMessage(messages.noAccount)}}</p><Button type="colored" color="brand" @click="account.beginLogin()">{{formatMessage(messages.login)}}</Button></section>
  <section class="rounded-2xl border border-solid border-surface-5 bg-surface-2 p-6"><h2>{{formatMessage(messages.badgeTitle)}}</h2><p class="text-secondary">{{formatMessage(messages.badgeHelp)}}</p><Button :disabled="sharingBusy" @click="changeBadge">{{formatMessage(badgeEnabled?messages.badgeDisable:messages.badgeEnable)}}</Button></section>
  <section class="rounded-2xl border border-solid border-surface-5 bg-surface-2 p-6"><h2>{{formatMessage(messages.sharingTitle)}}</h2><p class="text-secondary">{{formatMessage(messages.sharingHelp)}}</p><Button :disabled="sharingBusy || !user" @click="changeSharing">{{formatMessage(sharing?messages.sharingDisable:messages.sharingEnable)}}</Button><p v-if="sharingError" role="alert">{{sharingError}}</p></section>
  <div class="rounded-2xl border border-solid border-surface-5 bg-surface-2 p-6"><FriendsPanel/></div>
 </div>
</template>
