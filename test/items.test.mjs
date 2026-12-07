// Unit tests for the item file: defaults, validation, warnings and platform rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readItems, resolveItemsFile, persistItems } from '../index.js';

const dir = mkdtempSync(join(tmpdir(), 'quick-launch-'));
let counter = 0;

function fileWith(content) {
  const file = join(dir, `items-${counter}.json`);
  counter += 1;
  writeFileSync(file, content, 'utf8');
  return file;
}

test('a missing file falls back to the platform defaults', () => {
  const read = readItems(join(dir, 'does-not-exist.json'), 'win32');
  assert.equal(read.defaults, true);
  assert.ok(read.items.length > 0);
  assert.equal(read.error, undefined);
  assert.equal(read.items[0].builtin, true, 'built-in buttons carry the marker');
});

test('built-in markers and labelKey survive a rewrite', () => {
  const file = join(dir, 'roundtrip.json');
  persistItems(
    file,
    [
      { id: 'explorer', builtin: true, labelKey: 'item.explorer', command: 'explorer.exe' },
      { id: 'mine', label: 'Mine', command: 'notepad.exe' },
    ],
    'win32',
  );
  const read = readItems(file, 'win32');
  assert.equal(read.items[0].builtin, true);
  assert.equal(read.items[0].labelKey, 'item.explorer');
  assert.equal(read.items[0].label, undefined);
  assert.equal(read.items[1].builtin, undefined);
  assert.equal(read.items[1].label, 'Mine');
});

test('a broken file falls back and reports the parse error', () => {
  const file = fileWith('{ "items": [ ');
  const read = readItems(file, 'linux');
  assert.equal(read.defaults, true);
  assert.match(read.error, /cannot parse/);
});

test('a readable file is used as written', () => {
  const file = fileWith(
    JSON.stringify({ items: [{ id: 'docs', label: 'Docs', command: 'notepad.exe x.txt' }] }),
  );
  const read = readItems(file, 'win32');
  assert.equal(read.defaults, undefined);
  assert.equal(read.items.length, 1);
  assert.equal(read.items[0].label, 'Docs');
});

test('an empty list stays empty instead of showing defaults', () => {
  const read = readItems(fileWith(JSON.stringify({ items: [] })), 'win32');
  assert.deepEqual(read.items, []);
  assert.equal(read.defaults, undefined);
});

test('a document without an items array falls back with an error', () => {
  const read = readItems(fileWith('{}'), 'win32');
  assert.equal(read.defaults, true);
  assert.match(read.error, /no items array/);
});

test('invalid items are reported, not silently dropped', () => {
  const file = fileWith(
    JSON.stringify({
      items: [
        { id: 'ok', command: 'notepad.exe' },
        { id: 'no-command' },
        { command: 'notepad.exe' },
        { id: 'bad-service', kind: 'service' },
      ],
    }),
  );
  const read = readItems(file, 'win32');
  assert.deepEqual(read.items.map((item) => item.id), ['ok']);
  assert.equal(read.warnings.length, 3);
});

test('service items are Windows-only and ignored elsewhere', () => {
  const file = fileWith(
    JSON.stringify({ items: [{ id: 'spooler', kind: 'service', service: 'Spooler' }] }),
  );
  const onWindows = readItems(file, 'win32');
  assert.equal(onWindows.items[0].kind, 'service');
  assert.equal(onWindows.items[0].danger, true);

  const onLinux = readItems(file, 'linux');
  assert.deepEqual(onLinux.items, []);
  assert.match(onLinux.warnings[0], /ignored on linux/);
});

test('an id that matches a shipped button adopts its translated label', () => {
  const file = fileWith(JSON.stringify({ items: [{ id: 'devmgmt', command: 'mmc.exe devmgmt.msc' }] }));
  const read = readItems(file, 'win32');
  assert.equal(read.items[0].labelKey, 'item.devgmt');
  assert.equal(read.items[0].builtin, true);
});

test('a custom label wins over the shipped one', () => {
  const file = fileWith(JSON.stringify({ items: [{ id: 'devmgmt', label: 'Моё устройство', command: 'mmc.exe devmgmt.msc' }] }));
  const read = readItems(file, 'win32');
  assert.equal(read.items[0].label, 'Моё устройство');
  assert.equal(read.items[0].labelKey, undefined);
});

test('a custom icon is accepted only as a small raster data URL', () => {
  const png = 'data:image/png;base64,' + Buffer.from('not-a-real-png').toString('base64');
  const accepted = readItems(
    fileWith(JSON.stringify({ items: [{ id: 'a', command: 'x.exe', iconData: png }] })),
    'win32',
  );
  assert.equal(accepted.items[0].iconData, png);

  const rejected = readItems(
    fileWith(JSON.stringify({ items: [{ id: 'b', command: 'x.exe', iconData: 'data:image/svg+xml;base64,PHN2Zz4=' }] })),
    'win32',
  );
  assert.deepEqual(rejected.items, []);
  assert.match(rejected.warnings[0], /png, jpeg, gif or webp/);
});

test('the default items file sits in the plugin directory under the DSH home', () => {
  const previous = process.env.QUICK_LAUNCH_FILE;
  delete process.env.QUICK_LAUNCH_FILE;
  try {
    assert.match(resolveItemsFile({}), /quick-launch[\\/]items\.json$/u);
  } finally {
    if (previous !== undefined) process.env.QUICK_LAUNCH_FILE = previous;
  }
});

test('the items file resolves from env, config and the DSH home in that order', () => {
  const previous = process.env.QUICK_LAUNCH_FILE;
  try {
    assert.equal(resolveItemsFile({ itemsFile: 'D:\\config.json' }), 'D:\\config.json');
    process.env.QUICK_LAUNCH_FILE = 'D:\\env.json';
    assert.equal(resolveItemsFile({ itemsFile: 'D:\\config.json' }), 'D:\\env.json');
  } finally {
    if (previous === undefined) delete process.env.QUICK_LAUNCH_FILE;
    else process.env.QUICK_LAUNCH_FILE = previous;
  }
});
