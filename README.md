# Shortcut Studio

Shortcut Studio is an open-source [Orca](https://orca.stably.ai/) plugin that turns
eight assignable shortcut slots into small, ordered action macros. Configure a slot
once, bind it in Orca's shortcut settings, and run several built-in actions with one
key combination.

![Shortcut Studio panel](docs/shortcut-studio.png)

## Features

- Eight manifest-static commands that can each be assigned any Orca keybinding.
- Editable slot names and one to eight ordered actions per slot.
- Built-in actions for navigation, sidebars, workspace views, and common commands.
- Run-now and reset controls in the panel.
- Plugin-owned persistence, validation, safe defaults, and v1 configuration migration.
- No network, terminal, secrets, agent, or general settings access.

## Requirements

- Orca `1.4.248` or newer.
- Permission to store plugin-owned data and run Orca workspace commands.

## Installation

Install the latest version tag directly from GitHub:

```sh
orca plugin install chingQAQ/shortcut-studio
```

Shortcut Studio contains a trusted worker, so Orca first reports
`approval_required` and prints a content-bound approval fingerprint. Review the
publisher, source, files, and requested access, then repeat the exact command Orca
shows with `--approve <fingerprint>`. Orca pins the installation to an exact commit.

To install a specific release instead:

```sh
orca plugin install chingQAQ/shortcut-studio@v1.1.0
```

## Usage

1. Open **Shortcut Studio** from Orca's right sidebar.
2. Choose one of the eight slots.
3. Edit its name and ordered action list, then select **Save**.
4. Open **Settings → Shortcuts** and assign a keybinding to **Run Shortcut
   Studio Slot 1–8**.
5. Use the keybinding anywhere in Orca, or select **Run now** in the panel.

The slot name is plugin data; Orca's shortcut list intentionally retains the eight
static manifest command titles. The plugin never replaces an Orca command or sets a
keybinding itself. Orca's built-in **Command+B** and **Command+I** therefore remain
unchanged.

Slot 1 defaults to workspace history back then forward. Slot 2 defaults to toggling
Explorer then Search. The remaining slots default to toggling the left sidebar and
are ready to customize.

## Permissions and trust

The manifest requests only:

- `storage:own` to save slot configuration in the plugin's private storage.
- `workspace:write` because Orca gates `commands.run` behind workspace access.

Execution mode is `trusted-worker`: the worker runs as your local user in a separate
Node.js process. Installing from a non-official source requires explicit,
content-bound approval. Read the source and Orca's approval summary before granting
access. Slot configuration and keybindings are local user data and are not included
in this repository.

## Public API limitations

Orca host API 1.10 exposes `commands.run` actions for
`sidebar.left.toggle` and `sidebar.right.toggle`, but it does not expose sidebar
visibility state or an idempotent `open`, `close`, or `setVisible` operation.
Shortcut Studio therefore cannot implement a reliable state-aware "Main View."

The action picker includes **Toggle both independently (not state-aware)** as an
explicit fallback. It invokes both toggles in order. When the sidebars begin in a
mixed state, that swaps them instead of normalizing their visibility. The plugin
does not guess at state or keep a potentially stale local visibility flag.

Orca plugin commands are manifest-static, so this release provides exactly eight
slots. User-created dynamic commands are not available through the public API.

## Version 1.1.0 behavior

Version 1.1.0 stores configuration under `macro-config-v2`. On first read it migrates
a valid `macro-config-v1` value while preserving custom names and ordered actions.
Invalid data falls back to safe defaults without overwriting it.

The old exact Slot 1 default named `Toggle both sidebars` is migrated to the
explicitly named non-state-aware fallback. Other user macros are preserved.

## Development

Clone the repository, generate Orca's local type declarations, and run validation:

```sh
git clone https://github.com/chingQAQ/shortcut-studio.git
cd shortcut-studio
orca plugin types .
orca plugin validate .
orca plugin check .
orca plugin test .
```

Generated `.orca/` declarations and artifacts are intentionally ignored. To load a
development checkout, run `orca plugin dev load .`; Orca will print the required
approval flow. The plugin uses TypeScript/TSX directly and has no package install or
build step.

## License

[MIT](LICENSE) © 2026 chingQAQ
