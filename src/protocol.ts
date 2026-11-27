export type ActionId =
  | 'worktree.history.back' | 'worktree.history.forward' | 'sidebar.left.toggle'
  | 'sidebar.sleepingWorkspaces.toggle' | 'floatingWorkspace.maximize' | 'tab.rename'
  | 'workspace.rename' | 'workspace.openBoard' | 'view.tasks' | 'sidebar.right.toggle'
  | 'sidebar.explorer.toggle' | 'sidebar.search.toggle' | 'sidebar.sourceControl.toggle'
  | 'sidebar.checks.toggle' | 'sidebar.ports.toggle' | 'sidebar.both.toggle-independent'

export type MacroSlot = { name: string; actions: ActionId[] }
export type MacroConfig = { version: 2; slots: MacroSlot[] }

declare module 'orca' {
  interface PluginRequests {
    'macros.get': { output: { config: MacroConfig } }
    'macros.save': { input: { config: MacroConfig }; output: { config: MacroConfig } }
    'macros.reset': { output: { config: MacroConfig } }
    'macros.run': { input: { slot: number }; output: { name: string; ran: number } }
  }
  interface PluginPanelEvents { 'macros.changed': { config: MacroConfig } }
}
