# dsh-plugin-quick-launch

Buttons in the DeepSeek Harness sidebar that start local programs in one click.

Built-in buttons for **Windows**, **macOS** and **Linux**, an editable JSON file for your own, and
interface languages `ru`, `en`, `zh`.

## What it does

The plugin adds a **Quick launch** page to the left navigation. Each button runs one local command
with the permissions of the DSH process. On Windows it can also toggle a service and ask for the
service rights once through UAC.

## Install

```shell
dsh plugin --profile web add github:BlagonravovSL/dsh-plugin-quick-launch
```

Or install the checked-out directory from **Plugins → Add plugin**.

## Buttons

The list lives in `$DSH_HOME/quick-launch/items.json` (override with `QUICK_LAUNCH_FILE` or the
`itemsFile` config field):

```json
{
  "items": [
    { "id": "explorer", "label": "Work folder", "icon": "📁", "command": "explorer.exe D:\\work" },
    { "id": "docs", "label": "Docs", "icon": "📄", "command": "notepad.exe D:\\work\\notes.md" },
    { "id": "spooler", "kind": "service", "service": "Spooler", "label": "Print spooler" }
  ]
}
```

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | unique identifier, sent back on click |
| `label` / `labelKey` | one of them | button text; `labelKey` is a translated built-in label |
| `icon` | no | one emoji |
| `iconData` | no | a `data:` URL of a PNG/JPEG/GIF/WebP icon, at most 128 KB |
| `command` | for `command` items | command line, started without a shell |
| `kind` | no | `command` (default), `service` (Windows), `grant` (Windows) |
| `service` | for `service` items | Windows service name |
| `danger` | no | ask for confirmation before running |
| `builtin` | no | marks a button shipped by the plugin; its label follows the interface language until renamed |

A missing or unreadable file falls back to the built-in buttons for the current platform and says
why on the page. A readable file is used as written, including an empty list.

## Editing buttons

Press **Edit** on the page: add a button, change its label, command or icon, delete one, or drag a row by
⠿ to reorder. **Save** writes the file back through the Host (`PUT /quick-launch/items`), validates every
item and keeps the previous version as `<file>.bak`.

Built-in buttons carry a **built-in** tag. Deleting one is fine: **Restore defaults** adds back every
missing built-in button for the current platform, leaving your own buttons and their order untouched. The
command field shows the format and an example under the list: the first word is the program, the rest are
arguments, and paths with spaces need quotes.

A row whose id matches a built-in button but that has its own label gets a **↺** action: it switches the
row back to the translated built-in label. That is how a hand-written Russian label becomes multilingual
again. The Windows preset covers explorer, task scheduler, services, device manager, control panel, task
manager, settings and notepad.

The icon button opens a palette of common emoji. The **Custom** field accepts any character, and
**Custom image…** embeds your own PNG/JPEG/GIF/WebP up to 128 KB as a `data:` URL — SVG is refused, and
the image travels inside the JSON file, so the list stays portable.

## Language

The page header carries a language selector: **Auto** follows the DSH interface language, while
Русский / English / 中文 override it for this browser only. The choice is stored in `localStorage`, so the
DSH language setting stays untouched.

Built-in buttons keep a `labelKey`, so they are translated every time you switch. Once you rename a
built-in button, the text you typed is saved as is and no longer follows the language — that is the point
where the button becomes yours.

## Updating

A copy installed from npm updates in place:

```shell
dsh plugin --profile web update dsh-plugin-quick-launch
```

The Plugins page offers the same update when a newer version is published, and checks it against the
`engines.dsh` range before installing. A local-directory install (`Plugins → Add plugin`) has no update
channel: edit the checkout and restart DSH.

## Configuration

| Key | Default | Meaning |
|---|---|---|
| `itemsFile` | `''` | path of the JSON file; empty uses `$DSH_HOME/quick-launch/items.json` |
| `confirmDestructive` | `true` | confirm a service toggle or a UAC grant |
| `refreshSeconds` | `0` | re-read the file periodically; 0 disables the timer |

## Security

Commands run with your permissions. Only loopback clients are served, every request passes the web
GUI's browser authentication when that service is mounted, and `POST` must be JSON. The button file
is the trust boundary: anyone who can write it can start any program you can start.

## Development

```shell
node --test test/
```

## License

MIT
