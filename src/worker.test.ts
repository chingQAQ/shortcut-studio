import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

const commands = [
  'shortcut-studio.slot-1',
  'shortcut-studio.slot-2', 'shortcut-studio.slot-3', 'shortcut-studio.slot-4',
  'shortcut-studio.slot-5', 'shortcut-studio.slot-6', 'shortcut-studio.slot-7',
  'shortcut-studio.slot-8'
]

test('all eight normal slot commands register, including slot 1', async () => {
  const worker = await mountWorker(main, {
    commands,
    host: mockHost({ capabilities: ['storage:own', 'workspace:write'], results: { 'commands.run': { ran: true } } })
  })
  await worker.command('shortcut-studio.slot-1')
  assert.deepEqual(worker.host.callsOf('commands.run'), [
    { action: 'worktree.history.back' }, { action: 'worktree.history.forward' }
  ])
  assert.deepEqual(worker.refusals, [])
  await worker.deactivate()
})

test('a configured slot persists and runs its actions sequentially', async () => {
  const host = mockHost({ capabilities: ['storage:own', 'workspace:write'], results: { 'commands.run': { ran: true } } })
  const worker = await mountWorker(main, { commands, host })
  const config = structuredClone(main.DEFAULT_CONFIG)
  config.slots[1] = { name: 'Navigation pair', actions: ['worktree.history.back', 'worktree.history.forward'] }
  await worker.request('macros.save', { config })
  const result = await worker.command('shortcut-studio.slot-2')
  assert.deepEqual(result, { name: 'Navigation pair', ran: 2 })
  assert.deepEqual(host.callsOf('commands.run'), [
    { action: 'worktree.history.back' }, { action: 'worktree.history.forward' }
  ])
  assert.deepEqual((await worker.request('macros.get')).config.slots[1], config.slots[1])
  await worker.deactivate()
})

test('invalid names, action ids, action counts, and slot counts are rejected', async () => {
  const worker = await mountWorker(main, {
    commands,
    host: mockHost({ capabilities: ['storage:own', 'workspace:write'] })
  })
  const blank = structuredClone(main.DEFAULT_CONFIG)
  blank.slots[0].name = '   '
  await assert.rejects(worker.request('macros.save', { config: blank }), /Each slot needs/)
  const unknown = structuredClone(main.DEFAULT_CONFIG) as unknown as { version: 2; slots: { name: string; actions: string[] }[] }
  unknown.slots[0].actions = ['not.an.action']
  await assert.rejects(worker.request('macros.save', { config: unknown as never }), /Each slot needs/)
  const short = structuredClone(main.DEFAULT_CONFIG)
  short.slots.pop()
  await assert.rejects(worker.request('macros.save', { config: short }), /exactly 8 slots/)
  await assert.rejects(worker.request('macros.run', { slot: 8 }), /out of range/)
  await worker.deactivate()
})

test('invalid persisted data falls back to defaults without overwriting storage', async () => {
  const host = mockHost({
    capabilities: ['storage:own', 'workspace:write'],
    storage: { [main.CONFIG_KEY]: { version: 2, slots: [] } }
  })
  const worker = await mountWorker(main, { commands, host })
  const answer = await worker.request('macros.get')
  assert.deepEqual(answer.config, main.DEFAULT_CONFIG)
  assert.match(worker.logs[0], /Ignoring invalid stored macro configuration/)
  await worker.deactivate()
})

test('legacy v1 configuration migrates without losing user macros', async () => {
  const legacy = { ...structuredClone(main.DEFAULT_CONFIG), version: 1 }
  legacy.slots[0] = { name: 'My macro', actions: ['sidebar.left.toggle', 'sidebar.right.toggle'] }
  const host = mockHost({
    capabilities: ['storage:own', 'workspace:write'],
    storage: { [main.LEGACY_CONFIG_KEY]: legacy }
  })
  const worker = await mountWorker(main, { commands, host })
  const answer = await worker.request('macros.get')
  assert.equal(answer.config.version, 2)
  assert.deepEqual(answer.config.slots[0], legacy.slots[0])
  assert.deepEqual((await worker.request('macros.get')).config, answer.config)
  await worker.deactivate()
})

test('legacy broken sidebar default is relabeled as the explicit non-state-aware fallback', async () => {
  const legacy = structuredClone(main.DEFAULT_CONFIG)
  legacy.slots[0] = { name: 'Toggle both sidebars', actions: ['sidebar.left.toggle', 'sidebar.right.toggle'] }
  const host = mockHost({
    capabilities: ['storage:own', 'workspace:write'],
    storage: { [main.CONFIG_KEY]: legacy }
  })
  const worker = await mountWorker(main, { commands, host })
  assert.deepEqual((await worker.request('macros.get')).config.slots[0], {
    name: 'Toggle both independently (not state-aware)',
    actions: ['sidebar.both.toggle-independent']
  })
  await worker.deactivate()
})

test('documented both-sidebars fallback invokes both built-ins independently', async () => {
  const host = mockHost({ capabilities: ['storage:own', 'workspace:write'], results: { 'commands.run': { ran: true } } })
  const worker = await mountWorker(main, { commands, host })
  const config = structuredClone(main.DEFAULT_CONFIG)
  config.slots[2] = { name: 'Both independently', actions: ['sidebar.both.toggle-independent'] }
  await worker.request('macros.save', { config })
  assert.deepEqual(await worker.command('shortcut-studio.slot-3'), { name: 'Both independently', ran: 2 })
  assert.deepEqual(host.callsOf('commands.run'), [
    { action: 'sidebar.left.toggle' }, { action: 'sidebar.right.toggle' }
  ])
  await worker.deactivate()
})
