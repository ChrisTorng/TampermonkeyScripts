const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { createHarness } = require('./dom-harness');

const source = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'TranslatePreformattedText.user.js'), 'utf8'
);
const channel = 'tm-embedded-reader-v1';

function boot(url = 'https://example.org/article', prepare = () => {},
    sharedStore = new Map(), sessionStorageSeed = {}) {
    const h = createHarness({ url, sessionStorageSeed });
    const opened = [];
    h.context.Blob = Blob;
    h.context.GM_setValue = (k, v) => sharedStore.set(k, v);
    h.context.GM_getValue = (k, fallback) => sharedStore.get(k) ?? fallback;
    h.context.GM_listValues = () => Array.from(sharedStore.keys());
    h.context.GM_deleteValue = (k) => sharedStore.delete(k);
    h.context.GM_openInTab = (url, options) => opened.push({ url, options });
    prepare(h);
    vm.runInNewContext(source, h.context);
    return { h, opened, store: sharedStore };
}

function embed(h, host, opts = {}) {
    const frame = h.document.createElement('iframe');
    frame.setAttribute('src', 'https://' + host + '/embed/article');
    frame.contentWindow = { postMessage: () => {} };
    frame._rect = {
        left: opts.left ?? 20, right: opts.right ?? 410,
        top: opts.top ?? 250, bottom: opts.bottom ?? 900,
        width: (opts.right ?? 410) - (opts.left ?? 20),
        height: (opts.bottom ?? 900) - (opts.top ?? 250)
    };
    h.appendToBody(frame);
    return frame;
}
function frameMessage(h, frame, data) {
    h.window.dispatchEvent({
        type: 'message', source: frame.contentWindow,
        data: { channel, ...data }, origin: new URL(frame.getAttribute('src')).origin
    });
}

describe('generic iframe translation reader', () => {
    test('standard script identity and GM API grants are preserved', () => {
        assert.match(source, /@name\s+Translate Preformatted Text/);
        assert.match(source, /@grant\s+GM_setValue/);
        assert.match(source, /@grant\s+GM_getValue/);
        assert.match(source, /@sandbox\s+raw/);
        const html = fs.readFileSync(path.join(__dirname, '..', 'IframeViewer.html'), 'utf8');
        assert.match(html, /<main id="iframe-viewer-content"/);
        assert.doesNotMatch(html, /Clipboard Viewer|pasteArea|typeList|contenteditable/);
        assert.match(source, /https:\/\/christorng\.idv\.tw\/TampermonkeyScripts\/IframeViewer\.html/);
        assert.doesNotMatch(source, /tampermonkey-scripts-git-experiment|frame\.claudeusercontent\.com/);
    });

    test('a generic iframe has no button until its own content script reports ready', () => {
        let frame;
        const { h } = boot('https://news.example.org/story', (h) => {
            frame = embed(h, 'embed.other.example');
        });
        assert.equal(h.document.querySelectorAll('.tm-iframe-translate-open').length, 0);
        frameMessage(h, frame, { type: 'ready', textLength: 25 });
        assert.equal(h.document.querySelectorAll('.tm-iframe-translate-open').length, 0);
        frameMessage(h, frame, { type: 'ready', textLength: 260 });
        const buttons = h.document.querySelectorAll('.tm-iframe-translate-open');
        assert.equal(buttons.length, 1);
        assert.equal(buttons[0].textContent, '譯↗');
        assert.match(buttons[0].style.cssText, /position:absolute/);
        assert.match(buttons[0].style.cssText, /left:360px/);
        assert.match(buttons[0].style.cssText, /top:256px/);
        assert.match(buttons[0].style.cssText, /border:0 !important/);
        assert.match(buttons[0].style.cssText, /background:rgba\(0,0,0,\.35\)/);
        assert.doesNotMatch(buttons[0].style.cssText, /position:fixed|position:sticky/);
        frameMessage(h, frame, { type: 'ready', textLength: 260 });
        assert.equal(h.document.querySelectorAll('.tm-iframe-translate-open').length, 1);
    });

    test('graphics-only ready message can open a local Canvas snapshot without prose or automatic replay', async () => {
        let frame;
        const messages = [];
        const { h, opened, store } = boot('https://example.org/story', h => {
            frame = embed(h, 'embed.example.org');
            frame.contentWindow.postMessage = message => messages.push(message);
        });
        frameMessage(h, frame, { type: 'ready', textLength: 0, canvasOnly: true });
        const button = h.document.querySelector('.tm-iframe-translate-open');
        assert(button);
        button.click();
        await settle();
        const request = messages.find(m => m.type === 'capture');
        assert(request?.id);
        frameMessage(h, frame, { type: 'captured', id: request.id,
            html: '<div><img data-tm-reader-canvas="true" src="data:image/png;base64,AAAA"></div>',
            metrics: { textLength: 0, canvasOnly: true, graphics: 1, controls: 0, height: 500 } });
        await settle();
        assert.equal(opened.length, 1);
        const record = store.get('tm-embedded-reader:' + request.id);
        assert.equal(record.canvasOnly, true);
        assert.equal(record.live.canvasOnly, true);
        assert.equal(record.live.textLength, 0);
        assert(!record.replay);
    });

    test('separate embeds receive separate buttons; fake/nonmatching windows cannot add one', () => {
        let one, two, unsafe;
        const { h } = boot('https://example.org/post', (h) => {
            one = embed(h, 'embed.one.example');
            two = embed(h, 'embed.two.example', { left: 20, right: 310, top: 950, bottom: 1300 });
            unsafe = h.document.createElement('iframe');
            unsafe.setAttribute('src', 'javascript:alert(1)');
            unsafe.contentWindow = { postMessage: () => {} };
            h.appendToBody(unsafe);
        });
        frameMessage(h, unsafe, { type: 'ready', textLength: 200 });
        frameMessage(h, one, { type: 'ready', textLength: 200 });
        frameMessage(h, two, { type: 'ready', textLength: 250 });
        assert.equal(h.document.querySelectorAll('.tm-iframe-translate-open').length, 2);
    });

    test('dragging changes the transient position but does not persist or open an article', () => {
        let frame;
        const { h, opened, store } = boot('https://example.org/story', (h) => {
            frame = embed(h, 'embed.example.net');
        });
        frameMessage(h, frame, { type: 'ready', textLength: 240 });
        const button = h.document.querySelector('.tm-iframe-translate-open');
        // The DOM harness does not parse cssText into properties automatically.
        button.style.left = '360px';
        button.style.top = '256px';
        button.dispatchEvent({ type: 'pointerdown', pointerId: 1, clientX: 350, clientY: 270, button: 0 });
        button.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 310, clientY: 340, preventDefault() {} });
        button.dispatchEvent({ type: 'pointerup', pointerId: 1 });
        assert.equal(button.style.left, '320px');
        assert.equal(button.style.top, '326px');
        button.click();
        assert.equal(opened.length, 0);
        assert.equal(store.size, 0);
        assert.equal(h.window.localStorage.length ?? 0, 0);
    });

    test('click captures from the selected iframe and opens the OWN-domain standalone reader', async () => {
        let frame;
        const messages = [];
        const { h, opened, store } = boot('https://example.org/story', (h) => {
            frame = embed(h, 'embed.example.com');
            h.document.title = 'Original source story';
            frame.contentWindow.postMessage = (message) => messages.push(message);
        });
        frameMessage(h, frame, { type: 'ready', textLength: 300 });
        const button = h.document.querySelector('.tm-iframe-translate-open');
        button.click();
        await settle();
        const request = messages.find(m => m.type === 'capture');
        assert(request?.id);
        assert.equal(opened.length, 0);
        frameMessage(h, frame, { type: 'captured', id: request.id,
            html: '<div lang="en"><p>Rich text</p></div>', title: 'Readable article' });
        await Promise.resolve();
        await Promise.resolve();
        assert.equal(opened.length, 1);
        const readerAddress = new URL(opened[0].url);
        assert.equal(readerAddress.origin + readerAddress.pathname,
            'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html');
        assert.equal(readerAddress.searchParams.get('id'), request.id);
        assert.equal(readerAddress.searchParams.get('title'), 'Original source story');
        assert.equal(readerAddress.searchParams.get('url'), 'https://example.org/story');
        assert.equal(store.get('tm-embedded-reader:' + request.id).html,
            '<div lang="en"><p>Rich text</p></div>');
        assert.equal(button.textContent, '譯↗');
    });


    test('full source is accepted only from the private GM handoff, not page messages', async () => {
        let frame;
        const messages = [];
        const { h, opened, store } = boot('https://example.org/story', h => {
            frame = embed(h, 'embed.example.com');
            frame.contentWindow.postMessage = m => messages.push(m);
        });
        frameMessage(h, frame, { type: 'ready', textLength: 300 });
        h.document.querySelector('.tm-iframe-translate-open').click();
        await settle();
        const { id } = messages.find(m => m.type === 'capture');
        const key = 'tm-embedded-replay:' + id;
        const authorization = store.get(key);
        assert.equal(authorization.state, 'request');
        assert.equal(authorization.frameOrigin, 'https://embed.example.com');
        assert.equal(authorization.parentOrigin, 'https://example.org');
        const raw = '<html><body><script>document.body.textContent="interactive";</script></body></html>';
        const replay = { encoding: 'plain', method: 'response', data: raw, bytes: Buffer.byteLength(raw) };
        store.set(key, { state: 'response', expires: authorization.expires, replay });
        frameMessage(h, frame, { type: 'captured', id, html: '<p>Static fallback</p>',
            metrics: { textLength: 300, graphics: 1, controls: 1, height: 500 },
            replay: { ...replay, data: 'injected from page message' } });
        await settle();
        assert.equal(opened.length, 1);
        assert.equal(store.has(key), false);
        assert.equal(store.get('tm-embedded-reader:' + id).replay.data, raw);
        assert(!opened[0].url.includes('interactive'));
    });

    test('a page message cannot supply a replay without a private GM response', async () => {
        let frame;
        const messages = [];
        const { h, store } = boot('https://example.org/story', h => {
            frame = embed(h, 'embed.example.com');
            frame.contentWindow.postMessage = m => messages.push(m);
        });
        frameMessage(h, frame, { type: 'ready', textLength: 300 });
        h.document.querySelector('.tm-iframe-translate-open').click();
        await settle();
        const { id } = messages.find(m => m.type === 'capture');
        frameMessage(h, frame, { type: 'captured', id, html: '<p>Static fallback</p>',
            metrics: { textLength: 300, graphics: 1, controls: 1 },
            replay: { encoding: 'plain', method: 'response', data: 'forged', bytes: 6 } });
        await settle();
        assert.equal(store.get('tm-embedded-reader:' + id).replay, undefined);
        assert.equal(store.has('tm-embedded-replay:' + id), false);
    });

    test('chunked replay crosses the private store without copying source into the parent record', async () => {
        let frame;
        const messages = [];
        const { h, store, opened } = boot('https://example.org/story', h => {
            frame = embed(h, 'embed.example.com');
            frame.contentWindow.postMessage = m => messages.push(m);
        });
        frameMessage(h, frame, { type: 'ready', textLength: 300 });
        h.document.querySelector('.tm-iframe-translate-open').click();
        await settle();
        const { id } = messages.find(m => m.type === 'capture');
        const key = 'tm-embedded-replay:' + id;
        const raw = '<html><body><script>' + '/*' + 'a'.repeat(200000) + '*/' + '</script></body></html>';
        const size = 192 * 1024, expires = Date.now() + 600000;
        const manifest = { encoding: 'plain', method: 'dom', bytes: Buffer.byteLength(raw),
            length: raw.length, chunks: Math.ceil(raw.length / size) };
        for (let i = 0; i < manifest.chunks; i++)
            store.set(key + ':' + i, { expires, data: raw.slice(i * size, (i + 1) * size) });
        store.set(key, { state: 'response', expires, manifest });
        frameMessage(h, frame, { type: 'captured', id, html: '<p>Static fallback</p>',
            metrics: { textLength: 300, graphics: 1, controls: 1, height: 500 },
            replayTrace: { version: '2026-11-27_1.5.48', capture: 'chunks-written' } });
        for (let i = 0; i < 30; i++) await Promise.resolve();
        assert.equal(opened.length, 1);
        const record = store.get('tm-embedded-reader:' + id);
        assert.equal(record.replay, undefined);
        assert.equal(record.replayManifest.chunks, 2);
        assert.equal(record.replayTrace.handoff, 'manifest-received');
        const reader = makeReader(id, store);
        for (let i = 0; i < 50; i++) await Promise.resolve();
        const cached = JSON.parse(reader.h.sessionStorage.getItem('tm-iframe-viewer:' + id));
        assert.equal(cached.replay.data, raw);
        assert.equal(store.has(key + ':0'), false);
        assert.equal(store.has(key + ':1'), false);
    });

    function makeReader(id, store, seed = {}, setup = () => {}) {
        const title = 'Full source article title, not iframe title';
        const url = 'https://example.org/articles/42?topic=accessibility#section';
        const query = new URLSearchParams({ id, title, url });
        const readerUrl = 'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html?' + query;
        let anchor, address, target, liveHost, modeStatus, modeToggle;
        const result = boot(readerUrl, (h) => {
            anchor = h.document.createElement('a');
            anchor.id = 'iframe-viewer-source-link';
            h.appendToBody(anchor);
            address = h.document.createElement('div');
            address.id = 'iframe-viewer-source-url';
            h.appendToBody(address);
            target = h.document.createElement('main');
            target.id = 'iframe-viewer-content';
            target.replaceChildren = (fragment) => { target.imported = fragment; };
            h.appendToBody(target);
            liveHost = h.document.createElement('div');
            liveHost.id = 'iframe-viewer-live';
            h.appendToBody(liveHost);
            modeStatus = h.document.createElement('span');
            modeStatus.id = 'iframe-viewer-mode';
            h.appendToBody(modeStatus);
            modeToggle = h.document.createElement('button');
            modeToggle.id = 'iframe-viewer-mode-toggle';
            h.appendToBody(modeToggle);
            // Mock only the DOM fragment receiver: the real sanitizer and
            // source-link initialization still run in the userscript.
            const createElement = h.document.createElement.bind(h.document);
            h.document.createElement = (tag) => {
                if (tag === 'template') return { content: { querySelectorAll: () => [] }, innerHTML: '' };
                const element = createElement(tag);
                if (tag === 'iframe') element.contentWindow = { postMessage() {} };
                return element;
            };
            setup(h);
        }, store, seed);
        return { ...result, anchor, address, target, title, url, readerUrl, liveHost, modeStatus, modeToggle };
    }

    test('Canvas reader starts with the snapshot and only loads the live frame on request', async () => {
        const id = 'canvas-viewer-12345';
        const store = new Map([['tm-embedded-reader:' + id, {
            html: '<img data-tm-reader-canvas="true" src="data:image/png;base64,AAAA">',
            createdAt: Date.now(), canvasOnly: true,
            live: { url: 'https://embed.example.org/slide', textLength: 0, canvasOnly: true, graphics: 1, height: 500 }
        }]]);
        const reader = makeReader(id, store);
        await settle();
        assert.equal(reader.liveHost.querySelector('iframe'), null);
        assert.equal(reader.target.hidden, false);
        assert.equal(reader.modeToggle.hidden, false);
        reader.modeToggle.click();
        assert(reader.liveHost.querySelector('iframe'));
    });

    async function settle() {
        for (let i = 0; i < 9; i++) await Promise.resolve();
    }

    test('return requests focus the original source tab and forward the snapshot target', async () => {
        let frame, listener, registeredTab, focused = 0, scrolled = 0;
        const messages = [];
        const sourceUrl = 'https://example.org/story';
        const { h, store, opened } = boot(sourceUrl, h => {
            frame = embed(h, 'embed.example.com');
            frame.contentWindow.postMessage = m => messages.push(m);
            frame.scrollIntoView = () => scrolled++;
            h.window.focus = () => focused++;
            h.context.GM_addValueChangeListener = (key, cb) => {
                listener = cb;
                return 1;
            };
            h.context.GM_getTab = cb => cb({});
            h.context.GM_saveTab = tab => { registeredTab = tab; };
        });
        frameMessage(h, frame, { type: 'ready', textLength: 300 });
        h.document.querySelector('.tm-iframe-translate-open').click();
        await settle();
        const { id } = messages.find(m => m.type === 'capture');
        frameMessage(h, frame, { type: 'captured', id, html: '<p>Static fallback</p>',
            metrics: { textLength: 300, graphics: 1, controls: 1 } });
        for (let i = 0; i < 25; i++) await Promise.resolve();
        assert.equal(opened.length, 1);
        assert.equal(registeredTab.tmIframeReturn[0].id, id);
        listener('key', null, { state: 'request', sourceUrl, nonce: 'n',
            expires: Date.now() + 4000, target: '7' }, true);
        assert.equal(focused, 1);
        assert.equal(scrolled, 1);
        assert.equal(messages.find(m => m.type === 'return-target').target, '7');
        assert.equal(store.get('tm-embedded-return:' + id).state, 'ack');
        assert.equal(opened.length, 1);
        listener('key', null, { state: 'request', sourceUrl: 'https://other.example/',
            nonce: 'wrong', expires: Date.now() + 4000 }, true);
        assert.equal(focused, 1);
    });

    test('viewer title routes to the acknowledged source tab instead of opening a duplicate', async () => {
        const id = 'capture-return-12345';
        const store = new Map([['tm-embedded-reader:' + id,
            { html: '<p>Snapshot fallback</p>', createdAt: Date.now() }]]);
        let requested;
        const reader = makeReader(id, store, {}, h => {
            const set = h.context.GM_setValue;
            h.context.GM_setValue = (key, value) => {
                set(key, value);
                if (key === 'tm-embedded-return:' + id && value.state === 'request') {
                    requested = value;
                    set(key, { state: 'ack', nonce: value.nonce });
                }
            };
        });
        await settle();
        reader.anchor.click();
        for (let i = 0; i < 25; i++) await Promise.resolve();
        assert.equal(requested.sourceUrl, reader.url);
        assert.equal(requested.target, null);
        assert.equal(reader.opened.length, 0);
        assert.equal(store.has('tm-embedded-return:' + id), false);
    });

    test('viewer retains full source title and hyperlink from query, and imports into session cache', async () => {
        const id = 'capture-abcdef12345';
        const html = '<div lang="en"><h1>Independent content A</h1></div>';
        const store = new Map([['tm-embedded-reader:' + id,
            { html, createdAt: Date.now() }]]);
        const first = makeReader(id, store);
        await settle();
        assert.equal(first.anchor.textContent, first.title);
        assert.equal(first.anchor.href, first.url);
        assert.equal(first.address.textContent, '');
        assert.equal(first.address.hidden, true);
        assert.equal(first.h.document.title, first.title);
        assert(first.target.imported, 'HTML should have been imported into the main reader area');
        const saved = first.h.sessionStorage.getItem('tm-iframe-viewer:' + id);
        assert(saved);
        assert.equal(JSON.parse(saved).html, html);
        assert.equal(store.has('tm-embedded-reader:' + id), false,
            'GM handoff should be deleted once sessionStorage owns the snapshot');

        const reload = makeReader(id, new Map(), {
            ['tm-iframe-viewer:' + id]: saved
        });
        await settle();
        assert(reload.target.imported, 'refresh must use the per-tab session cache without GM storage');
        assert.equal(reload.h.location.replacedUrl, null);
        assert.equal(reload.anchor.href, first.url);
    });

    test('different reader ids do not mix and survive independent refreshes', async () => {
        const oneId = 'capture-one-12345', twoId = 'capture-two-12345';
        const store = new Map([
            ['tm-embedded-reader:' + oneId,
                { html: '<p>One article</p>', createdAt: Date.now() }],
            ['tm-embedded-reader:' + twoId,
                { html: '<p>Two article</p>', createdAt: Date.now() }]
        ]);
        const one = makeReader(oneId, store), two = makeReader(twoId, store);
        await settle();
        const cacheOne = JSON.parse(one.h.sessionStorage.getItem('tm-iframe-viewer:' + oneId));
        const cacheTwo = JSON.parse(two.h.sessionStorage.getItem('tm-iframe-viewer:' + twoId));
        assert.equal(cacheOne.html, '<p>One article</p>');
        assert.equal(cacheTwo.html, '<p>Two article</p>');
        assert.equal(store.size, 0);
    });

    test('live reader stays on static content until verified content acknowledgement', async () => {
        const id = 'capture-live-12345';
        const store = new Map([['tm-embedded-reader:' + id, {
            html: '<p>Snapshot fallback</p>', createdAt: Date.now(),
            live: { url: 'https://embed.example.org/chart', textLength: 400, graphics: 2, controls: 1, height: 800 }
        }]]);
        const reader = makeReader(id, store);
        await settle();
        const frame = reader.liveHost.querySelector('iframe');
        assert(frame);
        assert.equal(frame.src, 'https://embed.example.org/chart');
        assert.equal(frame.getAttribute('sandbox'), 'allow-scripts allow-same-origin');
        assert.equal(reader.target.hidden, false);
        const data = { channel, type: 'live-ready', id, textLength: 400, graphics: 2, controls: 1, height: 1200 };
        reader.h.window.dispatchEvent({ type: 'message', source: frame.contentWindow, origin: 'https://wrong.example', data });
        assert.equal(reader.target.hidden, false);
        reader.h.window.dispatchEvent({ type: 'message', source: frame.contentWindow, origin: 'https://embed.example.org', data: { ...data, graphics: 0 } });
        assert.equal(reader.target.hidden, false);
        reader.h.window.dispatchEvent({ type: 'message', source: frame.contentWindow, origin: 'https://embed.example.org', data });
        assert.equal(reader.target.hidden, true);
        assert.equal(reader.liveHost.classList.contains('is-active'), true);
        assert.equal(frame.style.height, '1200px');
        reader.modeToggle.click();
        assert.equal(reader.target.hidden, false);
        reader.modeToggle.click();
        assert.equal(reader.target.hidden, true);
    });

    test('fewer decorative icons do not suppress otherwise ready interactive content', async () => {
        const id = 'capture-meaningful-graphics';
        const reader = makeReader(id, new Map([['tm-embedded-reader:' + id, {
            html: '<p>Snapshot fallback</p>', createdAt: Date.now(),
            live: { url: 'https://embed.example.org/chart', textLength: 13000,
                graphics: 170, meaningfulGraphics: 2, controls: 5 }
        }]]));
        await settle();
        const frame = reader.liveHost.querySelector('iframe');
        assert(frame);
        const data = { channel, type: 'live-ready', id, textLength: 11735,
            graphics: 89, meaningfulGraphics: 2, controls: 5, height: 1200 };
        reader.h.window.dispatchEvent({ type: 'message', source: frame.contentWindow,
            origin: 'https://embed.example.org', data: { ...data, meaningfulGraphics: 1 } });
        assert.equal(reader.target.hidden, false);
        reader.h.window.dispatchEvent({ type: 'message', source: frame.contentWindow,
            origin: 'https://embed.example.org', data });
        assert.equal(reader.target.hidden, true);
        reader.modeToggle.click();
        assert.equal(reader.target.hidden, false);
    });

    test('unacknowledged live frame times out without hiding the snapshot', async () => {
        const id = 'capture-timeout-12345';
        const reader = makeReader(id, new Map([['tm-embedded-reader:' + id, {
            html: '<p>Snapshot fallback</p>', createdAt: Date.now(),
            live: { url: 'https://embed.example.org/chart', textLength: 400, graphics: 1 }
        }]]));
        await settle();
        assert(reader.liveHost.querySelector('iframe'));
        reader.h.runAllTimeouts();
        assert.equal(reader.target.hidden, false);
        assert.equal(reader.liveHost.querySelector('iframe'), null);
        assert.equal(reader.modeToggle.textContent, '重試互動');
    });

    test('failed live mode tries local replay, then keeps static fallback if reconstruction fails', async () => {
        const id = 'capture-replay-12345';
        const raw = '<html><body><script>42;</script></body></html>';
        const record = {
            html: '<p>Snapshot fallback</p>', createdAt: Date.now(),
            live: { url: 'https://embed.example.org/chart', textLength: 400, graphics: 1 },
            replay: { encoding: 'plain', method: 'response', data: raw, bytes: Buffer.byteLength(raw) }
        };
        const reader = makeReader(id, new Map([['tm-embedded-reader:' + id, record]]), {}, h => {
            // Fail reconstruction deterministically; full HTML parsing is tested in Chromium.
            h.context.DOMParser = class { parseFromString() { throw Error('parse failed'); } };
        });
        await settle();
        assert(reader.liveHost.querySelector('iframe'));
        reader.h.runAllTimeouts();
        assert.match(reader.modeStatus.textContent, /本機互動重播/);
        await new Promise(resolve => setImmediate(resolve));
        await settle();
        assert.equal(reader.target.hidden, false);
        assert.equal(reader.liveHost.querySelector('iframe'), null);
        assert.match(reader.modeStatus.textContent, /本機重播失敗/);
    });

    test('same-owner URLs are never executed as a live iframe', async () => {
        const id = 'capture-owner-12345';
        const reader = makeReader(id, new Map([['tm-embedded-reader:' + id, {
            html: '<p>Snapshot fallback</p>', createdAt: Date.now(),
            live: { url: 'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html', textLength: 400, graphics: 1 }
        }]]));
        await settle();
        assert.equal(reader.liveHost.querySelector('iframe'), null);
        assert.equal(reader.target.hidden, false);
    });

    test('missing reader content replaces current tab with source, without opening another tab', async () => {
        const reader = makeReader('capture-missing-12345', new Map());
        await settle();
        for (let i = 0; i < 34; i++) {
            reader.h.runAllIntervals();
            await settle();
        }
        assert.equal(reader.h.location.replacedUrl, reader.url);
        assert.equal(reader.opened.length, 0);
    });

    test('invalid source protocols never become a clickable link or redirect target', async () => {
        const readerUrl = 'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html'
            + '?id=capture-invalid-12345&title=Source&url='
            + encodeURIComponent('javascript:alert(1)');
        const { h } = boot(readerUrl, (h) => {
            const link = h.document.createElement('a');
            link.id = 'iframe-viewer-source-link';
            h.appendToBody(link);
            const content = h.document.createElement('main');
            content.id = 'iframe-viewer-content';
            h.appendToBody(content);
        });
        await settle();
        for (let i = 0; i < 34; i++) {
            h.runAllIntervals();
            await settle();
        }
        assert.equal(h.document.querySelector('#iframe-viewer-source-link').getAttribute('href'), null);
        assert.equal(h.location.replacedUrl, null);
    });

    test('injected child frame announces only the availability of text', () => {
        const messages = [];
        const { h, store } = boot('https://arbitrary.frame.example.org/article', (h) => {
            const parent = { postMessage: (...args) => messages.push(args[0]) };
            h.window.top = parent;
            h.window.parent = parent;
            h.document.body.textContent = 'An ordinary embedded article, not Claude-specific. '.repeat(8);
        });
        assert(messages.some(x => x.type === 'ready' && x.textLength >= 100));
        assert(!messages.some(x => x.html));
        assert.equal(store.size, 0);
        assert.equal(h.document.querySelector('.tm-iframe-translate-open'), null);
    });

    test('other pages on christorng.idv.tw are excluded without touching their UI', () => {
        const { h } = boot('https://christorng.idv.tw/InfoProcess/Clipboard/');
        assert.equal(h.document.querySelector('#tm-translate-all-pre'), null);
        assert.equal(h.document.querySelector('.tm-iframe-translate-open'), null);
    });
});

test('direct Artifact summary requires a real bookmark click and does not open a tab', () => {
    let frame;
    const requests = [];
    const {h,opened} = boot('https://claude.ai/artifact/example', h => {
        frame=embed(h,'embed.example.org');
        frame.contentWindow.postMessage=message=>requests.push(message);
        h.context.CustomEvent=class { constructor(type, options) { this.type=type; this.detail=options.detail; } };
    });
    frameMessage(h,frame,{type:'ready',textLength:0,canvasOnly:true});
    const request={type:'tm-embedded-reader:summary-request',detail:{id:'request-12345'}};
    h.window.dispatchEvent(request);
    assert.equal(requests.filter(message=>message.type==='capture').length,0);
    h.document.dispatchEvent({type:'click',isTrusted:true,target:{closest:()=>true}});
    h.window.dispatchEvent(request);
    assert.equal(requests.filter(message=>message.type==='capture').length,1);
    assert.equal(requests.find(message=>message.type==='capture').canvasOnly,true);
    assert.equal(opened.length,0);
});
