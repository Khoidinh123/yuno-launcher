const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const appRequire = createRequire(path.join(root, 'apps/app-frontend/package.json'))
const ts = appRequire('typescript')
const vue = appRequire('vue')
function load(relative, dependencies) {
 const source = fs.readFileSync(path.join(root, relative), 'utf8')
 const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
 const module = { exports: {} }
 new Function('require', 'module', 'exports', output)(name => {
  if (!(name in dependencies)) throw new Error('Unexpected dependency: ' + name)
  return dependencies[name]
 }, module, module.exports)
 return module.exports
}
function mountDrop(options, provider) {
 const { useFileDropTarget } = load('packages/ui/src/composables/file-drop.ts', { vue, '#ui/providers/file-drop': { injectFileDrop: () => provider } })
 const renderer = vue.createRenderer({ patchProp(){}, insert(){}, remove(){}, createElement(){return {}}, createText(){return {}}, createComment(){return {}}, setText(){}, setElementText(){}, parentNode(){return null}, nextSibling(){return null} })
 let state
 const app = renderer.createApp({ setup() { state = useFileDropTarget(options); return () => vue.h('div') } })
 app.mount({})
 return { get state() { return state }, dispose: () => app.unmount() }
}
const target = () => vue.ref({ getBoundingClientRect: () => ({ left: 20, right: 300, top: 20, bottom: 300 }) })
const drop = (paths = ['C:/mods/test.jar'], position = { x: 100, y: 100 }) => ({ type: 'drop', paths, position })
test('native mod/resource-pack drops use paths, block overlap throughout import, and clean up', async () => {
 let listener, disposeCount = 0, reads = 0, imports = 0, finish
 const pending = new Promise(resolve => { finish = resolve })
 const mounted = mountDrop({ target: target(), onFiles: () => { reads++ }, onLocalFiles: async files => { imports++; assert.deepEqual(files.map(f => f.name), ['test.jar', 'pack.zip']); await pending } }, {
  listenNativeFileDrop: async handler => { listener = handler; return () => { disposeCount++ } },
  resolveLocalFiles: async paths => paths.map(path => ({ kind: 'local', path, name: path.split('/').pop(), size: 200000000 })),
  createFilesFromNativePaths: async () => { reads++; return [] },
 })
 await vue.nextTick()
 const first = listener(drop(['C:/mods/test.jar', 'C:/mods/pack.zip']))
 await Promise.resolve(); await Promise.resolve()
 assert.equal(mounted.state.isProcessing.value, true)
 await listener(drop())
 assert.equal(imports, 1)
 finish(); await first
 assert.equal(mounted.state.isProcessing.value, false)
 assert.equal(reads, 0)
 mounted.dispose(); assert.equal(disposeCount, 1)
})
test('disabled/outside drops ignored; failed imports unlock for retry', async () => {
 let listener, attempts = 0, errors = 0
 const disabled = vue.ref(true)
 const mounted = mountDrop({ target: target(), disabled, onFiles() {}, onLocalFiles: async () => { attempts++; if (attempts === 1) throw new Error('disk full') }, onError: () => { errors++ } }, {
  listenNativeFileDrop: async handler => { listener = handler; return () => {} }, resolveLocalFiles: async () => [{ kind: 'local', path: 'C:/mod.jar', name: 'mod.jar', size: 1 }], createFilesFromNativePaths: async () => [],
 })
 await vue.nextTick()
 await listener(drop()); disabled.value = false
 await listener(drop(undefined, { x: 999, y: 999 })); assert.equal(attempts, 0)
 await listener(drop()); assert.equal(errors, 1); assert.equal(mounted.state.isProcessing.value, false)
 await listener(drop()); assert.equal(attempts, 2)
 mounted.dispose()
})
function presetFixture({ missing = false, busy = false, applied = 1, running = false } = {}) {
 const ids = ['graphics', 'render_distance', 'simulation_distance', 'entity_distance', 'particles', 'clouds', 'entity_shadows', 'max_framerate', 'mipmap_levels', 'gui_scale', 'vsync', 'fov_effects', 'screen_effects', 'autosave_indicator', 'brightness', 'fullscreen', 'view_bobbing', 'ambient_occlusion', 'biome_blend_radius', 'attack_indicator', 'inactivity_framerate_limit']
 let saved, edit, request, unsynced = false, toggles = []
 const settings = { max_concurrent_downloads: 10, max_concurrent_writes: 10, advanced_rendering: true, hide_on_process_start: false, extra_launch_args: ['-Dkeep=true'], locale: 'vi-VN' }
 const api = load('apps/app-frontend/src/platform/app-lib/performance/commands.ts', {
  '@tauri-apps/api/core': { invoke: async (command, body) => { assert.equal(command, 'plugin:instance|instance_apply_yuno_preset'); assert.equal(body.instanceId, 'test-instance') } },
  '@/helpers/process': { get_by_instance_id: async () => running ? ['process-id'] : [] },
  '@/helpers/instance': {
   get_content_items: async () => [
    { project_type: 'mod', enabled: true, locked: false, file_path: 'mods/Flashback.jar', embedded_metadata: { name: 'Flashback' } },
    { project_type: 'mod', enabled: true, locked: true, file_path: 'mods/locked.jar', embedded_metadata: { name: 'Flashback' } },
    { project_type: 'mod', enabled: true, locked: false, file_path: 'mods/Sodium.jar', embedded_metadata: { name: 'Sodium' } },
   ],
   toggle_disable_project: async (id, path, enabled) => { toggles.push({ path, enabled }) },
   get: async () => ({ game_version: '1.21.4', loader: 'fabric', install_stage: busy ? 'installing' : 'installed', launch_blocked: false, content_locked: false, synced_options: { game_options: true } }),
   edit: async (id, value) => { assert.equal(id, 'test-instance'); edit = value },
   set_synced_option: async (id, option, enabled) => { assert.equal(option, 'game_options'); assert.equal(enabled, false); unsynced = true },
  },
  '@/helpers/settings': { get: async () => settings, set: async value => { saved = value } },
  '@/helpers/game-options': {
   get_local_game_options_config: async () => { assert.equal(unsynced, true); if (missing) throw new Error('launch once for options.txt'); return { summary_revision: 'snapshot', canonical_revision: 0, catalog_revision: 4, settings: [...ids.map(option_id => ({ option_id, option_revision: 0 })), { option_id: 'external:advancedItemTooltips', raw_key: 'advancedItemTooltips', option_revision: 0 }, { option_id: 'unrelated' }, { option_id: 'mipmap_levels', controlled: true }] } },
   save_local_game_option_changes: async (id, value) => { request = value; return { applied, failed: 0, unsupported: 0, conflicts: [] } },
  },
 })
 return { api, values: () => ({ saved, edit, request, unsynced, toggles }) }
}
test('low-end preset limits RAM/IO and writes local catalog settings with revision checks', async () => {
 const f = presetFixture(); const result = await f.api.applyLowEndPreset('test-instance')
 const { saved, edit, request } = f.values()
 assert.equal(result.videoApplied, true); assert.equal(saved.advanced_rendering, false); assert.equal(saved.hide_on_process_start, true)
 assert.equal(saved.max_concurrent_downloads, 4); assert.equal(saved.max_concurrent_writes, 2)
 assert.deepEqual(saved.extra_launch_args, ['-Dkeep=true']); assert.equal(saved.locale, 'vi-VN')
 assert.deepEqual(edit, { memory: { maximum: 3072 }, game_resolution: [1280, 720], force_fullscreen: false })
 assert.equal(request.expected_summary_revision, 'snapshot'); assert.equal(request.changes.length, 21)
 const values = Object.fromEntries(request.changes.map(change => [change.option_id, change.canonical_value.value]))
 assert.equal(values.render_distance, 6); assert.equal(values.max_framerate, 260); assert.equal(values.graphics, 'fast')
 assert.equal('unrelated' in values, false); assert.equal(values['external:advancedItemTooltips'], 'false'); assert.equal('fullscreen' in values, false)
})
test('reapplying an identical preset is successful, even with zero changed lines', async () => {
 assert.equal((await presetFixture({ applied: 0 }).api.applyLowEndPreset('test-instance')).videoApplied, true)
})
test('new instance without options.txt still receives launcher/RAM/window settings', async () => {
 const f = presetFixture({ missing: true }); assert.equal((await f.api.applyLowEndPreset('test-instance')).videoApplied, false)
 assert.equal(f.values().edit.memory.maximum, 3072); assert.equal(f.values().request, undefined)
})
test('busy instances reject the preset before changing settings', async () => {
 const f = presetFixture({ busy: true }); await assert.rejects(f.api.applyLowEndPreset('test-instance'), /busy/)
 assert.equal(f.values().saved, undefined); assert.equal(f.values().unsynced, false)
})

test('optional recording optimization disables only unlocked Flashback and never deletes files', async () => {
 const f = presetFixture(); await f.api.applyLowEndPreset('test-instance', true)
 assert.deepEqual(f.values().toggles, [{ path: 'mods/Flashback.jar', enabled: false }])
 const keep = presetFixture(); await keep.api.applyLowEndPreset('test-instance', false)
 assert.deepEqual(keep.values().toggles, [])
})

test('running Minecraft is rejected before changing mods or graphics', async () => {
 const f = presetFixture({ running: true }); await assert.rejects(f.api.applyLowEndPreset('test-instance', true), /Close Minecraft/)
 assert.equal(f.values().saved, undefined); assert.equal(f.values().unsynced, false); assert.deepEqual(f.values().toggles, [])
})
