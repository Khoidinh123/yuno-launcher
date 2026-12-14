<script setup lang="ts">
import { computed, watch, ref } from 'vue'
import { useRouter } from 'vue-router'
import { TeleportOverflowMenu, IconButton, Button, useVIntl } from '@modrinth/ui'
import { UserIcon, UserPlusIcon, ArrowLeftRightIcon, LogOutIcon, LogInIcon } from '@modrinth/assets'
import ModalWrapper from '@/components/ui/modal/ModalWrapper.vue'
import {openAccountWebsite} from '@/platform/app-lib/cacon-account'
import {injectCaconAccount} from './context'
import {messages} from './messages'
const account=injectCaconAccount()
const {user,loading,loginOpen,loginPending,loginError,userCode,loginUrl}=account
const {formatMessage}=useVIntl()
const router=useRouter()
const modal=ref<InstanceType<typeof ModalWrapper>|null>(null)
watch(loginOpen,value=>value?modal.value?.show():modal.value?.hide())
const options=computed(()=>[
 {id:'profile',label:formatMessage(messages.profile),icon:UserIcon,action:()=>router.push('/cacon/account')},
 {id:'add-friend',label:formatMessage(messages.add),icon:UserPlusIcon,action:()=>router.push('/cacon/account?add=1')},
 {id:'switch',label:formatMessage(messages.switch),icon:ArrowLeftRightIcon,action:()=>account.beginLogin()},
 {id:'logout',label:formatMessage(messages.logout),icon:LogOutIcon,tone:'red' as const,action:()=>account.signOut()},
])
</script>
<template>
 <TeleportOverflowMenu v-if="user" type="quiet" size="xl" :label="formatMessage(messages.account)" :options="options" placement="right-end" :distance="4"><span class="flex h-8 w-8 items-center justify-center rounded-full bg-surface-5 text-lg font-bold">{{user.username.slice(0,1).toUpperCase()}}</span></TeleportOverflowMenu>
 <IconButton v-else type="quiet" size="xl" :disabled="loading" :label="formatMessage(messages.login)" @click="account.beginLogin()"><LogInIcon class="text-brand"/></IconButton>
 <ModalWrapper ref="modal" :header="formatMessage(messages.loginTitle)" :on-hide="()=>{if(loginOpen)account.cancelLogin()}">
  <div class="flex max-w-[30rem] flex-col gap-4 p-6">
   <p class="m-0">{{formatMessage(messages.loginHelp)}}</p>
   <strong v-if="userCode" class="rounded-xl bg-surface-3 p-4 text-center font-mono text-3xl tracking-[0.35em] text-brand">{{userCode}}</strong>
   <p v-if="loginPending" class="m-0 text-secondary">{{formatMessage(messages.waiting)}}</p>
   <p v-if="loginError" role="alert" class="m-0 text-red">{{loginError==='expired'?formatMessage(messages.expired):loginError}}</p>
   <Button v-if="loginUrl" @click="openAccountWebsite(loginUrl)">{{formatMessage(messages.openWeb)}}</Button>
   <Button v-if="!loginPending" type="colored" color="brand" @click="account.beginLogin()">{{formatMessage(messages.retry)}}</Button>
   <Button @click="account.cancelLogin()">{{formatMessage(messages.cancel)}}</Button>
  </div>
 </ModalWrapper>
</template>
