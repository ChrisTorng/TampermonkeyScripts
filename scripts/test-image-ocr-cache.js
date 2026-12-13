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
test('shared model storage is versioned and worker consumes the seeded cache', () => {
    assert.match(source, /GM_getValue\(MODEL_KEY/);
    assert.match(source, /GM_setValue\(MODEL_KEY/);
    assert.match(source, /cachePath: MODEL_KEY, cacheMethod: 'readOnly'/);
    assert.match(source, /@connect\s+pbs\.twimg\.com/);
    assert.doesNotMatch(source, /@connect\s+\*/);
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
