// Integration tests for the Host route handler: trust checks, method guards and
// item dispatch, exercised against a fake request/response pair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'quick-launch-routes-'));
const IS_WIN = process.platform === 'win32';
const itemsFile = join(dir, 'items.json');
writeFileSync(
  itemsFile,
  JSON.stringify({
    items: [
      { id: 'harmless', label: 'Harmless', command: `"${process.execPath}" -e ""` },
      { id: 'spooler', kind: 'service', service: 'Spooler' },
    ],
  }),
  'utf8',
);

// Keep the plugin's log out of the real DSH home.
process.env.QUICK_LAUNCH_LOG = join(dir, 'plugin.log');
delete process.env.QUICK_LAUNCH_FILE;

const { apply, Config } = await import('../index.js');

function harness(connection) {
  let handler = null;
  const ctx = {
    effect(fn) {
      fn();
    },
    get(name) {
      return name === 'connection' ? connection : undefined;
    },
    webServer: {
      register(route) {
        handler = route.handler;
        assert.equal(route.path, '/quick-launch');
        return () => {};
      },
    },
  };
  apply(ctx, { itemsFile, confirmDestructive: true, refreshSeconds: 0 });
  assert.ok(handler !== null, 'route was not registered');
  return handler;
}

function request(handler, { method = 'GET', url = '/quick-launch/items', remote = '127.0.0.1', headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.headers = headers;
    req.socket = { remoteAddress: remote };
    req.destroy = () => {};
    const res = {
      statusCode: 0,
      headers: null,
      body: '',
      writeHead(status, payload) {
        this.statusCode = status;
        this.headers = payload;
      },
      end(payload) {
        this.body = payload;
        resolve(this);
      },
    };
    handler(req, res);
    if (body !== undefined) process.nextTick(() => req.emit('data', Buffer.from(body)));
    process.nextTick(() => req.emit('end'));
  });
}

test('a non-loopback client is refused', async () => {
  const handler = harness(undefined);
  const response = await request(handler, { remote: '10.0.0.5' });
  assert.equal(response.statusCode, 403);
});

test('a request refused by the connection service is passed through', async () => {
  const handler = harness({ requestRejection: () => 401 });
  const response = await request(handler);
  assert.equal(response.statusCode, 401);
});

test('an admitted request reaches the item list', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const response = await request(handler);
  assert.equal(response.statusCode, 200);
  const payload = JSON.parse(response.body);
  assert.equal(payload.file, itemsFile);
  assert.equal(typeof payload.platform, 'string');
  assert.deepEqual(payload.capabilities, { services: process.platform === 'win32', grant: process.platform === 'win32' });
  assert.deepEqual(payload.items.map((item) => item.id), IS_WIN ? ['harmless', 'spooler'] : ['harmless']);
  assert.ok(Array.isArray(payload.preset) && payload.preset.length > 0, 'the platform preset is sent for restore');
  assert.equal(payload.preset[0].builtin, true);
});

test('a POST without a JSON content type is refused', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const response = await request(handler, {
    method: 'POST',
    url: '/quick-launch/run',
    headers: { 'content-type': 'text/plain' },
    body: '{"id":"harmless"}',
  });
  assert.equal(response.statusCode, 415);
});

test('an unknown id is a 404, not a launch', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const response = await request(handler, {
    method: 'POST',
    url: '/quick-launch/run',
    headers: { 'content-type': 'application/json' },
    body: '{"id":"nope"}',
  });
  assert.equal(response.statusCode, 404);
});

test('a known id is launched', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const response = await request(handler, {
    method: 'POST',
    url: '/quick-launch/run',
    headers: { 'content-type': 'application/json' },
    body: '{"id":"harmless"}',
  });
  assert.equal(response.statusCode, 200);
  const payload = JSON.parse(response.body);
  assert.equal(payload.ok, true);
  assert.equal(payload.id, 'harmless');
});

test('unsupported methods and paths are answered, not ignored', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const del = await request(handler, { method: 'DELETE', url: '/quick-launch/items' });
  assert.equal(del.statusCode, 405);
  const missing = await request(handler, { method: 'GET', url: '/quick-launch/other' });
  assert.equal(missing.statusCode, 405);
});

test('the config schema is optional when schemastery is unavailable', () => {
  // A linked development copy cannot resolve @deepseek-ai/schemastery; the plugin
  // must still load, with the row config used as written.
  assert.ok(Config === undefined || typeof Config === 'function');
});

test('a valid save rewrites the file in the given order and keeps a backup', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const items = [
    ...(IS_WIN ? [{ id: 'spooler', kind: 'service', service: 'Spooler', label: 'Spooler' }] : []),
    { id: 'harmless', label: 'Harmless', command: `"${process.execPath}" -e ""` },
    { id: 'explorer', builtin: true, labelKey: 'item.explorer', command: 'explorer.exe' },
  ];
  const payload = { items };
  const response = await request(handler, {
    method: 'PUT',
    url: '/quick-launch/items',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(response.statusCode, 200);
  const saved = JSON.parse(readFileSync(itemsFile, 'utf8'));
  assert.deepEqual(
    saved.items.map((item) => item.id),
    IS_WIN ? ['spooler', 'harmless', 'explorer'] : ['harmless', 'explorer'],
  );
  const explorer = saved.items.find((item) => item.id === 'explorer');
  assert.equal(explorer.builtin, true, 'the built-in marker is persisted');
  assert.equal(explorer.labelKey, 'item.explorer', 'a translated label stays a key');
  assert.ok(existsSync(`${itemsFile}.bak`), 'a backup of the previous file is kept');
});

test('an invalid item is refused and the file is left untouched', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const before = readFileSync(itemsFile, 'utf8');
  const response = await request(handler, {
    method: 'PUT',
    url: '/quick-launch/items',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items: [{ id: 'broken' }] }),
  });
  assert.equal(response.statusCode, 400);
  const payload = JSON.parse(response.body);
  assert.equal(payload.ok, false);
  assert.equal(payload.warnings.length, 1);
  assert.equal(readFileSync(itemsFile, 'utf8'), before);
});

test('a save without a JSON content type is refused', async () => {
  const handler = harness({ requestRejection: () => 0 });
  const response = await request(handler, {
    method: 'PUT',
    url: '/quick-launch/items',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify({ items: [] }),
  });
  assert.equal(response.statusCode, 415);
});
