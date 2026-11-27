import {
  atom, Badge, Button, Callout, Card, Code, Heading, IconButton, Input,
  plugin, read, Row, Select, set, Stack, Text, type PanelContext
} from 'orca'
import type { ActionId, MacroConfig } from './protocol'

const ACTION_OPTIONS: readonly { value: ActionId; label: string }[] = [
  { value: 'sidebar.both.toggle-independent', label: 'Toggle both independently (not state-aware)' },
  { value: 'sidebar.left.toggle', label: 'Toggle left sidebar' },
  { value: 'sidebar.right.toggle', label: 'Toggle right sidebar' },
  { value: 'sidebar.explorer.toggle', label: 'Toggle Explorer' },
  { value: 'sidebar.search.toggle', label: 'Toggle Search' },
  { value: 'sidebar.sourceControl.toggle', label: 'Toggle Source Control' },
  { value: 'sidebar.checks.toggle', label: 'Toggle Checks' },
  { value: 'sidebar.ports.toggle', label: 'Toggle Ports' },
  { value: 'sidebar.sleepingWorkspaces.toggle', label: 'Toggle sleeping workspaces' },
  { value: 'worktree.history.back', label: 'Workspace history back' },
  { value: 'worktree.history.forward', label: 'Workspace history forward' },
  { value: 'floatingWorkspace.maximize', label: 'Maximize floating workspace' },
  { value: 'workspace.openBoard', label: 'Open workspace board' },
  { value: 'view.tasks', label: 'Open Tasks' },
  { value: 'tab.rename', label: 'Rename tab' },
  { value: 'workspace.rename', label: 'Rename workspace' }
]

const config = atom<MacroConfig | null>(null)
const selectedSlot = atom('selected-slot', 0, { persist: 'plugin' })
const status = atom('')
const saving = atom(false)

function replaceConfig(next: MacroConfig): void {
  set(config, { version: 2, slots: next.slots.map((slot) => ({ name: slot.name, actions: [...slot.actions] })) })
}

function updateSlot(update: (slot: MacroConfig['slots'][number]) => MacroConfig['slots'][number]): void {
  const current = read(config)
  if (!current) return
  const index = read(selectedSlot)
  replaceConfig({ version: 2, slots: current.slots.map((slot, slotIndex) => slotIndex === index ? update(slot) : slot) })
  set(status, 'Unsaved changes')
}

async function save(): Promise<void> {
  const current = read(config)
  if (!current) return
  set(saving, true)
  try {
    const answer = await plugin.request('macros.save', { config: current })
    replaceConfig(answer.config)
    set(status, 'Saved')
  } catch (error) {
    set(status, `Could not save: ${error instanceof Error ? error.message : String(error)}`)
  } finally { set(saving, false) }
}

async function run(): Promise<void> {
  try {
    const answer = await plugin.request('macros.run', { slot: read(selectedSlot) })
    set(status, `Ran “${answer.name}” (${answer.ran} actions)`)
  } catch (error) {
    set(status, `Could not run: ${error instanceof Error ? error.message : String(error)}`)
  }
}

async function resetAll(): Promise<void> {
  const answer = await plugin.request('macros.reset')
  replaceConfig(answer.config)
  set(status, 'All slots reset to defaults')
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('macros.changed', ({ config: next }) => replaceConfig(next)))
  void plugin.request('macros.get').then(({ config: next }) => replaceConfig(next))
}

export default function Panel() {
  const current = read(config)
  const index = read(selectedSlot)
  const message = read(status)
  const isSaving = read(saving)
  if (!current) return <Stack><Text>Loading shortcut slots…</Text></Stack>
  const slot = current.slots[index]
  return (
    <Stack gap="md">
      <Row justify="between" align="center"><Heading>Shortcut Studio</Heading><Badge tone="accent">8 slots</Badge></Row>
      <Callout tone="neutral" title="All slots are assignable" icon="info">
        Edit what each slot runs here, then assign any slot in Settings → Shortcuts. Command+B and Command+I remain Orca’s independent left- and right-sidebar shortcuts.
      </Callout>
      <Callout tone="warning" title="Main View is not available to plugins" icon="warning">
        Orca’s public plugin API can toggle each sidebar, but cannot read sidebar visibility or explicitly open or close one. “Toggle both independently” is the safest supported fallback: it works when both match, but a mixed state is inverted rather than normalized.
      </Callout>
      <Select
        label="Macro slot"
        value={String(index)}
        options={current.slots.map((item, slotIndex) => ({ value: String(slotIndex), label: `${slotIndex + 1}. ${item.name}` }))}
        onChange={(value) => { set(selectedSlot, Number(value)); set(status, '') }}
      />
      <Card title={`Slot ${index + 1}`} description={`Assign “Run Shortcut Studio Slot ${index + 1}” in Orca shortcut settings.`}>
        <Stack gap="sm">
          <Input label="Name" value={slot.name} maxLength={60} invalid={slot.name.trim().length === 0} onChange={(name) => updateSlot((previous) => ({ ...previous, name }))} />
          <Text weight="semibold">Actions run in order</Text>
          {slot.actions.map((action, actionIndex) => (
            <Row key={`${index}-${actionIndex}`} gap="xs" align="end">
              <Select
                label={`Action ${actionIndex + 1}`}
                value={action}
                options={ACTION_OPTIONS}
                onChange={(value) => updateSlot((previous) => ({
                  ...previous,
                  actions: previous.actions.map((item, itemIndex) => itemIndex === actionIndex ? value as ActionId : item)
                }))}
              />
              <IconButton
                icon="delete"
                label={`Remove action ${actionIndex + 1}`}
                disabled={slot.actions.length === 1}
                onPress={() => updateSlot((previous) => ({ ...previous, actions: previous.actions.filter((_, itemIndex) => itemIndex !== actionIndex) }))}
              />
            </Row>
          ))}
          <Button variant="ghost" icon="add" disabled={slot.actions.length >= 8} onPress={() => updateSlot((previous) => ({ ...previous, actions: [...previous.actions, 'sidebar.left.toggle'] }))}>Add action</Button>
        </Stack>
      </Card>
      <Row gap="xs" wrap>
        <Button onPress={save} disabled={isSaving || slot.name.trim().length === 0}>{isSaving ? 'Saving…' : 'Save'}</Button>
        <Button variant="outline" icon="play" onPress={run}>Run now</Button>
        <Button variant="ghost" tone="danger" onPress={resetAll}>Reset all</Button>
      </Row>
      {message ? <Text tone={message.startsWith('Could not') ? 'danger' : 'success'}>{message}</Text> : null}
      <Text muted size="xs">The displayed name is stored with the slot; Orca’s shortcut list keeps the static command title. Supported actions are limited to Orca’s <Code>commands.run</Code> API.</Text>
    </Stack>
  )
}
