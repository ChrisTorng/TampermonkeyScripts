'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { inject, render, meta } = require('./userscript-registry');
const dir = path.join(__dirname, '../src');

test('every standalone userscript contains a registry block matching its exact metadata', () => {
    const files = fs.readdirSync(dir).filter(name => name.endsWith('.user.js') && name !== 'SharedMenuAllInOne.user.js');
    assert(files.length >= 24);
    for (const name of files) {
        const source = fs.readFileSync(path.join(dir, name), 'utf8');
        assert.equal(source, inject(source), 'Missing or outdated registry in ' + name);
        assert.doesNotThrow(() => new vm.Script(source), name);
    }
});
test('bundle and six module registrations retain the bundle version and distinct source metadata', () => {
    const bundle = fs.readFileSync(path.join(dir, 'SharedMenuAllInOne.user.js'), 'utf8');
    const version = meta(bundle, 'version');
    assert(bundle.includes(render(bundle)));
    for (const name of require('./build-shared-menu-all-in-one').names) {
        const source = fs.readFileSync(path.join(dir, name + '.user.js'), 'utf8');
        assert(bundle.includes(render(source, version)), name);
    }
});
test('registry is quiet until requested and does not mutate the document or call the network', () => {
    const source = '// ==UserScript==\n// @name A\n// @namespace test\n// @version 2026-12-13_1.0.1\n// ==/UserScript==';
    const bus = new EventTarget();
    class DetailEvent extends Event {
        constructor(type, options) { super(type); this.detail = options.detail; }
    }
    const replies = [];
    bus.addEventListener('tm-webdiag:versions:response:v1', e => replies.push(JSON.parse(e.detail)));
    vm.runInNewContext(inject(source), { document: bus, CustomEvent: DetailEvent });
    assert.equal(replies.length, 0);
    bus.dispatchEvent(new DetailEvent('tm-webdiag:versions:request:v1', { detail: 'invalid' }));
    assert.equal(replies.length, 0);
    bus.dispatchEvent(new DetailEvent('tm-webdiag:versions:request:v1', { detail: 'request-1234' }));
    assert.deepEqual(replies, [{ request: 'request-1234', name: 'A', namespace: 'test',
        version: '2026-12-13_1.0.1', bundledIn: null, control: { protocol: 1, enabled: true, scope: 'unavailable' } }]);
});

const { createHarness } = require('./dom-harness');
const DEBUG_KEY = 'tm-webdiag:execution:v1';
const page = 'https://example.org/article?q=1#section';
const id = (source, bundled = false) => JSON.stringify([meta(source, 'namespace'), meta(source, 'name'), bundled]);
const stored = (all, overrides = [], url = page) => JSON.stringify({url, all, overrides, known: overrides.map(a => a[0])});
function environment(value, { url = page, navigationType = 'reload' } = {}) {
    const h = createHarness({ url, navigationType, sessionStorageSeed: value ? { [DEBUG_KEY]: value } : {} });
    h.context.globalThis = h.context;
    const replies = [];
    h.context.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
    h.document.addEventListener('tm-webdiag:versions:response:v1', e => replies.push(JSON.parse(e.detail)));
    h.request = () => {
        replies.length = 0;
        h.document.dispatchEvent(new h.context.CustomEvent('tm-webdiag:versions:request:v1', {detail: 'request-1234'}));
        return replies.slice();
    };
    return h;
}
test('all installable scripts gate before any body work and still register their version', () => {
    for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.user.js') && n !== 'WebDiagnostics.user.js')) {
        const source = fs.readFileSync(path.join(dir, name), 'utf8');
        const h = environment(stored(true));
        // No actual TM grants are provided. Any body execution is an error,
        // independently of whether the script would run on this test URL.
        const sentinel = source.replace('// END TM SCRIPT VERSION REGISTRY', '// END TM SCRIPT VERSION REGISTRY\nthrow new Error("Body ran");');
        vm.runInNewContext(sentinel, h.context, {filename: name});
        const entries = h.request();
        assert.equal(entries.length, 1, name);
        assert.equal(entries[0].version, meta(source, 'version'), name);
        assert.deepEqual(entries[0].control, {protocol:1, enabled:false, scope:'top'}, name);
    }
});
test('per-tab exact-URL reload, explicit exceptions, fresh navigation and protected diagnostic', () => {
    const a = '// ==UserScript==\n// @name A\n// @namespace test\n// @version 1.0.0\n// ==/UserScript==';
    const d = '// ==UserScript==\n// @name Web Diagnostics\n// @namespace https://github.com/ChrisTorng/TampermonkeyScripts\n// @version 1.0.0\n// ==/UserScript==';
    const execute = (h, s, bundled = null) => vm.runInNewContext(inject(s + '\nglobalThis.started = (globalThis.started || 0) + 1;', bundled), h.context);
    const disabled = stored(false, [[id(a), false]]);
    let h = environment(disabled);
    execute(h,a); assert.equal(h.context.started, undefined);
    execute(h,a,'2026-12-16_1.0.61'); assert.equal(h.context.started, 1);
    for (const env of [environment(), environment(disabled, {url:page+'x'}), environment(disabled, {navigationType:'navigate'})]) {
        execute(env,a); assert.equal(env.context.started, 1);
    }
    h = environment(stored(true, [[id(a), true]]));
    execute(h,a); execute(h,d); assert.equal(h.context.started, 2);
    h = environment(stored(true, [[id(d), false]]));
    execute(h,d); assert.equal(h.context.started, 1);
    execute(h,a); assert.equal(h.context.started, 1);
    h = environment(disabled, {navigationType:'navigate'});
    execute(h,d); assert.equal(h.sessionStorage.getItem(DEBUG_KEY), null);
});
test('sessionStorage failure and cross-origin frames fail open', () => {
    const a = '// ==UserScript==\n// @name A\n// @namespace test\n// @version 1.0.0\n// ==/UserScript==\nglobalThis.started = true;';
    const h = environment(stored(true));
    h.context.sessionStorage.getItem = () => { throw new Error('blocked'); };
    vm.runInNewContext(inject(a), h.context);
    assert.equal(h.context.started, true);
    assert.equal(h.request()[0].control.scope, 'unavailable');
    const frame = environment(stored(true));
    frame.window.top = {get location() { throw new Error('cross-origin'); }};
    vm.runInNewContext(inject(a), frame.context);
    assert.equal(frame.context.started, true);
    assert.equal(frame.request()[0].control.scope, 'unavailable');
});
