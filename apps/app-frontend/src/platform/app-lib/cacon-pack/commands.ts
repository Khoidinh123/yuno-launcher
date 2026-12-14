import { openUrl } from '@tauri-apps/plugin-opener'
import { invoke } from '@tauri-apps/api/core'

export interface PackInstallReport { installed: string[]; skipped: string[]; failed: string[] }
export function installCaconPack(instanceId: string) {
    return invoke<PackInstallReport>('plugin:instance|instance_install_cacon_pack', { instanceId })
}

export function openCaconCommunity() { return openUrl('https://discord.gg/cacontaydu') }
export function openCaconTikTok() { return openUrl('https://www.tiktok.com/@cachiengion59') }
