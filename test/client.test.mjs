// Smoke test for the client module: loads client.js with a stubbed module loader
// and React, then runs apply() against a recording ctx. Paths are relative to this
// file, so the test works in any checkout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

test('the client module registers its dictionary, page and sidebar row', async () => {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

  let captured = null;
  globalThis.window = {
    __ModuleLoader__: {
      load(module) {
        captured = module;
      },
    },
  };

  await import(new URL('../client.js', import.meta.url).href);

  assert.ok(captured !== null, 'module was not registered');
  assert.equal(captured.id, packageJson.name, 'client id must equal the package name');

  const calls = [];
  const React = {
    createElement: (...args) => ({ args }),
    useState: (initial) => [initial, () => {}],
    useCallback: (fn) => fn,
    useEffect: () => {},
  };
  const plugin = captured.factory((id) => {
    if (id === 'react') return React;
    throw new Error('unexpected require: ' + id);
  });

  assert.ok(Array.isArray(plugin.inject) && plugin.inject.includes('slots'));
  assert.equal(typeof plugin.apply, 'function');

  const ctx = {
    effect(fn) {
      calls.push('effect');
      fn();
    },
    locale: {
      register(ns, dict) {
        calls.push('locale:' + ns + ':' + Object.keys(dict).join(','));
      },
      bind: (ns) => (key) => ns + '/' + key,
    },
    slots: {
      inject(name, fn) {
        calls.push('inject:' + name);
        fn();
      },
      register(options, component) {
        calls.push('register:' + options.name + ':' + (options.key ?? options.id) + ':order=' + options.order);
        assert.equal(typeof component, 'function');
        return () => {};
      },
    },
  };

  plugin.apply(ctx);

  assert.deepEqual(calls, [
    'effect',
    'locale:quickLaunch:ru,en,zh',
    'inject:main',
    'register:main:quick-launch:order=undefined',
    'inject:sidebar.panellist',
    'register:sidebar.panellist:quick-launch:order=1',
  ]);
});
