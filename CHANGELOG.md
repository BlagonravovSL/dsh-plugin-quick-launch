# Changelog

## [0.2.2] — 2026-12-08

### Security

- The elevated service helpers no longer mention a real service name in their comments; the example is
  generic. The previous text carried a host-specific service name into the public repository.

## [0.2.1] — 2026-12-08

### Added

- Trusted publishing: pushing a `v*` tag publishes the package from GitHub Actions through OIDC — no
  token and no one-time code — and npm attaches a provenance attestation automatically.

### Changed

- `.github/workflows/publish.yml` runs the test suite before publishing.

### Fixed

- The `test` script names its four files explicitly: `node --test` treats a bare directory as a module
  path, so `npm test` failed on CI.
- Route tests no longer assume Windows: the service item and the save payload follow the running
  platform, so the suite passes on Linux CI as well.

## [0.2.0] — 2026-12-08

### Added

- Platform detection: built-in buttons for Windows, macOS and Linux, translated through `labelKey`.
- Chinese dictionary; interface and built-in button labels now follow `ru`, `en` and `zh`.
- Visible language selector in the page header: Auto (the DSH interface language), Русский, English, 中文;
  the choice is remembered per browser.
- Button editor on the page: add, rename, change the command, delete, and reorder by dragging; Save writes
  the file through `PUT /quick-launch/items` with validation and a `.bak` backup.
- Built-in buttons carry a `builtin` marker and stay translated (`labelKey`): they follow the selected
  language until you rename them, and a rename freezes the text you typed.
- **Restore defaults** in the editor adds back every missing built-in button of the current platform.
- The Windows preset now ships device manager and control panel alongside explorer, task manager,
  settings and notepad.
- An editor row whose id matches a built-in button gets a **↺** action: it returns the row to the
  translated built-in label, so a hand-written Russian label can become multilingual again.
- Icon picker: a palette of common emoji, a custom field, and **Custom image…** which embeds a
  PNG/JPEG/GIF/WebP up to 128 KB as a `data:` URL (SVG is refused).
- The editor explains the command format with an example and a short hint under the list.
- The footer shows a human platform name (`Windows`, `macOS`, `Linux`; the raw id stays in the tooltip)
  and names the source kind: `built-in — <path>` when the platform preset is in use, otherwise the file.
- `Config` schema: `itemsFile`, `confirmDestructive`, `refreshSeconds`; buttons still come from a JSON file.
- Batched service state read (one PowerShell call, 3 second cache) instead of one call per item.
- Log in `$DSH_HOME/logs/quick-launch.log` with rotation at 1 MiB.
- Per-item in-flight lock on the Host; duplicates are answered with 409.
- File warnings next to the page: invalid items are reported, not silently dropped.

### Changed

- Routes now pass `ctx.connection.requestRejection()`: the signed browser cookie and the
  Host/Origin fence apply on top of the loopback check.
- `POST /quick-launch/run` requires `content-type: application/json`.
- A missing or unreadable button file falls back to the platform defaults and says why; a
  readable file is used as written, including an empty list.
- The button file defaults to `$DSH_HOME/quick-launch/items.json` — the plugin keeps its data in its own
  directory under the harness home, like the shipped `storages/` and `sessions/` trees, instead of adding
  a file at the home root. The bundle ships no personal path: the
  elevated service helpers log to `%TEMP%` unless the Host passes its own log path, and the personal
  `grant-permissions.cmd` is gone (the in-page grant button does the same).
- `quick-launch.log` moved out of the package directory.

### Fixed

- A broken JSON file is no longer indistinguishable from a missing one.
- The client test no longer hardcodes an absolute user path.

## [0.1.0]

- First working version: sidebar page, JSON button file, Windows service items with an
  elevated helper, loopback-only routes.
