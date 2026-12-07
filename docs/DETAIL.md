# Quick launch — details

**What it is.** A page in the DeepSeek Harness left navigation with buttons that start local programs,
files and (on Windows) services in one click.

**Why.** Frequent actions — file explorer, task scheduler, services, a work folder — are one click
away from the interface instead of a hunt for a shortcut.

**How to use it.** Open **Quick launch** in the sidebar and press a button. The page shows the file
the buttons come from and the plugin log path; **Refresh** re-reads the file.

**Editing.** **Edit** turns the page into an editor: add a button, change its label, command or icon,
delete one, or drag a row by ⠿ to reorder. **Save** writes the same JSON file through the Host, which
validates every item and keeps the previous version as `<file>.bak`. Built-in buttons carry a
**built-in** tag; **Restore defaults** adds back every missing one for this platform. The command
format is explained under the list: the first word is the program, the rest are arguments, and a path
with spaces is quoted.

**Language.** The header selector offers Auto (the DSH interface language), Русский, English and 中文.
The choice is stored in the browser only; the DSH language setting is not changed. Built-in buttons
keep a `labelKey` and are translated on every switch; a renamed button keeps the text you typed.

**Icons.** The icon button opens a palette of common emoji; **Custom** accepts any character, and
**Custom image…** embeds a PNG/JPEG/GIF/WebP up to 128 KB as a `data:` URL (SVG is refused). The image
lives in the JSON file, so the list stays portable.

**What is configurable.** The row config sets `itemsFile`, `confirmDestructive` and `refreshSeconds`.
The button list lives in a JSON file:

```json
{
  "items": [
    { "id": "docs", "label": "Work folder", "icon": "📁", "command": "explorer.exe D:\\work" }
  ]
}
```

`id` is unique per item; `label` is the button text (built-in buttons use `labelKey` and are
translated); `icon` is an optional emoji; `command` is the command line, started without a shell and
falling back to the platform's file association. Windows-only kinds: `kind: "service"` with a
`service` name toggles a service, `kind: "grant"` asks Windows once for the rights to do so.

**Platforms.** Built-in buttons exist for Windows (explorer, task scheduler, services, task manager,
settings, notepad), macOS (Finder, Terminal, Activity Monitor, System Settings, Console) and Linux
(files, terminal, system monitor, settings, text editor). The plugin reports the platform it runs on;
service items are ignored outside Windows.

**Limits.** Commands run with the permissions of the DSH process. Only loopback clients are served,
every request must pass the web GUI's browser authentication when that service is mounted, and a
`POST` must be JSON. The button file is the trust boundary: anyone who can write it can start any
program you can start.
