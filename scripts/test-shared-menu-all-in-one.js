'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { metadata, renderBundle, renderMeta, names } =
    require('./build-shared-menu-all-in-one');

const root = path.join(__dirname, '..');
const scriptPath = path.join(root, 'src', 'SharedMenuAllInOne.user.js');
const bundle = fs.readFileSync(scriptPath, 'utf8');
const meta = fs.readFileSync(path.join(root, 'src', 'SharedMenuAllInOne.meta.js'), 'utf8');
const version = bundle.match(/^\/\/ @version\s+(\S+)$/m)[1];

test('the bundle and metadata match all canonical source files', () => {
    assert.doesNotThrow(() => new vm.Script(bundle), 'generated combined script must parse as JavaScript');
    const files = Object.fromEntries(names.map(name => [
        name, fs.readFileSync(path.join(root, 'src', name + '.user.js'), 'utf8')
    ]));
    const runtime = fs.readFileSync(
        path.join(root, 'scripts', 'shared-menu-all-in-one-updates.js'), 'utf8');
    assert.equal(bundle, renderBundle(version, files, runtime));
    assert.equal(meta, renderMeta(version));
    assert.match(meta, new RegExp('^// @version\\s+' + version.replace(/\./g, '\\.') + '$', 'm'));
    assert(names.includes('ImageTextOCR'));
    assert.match(bundle, /BEGIN BUNDLED ImageTextOCR\n    if \(window\.top === window\.self && applies/);
    assert.match(bundle, /@require\s+https:\/\/cdn\.jsdelivr\.net\/npm\/tesseract\.js@6\.0\.1\/dist\/tesseract\.min\.js/);
    assert.match(bundle, /tm-shared-menu-build-/);
    assert.match(bundle, /const engine=typeof Tesseract/);
    const connect = text => [...text.matchAll(/^\/\/ @connect\s+(\S+)$/gm)].map(m => m[1]);
    assert.deepEqual(connect(bundle), ['raw.githubusercontent.com', ...connect(files.ImageTextOCR)]);
    assert(!connect(bundle).includes('*'));
    assert(!meta.includes('@require'));
    assert(!meta.includes('@grant'), 'small metadata file contains version and source only');
    for (const name of names) {
        assert(bundle.includes('// BEGIN BUNDLED ' + name), 'missing ' + name);
        assert(bundle.includes('        const GM_info = __tmOriginalGMInfo ? Object.assign('),
            'original per-script GM_info metadata must be preserved');
    }
});

test('per-source rules remain available to the runtime dispatcher', () => {
    const scripts = Object.fromEntries(names.map(name => {
        const text = fs.readFileSync(path.join(root, 'src', name + '.user.js'), 'utf8');
        return [name, metadata(text)];
    }));
    const dispatch = bundle.slice(bundle.indexOf('    function matchesPattern('),
        bundle.indexOf('    // BEGIN BUNDLED ' + names[0]));
    function appliesTo(name, url) {
        const ctx = { location: { href: url } };
        vm.runInNewContext(dispatch + '\nthis.result=applies(' +
            JSON.stringify(scripts[name].matches) + ',' +
            JSON.stringify(scripts[name].excludes) + ');', ctx);
        return ctx.result;
    }
    assert(appliesTo('InternetArchive', 'https://www.bbc.com/news/example'));
    assert(!appliesTo('InternetArchive', 'https://example.org/'));
    assert(!appliesTo('ForceMobileView', 'https://github.com/ChrisTorng/TampermonkeyScripts/'));
    assert(!appliesTo('AllGoInternetArchive', 'https://hackernews.betacat.io/'));
    assert(appliesTo('TranslatePreformattedText', 'https://example.org/article'));
    assert(!appliesTo('TranslatePreformattedText', 'https://a.christorng.idv.tw/'));
});

function createVersionCheck() {
    const runtime = fs.readFileSync(
        path.join(root, 'scripts', 'shared-menu-all-in-one-updates.js'), 'utf8')
        .replaceAll('__ALL_IN_ONE_VERSION__', JSON.stringify(version))
        .replaceAll('__ALL_IN_ONE_INSTALL_URL__',
            JSON.stringify('https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.user.js'))
        .replaceAll('__ALL_IN_ONE_META_URL__',
            JSON.stringify('https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.meta.js'));
    const opened = [];
    const nodes = [];
    const handle = {
        style: { setProperty(name, value) { this[name] = value; } },
        title: ''
    };
    const rootNode = {
        appended: [],
        querySelector(selector) {
            if (selector === '[data-floating-toggle]') return handle;
            if (selector === '#tm-shared-menu-bundle-update')
                return this.appended.find(node => node.id === 'tm-shared-menu-bundle-update') || null;
            return null;
        },
        getAttribute(name) { return name === 'data-floating-expanded' ? 'true' : ''; },
        appendChild(node) { this.appended.push(node); }
    };
    const document = {
        body: {},
        getElementById(id) { return id === 'tm-shared-floating-menu' ? rootNode : null; },
        addEventListener() {},
        createElement() {
            const node = {
                style: {},
                attributes: {},
                setAttribute(name, value) { this.attributes[name] = value; },
                addEventListener(type, handler) { this.handler = handler; },
                remove() { this.removed = true; }
            };
            nodes.push(node);
            return node;
        }
    };
    const request = [];
    const win = { open(url) { opened.push(url); } };
    win.top = win;
    vm.runInNewContext(runtime, {
        document, window: win, Date, Promise,
        setTimeout() {},
        GM_getValue() { return version; },
        GM_setValue() {},
        GM_openInTab(url) { opened.push(url); },
        GM_xmlhttpRequest(options) { request.push(options); }
    });
    return { request, opened, rootNode, handle, nodes };
}

test('single official-main request per load; the menu stays quiet when current', () => {
    const state = createVersionCheck();
    assert.equal(state.request.length, 1);
    assert.match(state.request[0].url, /^https:\/\/raw\.githubusercontent\.com\/ChrisTorng\/TampermonkeyScripts\/main\/src\/SharedMenuAllInOne\.meta\.js\?check=\d+$/);
    state.request[0].onload({ status: 200, responseText: '// @version      ' + version });
    assert.equal(state.rootNode.appended.length, 0);
});

test('a newer merged version highlights the menu and opens one installer on explicit click', () => {
    const state = createVersionCheck();
    const next = '2099-01-01_1.0.2';
    state.request[0].onload({ status: 200, responseText: '// @version      ' + next });
    assert.equal(state.rootNode.appended.length, 1);
    assert.match(state.handle.title, /新版/);
    const button = state.rootNode.appended[0];
    assert.equal(button.hidden, false);
    assert.equal(button.attributes['data-floating-tool'], 'bundle-update');
    assert.equal(state.opened.length, 0);
    button.handler({ preventDefault() {}, stopPropagation() {} });
    assert.equal(state.opened.length, 1);
    assert.match(state.opened[0], /SharedMenuAllInOne\.user\.js\?update=2099-01-01_1\.0\.2$/);
    state.request[0].onload({ status: 200, responseText: '// @version      2020-01-01_1.0.0' });
    assert.equal(state.rootNode.appended.length, 1, 'no duplicate update buttons');
});

test('Cloudflare security documents are excluded without disabling ordinary protected sites', () => {
    assert.match(bundle, /@exclude\s+\*:\/\/challenges\.cloudflare\.com\/\*/);
    assert.match(bundle, /@exclude\s+\*:\/\/\*\.challenges\.cloudflare\.com\/\*/);
    assert(!meta.includes('@exclude'));
    const { startWhenSafe } = require('./build-shared-menu-all-in-one');
    function harness(host, title, selectors = [], readyState = 'loading') {
        let started = 0, callback, done, disconnected = false;
        const document = {
            title, readyState,
            querySelector(s) { return selectors.includes(s) ? {} : null; },
            addEventListener(type, fn) { if (type === 'DOMContentLoaded') done = fn; },
            removeEventListener() { done = undefined; }
        };
        class MutationObserver {
            constructor(fn) { callback = fn; }
            observe() {}
            disconnect() { disconnected = true; }
        }
        vm.runInNewContext('(' + startWhenSafe.toString() + ')(start)', {
            location: { hostname: host }, document, MutationObserver, start() { started++; }
        });
        return { document, selectors, tick() { callback?.(); }, complete() { document.readyState = 'interactive'; done?.(); },
            get started() { return started; }, get disconnected() { return disconnected; } };
    }
    for (const host of ['challenges.cloudflare.com', 'debug.challenges.cloudflare.com']) {
        const state = harness(host, 'Turnstile Troubleshooter');
        assert.equal(state.started, 0);
    }
    const state = harness('conwaylife.com', '');
    assert.equal(state.started, 0);
    state.document.title = 'Just a moment...';
    state.tick();
    assert.equal(state.started, 0);
    state.selectors.push('.main-wrapper .main-content', '.footer .ray-id');
    state.tick();
    state.complete();
    assert.equal(state.started, 0);
    assert(state.disconnected);
    const localized = harness('conwaylife.com', '請稍候...', ['.main-wrapper .main-content', '.footer .ray-id'], 'complete');
    assert.equal(localized.started, 0);
    const ordinary = harness('conwaylife.com', '');
    ordinary.document.title = 'Die hard - LifeWiki';
    ordinary.tick();
    ordinary.complete();
    assert.equal(ordinary.started, 1);
    assert(ordinary.disconnected);
    const widget = harness('example.org', 'Contact us', ['iframe[src*="challenges.cloudflare.com"]']);
    assert.equal(widget.started, 1);
    const similarTitle = harness('example.org', 'Just a moment...');
    similarTitle.complete();
    assert.equal(similarTitle.started, 1);
});
