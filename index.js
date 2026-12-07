/**
 * Host half of the quick-launch bundle.
 *
 * One prefix route, `/quick-launch`, registered on the Host webserver:
 *
 *   GET  /quick-launch/items  -> { file, log, platform, items, defaults?, error?, warnings }
 *   POST /quick-launch/run    -> { id }, starts an item
 *   GET  /quick-launch/log    -> { file, tail }
 *
 * Trust model (see docs/ARCHITECTURE.md):
 *   - only loopback clients are served;
 *   - when the connection service is mounted, every request must pass
 *     `ctx.connection.requestRejection()` — the signed browser cookie and the
 *     Host/Origin fence of the web GUI — so a foreign page cannot drive the
 *     plugin through the user's browser;
 *   - POST requires `content-type: application/json`, which browsers never send
 *     cross-origin without a preflight;
 *   - the item list is the only source of commands: the HTTP body names an id,
 *     never a command line.
 *
 * Items:
 *   command (default) - { id, label?, labelKey?, icon?, command, danger? }
 *   service           - Windows only; { id, kind: 'service', service } toggles the SCM service
 *   grant             - Windows only; { id, kind: 'grant' } asks Windows once for service rights
 *
 * Built-in buttons are chosen per platform and carry `labelKey`, so the Client
 * renders them in the interface language instead of shipping one language's text.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const name = 'quick-launch';
export const inject = ['webServer'];

/**
 * Configuration schema, when the DSH installation provides schemastery. A linked
 * development copy resolves outside the DSH tree, so the import is optional:
 * without it the row config is used exactly as written, and a published package
 * installed into a profile gets the validated schema.
 */
let schema = null;
try {
  schema = (await import('@deepseek-ai/schemastery')).default;
} catch {
  schema = null;
}

/** Configuration of the row; every field is optional and has a default. */
export const Config = schema
  ? schema.object({
      itemsFile: schema
        .string()
        .default('')
        .description('Path of the JSON file with the buttons. Empty uses $DSH_HOME/quick-launch/items.json.'),
      confirmDestructive: schema
        .boolean()
        .default(true)
        .description('Ask for confirmation before a service toggle or a UAC grant.'),
      refreshSeconds: schema
        .number()
        .min(0)
        .max(3600)
        .default(0)
        .description('Re-read the file periodically, in seconds. 0 disables the timer.'),
    })
  : undefined;

export const PLATFORM = process.platform;
const IS_WIN = PLATFORM === 'win32';
const IS_MAC = PLATFORM === 'darwin';

const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.dsh');
const LOG_FILE =
  process.env.QUICK_LAUNCH_LOG || join(process.env.QUICK_LAUNCH_LOG_DIR || join(DSH_HOME, 'logs'), 'quick-launch.log');
const MAX_LOG_BYTES = 1024 * 1024;
const RUN_BODY_BYTES = 8 * 1024;
const ITEMS_BODY_BYTES = 8 * 1024 * 1024;
const ICON_DATA_MAX = 128 * 1024;
const ICON_DATA_RE = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
const SERVICE_TTL_MS = 3000;

const SCRIPTS = new URL('./scripts/', import.meta.url);
const CONTROL_SCRIPT = fileURLToPath(new URL('svc-control.ps1', SCRIPTS));
const GRANT_SCRIPT = fileURLToPath(new URL('svc-grant.ps1', SCRIPTS));

/** Append one line to the plugin's log; rotates at 1 MiB and never throws. */
export function appendLog(message) {
  try {
    mkdirSync(join(LOG_FILE, '..'), { recursive: true });
    if (existsSync(LOG_FILE) && statSync(LOG_FILE).size > MAX_LOG_BYTES) {
      renameSync(LOG_FILE, `${LOG_FILE}.1`);
    }
    appendFileSync(LOG_FILE, `${new Date().toISOString()}  ${message}\n`, 'utf8');
  } catch {
    // A failing log must never break an action.
  }
}

/** `~` in a built-in command is expanded here, because spawn runs no shell. */
const home = () => homedir();

/**
 * Built-in buttons, chosen by platform. Each carries `labelKey`, which the
 * Client resolves through its dictionaries, so no single language is baked in.
 */
export function defaultItems(platform = PLATFORM) {
  if (platform === 'win32') {
    return [
      { id: 'explorer', labelKey: 'item.explorer', icon: '📁', command: 'explorer.exe' },
      { id: 'taskschd', labelKey: 'item.taskschd', icon: '🗓', command: 'mmc.exe taskschd.msc' },
      { id: 'services', labelKey: 'item.services', icon: '⚙', command: 'mmc.exe services.msc' },
      { id: 'devmgmt', labelKey: 'item.devgmt', icon: '🔌', command: 'mmc.exe devmgmt.msc' },
      { id: 'control', labelKey: 'item.control', icon: '🎛', command: 'control.exe' },
      { id: 'taskmgr', labelKey: 'item.taskmgr', icon: '📊', command: 'taskmgr.exe' },
      { id: 'settings', labelKey: 'item.settings', icon: '🛠', command: 'ms-settings:' },
      { id: 'notepad', labelKey: 'item.notepad', icon: '📝', command: 'notepad.exe' },
    ].map((item) => ({ ...item, builtin: true }));
  }
  if (platform === 'darwin') {
    return [
      { id: 'finder', labelKey: 'item.finder', icon: '📁', command: 'open -a Finder' },
      { id: 'terminal', labelKey: 'item.terminal', icon: '⌨', command: 'open -a Terminal' },
      { id: 'activity', labelKey: 'item.activity', icon: '📊', command: 'open -a "Activity Monitor"' },
      { id: 'settings', labelKey: 'item.settings', icon: '🛠', command: 'open -a "System Settings"' },
      { id: 'console', labelKey: 'item.console', icon: '📝', command: 'open -a Console' },
    ].map((item) => ({ ...item, builtin: true }));
  }
  if (platform === 'linux') {
    return [
      { id: 'files', labelKey: 'item.files', icon: '📁', command: `xdg-open ${home()}` },
      { id: 'terminal', labelKey: 'item.terminal', icon: '⌨', command: 'x-terminal-emulator' },
      { id: 'monitor', labelKey: 'item.monitor', icon: '📊', command: 'gnome-system-monitor' },
      { id: 'settings', labelKey: 'item.settings', icon: '🛠', command: 'gnome-control-center' },
      { id: 'editor', labelKey: 'item.editor', icon: '📝', command: 'gedit' },
    ].map((item) => ({ ...item, builtin: true }));
  }
  return [];
}

/** Platform capability, mirrored to the Client so it can hide Windows-only affordances. */
const CAPABILITIES = { services: IS_WIN, grant: IS_WIN };

/**
 * Split one command line into program + arguments, honoring double and single
 * quotes. The result is spawned directly, not through a shell.
 */
export function parseCommand(command) {
  const parts = [];
  let current = '';
  let started = false;
  let quote = null;
  for (const char of String(command)) {
    if (quote !== null) {
      if (char === quote) quote = null;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      started = true;
      continue;
    }
    if (char === ' ' || char === '\t') {
      if (started) {
        parts.push(current);
        current = '';
        started = false;
      }
      continue;
    }
    current += char;
    started = true;
  }
  if (quote !== null) throw new Error('unterminated quote in command');
  if (started) parts.push(current);
  if (parts.length === 0 || parts[0].length === 0) throw new Error('empty command');
  return parts;
}

/** Spawn and resolve once the process exists; reject on a spawn error instead of crashing. */
function spawnDetached(program, args, extra = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(program, args, { detached: true, stdio: 'ignore', windowsHide: true, ...extra });
    } catch (error) {
      reject(error);
      return;
    }
    const onError = (error) => {
      child.removeListener('spawn', onSpawn);
      reject(error);
    };
    const onSpawn = () => {
      child.removeListener('error', onError);
      child.unref();
      resolve();
    };
    child.once('error', onError);
    child.once('spawn', onSpawn);
  });
}

/** Capture a short command's output without blocking and without crashing on errors. */
function runCapture(program, args, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let child;
    let output = '';
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      try {
        child?.kill();
      } catch {}
      finish({ code: null, output, error: 'timeout' });
    }, timeoutMs);
    try {
      child = spawn(program, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      finish({ code: null, output, error: String(error) });
      return;
    }
    child.stdout?.on('data', (chunk) => {
      output += chunk.toString('utf8');
    });
    child.stderr?.on('data', (chunk) => {
      output += chunk.toString('utf8');
    });
    child.once('error', (error) => finish({ code: null, output, error: String(error) }));
    child.once('close', (code) => finish({ code, output }));
  });
}

/**
 * Launch one command: a direct spawn first, a platform shell association as the
 * fallback (so that URI handlers such as `ms-settings:` still open).
 */
export async function launchCommand(command, platform = PLATFORM) {
  const [program, ...args] = parseCommand(command);
  try {
    await spawnDetached(program, args);
    return { via: 'direct' };
  } catch (error) {
    const code = error?.code;
    const recoverable = code === 'EACCES' || code === 'ENOENT' || code === 'UNKNOWN';
    if (!recoverable) throw error;
    try {
      if (platform === 'win32') {
        await spawnDetached('cmd.exe', ['/c', 'start', '', command], { windowsVerbatimArguments: true });
      } else {
        await spawnDetached('/bin/sh', ['-c', `${command} &`]);
      }
      return { via: 'shell', firstError: code };
    } catch (fallbackError) {
      throw new Error(`${error?.message ?? error}; fallback: ${fallbackError?.message ?? fallbackError}`);
    }
  }
}

const PS_STATES = {
  Running: 'running',
  Stopped: 'stopped',
  Paused: 'paused',
  StartPending: 'start-pending',
  StopPending: 'stop-pending',
  ContinuePending: 'continue-pending',
  PausePending: 'pause-pending',
};

const psQuote = (value) => `'${String(value).replace(/'/g, "''")}'`;

/** Cache of the last batched service read, so one page load is one PowerShell run. */
let serviceCache = { at: 0, values: new Map() };

/**
 * Read the state of several services in one PowerShell call.
 * Returns a Map name -> running | stopped | paused | *-pending | missing | unknown.
 */
export async function serviceStates(names) {
  const wanted = [...new Set(names.filter((entry) => typeof entry === 'string' && entry.length > 0))];
  const result = new Map();
  if (wanted.length === 0) return result;
  const fresh = Date.now() - serviceCache.at < SERVICE_TTL_MS;
  if (fresh && wanted.every((entry) => serviceCache.values.has(entry))) {
    for (const entry of wanted) result.set(entry, serviceCache.values.get(entry));
    return result;
  }
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$names = @(${wanted.map(psQuote).join(', ')})`,
    'foreach ($n in $names) {',
    '  $s = Get-Service -Name $n -ErrorAction SilentlyContinue',
    '  if ($s) { "$n`t$($s.Status)" } else { "$n`tMISSING" }',
    '}',
  ].join('\n');
  const capture = await runCapture('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], 8000);
  const values = new Map();
  for (const line of String(capture.output ?? '').split(/\r?\n/u)) {
    const [rawName, rawState] = line.split('\t');
    if (!rawName || rawState === undefined) continue;
    const state = rawState.trim().toUpperCase() === 'MISSING'
      ? 'missing'
      : PS_STATES[rawState.trim().replace(/\s+/gu, '')] ?? 'unknown';
    values.set(rawName, state);
  }
  serviceCache = { at: Date.now(), values };
  for (const entry of wanted) result.set(entry, values.get(entry) ?? 'unknown');
  return result;
}

/** Start or stop one service; `sc.exe` first, an elevated helper script as the fallback. */
async function controlService(action, service) {
  const direct = await runCapture('C:\\Windows\\System32\\sc.exe', [action, service], 15000);
  appendLog(`direct sc ${action} "${service}" exit=${direct.code}`);
  if (direct.code === 0) return { via: 'direct' };
  appendLog(`request-elevation ${action} "${service}" (direct exit ${direct.code})`);
  try {
    // Not detached: a detached PowerShell starts but never executes this script.
    await spawnDetached(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', CONTROL_SCRIPT, '-Action', action, '-Service', service, '-Log', LOG_FILE],
      { detached: false },
    );
    appendLog(`elevation-helper-started ${action} "${service}"`);
  } catch (error) {
    appendLog(`elevation-spawn-failed ${action} "${service}" : ${String(error?.message ?? error)}`);
    throw error;
  }
  return { via: 'elevation-requested', directCode: direct.code };
}

/** Toggle one service: running -> stop, stopped/paused -> start. */
export async function toggleService(service) {
  if (!IS_WIN) throw new Error('service control is available on Windows only');
  const states = await serviceStates([service]);
  const state = states.get(service) ?? 'unknown';
  if (state === 'missing') throw new Error(`service not found: ${service}`);
  if (state === 'unknown') throw new Error(`cannot read service state: ${service}`);
  if (state.endsWith('-pending')) throw new Error(`service is busy (${state}): ${service}`);
  const action = state === 'running' ? 'stop' : 'start';
  const result = await controlService(action, service);
  serviceCache = { at: 0, values: new Map() };
  return { action, previous: state, ...result };
}

/** Ask Windows once for permission to start/stop the given services without elevation. */
async function grantServices(names) {
  if (!IS_WIN) throw new Error('service grants are available on Windows only');
  const unique = [...new Set(names.filter((entry) => typeof entry === 'string' && entry.length > 0))];
  if (unique.length === 0) throw new Error('no services to grant');
  appendLog(`grant-request ${unique.join(' | ')}`);
  try {
    await spawnDetached(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', GRANT_SCRIPT, '-Log', LOG_FILE, '-Services', unique.join(';')],
      { detached: false },
    );
    appendLog('grant-helper-started');
  } catch (error) {
    appendLog(`grant-spawn-failed : ${String(error?.message ?? error)}`);
    throw error;
  }
  return { via: 'elevation-requested', services: unique };
}

/** Which file the buttons come from: env override, configuration, then the DSH home. */
export function resolveItemsFile(config) {
  return process.env.QUICK_LAUNCH_FILE || config?.itemsFile || join(DSH_HOME, 'quick-launch', 'items.json');
}

/**
 * Normalize one raw item. Returns `{ item }` or `{ warning }`; Windows-only
 * kinds are rejected on other platforms instead of failing at click time.
 */
function normalizeItem(raw, platform) {
  if (raw === null || typeof raw !== 'object') return { warning: 'item is not an object' };
  if (typeof raw.id !== 'string' || raw.id.length === 0) return { warning: 'item without id' };
  const base = { id: raw.id };
  if (raw.builtin === true) base.builtin = true;
  if (typeof raw.label === 'string' && raw.label.length > 0) base.label = raw.label;
  if (typeof raw.labelKey === 'string' && raw.labelKey.length > 0) base.labelKey = raw.labelKey;
  if (typeof raw.icon === 'string' && raw.icon.length > 0) base.icon = raw.icon;
  if (typeof raw.iconData === 'string' && raw.iconData.length > 0) {
    if (raw.iconData.length > ICON_DATA_MAX) return { warning: `icon image of "${raw.id}" is too large` };
    if (!ICON_DATA_RE.test(raw.iconData)) {
      return { warning: `icon image of "${raw.id}" must be png, jpeg, gif or webp` };
    }
    base.iconData = raw.iconData;
  }
  if (raw.danger === true) base.danger = true;
  // An id that matches a shipped button adopts its translated label, unless the
  // user already gave this item a label of its own.
  if (base.label === undefined && base.labelKey === undefined) {
    const preset = defaultItems(platform).find((entry) => entry.id === base.id);
    if (preset && preset.labelKey) {
      base.labelKey = preset.labelKey;
      base.builtin = true;
    }
  }

  if (raw.kind === 'service') {
    if (platform !== 'win32') return { warning: `service item "${raw.id}" ignored on ${platform}` };
    if (typeof raw.service !== 'string' || raw.service.length === 0) {
      return { warning: `service item "${raw.id}" without a service name` };
    }
    return { item: { ...base, kind: 'service', service: raw.service, danger: true } };
  }
  if (raw.kind === 'grant') {
    if (platform !== 'win32') return { warning: `grant item "${raw.id}" ignored on ${platform}` };
    return { item: { ...base, kind: 'grant', danger: true } };
  }
  if (typeof raw.command !== 'string' || raw.command.trim().length === 0) {
    return { warning: `item "${raw.id}" has no command` };
  }
  return { item: { ...base, command: raw.command } };
}

/**
 * Read and normalize the item list. A missing or unreadable file falls back to
 * the platform's built-in buttons and reports why; a readable file is used as
 * written, even when it is empty.
 */
export function readItems(file, platform = PLATFORM) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return { items: defaultItems(platform), defaults: true, warnings: [] };
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      items: defaultItems(platform),
      defaults: true,
      error: `cannot parse ${file}: ${String(error?.message ?? error)}`,
      warnings: [],
    };
  }
  const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
  const items = [];
  const warnings = [];
  for (const raw of rawItems) {
    const result = normalizeItem(raw, platform);
    if (result.warning) warnings.push(result.warning);
    else items.push(result.item);
  }
  if (Array.isArray(parsed?.items) === false) {
    return { items: defaultItems(platform), defaults: true, error: `no items array in ${file}`, warnings };
  }
  return { items, warnings };
}

/**
 * Replace the item file atomically: validate every item first, keep the previous
 * version as `.bak`, write a temporary file and rename it into place. Returns the
 * normalized items that were written.
 */
export function persistItems(file, rawItems, platform = PLATFORM) {
  if (!Array.isArray(rawItems)) throw new Error('items must be an array');
  if (rawItems.length > 200) throw new Error('too many items (max 200)');
  const items = [];
  const warnings = [];
  for (const raw of rawItems) {
    const result = normalizeItem(raw, platform);
    if (result.warning) warnings.push(result.warning);
    else items.push(result.item);
  }
  if (warnings.length > 0) {
    const error = new Error(`invalid items: ${warnings.join('; ')}`);
    error.warnings = warnings;
    throw error;
  }
  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`duplicate id: ${item.id}`);
    ids.add(item.id);
  }
  mkdirSync(dirname(file), { recursive: true });
  const payload = `${JSON.stringify({ items }, null, 2)}\n`;
  const temporary = `${file}.tmp`;
  writeFileSync(temporary, payload, 'utf8');
  if (existsSync(file)) renameSync(file, `${file}.bak`);
  renameSync(temporary, file);
  return items;
}

function readLogTail(lines = 40) {
  try {
    return readFileSync(LOG_FILE, 'utf8')
      .trim()
      .split(/\r?\n/u)
      .slice(-lines)
      .join('\n');
  } catch {
    return '';
  }
}

/** Read a bounded JSON body; calls back once with `{ payload }` or `{ error }`. */
function readJsonBody(req, onDone, limit = RUN_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  let failed = false;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > limit) {
      failed = true;
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (failed) return;
    try {
      onDone({ payload: JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') });
    } catch {
      onDone({ error: 'invalid json' });
    }
  });
}

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

function isLoopback(req) {
  const address = req.socket?.remoteAddress;
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

/** Keep the item list free of duplicates: the first id wins. */
function dedupe(items) {
  const seen = new Set();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

export function apply(ctx, config) {
  const itemsFile = resolveItemsFile(config);
  const refreshSeconds = Number(config?.refreshSeconds ?? 0) || 0;
  const connection = () => ctx.get('connection');
  const inFlight = new Set();

  /**
   * Admit one request. Returns the rejection status, or 0 when the request may
   * proceed. The connection service, when mounted, adds the browser cookie and
   * the Host/Origin fence on top of the loopback check.
   */
  const rejectionOf = (req) => {
    if (!isLoopback(req)) return 403;
    const service = connection();
    if (service && typeof service.requestRejection === 'function') {
      const rejection = service.requestRejection(req);
      if (rejection) return rejection;
    }
    return 0;
  };

  const itemsWithState = async () => {
    const read = readItems(itemsFile, PLATFORM);
    const items = dedupe(read.items);
    if (IS_WIN) {
      const serviceItems = items.filter((item) => item.kind === 'service');
      if (serviceItems.length > 0) {
        const states = await serviceStates(serviceItems.map((item) => item.service));
        for (const item of serviceItems) item.state = states.get(item.service) ?? 'unknown';
      }
    }
    return {
      file: itemsFile,
      log: LOG_FILE,
      platform: PLATFORM,
      capabilities: CAPABILITIES,
      refreshSeconds,
      preset: defaultItems(PLATFORM),
      ...read,
      items,
    };
  };

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: '/quick-launch',
        handler: (req, res) => {
          const rejection = rejectionOf(req);
          if (rejection !== 0) {
            send(res, rejection, { error: rejection === 403 ? 'forbidden' : 'unauthorized' });
            return;
          }
          const url = new URL(req.url || '/', 'http://localhost');

          if (req.method === 'GET' && url.pathname === '/quick-launch/items') {
            itemsWithState()
              .then((data) => send(res, 200, data))
              .catch((error) => send(res, 500, { error: String(error?.message ?? error) }));
            return;
          }
          if (req.method === 'GET' && url.pathname === '/quick-launch/log') {
            send(res, 200, { file: LOG_FILE, tail: readLogTail(40) });
            return;
          }
          if (req.method === 'PUT' && url.pathname === '/quick-launch/items') {
            const contentType = String(req.headers['content-type'] || '').toLowerCase();
            if (!contentType.startsWith('application/json')) {
              send(res, 415, { error: 'content-type must be application/json' });
              return;
            }
            readJsonBody(req, (result) => {
              if (result.error !== undefined) {
                send(res, 400, { error: result.error });
                return;
              }
              try {
                const items = persistItems(itemsFile, result.payload?.items);
                appendLog(`saved ${items.length} item(s) to ${itemsFile}`);
                send(res, 200, { ok: true, items });
              } catch (error) {
                appendLog(`save-failed : ${String(error?.message ?? error)}`);
                send(res, 400, { ok: false, error: String(error?.message ?? error), warnings: error?.warnings ?? [] });
              }
            }, ITEMS_BODY_BYTES);
            return;
          }
          if (req.method !== 'POST') {
            send(res, 405, { error: 'method not allowed' });
            return;
          }
          if (url.pathname !== '/quick-launch/run') {
            send(res, 404, { error: 'not found' });
            return;
          }
          // A cross-origin HTML form would send text/plain here without a preflight.
          const contentType = String(req.headers['content-type'] || '').toLowerCase();
          if (!contentType.startsWith('application/json')) {
            send(res, 415, { error: 'content-type must be application/json' });
            return;
          }

          readJsonBody(req, async (body) => {
            if (body.error !== undefined) {
              send(res, 400, { error: body.error });
              return;
            }
            const payload = body.payload;
            const items = dedupe(readItems(itemsFile, PLATFORM).items);
            const item = items.find((candidate) => candidate.id === payload.id);
            if (item === undefined) {
              send(res, 404, { error: 'unknown id' });
              return;
            }
            if (inFlight.has(item.id)) {
              send(res, 409, { error: 'already running', id: item.id });
              return;
            }
            inFlight.add(item.id);
            appendLog(`run id=${item.id} kind=${item.kind ?? 'command'} from=${req.socket?.remoteAddress ?? 'unknown'}`);
            try {
              if (item.kind === 'service') {
                const result = await toggleService(item.service);
                send(res, 200, { ok: true, id: item.id, ...result });
                return;
              }
              if (item.kind === 'grant') {
                const result = await grantServices(
                  items.filter((candidate) => candidate.kind === 'service').map((candidate) => candidate.service),
                );
                send(res, 200, { ok: true, id: item.id, ...result });
                return;
              }
              const result = await launchCommand(item.command);
              send(res, 200, { ok: true, id: item.id, via: result.via });
            } catch (error) {
              appendLog(`failed id=${item.id} : ${String(error?.message ?? error)}`);
              send(res, 500, { ok: false, id: item.id, error: String(error?.message ?? error) });
            } finally {
              inFlight.delete(item.id);
            }
          });
        },
      }),
    'quick-launch: routes',
  );
}
