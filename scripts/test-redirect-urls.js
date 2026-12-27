const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { describe, test } = require('node:test');

const repoRoot = path.join(__dirname, '..');
const scriptPath = path.join(repoRoot, 'src', 'RedirectUrls.user.js');
const scriptContents = fs.readFileSync(scriptPath, 'utf8');

function loadFixture(relativePath) {
    const fixturePath = path.join(repoRoot, 'tests', 'RedirectUrls', relativePath);
    const html = fs.readFileSync(fixturePath, 'utf8');
    const contentClassMatch = html.match(/<!-- CONTENT_CLASS:\s*([^|]+)\|/);

    assert(contentClassMatch, `Expected fixture ${relativePath} to include a CONTENT_CLASS header.`);
    assert(
        contentClassMatch[1].trim().startsWith('VALID_'),
        `Expected fixture ${relativePath} to represent captured page content.`
    );
    assert(html.trim().length > 0, `Expected fixture ${relativePath} to contain captured content.`);

    return html;
}

function createSessionStorage(seed = {}) {
    const store = new Map(
        Object.entries(seed).map(([key, value]) => [key, String(value)])
    );

    return {
        getItem(key) {
            return store.has(key) ? store.get(key) : null;
        },
        setItem(key, value) {
            store.set(key, String(value));
        },
        removeItem(key) {
            store.delete(key);
        },
        snapshot() {
            return Object.fromEntries(store.entries());
        }
    };
}

// Minimal DOM and extension APIs; live viewer availability and challenges are not simulated.
function createElement(tag) {
    const style = {
        setProperty(name, value) { this[name] = value; },
        set cssText(value) {
            this.text = value;
            for (const declaration of value.split(';')) {
                const colon = declaration.indexOf(':');
                if (colon > 0) this[declaration.slice(0, colon)] = declaration.slice(colon + 1).replace(/!important/g, '');
            }
        },
        get cssText() { return this.text || ''; }
    };
    return {
        tag, children: [], style, listeners: {},
        appendChild(child) { this.children.push(child); return child; },
        prepend(child) { this.children.unshift(child); },
        setAttribute(name, value) { this[name] = value; },
        getAttribute(name) { return this[name] ?? null; },
        querySelector(selector) {
            return this.children.find((child) => selector === '[data-floating-toggle]' && child['data-floating-toggle']);
        },
        getBoundingClientRect() { return this.rect || { width: 0, height: 0 }; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        attachShadow() { this.shadow = createElement('shadow'); return this.shadow; }
    };
}

function executeUserScript({ sourceUrl, fixtureHtml = '<html></html>', referrer = '',
    sessionStorageSeed = {}, tabSeed = {}, historyState = null, navigationType = 'navigate',
    earlyDocument = false, deferTabSave = false, menuRect = null, menuExpanded = false,
    readyState = 'complete' }) {
    const historyCalls = [];
    const replaceCalls = [];
    const commands = new Map();
    const pendingSaves = [];
    let tab = structuredClone(tabSeed);
    const locationState = {
        href: sourceUrl,
        hostname: new URL(sourceUrl).hostname,
        assignedUrl: null,
        assign(targetUrl) {
            this.assignedUrl = String(targetUrl);
        },
        replace(targetUrl) {
            this.assignedUrl = String(targetUrl);
            replaceCalls.push(String(targetUrl));
        }
    };
    const sessionStorage = createSessionStorage(sessionStorageSeed);
    const logs = [];
    const warnings = [];
    const body = createElement('body');
    body.innerHTML = fixtureHtml;
    const html = createElement('html');
    html.outerHTML = fixtureHtml;
    html.appendChild(body);
    if (menuRect) {
        const menu = createElement('div');
        menu.id = 'tm-shared-floating-menu';
        menu.setAttribute('data-floating-expanded', String(menuExpanded));
        const handle = createElement('button');
        handle.setAttribute('data-floating-toggle', 'true');
        handle.rect = menuRect;
        menu.appendChild(handle);
        html.appendChild(menu);
    }
    const observers = [];
    const timers = [];
    const document = {
        referrer,
        readyState,
        listeners: {},
        documentElement: html,
        body: earlyDocument ? null : body,
        createElement,
        getElementById(id) { return [...html.children, ...body.children].find((child) => child.id === id) || null; },
        addEventListener(name, callback) { this.listeners[name] = callback; }
    };
    const history = {
        state: historyState,
        replaceState(state) { this.state = state; },
        pushState(state, _unused, url) {
            this.state = state;
            historyCalls.push({ state, url: String(url) });
            locationState.href = String(url);
            locationState.hostname = new URL(String(url)).hostname;
        }
    };
    const consoleMock = {
        log(...args) {
            logs.push(args.join(' '));
        },
        warn(...args) {
            warnings.push(args.join(' '));
        }
    };

    const windowObject = {
        document,
        history,
        location: locationState,
        sessionStorage,
        console: consoleMock
    };
    windowObject.performance = { getEntriesByType: () => [{ type: navigationType }] };
    windowObject.setTimeout = (callback) => { timers.push(callback); };
    windowObject.listeners = {};
    windowObject.addEventListener = (name, callback) => { windowObject.listeners[name] = callback; };

    windowObject.window = windowObject;
    windowObject.self = windowObject;
    windowObject.top = windowObject;

    const context = {
        window: windowObject,
        document,
        history,
        location: locationState,
        sessionStorage,
        console: consoleMock,
        GM_getTab(callback) { callback(structuredClone(tab)); },
        GM_saveTab(value, callback) {
            const save = () => { tab = structuredClone(value); callback?.(); };
            if (deferTabSave) pendingSaves.push(save);
            else save();
        },
        GM_registerMenuCommand(label, callback) { commands.set(label, callback); },
        MutationObserver: class {
            constructor(callback) { this.callback = callback; observers.push(this); }
            observe(target, options) { this.target = target; this.options = options; }
            disconnect() { this.disconnected = true; }
        },
        URL,
        URLSearchParams
    };

    context.globalThis = context;
    context.global = context;

    vm.runInNewContext(scriptContents, context, { filename: scriptPath });

    return {
        get assignedUrl() { return locationState.assignedUrl; },
        get tabSnapshot() { return structuredClone(tab); },
        get historyState() { return history.state; },
        commands, replaceCalls, document, body, observers, timers,
        flushSaves() { while (pendingSaves.length) pendingSaves.shift()(); },
        ready() { document.body = body; document.listeners.DOMContentLoaded?.(); },
        load() {
            document.readyState = 'complete';
            windowObject.listeners.load?.();
            while (timers.length) timers.shift()();
        },
        historyCalls,
        logs,
        warnings,
        sessionStorageSnapshot: sessionStorage.snapshot()
    };
}

function assertRedirectCase(testCase) {
    const fixtureHtml = loadFixture(testCase.fixture);
    const result = executeUserScript({
        sourceUrl: testCase.sourceUrl,
        fixtureHtml,
        referrer: testCase.referrer || ''
    });

    assert.strictEqual(
        result.assignedUrl,
        testCase.expectedTargetUrl,
        `${testCase.name}: expected redirect target.`
    );
    if (testCase.name.endsWith('status')) {
        assert.equal(result.historyCalls.length, 0, 'do not add a duplicate original URL entry');
        assert.equal(result.historyState.redirectUrlsXOriginal, testCase.sourceUrl);
        assert.equal(result.tabSnapshot.redirectUrlsX.originalUrl, testCase.sourceUrl);
        assert.deepEqual(result.warnings, []);
        return;
    }
    assert.equal(result.historyCalls.length, 0);
    assert.equal(result.historyState.redirectUrlsSource, testCase.sourceUrl);
    assert.deepStrictEqual(result.warnings, [], `${testCase.name}: expected no warnings.`);
}

function assertSkipByHistoryCase(testCase) {
    const sourceUrl=testCase.sourceUrl;
    for (const options of [{navigationType:'back_forward'}, {historyState:{redirectUrlsSource:sourceUrl}}]) {
        const result=executeUserScript({sourceUrl,...options});
        assert.equal(result.assignedUrl,null);
        assert.equal(result.historyCalls.length,0);
    }
    const fresh=executeUserScript({sourceUrl,sessionStorageSeed:{[testCase.sessionKey]:testCase.redirectId}});
    assert.ok(fresh.assignedUrl);
}

const redditOldThread = 'https://old.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/';
const redditNewThread = 'https://www.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/';
const redditOldLogin = `https://www.reddit.com/login/?reason=lor2&dest=${encodeURIComponent(redditOldThread)}`;

// Reddit's current www UI is readable without an account. In particular,
// neither threads nor subreddit listings should be sent to broken frontends.
const noRedirectCases = [
    {
        name: 'www.reddit.com thread',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: 'https://www.reddit.com/r/robotics/comments/1ps2aw1/in_china_robots_are_now_handling_the_solar_panels/'
    },
    {
        name: 'www.reddit.com subreddit listing (URL-only)',
        // The redirect depends only on the URL; reuse the captured Reddit HTML.
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: 'https://www.reddit.com/r/robotics/'
    },
    {
        name: 'normal Reddit login remains available (URL-only)',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: `https://www.reddit.com/login/?dest=${encodeURIComponent(redditOldThread)}`
    },
    {
        name: 'other Reddit login reasons remain unchanged (URL-only)',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: `https://www.reddit.com/login/?reason=other&dest=${encodeURIComponent(redditOldThread)}`
    },
    {
        name: 'external login destination is not followed (URL-only)',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: 'https://www.reddit.com/login/?reason=lor2&dest=https%3A%2F%2Fexample.com%2F'
    },
    {
        name: 'lookalike old-Reddit hostname is not followed (URL-only)',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: 'https://www.reddit.com/login/?reason=lor2&dest=https%3A%2F%2Fold.reddit.com.example.com%2F'
    },
    {
        name: 'www-Reddit login destination is not rewritten (URL-only)',
        fixture: 'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html',
        sourceUrl: `https://www.reddit.com/login/?reason=lor2&dest=${encodeURIComponent(redditNewThread)}`
    }
];

const redirectCases = [
    {
        name: 'x.com status',
        fixture: 'x.com_cocktailpeanut_status_1860756706357022812.html',
        sourceUrl: 'https://x.com/cocktailpeanut/status/1860756706357022812',
        expectedTargetUrl: 'https://lightbrd.com/cocktailpeanut/status/1860756706357022812',
        sessionKey: 'redirectx-last-redirect-x',
        redirectId: '1860756706357022812',
        skipReferrer: 'https://lightbrd.com/cocktailpeanut/status/1860756706357022812'
    },
    {
        name: 'twitter.com status',
        fixture: 'x.com_cocktailpeanut_status_1860756706357022812.html',
        sourceUrl: 'https://twitter.com/cocktailpeanut/status/1860756706357022812',
        expectedTargetUrl: 'https://lightbrd.com/cocktailpeanut/status/1860756706357022812',
        sessionKey: 'redirectx-last-redirect-twitter',
        redirectId: '1860756706357022812',
        skipReferrer: 'https://lightbrd.com/cocktailpeanut/status/1860756706357022812'
    },
    {
        name: 'Reddit old-site login recovery (URL-only)',
        // Reddit's login page is auth-only; only the URL decision is tested.
        fixture: 'old.reddit.com_r_linux_comments_1puojsr_the_device_that_controls_my_insulin_pump_uses_the.html',
        sourceUrl: redditOldLogin,
        expectedTargetUrl: redditNewThread,
        sessionKey: 'redirectx-last-redirect-reddit-login',
        redirectId: redditOldLogin
    },
    {
        name: 'old.reddit.com thread',
        fixture: 'old.reddit.com_r_linux_comments_1puojsr_the_device_that_controls_my_insulin_pump_uses_the.html',
        sourceUrl: 'https://old.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/',
        expectedTargetUrl: 'https://www.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/',
        sessionKey: 'redirectx-last-redirect-old-reddit',
        redirectId: 'https://old.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/'
    },
    {
        name: 'GitHub readme tab',
        fixture: 'github.com_ChrisTorng_TampermonkeyScripts_tab_readme-ov-file.html',
        sourceUrl: 'https://github.com/ChrisTorng/TampermonkeyScripts?tab=readme-ov-file',
        expectedTargetUrl: 'https://github.com/ChrisTorng/TampermonkeyScripts',
        sessionKey: 'redirectx-last-redirect-github',
        redirectId: 'https://github.com/ChrisTorng/TampermonkeyScripts?tab=readme-ov-file'
    },
    {
        name: 'arXiv abs page',
        fixture: 'arxiv.org_abs_2402.07939v1.html',
        sourceUrl: 'https://arxiv.org/abs/2402.07939v1',
        expectedTargetUrl: 'https://arxiv.org/html/2402.07939v1',
        sessionKey: 'redirectx-last-redirect-arxiv',
        redirectId: 'https://arxiv.org/abs/2402.07939v1'
    },
    {
        name: 'arXiv pdf page',
        // This rule is URL-only; reuse the captured abstract instead of parsing PDF content.
        fixture: 'arxiv.org_abs_2402.07939v1.html',
        sourceUrl: 'https://arxiv.org/pdf/2402.07939v1',
        expectedTargetUrl: 'https://arxiv.org/html/2402.07939v1',
        sessionKey: 'redirectx-last-redirect-arxiv',
        redirectId: 'https://arxiv.org/pdf/2402.07939v1'
    }
];

describe('RedirectUrls captured pages', () => {
    test('Tampermonkey activates the script for Reddit login redirects', () => {
        assert.match(scriptContents, /^\/\/ @match\s+https:\/\/www\.reddit\.com\/login\*$/m);
    });

    test('Reddit login recovery preserves destination path, query, and fragment', () => {
        const destination = 'https://old.reddit.com/r/linux/comments/1puojsr/?sort=new#comments';
        const sourceUrl = `https://www.reddit.com/login?reason=lor2&dest=${encodeURIComponent(destination)}`;
        const result = executeUserScript({ sourceUrl, fixtureHtml: '<html></html>' });
        assert.strictEqual(result.assignedUrl, 'https://www.reddit.com/r/linux/comments/1puojsr/?sort=new#comments');
        assert.strictEqual(result.historyCalls.length, 0);
    });

    test('Reddit login recovery does not follow login destinations with credentials or a port', () => {
        for (const destination of [
            'https://attacker@old.reddit.com/r/linux/',
            'https://old.reddit.com:8080/r/linux/'
        ]) {
            const sourceUrl = `https://www.reddit.com/login/?reason=lor2&dest=${encodeURIComponent(destination)}`;
            const result = executeUserScript({ sourceUrl, fixtureHtml: '<html></html>' });
            assert.strictEqual(result.assignedUrl, null);
        }
    });

    for (const testCase of noRedirectCases) {
        test(`${testCase.name} stays on Reddit without redirect`, () => {
            const result = executeUserScript({
                sourceUrl: testCase.sourceUrl,
                fixtureHtml: loadFixture(testCase.fixture)
            });
            assert.strictEqual(result.assignedUrl, null);
            assert.strictEqual(result.historyCalls.length, 0);
            assert.deepStrictEqual(result.sessionStorageSnapshot, {});
        });
    }

    test('old.reddit.com subreddit redirects to www while retaining URL parts', () => {
        const sourceUrl = 'https://old.reddit.com/r/linux/?sort=new#overview';
        const result = executeUserScript({
            sourceUrl,
            fixtureHtml: loadFixture('old.reddit.com_r_linux_comments_1puojsr_the_device_that_controls_my_insulin_pump_uses_the.html')
        });
        assert.strictEqual(result.assignedUrl, 'https://www.reddit.com/r/linux/?sort=new#overview');
        assert.strictEqual(result.historyCalls.length, 0);
    });

    for (const testCase of redirectCases.filter((item) => item.name.endsWith('status'))) {
        test(`${testCase.name} ignores stale session-wide redirect suppression on fresh visits`, () => {
            const result = executeUserScript({ sourceUrl: testCase.sourceUrl,
                sessionStorageSeed: { [testCase.sessionKey]: testCase.redirectId } });
            assert.equal(result.assignedUrl, testCase.expectedTargetUrl);
        });

        test(`${testCase.name} opens the canonical first-viewer post from a shared photo link`, () => {
            assertRedirectCase({
                ...testCase,
                sourceUrl: `${testCase.sourceUrl}/photo/1?s=20#media`
            });
        });
    }

    for (const testCase of redirectCases) {
        test(`${testCase.name} redirects to the expected target`, () => {
            assertRedirectCase(testCase);
        });
    }

    for (const testCase of redirectCases.filter((item) => item.skipReferrer)) {
        test(`${testCase.name} redirects fresh links even when opened from a viewer`, () => {
            assertRedirectCase({
                ...testCase,
                referrer: testCase.skipReferrer
            });
        });
    }

    for (const testCase of redirectCases.filter((item) => !item.skipReferrer)) {
        test(`${testCase.name} stops on history traversal, not on fresh navigation`, () => {
            assertSkipByHistoryCase({
                name: `${testCase.name} session skip`,
                fixture: testCase.fixture,
                sourceUrl: testCase.sourceUrl,
                sessionKey: testCase.sessionKey,
                redirectId: testCase.redirectId
            });
        });
    }
});

describe('X viewer fallback and original-page navigation', () => {
    const originalUrl = 'https://twitter.com/cocktailpeanut/status/1860756706357022812/photo/1?s=20#media';
    const firstUrl = 'https://lightbrd.com/cocktailpeanut/status/1860756706357022812';
    const secondUrl = 'https://twstalker.com/cocktailpeanut/status/1860756706357022812';

    test('history keeps X -> first -> second -> X and supports Back/Forward through every entry', () => {
        // Explicit history model: assign appends, replace overwrites, traversal restores entry state.
        const entries = [];
        let index = -1;
        let tab = {};
        let page;
        function load(type = 'navigate') {
            const entry = entries[index];
            page = executeUserScript({ sourceUrl: entry.url, historyState: entry.state,
                tabSeed: tab, navigationType: type });
            entry.state = page.historyState;
            tab = page.tabSnapshot;
            assert.equal(page.historyCalls.length, 0, 'never push a duplicate X entry');
            assert.equal(page.replaceCalls.length, 0, 'never discard a visited viewer');
            if (page.assignedUrl) open(page.assignedUrl);
        }
        function open(url) {
            entries.splice(index + 1);
            entries.push({ url, state: null });
            index++;
            load();
        }
        function click(label) {
            page.commands.get(label)();
            tab = page.tabSnapshot;
            assert.deepEqual(page.replaceCalls, []);
            open(page.assignedUrl);
        }
        open(originalUrl);
        assert.deepEqual(entries.map((entry) => entry.url), [originalUrl, firstUrl]);
        click('Next viewer');
        click('Return to original');
        assert.deepEqual(entries.map((entry) => entry.url), [originalUrl, firstUrl, secondUrl, originalUrl]);
        for (const expected of [secondUrl, firstUrl, originalUrl]) {
            index--;
            load('back_forward');
            assert.equal(entries[index].url, expected);
            assert.equal(page.assignedUrl, null, 'Back does not restart automatic redirection');
            assert.equal(entries.length, 4);
        }
        for (const expected of [firstUrl, secondUrl, originalUrl]) {
            index++;
            load('back_forward');
            assert.equal(entries[index].url, expected);
            assert.equal(page.assignedUrl, null, 'Forward preserves the recorded entry');
        }
        load('reload');
        assert.equal(page.assignedUrl, null);
        open(originalUrl);
        assert.deepEqual(entries.slice(-2).map((entry) => entry.url), [originalUrl, firstUrl],
            'freshly opening the same URL automatically redirects again');
    });

    test('automatic navigation waits until load completes so X is not implicitly replaced', () => {
        const source = executeUserScript({ sourceUrl: originalUrl, readyState: 'loading' });
        assert.equal(source.assignedUrl, null);
        assert.equal(source.historyCalls.length, 0);
        source.load();
        assert.equal(source.assignedUrl, firstUrl);
        assert.deepEqual(source.replaceCalls, []);
    });

    test('a restored viewer entry retains its own exact source after another post was visited', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        const viewer = executeUserScript({ sourceUrl: firstUrl, tabSeed: source.tabSnapshot });
        const restored = executeUserScript({ sourceUrl: firstUrl, historyState: viewer.historyState,
            tabSeed: { redirectUrlsX: { originalUrl: 'https://x.com/NASA/status/123', postId: '123' } },
            navigationType: 'back_forward' });
        restored.commands.get('Return to original')();
        assert.equal(restored.assignedUrl, originalUrl);
    });

    test('expired or unrelated explicit-return tokens do not suppress fresh X visits', () => {
        for (const returnOnce of [
            { url: originalUrl, createdAt: Date.now() - 60000 },
            { url: 'https://x.com/NASA/status/123', createdAt: Date.now() }
        ]) {
            const page = executeUserScript({ sourceUrl: originalUrl,
                tabSeed: { redirectUrlsX: { originalUrl, returnOnce } } });
            assert.equal(page.assignedUrl, firstUrl);
            assert.equal(page.tabSnapshot.redirectUrlsX.returnOnce, undefined);
        }
    });

    test('source -> first -> second -> exact original -> reload stays on original', () => {
        const source = executeUserScript({ sourceUrl: originalUrl, deferTabSave: true });
        assert.equal(source.assignedUrl, null, 'save the cross-origin source before navigating');
        source.flushSaves();
        assert.equal(source.assignedUrl, firstUrl);
        const first = executeUserScript({ sourceUrl: firstUrl, tabSeed: source.tabSnapshot });
        first.commands.get('Next viewer')();
        assert.equal(first.assignedUrl, secondUrl);
        assert.deepEqual(first.replaceCalls, [], 'keep the first viewer in history');
        const second = executeUserScript({ sourceUrl: secondUrl, tabSeed: first.tabSnapshot });
        assert.equal(second.commands.has('Next viewer'), false, 'never wrap to the first viewer');
        second.commands.get('Return to original')();
        assert.equal(second.assignedUrl, originalUrl, 'retain Twitter host, photo suffix, query and hash');
        const original = executeUserScript({ sourceUrl: originalUrl, tabSeed: second.tabSnapshot });
        assert.equal(original.assignedUrl, null, 'explicit return works without referrer or session');
        assert.equal(original.tabSnapshot.redirectUrlsX.returnOnce, undefined, 'consume only this return');
        const reload = executeUserScript({ sourceUrl: originalUrl, historyState: original.historyState });
        assert.equal(reload.assignedUrl, null);
        assert.equal(executeUserScript({ sourceUrl: originalUrl,
            tabSeed: original.tabSnapshot }).assignedUrl, firstUrl, 'a new visit to the same URL redirects');
        const freshPost = executeUserScript({
            sourceUrl: 'https://twitter.com/NASA/status/123', tabSeed: second.tabSnapshot
        });
        assert.equal(freshPost.assignedUrl, 'https://lightbrd.com/NASA/status/123');
    });

    test('Back and reload preserve the original even after another post overwrites session state', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        const back = executeUserScript({ sourceUrl: originalUrl,
            historyState: source.historyState,
            sessionStorageSeed: { 'redirectx-last-redirect-twitter': 'another-post' } });
        assert.equal(back.assignedUrl, null);
        assert.equal(executeUserScript({ sourceUrl: originalUrl,
            historyState: back.historyState }).assignedUrl, null);
        assert.equal(executeUserScript({ sourceUrl: originalUrl,
            navigationType: 'back_forward' }).assignedUrl, null);
    });

    test('return is available on the first viewer and does not affect another tab', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        const first = executeUserScript({ sourceUrl: firstUrl, tabSeed: source.tabSnapshot });
        first.commands.get('Return to original')();
        assert.equal(first.assignedUrl, originalUrl);
        assert.equal(executeUserScript({ sourceUrl: originalUrl }).assignedUrl, firstUrl);
    });

    test('shared arrow handles late menus and challenge HTML without a second control', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        for (const [url, expected] of [[firstUrl, secondUrl], [secondUrl, originalUrl]]) {
            const page = executeUserScript({ sourceUrl: url, tabSeed: source.tabSnapshot,
                fixtureHtml: '<h1>Challenge</h1>', earlyDocument: true });
            page.ready();
            assert.equal(page.document.getElementById('redirecturls-x-controls'), null);
            const arrow = createElement('button');
            const event = { target: { closest: selector => selector ===
                '#tm-shared-floating-menu [data-floating-tool="archive"]' ? arrow : null },
                preventDefault() { this.cancelled = true; },
                stopImmediatePropagation() { this.stopped = true; } };
            const listeners = page.document.listeners;
            listeners.focusin(event);
            assert.equal(arrow.title, new URL(expected).hostname);
            listeners.click(event);
            listeners.click({ isTrusted: true, target: { closest: () => null } });
            assert.equal(page.assignedUrl, null);
            event.isTrusted = true;
            listeners.click(event);
            assert.ok(event.cancelled && event.stopped);
            assert.equal(page.assignedUrl, expected);
        }
    });

    test('direct viewer links use their current post, never stale source data', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        const viewer = executeUserScript({ sourceUrl: 'https://twstalker.com/NASA/status/123',
            tabSeed: source.tabSnapshot });
        viewer.commands.get('Return to original')();
        assert.equal(viewer.assignedUrl, 'https://x.com/NASA/status/123');
    });

    test('www aliases follow the same order', () => {
        for (const [host, expected] of [
            ['www.lightbrd.com', secondUrl], ['www.twstalker.com', 'https://x.com/cocktailpeanut/status/1860756706357022812']
        ]) {
            const viewer = executeUserScript({ sourceUrl: firstUrl.replace('lightbrd.com', host) });
            viewer.commands.get(host.includes('twstalker') ? 'Return to original' : 'Next viewer')();
            assert.equal(viewer.assignedUrl, expected);
        }
    });

    test('challenge root can recover the saved post, empty viewer homepages show no controls', () => {
        const source = executeUserScript({ sourceUrl: originalUrl });
        const challenge = executeUserScript({ sourceUrl: 'https://lightbrd.com/',
            tabSeed: source.tabSnapshot });
        challenge.commands.get('Next viewer')();
        assert.equal(challenge.assignedUrl, secondUrl);
        const homepage = executeUserScript({ sourceUrl: 'https://lightbrd.com/' });
        assert.equal(homepage.commands.size, 0);
        assert.equal(homepage.body.children.length, 0);
    });

    test('fresh X links redirect regardless of referrer; unrelated sites are untouched', () => {
        for (const host of ['lightbrd.com', 'twstalker.com',
            'xnologin.com', 'shitter.thepixora.com']) {
            assert.equal(executeUserScript({ sourceUrl: originalUrl,
                referrer: `https://${host}/` }).assignedUrl, firstUrl);
        }
        assert.equal(executeUserScript({ sourceUrl: originalUrl,
            referrer: 'https://lightbrd.com.attacker.example/' }).assignedUrl, firstUrl);
        assert.equal(executeUserScript({ sourceUrl: 'https://example.com/?url=https://x.com/NASA/status/123' }).assignedUrl, null);
    });
});
