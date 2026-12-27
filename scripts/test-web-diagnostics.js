const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHarness } = require('./dom-harness');

const script = fs.readFileSync(path.join(__dirname, '../src/WebDiagnostics.user.js'), 'utf8');

function run(url, setup = () => {}, seededValues = null, options = {}) {
    const h = createHarness({ url, ...options });
    const values = seededValues instanceof Map ? seededValues : new Map(seededValues || []);
    const clock = { now: Date.now() };
    h.context.Date = class extends Date { static now() { return clock.now; } };
    const calls = [];
    h.location.protocol = new URL(url).protocol;
    h.context.crypto = {
        randomUUID: () => '9fbd37be-dfab-477a-ad93-90732813a4af',
        getRandomValues(arr) { arr.fill(0x17); return arr; }
    };
    h.context.navigator = { language: 'zh-TW', userAgent: 'Mozilla/5.0 Android Edge' };
    h.context.NodeFilter = { SHOW_TEXT: 4 };
    h.document.createTextNode = text => {
        const el = h.document.createElement('span');
        el.textContent = text;
        return el;
    };
    h.document.documentElement.cloneNode = () => ({
        querySelectorAll: () => [],
        outerHTML: '<html lang="zh-TW"><body><article>[content is sanitized]</article></body></html>'
    });
    h.context.GM_getValue = (key, fallback) => values.has(key) ? values.get(key) : fallback;
    h.context.GM_setValue = (key, value) => values.set(key, value);
    h.context.GM_deleteValue = key => values.delete(key);
    h.context.GM_xmlhttpRequest = options => {
        calls.push({ url: options.url, method: options.method, data: JSON.parse(options.data) });
        let response = { ok: true };
        if (options.url.endsWith('/api/status')) response = { authorized: true };
        if (options.url.endsWith('/api/pair')) response = { pairingCode: 'ABCDE234', expiresMinutes: 60 };
        if (options.url.endsWith('/api/success')) response = { ok: true, outcome: 'verified', reportId: '20261210-ZBCDE2345678' };
        if (options.url.endsWith('/api/report')) response = { ok: true, reportId: '20261117-ABCDE2345678', outcome: JSON.parse(options.data).report?.outcome === 'deferred' ? 'deferred' : 'issue' };
        options.onload({ status: 200, responseText: JSON.stringify(response) });
    };
    h.window.confirm = () => true;
    setup(h);
    h.context.globalThis = h.context;
    vm.runInNewContext(script, h.context, { filename: 'WebDiagnostics.user.js' });
    return { h, values, calls, clock };
}

test('common web pages show the report button without special query parameters', () => {
    for (const url of [
        'https://www.perplexity.ai/hub/blog/perplexity-decider',
        'https://www.perplexity.ai/en-GB/hub/blog/teammates-are-agents-for-complex-ongoing-work',
        'https://www.perplexity.ai/search/test',
        'https://example.org/',
    ]) {
        const { h } = run(url);
        assert(h.document.getElementById('tm-webdiag-toggle'), url);
        assert.equal(h.document.querySelectorAll('#tm-webdiag-toggle').length, 1, url);
    }
});

test('reports cannot be sent before an explicit click', () => {
    const { h, calls } = run('https://www.perplexity.ai/hub/blog/perplexity-decider');
    assert.equal(calls.length, 0);
    h.runAllTimeouts();
    assert.equal(calls.length, 0);
    assert.equal(h.document.querySelectorAll('#tm-webdiag-toggle').length, 1);
});

test('diagnostics panel is reliably hidden by inline !important and closes from its top bar', async () => {
    const { h, calls } = run('https://www.techspot.com/news/114558-nvidia-deliberately-kept-gpu-prices-high-through-circular.html');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    const panel = h.document.getElementById('tm-webdiag-panel');
    const close = h.document.getElementById('tm-webdiag-close');
    assert(toggle && panel && close);
    assert.equal(panel.hidden, true);
    assert.equal(panel.style.getPropertyValue('display'), 'none');
    assert.equal(panel.style.getPropertyPriority('display'), 'important');
    assert.equal(panel.getAttribute('aria-hidden'), 'true');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(panel.children[0].id, 'tm-webdiag-panel-header');
    assert.equal(panel.children[0].children[1], close);

    toggle.click();
    await Promise.resolve();
    assert.equal(panel.hidden, false);
    assert.equal(panel.style.getPropertyValue('display'), 'flex');
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');

    close.click();
    assert.equal(panel.hidden, true);
    assert.equal(panel.style.getPropertyValue('display'), 'none');
    assert.equal(panel.getAttribute('aria-hidden'), 'true');
    h.runAllTimeouts();
    h.runAllIntervals();
    assert.equal(panel.hidden, true);
    assert.equal(panel.style.getPropertyValue('display'), 'none');
    assert.equal(calls.filter(x => x.url.endsWith('/api/report')).length, 0);

    toggle.click();
    assert.equal(panel.hidden, false);
    h.document.getElementById('tm-webdiag-submit').click();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(panel.hidden, true);
});

test('one-click refresh explicitly arms a single sanitized automatic report', async () => {
    const url = 'https://www.techspot.com/news/114558-nvidia-deliberately-kept-gpu-prices-high-through-circular.html';
    const { h, values, calls } = run(url);
    const panel = h.document.getElementById('tm-webdiag-panel');
    const body = h.document.getElementById('tm-webdiag-body');
    const footer = h.document.getElementById('tm-webdiag-footer');
    const pairing = h.document.getElementById('tm-webdiag-pairing');
    assert(body && footer && pairing);
    assert.equal(panel.children[1], body);
    assert.equal(panel.children[2], footer);
    assert.equal(footer.children[1].getAttribute('role'), 'status');
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(pairing.hidden, true, 'Already paired devices must not show pairing code controls.');
    const next = h.document.getElementById('tm-webdiag-next');
    assert.equal(next.textContent, '重新整理並自動回報');
    next.click();
    await Promise.resolve();
    assert.equal(h.location.reloadCallCount, 1, 'Click immediately reloads the page.');
    assert.equal(values.get('tm-webdiag-auto-once:' + url).mode, 'once');
    assert.equal(calls.filter(x => x.url.endsWith('/api/report')).length, 0,
        'Report is sent only after the next page loads.');
});

test('armed reload records a settled page and automatically sends only once', async () => {
    const url = 'https://visualbasic.world/';
    const key = 'tm-webdiag-auto-once:' + url;
    const seed = new Map([[key, { mode: 'once', armedAt: Date.now() - 500 }]]);
    const { h, calls, values, clock } = run(url, () => {}, seed);
    assert.equal(values.get(key), null, 'One-shot authorization is consumed at page start.');
    assert.equal(calls.filter(c => c.url.endsWith('/api/report')).length, 0);
    h.dispatchWindowEvent('load');
    clock.now += 9500;
    h.runAllIntervals();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    const reports = calls.filter(c => c.url.endsWith('/api/report'));
    assert.equal(reports.length, 1);
    assert.equal(reports[0].data.report.mode, 'structure');
    assert.equal(reports[0].data.report.autoSubmission.reason, 'page-stable');
    assert.equal(reports[0].data.report.autoSubmission.triggeredBy, 'explicit-reload-click');
    assert.equal(h.document.getElementById('tm-webdiag-toggle').textContent, '已送出');
    assert.match(h.document.getElementById('tm-webdiag-footer').querySelector('[data-status]').textContent,
        /已送出重新整理後的報告/);
    clock.now += 10000;
    h.runAllIntervals();
    h.runAllTimeouts();
    assert.equal(calls.filter(c => c.url.endsWith('/api/report')).length, 1);
    const repeat = run(url, () => {}, values);
    repeat.h.runAllTimeouts();
    assert.equal(repeat.calls.filter(c => c.url.endsWith('/api/report')).length, 0,
        'Subsequent reloads cannot auto-submit without another explicit click.');
});

test('unarmed diagnostic pages never auto-upload after timers and load', () => {
    const { h, calls } = run('https://visualbasic.world/');
    h.dispatchWindowEvent('load');
    h.runAllTimeouts();
    h.runAllIntervals();
    assert.equal(calls.filter(c => c.url.endsWith('/api/report')).length, 0);
});

test('a report is sent only to the paired Cloudflare endpoint, without URL search strings', async () => {
    const { h, calls } = run('https://www.perplexity.ai/hub/blog/perplexity-decider?session=SUPERSECRET');
    const panel = h.document.getElementById('tm-webdiag-panel');
    assert(panel);
    h.document.getElementById('tm-webdiag-toggle').click();
    assert.equal(panel.hidden, false);
    await Promise.resolve();
    const submit = h.document.getElementById('tm-webdiag-submit');
    assert(submit);
    submit.click();
    await Promise.resolve();
    await Promise.resolve();
    const item = calls.find(c => c.url.endsWith('/api/report'));
    assert(item);
    assert.equal(item.url, 'https://tm-web-diagnostics.christorng.workers.dev/api/report');
    assert.equal(item.data.report.url, 'https://www.perplexity.ai/hub/blog/perplexity-decider');
    assert.equal(item.data.report.mode, 'public-text');
    assert.equal(item.data.report.snapshots[0].html.lang, null);
    assert.equal(item.data.report.domTruncated, false);
    assert(!JSON.stringify(item.data.report).includes('SUPERSECRET'));
    assert(!JSON.stringify(item.data.report).includes(item.data.secret));
});

test('starting recording wraps the console only after user activation', () => {
    const { h } = run('https://example.org/');
    const panel = h.document.getElementById('tm-webdiag-panel');
    const monitor = h.document.getElementById('tm-webdiag-body').children.find(x => x.tagName === 'BUTTON' && x.textContent === '開始記錄 Console');
    assert(monitor);
    assert.equal(monitor.textContent, '開始記錄 Console');
    monitor.click();
    assert.equal(monitor.textContent, '已開始記錄');
    assert(h.document.getElementById('tm-webdiag-toggle'));
});

test('report panel can be recovered if a site removes the control', () => {
    const { h } = run('https://www.perplexity.ai/en-GB/hub/blog/teammates-are-agents-for-complex-ongoing-work');
    const host = h.document.getElementById('tm-webdiag-host');
    host.remove();
    assert.equal(h.document.getElementById('tm-webdiag-host'), null);
    h.runAllIntervals();
    assert(h.document.getElementById('tm-webdiag-toggle'));
    const recoveredPanel = h.document.getElementById('tm-webdiag-panel');
    assert.equal(recoveredPanel.hidden, true);
    assert.equal(recoveredPanel.style.getPropertyValue('display'), 'none');
});

test('mobile report panel and success toast are fixed to viewport and never duplicate', async () => {
    const { h } = run('https://christorng.idv.tw/notes/editor/');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    const host = h.document.getElementById('tm-webdiag-host');
    const panel = h.document.getElementById('tm-webdiag-panel');
    const toast = h.document.getElementById('tm-webdiag-result');
    const css = host.children.find(child => child.tagName === 'STYLE').textContent;
    assert.ok(css.includes('#tm-webdiag-panel{position:fixed!important'));
    assert.ok(css.includes('#tm-webdiag-result{display:none!important;position:fixed!important'));
    assert.ok(css.includes('max-width:calc(100vw - 16px)'));
    toggle.click();
    await Promise.resolve();
    await Promise.resolve();
    const submit = h.document.getElementById('tm-webdiag-submit');
    submit.click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(panel.hidden, true);
    assert.equal(toast.dataset.visible, 'false', 'Do not display a second status outside the open panel');
    assert.match(h.document.getElementById('tm-webdiag-footer').querySelector('[data-status]').textContent, /已送出報告/);
    assert.equal(toggle.textContent, '已送出');
    h.runAllTimeouts();
    assert.equal(toggle.textContent, '回報');
    assert.match(h.document.getElementById('tm-webdiag-footer').querySelector('[data-status]').textContent, /已送出報告/);
    assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('archive.is report UI retains its initial shrink-to-fit compensation and layout viewport dock during zoom', () => {
    const { h } = run('https://archive.is/R5XUn', h => {
        h.window.visualViewport.scale = 0.4;
        h.window.visualViewport.width = 900;
        h.window.visualViewport.height = 1500;
        h.document.documentElement.clientWidth = 900;
        h.window.innerWidth = 900;
        h.window.innerHeight = 1500;
    });
    const host = h.document.getElementById('tm-webdiag-host');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    const panel = h.document.getElementById('tm-webdiag-panel');
    const result = h.document.getElementById('tm-webdiag-result');
    assert.equal(host.style.getPropertyValue('bottom'), (h.window.innerHeight - 1500 + 25) + 'px');
    assert.equal(toggle.style.getPropertyValue('transform'), 'scale(2.5)');
    assert.equal(panel.style.getPropertyValue('transform'), 'scale(2.5)');
    assert.equal(panel.style.getPropertyValue('width'), '344px');
    assert.equal(panel.style.getPropertyValue('height'), 'auto');
    assert.equal(panel.style.getPropertyValue('max-height'), '420px');
    assert.notEqual(result.dataset.visible, 'true');
    assert.equal(h.document.querySelector('meta[name="viewport"]'), null);
    h.document.dispatchEvent({ type: 'touchstart', touches: [{}, {}] });
    h.window.visualViewport.scale = 1;
    h.window.visualViewport.width = 360;
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.style.getPropertyValue('display'), 'block');
    assert.equal(host.style.getPropertyValue('position'), 'fixed');
    const anchoredBottom = host.style.getPropertyValue('bottom');
    const anchoredLeft = host.style.getPropertyValue('left');
    assert.equal(anchoredBottom, '25px');
    assert.equal(toggle.style.getPropertyValue('transform'), 'scale(2.5)');
    h.window.visualViewport.offsetLeft = 120;
    h.dispatchVisualViewportEvent('scroll');
    assert.equal(host.style.getPropertyValue('bottom'), anchoredBottom);
    assert.equal(host.style.getPropertyValue('left'), anchoredLeft);
    h.window.visualViewport.scale = 0.4;
    h.window.visualViewport.width = 900;
    h.window.visualViewport.offsetLeft = 0;
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.style.getPropertyValue('display'), 'block');
    assert.equal(toggle.style.getPropertyValue('transform'), 'scale(2.5)');
});

test('narrow visual viewport keeps the report panel inside all four edges', () => {
    const { h } = run('https://grapheneos.social/@GrapheneOS/117645038299496084', h => {
        Object.assign(h.window.visualViewport, { width: 288, height: 439, scale: 1, offsetTop: 40, offsetLeft: 12 });
    });
    const panel = h.document.getElementById('tm-webdiag-panel');
    const host = h.document.getElementById('tm-webdiag-host');
    h.document.getElementById('tm-webdiag-toggle').click();
    assert.equal(panel.style.getPropertyValue('top'), 'auto');
    assert.equal(panel.style.getPropertyValue('left'), '20px');
    assert.equal(panel.style.getPropertyValue('width'), '272px');
    assert.equal(panel.style.getPropertyValue('height'), 'auto');
    assert.equal(panel.style.getPropertyValue('max-height'), '419px');
    assert.equal(host.dataset.open, 'true');
    h.document.getElementById('tm-webdiag-close').click();
    assert.equal(host.dataset.open, 'false');
});


test('explicit report requests a child frame and includes its private GM response', async () => {
    const shared = new Map();
    const parentWindow = { postMessage() {} };
    const child = run('https://embed.example.org/artifact?token=private', h => {
        h.window.top = parentWindow;
        h.window.parent = parentWindow;
    }, shared);
    assert.equal(child.h.document.getElementById('tm-webdiag-toggle'), null);
    assert.equal(child.calls.length, 0);
    const parent = run('https://example.org/story', h => {
        const frame = h.document.createElement('iframe');
        frame.setAttribute('src', 'https://embed.example.org/artifact?token=private');
        frame.setAttribute('sandbox', 'allow-scripts');
        frame.contentWindow = { postMessage(data) {
            child.h.window.dispatchEvent({ type: 'message', source: parentWindow,
                origin: 'https://example.org', data });
        }};
        h.appendToBody(frame);
    }, shared);
    assert.equal([...shared.keys()].some(k => k.startsWith('tm-webdiag-frame-once:')), false);
    const toggle = parent.h.document.getElementById('tm-webdiag-toggle');
    toggle.click();
    await Promise.resolve();
    parent.h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 8; i++) await Promise.resolve();
    const report = parent.calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.embeddedFrames.total, 1);
    const frame = report.embeddedFrames.frames[0];
    assert.equal(frame.status, 'captured');
    assert.equal(frame.url, 'https://embed.example.org/artifact');
    assert.equal(frame.sandbox, 'allow-scripts');
    assert.match(frame.dom.domHtml, /content is sanitized/);
    assert.equal(frame.inventory.inlineScripts, 0);
    assert.equal(child.calls.length, 0);
    assert.equal([...shared.keys()].some(k => k.startsWith('tm-webdiag-frame-once:')), false);
});

test('explicit reports count readable srcdoc translation segments without sending content or child requests', async () => {
    const source = 'English sentence should not appear verbatim outside the frame.';
    const texts = ['這裡是已經翻譯的中文段落', source, source, source, source];
    let accesses = 0;
    const parent = run('https://example.org/story', h => {
        const frame = h.document.createElement('iframe');
        frame.setAttribute('srcdoc', '<p>raw-secret-srcdoc-not-sent</p>');
        frame.setAttribute('sandbox', 'allow-same-origin');
        const element = { closest: () => null };
        const doc = {
            URL: 'about:srcdoc', body: {},
            documentElement: { getAttribute: name => name === 'lang' ? 'zh-TW' : null },
            querySelector: () => null,
            createTreeWalker() {
                accesses++;
                const nodes = texts.map(nodeValue => ({ nodeValue, parentElement: element }));
                nodes.push({nodeValue:'secret editable data',parentElement:{closest:()=>({})}});
                return {nextNode:()=>nodes.shift() || null};
            }
        };
        Object.defineProperty(frame,'contentDocument',{get:()=>doc});
        frame.contentWindow = { postMessage() { throw new Error('srcdoc must not require a child script'); } };
        h.appendToBody(frame);
        const blocked = h.document.createElement('iframe');
        blocked.setAttribute('srcdoc','<p>secret-inaccessible</p>');
        Object.defineProperty(blocked,'contentDocument',{get(){throw new Error('denied');}});
        h.appendToBody(blocked);
    });
    assert.equal(accesses,0);
    assert.equal(parent.calls.length,0);
    parent.h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    parent.h.document.getElementById('tm-webdiag-submit').click();
    for(let i=0;i<10;i++)await Promise.resolve();
    const report=parent.calls.find(c=>c.url.endsWith('/api/report')).data.report;
    assert.equal(accesses,1);
    assert.equal(report.embeddedFrames.total,2);
    const [frame,blocked]=report.embeddedFrames.frames;
    assert.equal(frame.source,'srcdoc');
    assert.equal(frame.status,'captured-translation-summary');
    assert.equal(frame.translation.lang,'zh-TW');
    assert.equal(frame.translation.substantialTextNodes,5);
    assert(frame.translation.segments[0].han>=4);
    assert(frame.translation.segments[4].latin>=12);
    assert.equal(blocked.status,'srcdoc-unavailable');
    const payload=JSON.stringify(report.embeddedFrames);
    assert(!payload.includes(source));
    assert(!payload.includes('raw-secret-srcdoc'));
    assert(!payload.includes('secret editable data'));
    assert(!payload.includes('secret-inaccessible'));
    assert.equal([...parent.values.keys()].some(k=>k.startsWith('tm-webdiag-frame-once:')),false);
});

test('same-origin interactive iframe keeps bounded translation counts without a child response', async () => {
    const prose = 'Original English sentence must not be copied by the direct frame fallback.';
    let readable = 0, crossOriginReads = 0, passwordReads = 0;
    const parent = run('https://example.org/story', h => {
        function add(src, url, password = false) {
            const frame = h.document.createElement('iframe');
            frame.setAttribute('src', src);
            Object.defineProperty(frame, 'contentDocument', {get() {
                if (url.startsWith('https://elsewhere.example')) crossOriginReads++;
                return {
                    URL: url, body: {},
                    documentElement: {getAttribute: () => 'zh-TW'},
                    querySelector: () => password ? {} : null,
                    createTreeWalker() {
                        if (password) passwordReads++;
                        else readable++;
                        const nodes = ['第一段已經翻譯成中文', prose, prose, prose, prose].map(nodeValue => ({nodeValue,parentElement:{closest:()=>null}}));
                        return {nextNode: () => nodes.shift() || null};
                    }
                };
            }});
            frame.contentWindow = {postMessage() { /* child does not respond */ }};
            h.appendToBody(frame);
        }
        add('/interactive-frame.html?notebook=private', 'https://example.org/interactive-frame.html?notebook=private');
        add('https://elsewhere.example/frame', 'https://elsewhere.example/frame');
        add('/password-frame', 'https://example.org/password-frame', true);
    });
    assert.equal(readable, 0);
    parent.h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    parent.h.document.getElementById('tm-webdiag-submit').click();
    for(let i=0;i<35;i++){parent.h.runAllTimeouts();await Promise.resolve();}
    const report=parent.calls.find(c=>c.url.endsWith('/api/report')).data.report;
    const [same,cross,password] = report.embeddedFrames.frames;
    assert.equal(readable,1);
    assert.equal(crossOriginReads,0);
    assert.equal(passwordReads,0);
    assert.equal(same.status,'captured-translation-summary');
    assert.equal(same.childStatus,'no-response');
    assert.equal(same.url,'https://example.org/interactive-frame.html');
    assert(same.translation.segments[0].han>=4);
    assert(same.translation.segments[4].latin>=12);
    assert.equal(cross.status,'no-response');
    assert.equal(cross.translation,undefined);
    assert.equal(password.status,'password-form-excluded');
    assert(!JSON.stringify(report.embeddedFrames).includes(prose));
    assert(!JSON.stringify(report.embeddedFrames).includes('notebook=private'));
    assert.equal([...parent.values.keys()].some(k=>k.startsWith('tm-webdiag-frame-once:')),false);
});

test('unapproved and wrong-origin frame requests cannot extract content', () => {
    const shared = new Map();
    const parentWindow = {};
    const child = run('https://embed.example.org/artifact', h => {
        h.window.top = parentWindow;
        h.window.parent = parentWindow;
    }, shared);
    const id = 'unapproved-12345', key = 'tm-webdiag-frame-once:' + id;
    const event = { type: 'message', source: parentWindow,
        origin: 'https://evil.example', data: { channel: 'tm-webdiag-frame-v1', id } };
    child.h.window.dispatchEvent(event);
    assert.equal(shared.has(key), false);
    shared.set(key, { state: 'request', parentOrigin: 'https://example.org',
        frameUrl: 'https://embed.example.org/artifact', includeText: true,
        expires: Date.now() + 5000 });
    child.h.window.dispatchEvent(event);
    assert.equal(shared.get(key).state, 'request');
    assert.equal(child.calls.length, 0);
});

test('manual pinch keeps the button on its layout dock but the open panel fits the visual viewport', () => {
    const { h, calls } = run('https://micjm.com/');
    const host = h.document.getElementById('tm-webdiag-host');
    const panel = h.document.getElementById('tm-webdiag-panel');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    toggle.click();
    assert.equal(panel.hidden, false);
    h.document.dispatchEvent({ type: 'touchstart', touches: [{}, {}] });
    h.window.visualViewport.scale = 2;
    h.window.visualViewport.width = 640;
    h.window.visualViewport.height = 360;
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.style.getPropertyValue('display'), 'block');
    assert.equal(host.dataset.pinched, 'true');
    for (const [scrollY, offsetLeft, offsetTop] of [[0, 0, 0], [0, 100, 200], [700, 100, 150], [1400, 0, 0]]) {
        h.window.scrollY = scrollY;
        Object.assign(h.window.visualViewport, { offsetLeft, offsetTop, pageTop: scrollY + offsetTop });
        h.dispatchVisualViewportEvent('scroll');
        h.dispatchWindowEvent('scroll');
        assert.equal(host.style.getPropertyValue('position'), 'fixed');
        assert.equal(host.style.getPropertyValue('left'), '8px');
        assert.equal(host.style.getPropertyValue('bottom'), '10px');
        assert.equal(panel.style.getPropertyValue('position'), 'fixed');
        assert.equal(panel.style.getPropertyValue('top'), 'auto');
        assert.equal(panel.style.getPropertyValue('left'), (offsetLeft + 4) + 'px');
        assert.equal(panel.style.getPropertyValue('bottom'), (360 - offsetTop + 5) + 'px');
        assert.equal(panel.style.getPropertyValue('transform'), 'scale(0.5)');
        assert.equal(toggle.style.getPropertyValue('transform'), 'none');
    }
    h.window.visualViewport.scale = 1;
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.style.getPropertyValue('display'), 'block');
    assert.equal(host.dataset.pinched, 'false');
    assert.equal(host.style.getPropertyValue('position'), 'fixed');
    assert.equal(panel.style.getPropertyValue('position'), 'fixed');
    assert.equal(panel.hidden, false);
    assert.equal(calls.filter(c => c.url.endsWith('/api/report')).length, 0);
});

test('initial provisional shrink-to-fit layout is not mistaken for manual pinch after responsive layout arrives', () => {
    const { h } = run('https://example.org/', h => {
        h.document.documentElement.clientWidth = 980;
        Object.assign(h.window.visualViewport, { width: 980, height: 1600, scale: 0.36 });
    });
    const host = h.document.getElementById('tm-webdiag-host');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    assert.match(toggle.style.getPropertyValue('transform'), /^scale/);
    h.document.documentElement.clientWidth = 360;
    h.window.innerWidth = 360;
    Object.assign(h.window.visualViewport, { width: 360, height: 640, scale: 1 });
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.dataset.pinched, 'false');
    assert.equal(host.style.getPropertyValue('position'), 'fixed');
    assert.equal(toggle.style.getPropertyValue('transform'), 'none');
    assert.equal(host.style.getPropertyValue('bottom'), '10px');
});

test('toolbar resize does not override native fixed bottom during or after scrolling', () => {
    const { h } = run('https://example.org/');
    const host = h.document.getElementById('tm-webdiag-host');
    for (const height of [720, 700, 680, 640, 670, 720]) {
        h.window.visualViewport.height = height;
        h.dispatchVisualViewportEvent('resize');
        h.dispatchWindowEvent('scroll');
        assert.equal(host.style.getPropertyValue('position'), 'fixed');
        assert.equal(host.style.getPropertyValue('bottom'), '10px');
    }
});


test('public diagnostic captures readable CSSOM and reports blocked CSS without query tokens', async () => {
    const { h, calls } = run('https://example.org/story?secret=PRIVATE', h => {
        h.document.styleSheets = [
            { href: 'https://example.org/theme.css?secret=PRIVATE',
                cssRules: [{ cssText: '#page { background-image: url("https://example.org/page.png?secret=PRIVATE"); }' }] },
            { href: 'https://other.example/style.css', get cssRules() { throw new Error('SecurityError'); } }
        ];
    });
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    toggle.click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.match(report.stylesheets.sheets[0].rules, /https:\/\/example\.org\/page\.png/);
    assert.equal(report.stylesheets.sheets[1].status, 'cssom-inaccessible');
    assert.ok(!JSON.stringify(report).includes('PRIVATE'));
    assert.equal(report.screenshot.status, 'renderer-unavailable');
});

function mockPreviewCanvas(h, calls) {
    const original = h.document.createElement.bind(h.document);
    h.document.createElement = tag => {
        if (tag !== 'canvas') return original(tag);
        calls.push('canvas');
        const ctx = {
            scale() {}, fillRect() {}, strokeRect() {}, save() {}, beginPath() {},
            rect() {}, clip() {}, restore() {}, measureText(text) { return {width: text.length * 7}; },
            fillText(text) { calls.push(text); }
        };
        return { getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,YWJj' };
    };
}

test('explicit public report renders bounded detached canvas, never html2canvas', async () => {
    const draws = [];
    const { h, calls } = run('https://example.org/', h => {
        mockPreviewCanvas(h, draws);
        h.context.html2canvas = () => { throw Error('legacy renderer must not run'); };
    });
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 30; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.screenshot.status, 'captured');
    assert.equal(report.screenshot.kind, 'bounded-layout-preview-not-native-screenshot');
    assert.match(report.screenshot.dataUrl, /^data:image\/jpeg;base64,/);
    assert.ok(Math.max(report.screenshot.width, report.screenshot.height) <= 1200);
    assert.equal(draws.filter(x => x === 'canvas').length, 1);
    assert.doesNotMatch(script, /^\/\/ @require.*html2canvas/m);
});

test('structure-only report does not collect CSS rules or reconstruct the viewport', async () => {
    let renders = 0;
    const { h, calls } = run('https://example.org/', h => {
        h.context.html2canvas = () => { renders++; throw new Error('unexpected render'); };
    });
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    toggle.click();
    const label = h.document.getElementById('tm-webdiag-body').children.find(x => x.tagName === 'LABEL');
    label.children[0].checked = false;
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.mode, 'structure');
    assert.equal(report.stylesheets, undefined);
    assert.equal(report.screenshot.status, 'not-opted-in');
    assert.equal(renders, 0);
});


test('large documents use the same bounded preview without whole-page reconstruction', async () => {
    const draws = [];
    const { h, calls } = run('https://example.org/', h => {
        h.document.documentElement.scrollHeight = 56000;
        mockPreviewCanvas(h, draws);
        h.context.html2canvas = () => { throw Error('legacy renderer must not run'); };
    });
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 20; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.screenshot.status, 'captured');
    assert.ok(report.renderedLayout.elements.length <= 180);
    assert.equal(draws.filter(x => x === 'canvas').length, 1);
});

test('report submit is the first footer action and HN overlay is hidden while open', () => {
    const { h } = run('https://example.org/');
    const actions = h.document.getElementById('tm-webdiag-actions');
    assert.equal(actions.children[0].id, 'tm-webdiag-submit');
    assert.equal(actions.children[1].id, 'tm-webdiag-defer');
    assert.equal(actions.children[2].id, 'tm-webdiag-success');
    assert.equal(h.document.getElementById('tm-webdiag-next').parentNode.id, 'tm-webdiag-body');
    const css = h.document.getElementById('tm-webdiag-host').children.find(x => x.tagName === 'STYLE').textContent;
    assert.match(css, /data-open="true".*#tm-hacker-news-comments/);
    assert.match(css, /#tm-webdiag-host button\{[^}]*width:auto!important;max-width:none!important;min-width:0!important/);
    assert.match(css, /#tm-webdiag-actions\{display:grid!important;grid-template-columns:minmax\(0,1\.25fr\) repeat\(2,minmax\(0,1fr\)\)/);
    h.document.getElementById('tm-webdiag-toggle').click();
    assert.equal(h.document.getElementById('tm-webdiag-panel').style.getPropertyValue('bottom'), h.document.getElementById('tm-webdiag-host').style.getPropertyValue('bottom'));
});


test('Trusted Types strict script sinks do not prevent sanitized report submission', async () => {
    let removed = false, templateRemoved = false;
    const scriptNode = {
        localName: 'script', tagName: 'SCRIPT',
        set textContent(value) { throw new TypeError('TrustedScript required'); },
        setAttribute() { throw new TypeError('TrustedScriptURL required'); },
        remove() { removed = true; }
    };
    const templateNode = { localName: 'template', remove() { templateRemoved = true; } };
    const { h, calls } = run('https://remotedesktop.google.com/access/', h => {
        h.document.documentElement.cloneNode = () => ({
            querySelectorAll: () => [scriptNode, templateNode],
            get outerHTML() { return removed && templateRemoved
                ? '<html><body>safe text</body></html>' : '<html>SECRET</html>'; }
        });
    });
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 12; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(removed, true);
    assert.equal(templateRemoved, true);
    assert.match(report.domHtml, /safe text/);
    assert(!report.domHtml.includes('SECRET'));
});

test('DOM capture failure still uploads other diagnostics without raw source', async () => {
    const { h, calls } = run('https://remotedesktop.google.com/access/', h => {
        h.document.documentElement.cloneNode = () => { throw new TypeError('TrustedScript required'); };
    });
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 12; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.domStatus, 'capture-error');
    assert.equal(report.domHtml, '');
    assert(Array.isArray(report.snapshots));
    assert(report.renderedLayout);
});


test('local TXT export works without submitting to Cloudflare and excludes transport credentials', async () => {
    let capturedBlob;
    const { h, calls } = run('https://example.org/story?secret=PRIVATE', h => {
        h.context.Blob = class {
            constructor(parts, options) { this.parts = parts; this.type = options.type; }
        };
        h.context.URL = class extends URL {
            static createObjectURL(blob) { capturedBlob = blob; return 'blob:diagnostic-test'; }
            static revokeObjectURL() {}
        };
    });
    h.document.getElementById('tm-webdiag-export').click();
    for (let i = 0; i < 20; i++) await Promise.resolve();
    const link = h.document.getElementById('tm-webdiag-export-link');
    assert.equal(link.hidden, false);
    assert.match(link.getAttribute('download'), /^TM-Diagnostic-example\.org-\d{14}\.txt$/);
    assert.equal(link.getAttribute('href'), 'blob:diagnostic-test');
    assert.equal(capturedBlob.type, 'text/plain;charset=utf-8');
    const report = JSON.parse(capturedBlob.parts.join(''));
    assert.equal(report.url, 'https://example.org/story');
    assert.equal(report.mode, 'public-text');
    assert(report.domHtml);
    assert.equal(report.secret, undefined);
    assert.equal(report.deviceId, undefined);
    assert(!capturedBlob.parts.join('').includes('PRIVATE'));
    assert.equal(calls.length, 0);
});


test('report includes bounded anonymous long-task timing and the actual script version', async () => {
    let observer;
    const { h, calls } = run('https://news.ycombinator.com/item?id=50797973', h => {
        h.context.PerformanceObserver = class {
            static supportedEntryTypes = ['longtask'];
            constructor(callback) { this.callback = callback; observer = this; }
            observe() {}
            takeRecords() { return []; }
        };
    });
    observer.callback({ getEntries: () => Array.from({ length: 40 }, (_, i) =>
        ({ startTime: i * 100, duration: 51, name: 'private', attribution: [{ containerSrc: 'private' }] })) });
    assert.equal(calls.length, 0);
    h.document.getElementById('tm-webdiag-toggle').click();
    h.document.getElementById('tm-webdiag-submit').click();
    await Promise.resolve();
    await Promise.resolve();
    const report = calls.find(x => x.url.endsWith('/api/report')).data.report;
    assert.equal(report.diagnosticVersion, script.match(/^\/\/ @version\s+(\S+)/m)[1]);
    assert.equal(report.longTaskSupported, true);
    assert.equal(report.longTasks.length, 32);
    assert.equal(report.longTasks[0].startMs, 800);
    assert.equal(report.longTasks[0].durationMs, 51);
    assert.deepEqual(Object.keys(report.longTasks[0]).sort(), ['durationMs', 'startMs']);
});


test('Tampermonkey menu can reopen the report panel without the floating button or uploading', async () => {
    let action;
    const { h, calls } = run('https://news.ycombinator.com/item?id=50805617', h => {
        h.context.GM_registerMenuCommand = (label, callback) => { action = callback; };
    });
    assert.equal(typeof action, 'function');
    h.document.getElementById('tm-webdiag-host').remove();
    action();
    assert.equal(h.document.getElementById('tm-webdiag-panel').hidden, false);
    assert.equal(calls.filter(x => x.url.endsWith('/api/report')).length, 0);
});

test('trusted success is a one-tap metadata receipt, separate from diagnostics and tied to the exact public HN thread', async () => {
    const first = run('https://news.ycombinator.com/item?id=50797973&tracking=private#comment');
    first.h.document.getElementById('tm-webdiag-toggle').click();
    first.h.document.getElementById('tm-webdiag-submit').click();
    await Promise.resolve();
    await Promise.resolve();
    const { h, calls } = run('https://news.ycombinator.com/item?id=50797973&secret=redact#secret',
        view => { view.document.documentElement.cloneNode = () => assert.fail('Success must not capture DOM'); },
        first.values);
    h.document.getElementById('tm-webdiag-toggle').click();
    const button = h.document.getElementById('tm-webdiag-success');
    assert.equal(button.textContent, '回報成功');
    button.dispatchEvent({ type: 'click', isTrusted: false });
    assert.equal(calls.filter(x => x.url.endsWith('/api/success')).length, 0);
    button.dispatchEvent({ type: 'click', isTrusted: true });
    button.dispatchEvent({ type: 'click', isTrusted: true });
    const posts = calls.filter(x => x.url.endsWith('/api/success'));
    assert.equal(posts.length, 1);
    assert.equal(posts[0].data.page, 'https://news.ycombinator.com/item');
    assert.equal(posts[0].data.publicThreadId, '50797973');
    assert.equal(posts[0].data.relatedReportId, '20261117-ABCDE2345678');
    assert.equal(Object.hasOwn(posts[0].data, 'report'), false);
    assert.doesNotMatch(JSON.stringify(posts[0].data), /redact|tracking|comment|domHtml/);
    assert.equal(calls.filter(x => x.url.endsWith('/api/report')).length, 0);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(h.document.getElementById('tm-webdiag-panel').hidden, true);
});

test('a different HN thread or generic query page cannot inherit the same receipt', () => {
    const values = new Map([['tm-webdiag-recent-issue-receipts', [
        { key: 'https://news.ycombinator.com/item?id=50797973', at: Date.now(), id: '20261117-ABCDE2345678' },
        { key: 'https://example.org/account', at: Date.now(), id: '20261117-ZBCDE2345678' }
    ]]]);
    for (const url of ['https://news.ycombinator.com/item?id=50805617', 'https://example.org/account?id=secret']) {
        const { h, calls } = run(url, () => {}, values);
        h.document.getElementById('tm-webdiag-toggle').click();
        h.document.getElementById('tm-webdiag-success').dispatchEvent({ type: 'click', isTrusted: true });
        const post = calls.find(x => x.url.endsWith('/api/success'));
        assert(post);
        assert.equal(post.data.relatedReportId ?? null, null);
        assert.equal(new URL(post.data.page).search, '');
        assert(!JSON.stringify(post.data).includes('id=secret'));
    }
});

test('success collector authenticates and stores only allowlisted metadata for one day', async () => {
    const worker = fs.readFileSync(path.join(__dirname, '../cloudflare/web-diagnostics-worker.js'), 'utf8');
    const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(worker).toString('base64'));
    const secret = 'ab'.repeat(32);
    const deviceId = 'paired-test-device';
    const saved = [];
    const reports = {
        get: async key => key === 'device:' + deviceId ? require('node:crypto').createHash('sha256').update(secret).digest('hex') : null,
        put: async (...args) => saved.push(args),
    };
    const base = { deviceId, secret, page: 'https://news.ycombinator.com/item?private=gone#gone',
        publicThreadId: '50797973', relatedReportId: '20261117-ABCDE2345678', scriptVersion: script.match(/^\/\/ @version\s+(\S+)/m)[1],
        document: 'should not be stored', screenshot: 'should not be stored' };
    const submit = data => handler.fetch(new Request('https://worker.example/api/success', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data)
    }), { REPORTS: reports });
    assert.equal((await submit({ ...base, secret: 'ff'.repeat(32) })).status, 403);
    assert.equal(saved.length, 0);
    assert.equal((await submit({ ...base, page: 'https://user:pass@example.org/' })).status, 400);
    const res = await submit(base);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).outcome, 'verified');
    const [key, serialized, options] = saved[0];
    assert.match(key, /^report:/);
    assert.equal(options.expirationTtl, 86400);
    assert.equal(options.metadata.outcome, 'verified');
    const item = JSON.parse(serialized);
    assert.deepEqual(item.report, { outcome: 'verified', url: 'https://news.ycombinator.com/item',
        publicThreadId: '50797973', relatedReportId: '20261117-ABCDE2345678', scriptVersion: script.match(/^\/\/ @version\s+(\S+)/m)[1] });
    assert.doesNotMatch(serialized, /private=|gone|should not be stored|abababab/);
    await submit({ ...base, page: 'https://example.org/item?id=123' });
    assert.equal(JSON.parse(saved[1][1]).report.publicThreadId, null);
    const read = await handler.fetch(new Request('https://worker.example/api/success'), { REPORTS: reports });
    assert.equal(read.status, 404);
});

test('defer sends one full diagnostic, not a success receipt, and retains the prior public thread link', async () => {
    const values = new Map([['tm-webdiag-recent-issue-receipts', [
        { key: 'https://news.ycombinator.com/item?id=50805617', at: Date.now(), id: '20261117-ZBCDE2345678' }
    ]]]);
    const { h, calls } = run('https://news.ycombinator.com/item?id=50805617&tracking=private#comment', () => {}, values);
    h.document.getElementById('tm-webdiag-toggle').click();
    const button = h.document.getElementById('tm-webdiag-defer');
    button.dispatchEvent({ type: 'click', isTrusted: false });
    assert(!calls.some(x => x.url.endsWith('/api/report')));
    button.dispatchEvent({ type: 'click', isTrusted: true });
    button.dispatchEvent({ type: 'click', isTrusted: true });
    for (let i = 0; i < 6; ++i) await Promise.resolve();
    assert.equal(h.document.getElementById('tm-webdiag-panel').hidden, true);
    assert.equal(calls.filter(x => x.url.endsWith('/api/success')).length, 0);
    const posts = calls.filter(x => x.url.endsWith('/api/report'));
    assert.equal(posts.length, 1);
    const { report } = posts[0].data;
    assert.equal(report.outcome, 'deferred');
    assert.equal(report.publicThreadId, '50805617');
    assert.equal(report.relatedReportId, '20261117-ZBCDE2345678');
    assert.equal(report.url, 'https://news.ycombinator.com/item');
    assert.match(report.domHtml, /content is sanitized/);
    assert.ok(Array.isArray(report.snapshots));
    assert.ok(report.screenshot);
    assert.doesNotMatch(JSON.stringify(report), /tracking=|#comment/);
});

test('paired worker keeps full deferred diagnostics, sets private index metadata and rejects fake success in the issue endpoint', async () => {
    const worker = fs.readFileSync(path.join(__dirname, '../cloudflare/web-diagnostics-worker.js'), 'utf8');
    const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(worker).toString('base64'));
    const secret = 'da'.repeat(32);
    const deviceId = 'paired-test-device';
    const stored = [];
    const reports = {
        get: async key => key === 'device:' + deviceId ? require('node:crypto').createHash('sha256').update(secret).digest('hex') : null,
        put: async (...args) => stored.push(args),
    };
    const report = { url: 'https://news.ycombinator.com/item?secret=redact#gone',
        outcome: 'deferred', publicThreadId: '50805617', relatedReportId: '20261117-ZBCDE2345678',
        domHtml: '<article>Fixture</article>', snapshots: [{ text: 'fixture' }], mode: 'structure' };
    const post = (payload, key = secret) => handler.fetch(new Request('https://worker.example/api/report', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ deviceId, secret: key, report: payload }),
    }), { REPORTS: reports });
    assert.equal((await post(report, 'c9'.repeat(32))).status, 403);
    assert.equal(stored.length, 0);
    assert.equal((await (await post(report)).json()).outcome, 'deferred');
    assert.equal(stored[0][2].expirationTtl, 86400);
    assert.equal(stored[0][2].metadata.outcome, 'deferred');
    assert.equal(stored[0][2].metadata.publicThreadId, '50805617');
    assert.equal(stored[0][2].metadata.relatedReportId, '20261117-ZBCDE2345678');
    const storedReport = JSON.parse(stored[0][1]).report;
    assert.equal(storedReport.domHtml, report.domHtml);
    assert.deepEqual(storedReport.snapshots, report.snapshots);
    assert.equal(storedReport.url, 'https://news.ycombinator.com/item');
    assert.equal((await (await post({ ...report, outcome: 'verified' })).json()).outcome, 'issue');
    assert.equal(stored[1][2].metadata.outcome, 'issue');
});


test('inventory parser extracts only metadata from full Tampermonkey JSON export', () => {
    const source = '// ==UserScript==\n// @name Script A\n// @namespace local\n// @version 2.3.4\n// ==/UserScript==\nconst privateCode = "hidden";';
    const start = script.indexOf('    function metadataField');
    const end = script.indexOf('    function scriptInventory');
    const parse = vm.runInNewContext(script.slice(start, end) + '\nparseScriptInventory', {
        atob, TextDecoder, Uint8Array
    });
    const result = parse(JSON.stringify({ scripts: [
        { source: Buffer.from(source).toString('base64'), enabled: false, storage: { token: 'secret' } },
        { source: source.replace('Script A', 'Script B'), enabled: true }
    ], settings: { secret: 'secret' } }));
    assert.equal(result.scripts.length, 2);
    assert.equal(result.scripts[0].name, 'Script A');
    assert.equal(result.scripts[0].version, '2.3.4');
    assert.equal(result.scripts[0].enabled, false);
    assert.equal(result.scripts[1].enabled, true);
    assert(!JSON.stringify(result).includes('secret'));
    assert(!JSON.stringify(result).includes('privateCode'));
    assert.throws(() => parse('{"scripts":[{}]}'));
});

test('full reports include imported inventory timestamp and default screenshot can be disabled', async () => {
    const snapshot = { source: 'tampermonkey-json-export', importedAt: '2026-12-12T00:00:00Z',
        scripts: [{ name: 'Script A', namespace: 'local', version: '2.3.4', enabled: false }] };
    let renders = 0;
    const { h, calls } = run('https://example.org/', h => {
        h.context.GM_info = { scriptHandler: 'Tampermonkey', version: '5.5.1' };
        h.context.html2canvas = () => { renders++; throw new Error('unexpected render'); };
    }, new Map([['tm-webdiag-script-inventory-v1', snapshot]]));
    const screenshot = h.document.getElementById('tm-webdiag-include-screenshot');
    assert.equal(screenshot.checked, true);
    screenshot.checked = false;
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 30; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    assert.equal(report.userscriptInventory.status, 'imported-snapshot-not-live');
    assert.deepEqual(report.userscriptInventory.snapshot, snapshot);
    assert.equal(report.userscriptInventory.managerVersion, '5.5.1');
    assert.equal(report.userscriptInventory.runningDiagnostic.version, script.match(/^\/\/ @version\s+(\S+)/m)[1]);
    assert.equal(report.screenshot.status, 'not-opted-in');
    assert.equal(renders, 0);
});


test('running versions are collected through shared document events and preserve standalone/bundle duplicates', async () => {
    const { inject } = require('./userscript-registry');
    const { h, calls } = run('https://example.org/', h => {
        h.context.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
    });
    const header = '// ==UserScript==\n// @name Example Script\n// @namespace example\n// @version 2026-12-13_1.0.1\n// ==/UserScript==';
    vm.runInNewContext(inject(header), h.context);
    vm.runInNewContext(inject(header, '2026-12-13_1.0.39'), h.context);
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    h.document.getElementById('tm-webdiag-submit').click();
    for (let i = 0; i < 30; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report')).data.report;
    const observed = report.userscriptInventory.running;
    assert.equal(observed.status, 'observed-current-document');
    const examples = observed.scripts.filter(item => item.name === 'Example Script');
    assert.equal(examples.length, 2);
    assert.equal(examples[0].version, '2026-12-13_1.0.1');
    assert.equal(examples[0].bundledIn, null);
    assert.equal(examples[1].bundledIn, '2026-12-13_1.0.39');
    assert(observed.scripts.some(item => item.name === 'Web Diagnostics'));
});


test('recent version registry retains observations across pages, accepts plain semver and expires old entries', () => {
    const start = script.indexOf('    const RECENT_VERSIONS_KEY');
    const end = script.indexOf('    function rememberRunningVersions');
    const merge = vm.runInNewContext(script.slice(start, end) + '\nmergeRecentVersions');
    const a = { name: 'Blog Bookmarks', namespace: 'https://christorng.idv.tw/', version: '0.5.57', bundledIn: null };
    const b = { name: 'eBird Scripts', namespace: '', version: '2026-12-13_1.4.1', bundledIn: null };
    const day = Date.parse('2026-12-13T04:00:00Z');
    const first = merge([], [a], day);
    const second = merge(first, [b, { ...a, url: 'https://private.example/' }], day);
    assert.equal(second.length, 2);
    assert.equal(JSON.stringify(second), JSON.stringify(merge(second, [a, b], day + 3600000)));
    assert(!JSON.stringify(second).includes('private.example'));
    assert.equal(merge(second, [], day + 30 * 86400000).length, 0);
    assert.equal(merge([], Array.from({ length: 250 }, (_, i) => ({ ...a, name: 'Script ' + i })), day).length, 200);
});

test('existing delayed snapshot observes versions without uploading and avoids repeated writes', () => {
    const { inject } = require('./userscript-registry');
    const seed = new Map();
    const { h, calls, values } = run('https://example.org/', h => {
        h.context.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
    }, seed);
    const header = '// ==UserScript==\n// @name Blog Bookmarks\n// @namespace example\n// @version 0.5.57\n// ==/UserScript==';
    vm.runInNewContext(inject(header), h.context);
    h.runAllTimeouts();
    const recent = values.get('tm-webdiag-recent-versions-v1');
    assert(recent.some(item => item.name === 'Blog Bookmarks'));
    assert.equal(calls.filter(c => c.url.endsWith('/api/report')).length, 0);
    const other = run('https://other.example/', h => {
        h.context.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } };
    }, values);
    other.h.runAllTimeouts();
    assert.equal(other.values.get('tm-webdiag-recent-versions-v1'), recent);
    assert.equal(other.calls.filter(c => c.url.endsWith('/api/report')).length, 0);
});

test('desktop wiki automatic viewport refit never freezes the report button at a previous scale', () => {
    const { h } = run('https://conwaylife.com/wiki/Die_hard', h => {
        h.window.innerWidth = h.document.documentElement.clientWidth = 896;
        h.window.innerHeight = 1365;
        Object.assign(h.window.visualViewport, { width: 896.63745, height: 1364.88159, scale: 0.321428567 });
    });
    const host = h.document.getElementById('tm-webdiag-host');
    const toggle = h.document.getElementById('tm-webdiag-toggle');
    const panel = h.document.getElementById('tm-webdiag-panel');
    Object.assign(h.window.visualViewport, { width: 576, height: 878, scale: 0.5 });
    h.dispatchVisualViewportEvent('resize');
    assert.equal(host.dataset.pinched, 'false');
    assert.equal(toggle.style.getPropertyValue('transform'), 'scale(2)');
    assert.equal(host.style.getPropertyValue('bottom'), '507px');
    toggle.click();
    assert.equal(panel.style.getPropertyValue('transform'), 'scale(2)');
    assert.equal(panel.style.getPropertyValue('max-height'), '419px');
    assert.equal(panel.style.getPropertyValue('bottom'), '507px');
    assert.match(host.children.find(child => child.tagName === 'STYLE').textContent,
        /#tm-webdiag-actions\{order:1!important;flex:0 0 auto!important/);
});


test('lightweight recovery report skips expensive capture and does not claim a full snapshot', async () => {
    const { h, calls } = run('https://example.org/');
    h.document.getElementById('tm-webdiag-toggle').click();
    await Promise.resolve();
    let clones = 0, renders = 0;
    h.document.documentElement.cloneNode = () => { clones++; throw Error('must not clone'); };
    h.context.html2canvas = () => { renders++; throw Error('must not render'); };
    h.document.getElementById('tm-webdiag-quick').click();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    const report = calls.find(c => c.url.endsWith('/api/report'))?.data.report;
    assert(report);
    assert.equal(report.lightweight, true);
    assert.equal(report.mode, 'structure');
    assert.equal(report.domHtml, '');
    assert.equal(report.screenshot.status, 'skipped-lightweight');
    assert.equal(report.userscriptInventory.running.status, 'skipped-lightweight');
    assert.equal(clones, 0);
    assert.equal(renders, 0);
});

test('script control panel stages trusted changes, reloads, keeps protected diagnostic and restores bundle modules', () => {
    const { inject } = require('./userscript-registry');
    const key = 'tm-webdiag:execution:v1';
    const url = 'https://example.org/article?q=1#section';
    const bundleId = ['https://github.com/ChrisTorng/TampermonkeyScripts/all-in-one','Shared Floating Menu — All in One',false];
    const moduleId = ['http://tampermonkey.net/','Force Dark Mode',true];
    const legacyId = ['test','Legacy',false];
    const setup = h => { h.context.CustomEvent = class { constructor(type, options) { this.type = type; this.detail = options.detail; } }; };
    const header = ([ns, name]) => '// ==UserScript==\n// @namespace ' + ns + '\n// @name ' + name + '\n// @version 1.0.0\n// ==/UserScript==';
    function register(h, id) {
        vm.runInNewContext(inject(header(id), id[2] ? '2026-12-16_1.0.61' : null), h.context);
    }
    const trusted = (h, id) => h.document.getElementById(id).dispatchEvent({type:'click', isTrusted:true});
    const find = (h,id) => h.document.getElementById('tm-webdiag-script-list').children
        .map(row => row.children[0]).find(input => input.getAttribute('data-script-id') === JSON.stringify(id));
    function open(h) {
        trusted(h,'tm-webdiag-toggle');
        trusted(h,'tm-webdiag-script-toggle');
    }
    const {h} = run(url,setup);
    register(h,bundleId); register(h,moduleId);
    h.document.addEventListener('tm-webdiag:versions:request:v1', event => {
        h.document.dispatchEvent(new h.context.CustomEvent('tm-webdiag:versions:response:v1', {detail:JSON.stringify({
            request:event.detail,name:legacyId[1],namespace:legacyId[0],version:'1.0.0',bundledIn:null
        })}));
    });
    open(h);
    const diag = find(h,['https://github.com/ChrisTorng/TampermonkeyScripts','Web Diagnostics',false]);
    assert(diag.checked && diag.disabled);
    assert(find(h,legacyId).disabled);
    assert(find(h,moduleId).checked);
    // Untrusted page event must not disable scripts or reload.
    h.document.getElementById('tm-webdiag-disable-all').dispatchEvent({type:'click',isTrusted:false});
    assert(find(h,moduleId).checked);
    trusted(h,'tm-webdiag-disable-all');
    assert.equal(find(h,moduleId).checked,false);
    assert.equal(h.sessionStorage.getItem(key),null, 'draft must not affect storage before Apply');
    trusted(h,'tm-webdiag-apply-scripts');
    assert.equal(h.location.reloadCallCount,1);
    const saved = h.sessionStorage.getItem(key);
    assert(JSON.parse(saved).all);
    const next = run(url,setup,null,{navigationType:'reload',sessionStorageSeed:{[key]:saved}}).h;
    register(next,bundleId); // A gated bundle never starts its children.
    open(next);
    assert.equal(find(next,moduleId).checked,false);
    const restore = find(next,moduleId);
    restore.checked = true;
    restore.dispatchEvent({type:'change',isTrusted:true});
    assert(find(next,bundleId).checked, 'enabling a child must enable the containing bundle');
    trusted(next,'tm-webdiag-apply-scripts');
    const state = JSON.parse(next.sessionStorage.getItem(key));
    assert(state.overrides.some(a => a[0] === JSON.stringify(bundleId) && a[1]));
    assert(state.overrides.some(a => a[0] === JSON.stringify(moduleId) && a[1]));
    trusted(next,'tm-webdiag-enable-all');
    trusted(next,'tm-webdiag-apply-scripts');
    assert.equal(next.sessionStorage.getItem(key), null);
});
