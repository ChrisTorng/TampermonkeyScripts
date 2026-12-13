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
    assert(files.length >= 25);
    for (const name of files) {
        const source = fs.readFileSync(path.join(dir, name), 'utf8');
        assert.equal(source, inject(source), 'Missing or outdated registry in ' + name);
        assert.doesNotThrow(() => new vm.Script(source), name);
    }
});
test('bundle and five module registrations retain the bundle version and distinct source metadata', () => {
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
    vm.runInNewContext(render(source), { document: bus, CustomEvent: DetailEvent });
    assert.equal(replies.length, 0);
    bus.dispatchEvent(new DetailEvent('tm-webdiag:versions:request:v1', { detail: 'invalid' }));
    assert.equal(replies.length, 0);
    bus.dispatchEvent(new DetailEvent('tm-webdiag:versions:request:v1', { detail: 'request-1234' }));
    assert.deepEqual(replies, [{ request: 'request-1234', name: 'A', namespace: 'test',
        version: '2026-12-13_1.0.1', bundledIn: null }]);
});
