<script setup lang="ts">
import {ref,watch} from 'vue'
import {useRoute} from 'vue-router'
import {Button,Input,useVIntl} from '@modrinth/ui'
import {injectCaconAccount} from './context'
import {messages} from './messages'
const account=injectCaconAccount()
const {user,friends,error,changing}=account
const {formatMessage}=useVIntl()
const route=useRoute(),adding=ref(false),name=ref(''),sent=ref(false),confirmRemove=ref('')
function showAddFriendModal(){if(!user.value){void account.beginLogin();return}adding.value=true;sent.value=false}
defineExpose({showAddFriendModal})
watch(()=>route.query.add,value=>{if(value==='1')showAddFriendModal()},{immediate:true})
async function send(){if(await account.social('friend-send',{username:name.value})){name.value='';sent.value=true}}
async function remove(id:string){if(confirmRemove.value!==id){confirmRemove.value=id;return}await account.social('friend-remove',{userId:id});confirmRemove.value=''}
</script>
<template>
 <section class="flex flex-col gap-3">
  <div class="flex items-center justify-between gap-2"><h3 class="m-0 text-base font-bold">{{formatMessage(messages.friends)}}</h3><Button type="quiet" :disabled="changing" @click="showAddFriendModal">+</Button></div>
  <template v-if="!user"><p class="m-0 text-sm text-secondary">{{formatMessage(messages.signInFriends)}}</p><Button type="colored" color="brand" @click="account.beginLogin()">{{formatMessage(messages.login)}}</Button></template>
  <template v-else>
   <form v-if="adding" class="flex flex-col gap-2" @submit.prevent="send"><label class="text-sm text-secondary">{{formatMessage(messages.friendHint)}}</label><Input v-model="name" :placeholder="formatMessage(messages.account)" :maxlength="16"/><Button type="colored" color="brand" :disabled="changing||!name.trim()" @click="send">{{formatMessage(messages.send)}}</Button><span v-if="sent" class="text-sm text-green">{{formatMessage(messages.sent)}}</span></form>
   <p v-if="error" class="m-0 break-words text-sm text-red" role="alert">{{error}}</p>
   <div v-if="friends.incoming.length" class="flex flex-col gap-2"><strong class="text-sm text-secondary">{{formatMessage(messages.incoming)}} ({{friends.incoming.length}})</strong><div v-for="entry in friends.incoming" :key="entry.user.id" class="flex flex-wrap items-center gap-2 rounded-lg bg-surface-3 p-2"><span class="min-w-0 grow break-all text-sm">{{entry.user.username}}</span><Button type="quiet" :disabled="changing" @click="account.social('friend-accept',{userId:entry.user.id})">{{formatMessage(messages.accept)}}</Button><Button type="quiet" :disabled="changing" @click="account.social('friend-reject',{userId:entry.user.id})">×</Button></div></div>
   <p v-if="!friends.friends.length" class="m-0 text-sm text-secondary">{{formatMessage(messages.empty)}}</p>
   <div v-for="entry in friends.friends" :key="entry.user.id" class="flex items-center gap-2 rounded-lg bg-surface-3 p-2"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-5 font-bold">{{entry.user.username.slice(0,1).toUpperCase()}}</span><div class="min-w-0 grow"><strong class="break-all text-sm">{{entry.user.username}}</strong><div class="text-xs" :class="entry.online?'text-green':'text-secondary'">{{formatMessage(entry.online?messages.online:messages.offline)}}</div></div><Button type="quiet" :disabled="changing" :aria-label="formatMessage(messages.remove)" @click="remove(entry.user.id)">{{confirmRemove===entry.user.id?formatMessage(messages.confirmRemove):'×'}}</Button></div>
   <div v-if="friends.outgoing.length" class="flex flex-col gap-2"><strong class="text-sm text-secondary">{{formatMessage(messages.outgoing)}} ({{friends.outgoing.length}})</strong><div v-for="entry in friends.outgoing" :key="entry.user.id" class="flex items-center gap-2 text-sm"><span class="grow break-all">{{entry.user.username}}</span><Button type="quiet" :disabled="changing" @click="account.social('friend-remove',{userId:entry.user.id})">{{formatMessage(messages.cancel)}}</Button></div></div>
   <Button type="quiet" @click="account.refresh()">{{formatMessage(messages.refresh)}}</Button>
  </template>
 </section>
</template>
