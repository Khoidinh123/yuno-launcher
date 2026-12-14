import { invoke } from '@tauri-apps/api/core'

export function addOfflineUser(name: string) {
	return invoke<{ profile: { id: string; name: string } }>('plugin:auth|add_offline_user', { name })
}
