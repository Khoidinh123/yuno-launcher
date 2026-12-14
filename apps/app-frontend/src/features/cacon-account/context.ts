import { computed, onScopeDispose, ref, watch } from 'vue'
import { createContext } from '@modrinth/ui'
import { useQuery, useQueryClient, useMutation } from '@tanstack/vue-query'
import { accountSession, startAccountLogin, pollAccountLogin, cancelAccountLogin, logoutAccount, accountRequest, type FriendSnapshot, type AccountView } from '@/platform/app-lib/cacon-account'
function errorText(error:unknown) { return typeof error === 'object' && error && 'message' in error ? String(error.message) : String(error) }
function createAccountState() {
 const queryClient=useQueryClient()
 const session=useQuery({queryKey:['cacon','session'],queryFn:accountSession,networkMode:'always',retry:false,refetchOnWindowFocus:true,staleTime:30000})
 const user=computed(()=>session.data.value?.user ?? null)
 const offline=computed(()=>session.data.value?.offline ?? false)
 const friendsQuery=useQuery({queryKey:computed(()=>['cacon','friends',user.value?.id]),queryFn:()=>accountRequest<FriendSnapshot>('friends'),enabled:computed(()=>!!user.value),retry:false,refetchInterval:30000,refetchIntervalInBackground:false})
 const friends=computed(()=>friendsQuery.data.value??{friends:[],incoming:[],outgoing:[]})
 const error=ref(''),loginError=ref(''),loginOpen=ref(false),loginPending=ref(false),userCode=ref(''),loginUrl=ref('')
 let generation=0
 const action=useMutation({mutationFn:({name,body}:{name:string;body:Record<string,unknown>})=>accountRequest(name,body),onSuccess:()=>queryClient.invalidateQueries({queryKey:['cacon','friends']})})
 watch(friendsQuery.error,()=>{if(friendsQuery.error.value)void session.refetch()})
 async function beginLogin() {
  if(loginPending.value){loginOpen.value=true;return}
  const current=++generation;loginOpen.value=true;loginPending.value=true;loginError.value='';userCode.value='';loginUrl.value=''
  try {
   await queryClient.cancelQueries({queryKey:['cacon','session']})
   const flow=await startAccountLogin();if(generation!==current)return
   userCode.value=flow.userCode;loginUrl.value=flow.url
   while(generation===current) {
    await new Promise(resolve=>setTimeout(resolve,3500));if(generation!==current)return
    const result=await pollAccountLogin();if(generation!==current)return
    if(result.status==='complete') {
     await queryClient.cancelQueries({queryKey:['cacon','session']})
     queryClient.setQueryData<AccountView>(['cacon','session'],{user:result.user!,offline:false})
     loginOpen.value=false;await queryClient.invalidateQueries({queryKey:['cacon','friends']});return
    }
    if(result.status!=='pending') {loginError.value='expired';return}
   }
  }catch(e){if(generation===current)loginError.value=errorText(e)}
  finally{if(generation===current)loginPending.value=false}
 }
 async function cancelLogin() {generation++;loginPending.value=false;loginOpen.value=false;await cancelAccountLogin();await session.refetch()}
 async function signOut() {generation++;await queryClient.cancelQueries({queryKey:['cacon','session']});await logoutAccount();queryClient.setQueryData(['cacon','session'],null);queryClient.removeQueries({queryKey:['cacon','friends']})}
 async function social(name:string,body:Record<string,unknown>) {error.value='';try{await action.mutateAsync({name,body});return true}catch(e){error.value=errorText(e);return false}}
 onScopeDispose(()=>{generation++;void cancelAccountLogin()})
 return {user,offline,friends,error,loginError,loginOpen,loginPending,userCode,loginUrl,beginLogin,cancelLogin,signOut,social,loading:session.isPending,changing:action.isPending,refresh:()=>friendsQuery.refetch()}
}
export const [injectCaconAccount,provideAccountContext]=createContext<ReturnType<typeof createAccountState>>('CaconAccount')
export function provideCaconAccount(){const state=createAccountState();provideAccountContext(state);return state}
