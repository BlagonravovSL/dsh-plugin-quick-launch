# Architecture

## Layers

```text
client.js          page + sidebar row; dictionaries ru/en/zh; labelKey resolution
index.js           Config schema -> routes -> items -> actions
  actions/         command launch (all platforms), service + grant (Windows only)
scripts/           elevated PowerShell helpers for Windows services
locale/*.json      catalog display metadata (meta.title, meta.description, meta.detail)
```

The Host half owns every decision; the Client half only renders what `GET /quick-launch/items`
returns and posts an `id` back. No command line ever travels from the browser to the Host.

## Trust model

1. **Loopback only.** `remoteAddress` must be `127.0.0.1`, `::1` or `::ffff:127.0.0.1`.
2. **Browser authentication when available.** `ctx.connection.requestRejection(req)` applies the
   signed `HttpOnly` cookie and the Host/Origin fence of the web GUI. The service is read with
   `ctx.get('connection')`, so a composition without it (headless) still works, with the loopback
   check as the remaining boundary.
3. **JSON-only POST.** `content-type` must be `application/json`, which browsers never send
   cross-origin without a preflight, so a foreign page cannot drive the plugin through the user's
   browser.
4. **The file is the policy.** The request carries an `id`; the command comes from the JSON file the
   user owns.

## Items

| kind | Platforms | Fields | Behaviour |
|---|---|---|---|
| `command` (default) | all | `command` | direct spawn, then the platform association (`cmd /c start`, `sh -c`) |
| `service` | Windows | `service` | toggles the SCM service: running → stop, stopped/paused → start |
| `grant` | Windows | — | one UAC prompt that grants control of every listed service |

An item may also carry `icon` (one emoji) or `iconData` — a `data:` URL of a PNG, JPEG, GIF or WebP up to
128 KB. SVG and anything larger are refused by `normalizeItem`, so the browser never receives an image
format that can carry script. An id that matches a shipped button adopts its `labelKey` unless the item
already has a label of its own.

Items are normalized at read time. An item that cannot work on this platform is reported in
`warnings` and skipped instead of failing at click time. Built-in buttons carry `labelKey`; the
Client translates them, so the interface language and the button language never disagree.

## Editing

`PUT /quick-launch/items` accepts `{ items }`. The Host validates and normalizes every item before
touching the disk, refuses the whole request when one item is invalid (400 with `warnings`), writes a
temporary file, moves the previous file to `<file>.bak`, and renames the temporary into place. The
editor materializes built-in `labelKey` buttons into their current translation only when the user
renames them; otherwise the key is saved, so the list is self-describing without freezing one language.
`GET /quick-launch/items` also returns `preset` — the built-in list for the current platform — which
is what **Restore defaults** appends (missing ids only, order preserved).

## Language

The Client keeps dictionaries for `ru`, `en` and `zh`. "Auto" delegates to `ctx.locale`, so the page
follows Settings → General. An explicit choice (Русский / English / 中文) is stored in `localStorage`
and overrides the page and its button labels for that browser only; the sidebar row keeps the DSH
language because the layout renders its label.

A built-in button carries `builtin: true` and `labelKey`; the label is resolved through the active
dictionary on every render, so switching the language re-labels it. Renaming it drops the key and saves
the typed text, which from then on is language-independent by design.

## Configuration

| Key | Default | Meaning |
|---|---|---|
| `itemsFile` | `''` → `$DSH_HOME/quick-launch/items.json` | where the buttons come from |
| `confirmDestructive` | `true` | ask before a service toggle or a grant |
| `refreshSeconds` | `0` | periodic re-read; 0 disables the timer |

Precedence: `QUICK_LAUNCH_FILE` → `config.itemsFile` → `$DSH_HOME/quick-launch/items.json`. A separate
`$DSH_HOME`-relative log (`logs/quick-launch.log`, rotated at 1 MiB) keeps the package directory
read-only at runtime.

## Performance

Service state is read with one PowerShell call for the whole list, cached for 3 seconds and
invalidated after a toggle — so a page load costs one process, not one per service.

## Publishing

The package name is already the public one: `dsh-plugin-quick-launch` in `package.json`, in the
`cordis.patch.yml` row and in `window.__ModuleLoader__.load({ id })`. The remaining steps:

1. `git init`, first commit, `gh repo create BlagonravovSL/dsh-plugin-quick-launch --public --source . --push`;
2. add the `dsh-plugin` topic, so both community catalogs discover the repository;
3. tag `v0.2.0`;
4. `npm publish` (one-click install in the catalogs needs an npm package; they no longer install from git);
5. submit the repository on dsh-plugin.org and in the second catalog.

CI cannot publish yet: the `gh` token has no `workflow` scope (`gh auth refresh -s workflow`).
