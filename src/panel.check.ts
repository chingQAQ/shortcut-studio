import { defineCheck } from 'orca/testing'
import { DEFAULT_CONFIG } from './worker'

export default defineCheck({
  default: {
    capabilities: ['storage:own', 'workspace:write'],
    storage: { 'macro-config-v2': DEFAULT_CONFIG }
  }
})
