'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/ImageTextOCR.user.js'), 'utf8');
const extraction = source.slice(source.indexOf('    // Only the explicitly requested OCR queue'), source.indexOf('    function timeout('));
function harness({ tainted = false, cors = true } = {}) {
    const calls = [];
    const image = { naturalWidth: 100, naturalHeight: 100 };
    const context = { URL, AbortController, Blob, setTimeout, clearTimeout, MAX_BYTES: 10000,
        location: { href: 'https://example.org/' },
        draw(value) { if (value === image && tainted) throw new Error('SecurityError'); calls.push(value === image ? 'existing' : 'bitmap'); return 'pixels'; },
        async fetch(url, options) { calls.push('fetch:' + options.cache); if (!cors) throw new Error('CORS'); return new Response(new Uint8Array([1,2,3])); },
        async createImageBitmap() { return {width: 100, height: 100, close() { calls.push('close'); }}; },
        GM_xmlhttpRequest(options) { calls.push('GM:' + options.anonymous); options.onload({status:200,response:new Blob(['image'])}); return {abort(){}}; }
    };
    vm.createContext(context);
    vm.runInContext(extraction + '\nthis.pixels = pixels;', context);
    return {calls, run: (local = null) => context.pixels(image, 'https://pbs.twimg.com/media/example.jpg', () => {}, local)};
}
test('already readable image requires no network request', async () => {
    const h = harness(); assert.equal(await h.run(), 'pixels'); assert.deepEqual(h.calls,['existing']);
});
test('tainted image prefers browser cache with CORS', async () => {
    const h = harness({tainted:true}); assert.equal(await h.run(), 'pixels'); assert.deepEqual(h.calls,['fetch:force-cache','bitmap','close']);
});
test('tainted image falls back to anonymous privileged request only after browser failure', async () => {
    const h = harness({tainted:true,cors:false}); assert.equal(await h.run(), 'pixels'); assert.deepEqual(h.calls,['fetch:force-cache','GM:true','bitmap','close']);
});
test('model bytes never enter GM storage; legacy cleanup deletes only its own key', () => {
    assert.doesNotMatch(source, /GM_setValue\s*\(|GM_getValue\s*\(/);
    assert.doesNotMatch(source, /seedLanguageCache|sharedModel\(/);
    assert.match(source, /langPath: MODEL_PATH/);
    assert.match(source, /@connect\s+pbs\.twimg\.com/);
    assert.doesNotMatch(source, /@connect\s+\*/);
    const cleanup = source.slice(source.indexOf('    function removeLegacyModel()'), source.indexOf('    const MAX_EDGE'));
    const key = 'tm-ocr-model-eng-best-int-1.0.0-gzip-v1';
    const calls = [];
    const frame = {};
    const window = { top: frame, self: frame };
    const keys = ['tm-bundle-last-installed-version', key];
    const ctx = {window, GM_listValues: () => keys, GM_deleteValue: k => {calls.push(k); keys.splice(keys.indexOf(k),1);}};
    const invoke = cleanup + '\nif (window.top === window.self) removeLegacyModel();';
    vm.runInNewContext(invoke, ctx);
    vm.runInNewContext(invoke, ctx);
    assert.deepEqual(calls, [key]);
    assert.deepEqual(keys, ['tm-bundle-last-installed-version']);
    window.self = {};
    keys.push(key);
    vm.runInNewContext(invoke, ctx);
    assert.deepEqual(calls, [key], 'child frames must not perform cleanup');
    assert.doesNotThrow(() => vm.runInNewContext(invoke, {window: {top: frame, self: frame}, GM_listValues() {throw Error('storage unavailable');}, GM_deleteValue() {throw Error('unexpected');}}));
});

test('user-selected local image skips all network acquisition even on tainted sites', async () => {
    const h = harness({tainted:true,cors:false});
    assert.equal(await h.run(new Blob(['pixels'], {type:'image/png'})), 'pixels');
    assert.deepEqual(h.calls,['bitmap','close']);
});
test('invalid local file is rejected before decoding or networking', async () => {
    const h = harness({tainted:true,cors:false});
    await assert.rejects(h.run(new Blob(['not an image'], {type:'text/plain'})), /Invalid local image/);
    assert.deepEqual(h.calls,[]);
});
