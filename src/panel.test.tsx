import { assert, mockHost, mount, test } from 'orca/testing'
import * as panelModule from './panel'
import { DEFAULT_CONFIG } from './worker'

test('panel explains static slots and saves an edited name', async () => {
  let saved = ''
  const configured = await mount(panelModule, {
    host: mockHost({
      capabilities: ['storage:own', 'workspace:write'],
      requests: {
        'macros.get': { config: DEFAULT_CONFIG },
        'macros.save': ({ config }) => { saved = config.slots[0].name; return { config } },
        'macros.run': { name: 'Navigation pair', ran: 2 },
        'macros.reset': { config: DEFAULT_CONFIG }
      }
    })
  })
  assert(configured.find({ text: /Settings → Shortcuts/ }))
  assert(configured.find({ text: /Main View is not available/ }))
  await configured.type({ label: 'Name' }, 'Focus', { replace: true })
  await configured.press({ text: 'Save' })
  assert.equal(saved, 'Focus')
  assert(configured.find({ text: 'Saved' }))
  assert.deepEqual(configured.errors, [])
  await configured.unmount()
})
