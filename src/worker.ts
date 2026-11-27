import type { OrcaWorkerApi } from 'orca/worker'
import type { ActionId, MacroConfig, MacroSlot } from './protocol'

export const SLOT_COUNT = 8
export const MAX_ACTIONS = 8
export const CONFIG_KEY = 'macro-config-v2'
export const LEGACY_CONFIG_KEY = 'macro-config-v1'

export const ACTIONS = [
  'worktree.history.back', 'worktree.history.forward', 'sidebar.left.toggle',
  'sidebar.sleepingWorkspaces.toggle', 'floatingWorkspace.maximize', 'tab.rename',
  'workspace.rename', 'workspace.openBoard', 'view.tasks', 'sidebar.right.toggle',
  'sidebar.explorer.toggle', 'sidebar.search.toggle', 'sidebar.sourceControl.toggle',
  'sidebar.checks.toggle', 'sidebar.ports.toggle', 'sidebar.both.toggle-independent'
] as const satisfies readonly ActionId[]

const ACTION_SET = new Set<string>(ACTIONS)

export const DEFAULT_CONFIG: MacroConfig = {
  version: 2,
  slots: Array.from({ length: SLOT_COUNT }, (_, index) => ({
    name: index === 0 ? 'Navigation pair' : index === 1 ? 'Toggle Explorer + Search' : `Macro ${index + 1}`,
    actions: index === 0
      ? ['worktree.history.back', 'worktree.history.forward']
      : index === 1
        ? ['sidebar.explorer.toggle', 'sidebar.search.toggle']
        : ['sidebar.left.toggle']
  }))
}

function copyConfig(config: MacroConfig): MacroConfig {
  return { version: 2, slots: config.slots.map((slot) => ({ name: slot.name, actions: [...slot.actions] })) }
}

function correctLegacySidebarDefault(config: MacroConfig): { config: MacroConfig; changed: boolean } {
  const first = config.slots[0]
  if (first.name !== 'Toggle both sidebars'
    || first.actions.length !== 2
    || first.actions[0] !== 'sidebar.left.toggle'
    || first.actions[1] !== 'sidebar.right.toggle') return { config, changed: false }
  const corrected = copyConfig(config)
  corrected.slots[0] = {
    name: 'Toggle both independently (not state-aware)',
    actions: ['sidebar.both.toggle-independent']
  }
  return { config: corrected, changed: true }
}

function validSlot(value: unknown): value is MacroSlot {
  if (!value || typeof value !== 'object') return false
  const slot = value as { name?: unknown; actions?: unknown }
  return typeof slot.name === 'string'
    && slot.name.trim().length > 0
    && slot.name.length <= 60
    && Array.isArray(slot.actions)
    && slot.actions.length >= 1
    && slot.actions.length <= MAX_ACTIONS
    && slot.actions.every((action) => typeof action === 'string' && ACTION_SET.has(action))
}

export function validateConfig(value: unknown): MacroConfig {
  if (!value || typeof value !== 'object') throw new Error('Configuration must be an object.')
  const config = value as { version?: unknown; slots?: unknown }
  if (config.version !== 2 || !Array.isArray(config.slots) || config.slots.length !== SLOT_COUNT) {
    throw new Error(`Configuration must contain exactly ${SLOT_COUNT} slots.`)
  }
  if (!config.slots.every(validSlot)) {
    throw new Error(`Each slot needs a 1–60 character name and 1–${MAX_ACTIONS} supported actions.`)
  }
  return copyConfig(config as MacroConfig)
}

async function readConfig(orca: OrcaWorkerApi): Promise<MacroConfig> {
  const stored = await orca.storage.get(CONFIG_KEY)
  try {
    if (stored !== null) {
      const corrected = correctLegacySidebarDefault(validateConfig(stored))
      if (corrected.changed) await orca.storage.set(CONFIG_KEY, corrected.config)
      return corrected.config
    }
    const legacy = await orca.storage.get(LEGACY_CONFIG_KEY)
    if (legacy !== null && typeof legacy === 'object' && Array.isArray((legacy as { slots?: unknown }).slots)) {
      const migrated = correctLegacySidebarDefault(validateConfig({ ...(legacy as object), version: 2 })).config
      await orca.storage.set(CONFIG_KEY, migrated)
      return migrated
    }
    return copyConfig(DEFAULT_CONFIG)
  } catch (error) {
    orca.log(`Ignoring invalid stored macro configuration: ${error instanceof Error ? error.message : String(error)}`)
    return copyConfig(DEFAULT_CONFIG)
  }
}

async function runAction(orca: OrcaWorkerApi, action: ActionId): Promise<number> {
  if (action === 'sidebar.both.toggle-independent') {
    await orca.host.call('commands.run', { action: 'sidebar.left.toggle' })
    await orca.host.call('commands.run', { action: 'sidebar.right.toggle' })
    return 2
  }
  await orca.host.call('commands.run', { action })
  return 1
}

async function runSlot(orca: OrcaWorkerApi, slotIndex: number): Promise<{ name: string; ran: number }> {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= SLOT_COUNT) throw new Error('Slot index is out of range.')
  const slot = (await readConfig(orca)).slots[slotIndex]
  let ran = 0
  for (const action of slot.actions) ran += await runAction(orca, action)
  return { name: slot.name, ran }
}

const COMMAND_TO_SLOT: Record<string, number> = {
  'shortcut-studio.slot-1': 0,
  'shortcut-studio.slot-2': 1,
  'shortcut-studio.slot-3': 2,
  'shortcut-studio.slot-4': 3,
  'shortcut-studio.slot-5': 4,
  'shortcut-studio.slot-6': 5,
  'shortcut-studio.slot-7': 6,
  'shortcut-studio.slot-8': 7
}

export default function activate(orca: OrcaWorkerApi): void {
  for (const [commandId, slotIndex] of Object.entries(COMMAND_TO_SLOT)) {
    orca.commands.register(commandId, () => runSlot(orca, slotIndex))
  }
  orca.panels.handle('macros.get', async () => ({ config: await readConfig(orca) }))
  orca.panels.handle('macros.save', async ({ config }) => {
    const validated = validateConfig(config)
    await orca.storage.set(CONFIG_KEY, validated)
    orca.panels.post('macros.changed', { config: validated })
    return { config: validated }
  })
  orca.panels.handle('macros.reset', async () => {
    const config = copyConfig(DEFAULT_CONFIG)
    await orca.storage.set(CONFIG_KEY, config)
    orca.panels.post('macros.changed', { config })
    return { config }
  })
  orca.panels.handle('macros.run', async ({ slot }) => runSlot(orca, slot))
}
