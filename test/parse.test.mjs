// Unit tests for command parsing, platform defaults and launching.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, defaultItems, launchCommand } from '../index.js';

test('parseCommand splits plain and quoted command lines', () => {
  const cases = [
    ['mmc.exe taskschd.msc', ['mmc.exe', 'taskschd.msc']],
    ['explorer.exe C:\\work', ['explorer.exe', 'C:\\work']],
    ['"C:\\Program Files\\App\\app.exe" --flag "a b"', ['C:\\Program Files\\App\\app.exe', '--flag', 'a b']],
    ["notepad.exe 'C:\\a b\\x.txt'", ['notepad.exe', 'C:\\a b\\x.txt']],
    ['  control.exe  ', ['control.exe']],
    ['open -a "Activity Monitor"', ['open', '-a', 'Activity Monitor']],
  ];
  for (const [input, expected] of cases) {
    assert.deepEqual(parseCommand(input), expected, `input: ${JSON.stringify(input)}`);
  }
});

test('parseCommand rejects broken input', () => {
  assert.throws(() => parseCommand('"unterminated'), /unterminated quote/);
  assert.throws(() => parseCommand('   '), /empty command/);
});

test('defaultItems are chosen per platform and carry labelKey', () => {
  const win = defaultItems('win32').map((item) => item.id);
  const mac = defaultItems('darwin').map((item) => item.id);
  const linux = defaultItems('linux').map((item) => item.id);

  assert.ok(win.includes('explorer') && win.includes('taskschd'));
  assert.ok(mac.includes('finder') && mac.includes('terminal'));
  assert.ok(linux.includes('files') && linux.includes('terminal'));
  assert.deepEqual(defaultItems('freebsd'), []);

  for (const item of [...defaultItems('win32'), ...defaultItems('darwin'), ...defaultItems('linux')]) {
    assert.equal(typeof item.labelKey, 'string');
    assert.equal(typeof item.command, 'string');
    assert.equal(item.command.includes('~'), false, 'a literal ~ is never expanded by spawn');
  }
});

test('launchCommand starts a real process directly', async () => {
  const result = await launchCommand(`"${process.execPath}" -e ""`);
  assert.equal(result.via, 'direct');
});
