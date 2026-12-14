import { invoke } from '@tauri-apps/api/core'
import { get_by_instance_id } from '@/helpers/process'
import {
	edit,
	get as getInstance,
	set_synced_option,
	get_content_items,
	toggle_disable_project,
} from '@/helpers/instance'
import { get, set } from '@/helpers/settings'
import {
	get_local_game_options_config,
	save_local_game_option_changes,
	type GameOptionCanonicalValue,
} from '@/helpers/game-options'

export async function applyLowEndPreset(instanceId: string, disableRecording = false) {
	if ((await get_by_instance_id(instanceId)).length > 0)
		throw new Error('Close Minecraft before applying the lightweight preset.')
	const instance = await getInstance(instanceId)
	if (
		!instance ||
		instance.install_stage !== 'installed' ||
		instance.launch_blocked ||
		instance.content_locked
	)
		throw new Error('This instance is busy or locked.')
	if (instance.game_version !== '1.21.4' || instance.loader !== 'fabric')
		throw new Error('Cấu hình này dành cho Fabric 1.21.4.')
	if (instance.synced_options.game_options)
		await set_synced_option(instanceId, 'game_options', false)
	let video
	try {
		video = await get_local_game_options_config(instanceId)
	} catch (error) {
		if (!String(error).includes('options.txt')) throw error
	}
	if (disableRecording) {
		const items = await get_content_items(instanceId)
		for (const item of items) {
			if (
				item.project_type === 'mod' &&
				item.enabled &&
				!item.locked &&
				item.file_path &&
				(item.project?.slug === 'flashback' || item.embedded_metadata?.name === 'Flashback')
			) {
				await toggle_disable_project(instanceId, item.file_path, false)
			}
		}
	}
	const settings = await get()
	await set({
		...settings,
		advanced_rendering: false,
		hide_on_process_start: true,
		max_concurrent_downloads: Math.min(settings.max_concurrent_downloads, 4),
		max_concurrent_writes: Math.min(settings.max_concurrent_writes, 2),
	})
	await edit(instanceId, {
		memory: { maximum: 3072 },
		game_resolution: [1280, 720],
		force_fullscreen: false,
	})
	await invoke('plugin:instance|instance_apply_yuno_preset', { instanceId })
	if (!video) return { videoApplied: false }
	const values: Record<string, GameOptionCanonicalValue> = {
		graphics: { type: 'enum', value: 'fast' },
		fov_effects: { type: 'decimal', value: '0' },
		screen_effects: { type: 'decimal', value: '0' },
		autosave_indicator: { type: 'bool', value: true },
		brightness: { type: 'decimal', value: '1' },
		gui_scale: { type: 'integer', value: 2 },
		vsync: { type: 'bool', value: false },
		view_bobbing: { type: 'bool', value: true },
		ambient_occlusion: { type: 'enum', value: 'off' },
		biome_blend_radius: { type: 'integer', value: 0 },
		attack_indicator: { type: 'enum', value: '1' },
		inactivity_framerate_limit: { type: 'enum', value: 'minimized' },
		render_distance: { type: 'integer', value: 6 },
		simulation_distance: { type: 'integer', value: 5 },
		entity_distance: { type: 'decimal', value: '0.5' },
		particles: { type: 'enum', value: '1' },
		clouds: { type: 'enum', value: 'false' },
		entity_shadows: { type: 'bool', value: false },
		max_framerate: { type: 'integer', value: 260 },
		mipmap_levels: { type: 'integer', value: 0 },
	}
	const changes = video.settings
		.filter(
			(setting) =>
				(values[setting.option_id] || setting.raw_key === 'advancedItemTooltips') &&
				!setting.controlled,
		)
		.map((setting) => ({
			option_id: setting.option_id,
			base_option_revision: setting.option_revision,
			canonical_value:
				setting.raw_key === 'advancedItemTooltips'
					? { type: 'external_raw' as const, value: 'false' }
					: values[setting.option_id],
		}))
	const result = await save_local_game_option_changes(instanceId, {
		expected_summary_revision: video.summary_revision,
		expected_canonical_revision: video.canonical_revision,
		expected_catalog_revision: video.catalog_revision,
		changes,
	})
	if (result.failed || result.unsupported || result.conflicts?.length)
		throw new Error('Some video settings could not be applied. Close Minecraft and try again.')
	return { videoApplied: changes.length > 0 }
}
