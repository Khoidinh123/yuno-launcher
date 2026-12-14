import { invoke } from '@tauri-apps/api/core'
import { openUrl } from '@tauri-apps/plugin-opener'
export interface CaconUser { id: string; username: string; createdAt: string }
export interface AccountView { user: CaconUser; offline: boolean }
export interface FriendEntry { user: CaconUser; online: boolean; status: string }
export interface FriendSnapshot { friends: FriendEntry[]; incoming: FriendEntry[]; outgoing: FriendEntry[] }
export const accountSession = () => invoke<AccountView | null>('plugin:cacon-account|cacon_session')
export const startAccountLogin = () => invoke<{userCode:string;url:string}>('plugin:cacon-account|cacon_login_start')
export const pollAccountLogin = () => invoke<{status:string;user?:CaconUser}>('plugin:cacon-account|cacon_login_poll')
export const cancelAccountLogin = () => invoke<void>('plugin:cacon-account|cacon_login_cancel')
export const logoutAccount = () => invoke<void>('plugin:cacon-account|cacon_logout')
export const accountRequest = <T>(action:string, body:Record<string,unknown> | null = null) => invoke<T>('plugin:cacon-account|cacon_request',{action,body})
export const openAccountWebsite = (url='https://cacontaydu-accounts.netlify.app/auth/account') => openUrl(url)
