const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { createHarness } = require('./dom-harness');

const root = path.join(__dirname, '..');
const files = {
    archive: 'AllGoInternetArchive.user.js',
    archiveFallback: 'InternetArchive.user.js',
    mobile: 'ForceMobileView.user.js',
    dark: 'ForceDarkMode.user.js',
    translate: 'TranslatePreformattedText.user.js',
};
const source = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, fs.readFileSync(path.join(root, 'src', file), 'utf8')]));
const key = 'tm-floating-menu-v1:example.com';

function run(order, options = {}) {
    const harness = createHarness({
        url: options.url || 'https://example.com/article',
        readyState: 'loading',
        localStorageSeed: options.localStorageSeed || {},
        gmInfo: { script: { matches: ['*://*/*'] } },
    });
    if (options.pre) {
        const pre = harness.document.createElement('pre');
        pre.textContent = 'example';
        harness.appendToBody(pre);
    }
    harness.context.globalThis = harness.context;
    harness.context.global = harness.context;
    if (options.scale) harness.window.visualViewport.scale = options.scale;
    for (const feature of order) {
        vm.runInNewContext(source[feature], harness.context, { filename: files[feature] });
    }
    harness.dispatchDocumentEvent('DOMContentLoaded');
    return harness;
}

function menuTools(harness) {
    return harness.document.querySelectorAll('[data-floating-tool]');
}

function styledMenuOrder(harness) {
    const keys = new Set(menuTools(harness).map(button => button.getAttribute('data-floating-tool')));
    const style = harness.document.querySelector('[data-floating-order]');
    return Array.from(style.textContent.matchAll(/\[data-floating-tool="([^"]+)"\] \{ order: (\d+)/g))
        .sort((a, b) => Number(a[2]) - Number(b[2]))
        .map(match => match[1])
        .filter(key => keys.has(key));
}

describe('shared floating menu', () => {

    test('one collapsed menu owns the four controls in a stable order', () => {
        const harness = run(['translate', 'dark', 'mobile', 'archive'], { pre: true });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        const close = harness.document.querySelector('[data-floating-close]');
        assert(menu);
        assert.equal(harness.document.querySelectorAll('#tm-shared-floating-menu').length, 1);
        assert.equal(menu.hidden, false);
        // Original pre-PR172 implementation: font glyphs, without SVG or CSS lines.
        assert.equal(toggle.textContent, '≡');
        assert.equal(close.textContent, '×');
        assert.equal(toggle.querySelector('[data-floating-svg-icon]'), null);
        assert.equal(close.querySelector('[data-floating-svg-icon]'), null);
        const css = harness.document.getElementById('tm-shared-floating-menu-style').textContent;
        assert(css.includes('[data-floating-toggle] { cursor: move !important; }'));
        assert(!css.includes('[data-floating-toggle]::before'));
        assert(!css.includes('[data-floating-close]::before'));
        assert(!css.includes('data-floating-glyphs'));
        assert(!css.includes('display: flex !important; align-items: center !important; justify-content: center !important; font-size: 0'));
        assert.equal(toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(close.hidden, true);
        assert.deepEqual(styledMenuOrder(harness), ['archive', 'mobile', 'dark', 'translate']);
        assert(menuTools(harness).every((button) => button.hidden));
        toggle.click();
        assert.equal(toggle.getAttribute('aria-expanded'), 'true');
        assert.equal(close.hidden, false);
        assert(menuTools(harness).every((button) => !button.hidden));
        toggle.click();
        assert.equal(toggle.getAttribute('aria-expanded'), 'false');
        assert.equal(close.hidden, true, 'The × must disappear when the menu is collapsed');
        assert(menuTools(harness).every((button) => button.hidden));
        assert.equal(toggle.hidden, false, 'The ≡ remains visible for reopening');
    });

    test('recovers previously registered controls after a site removes the menu or a button', () => {
        const page = 'https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/';
        const harness = run(['mobile', 'dark', 'archive'], { url: page });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const style = harness.document.getElementById('tm-shared-floating-menu-style');
        assert.deepEqual(styledMenuOrder(harness), ['archive', 'mobile', 'dark']);

        menu.parentNode.removeChild(menu);
        style.parentNode.removeChild(style);
        harness.triggerMutation([], { target: harness.document.documentElement, removedNodes: [menu] });
        assert.equal(menu.isConnected, true);
        assert.equal(style.isConnected, true);
        assert.equal(harness.document.querySelectorAll('#tm-shared-floating-menu').length, 1);

        menu.querySelector('[data-floating-toggle]').click();
        const dark = menu.querySelector('[data-floating-tool="dark"]');
        assert.equal(dark.hidden, false);
        menu.removeChild(dark);
        harness.triggerMutation([], { target: menu, removedNodes: [dark] });
        assert.equal(menu.querySelector('[data-floating-tool="dark"]'), dark);
        dark.click();
        assert.equal(dark.getAttribute('aria-pressed'), 'true');
        assert.equal(menu.getAttribute('data-floating-expanded'), 'false');
    });

    test('an older translation observer can move OCR without triggering a second DOM reorder', () => {
        const harness = run(['translate', 'dark', 'mobile', 'archive'], { pre: true });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const ocr = harness.document.createElement('button');
        ocr.setAttribute('data-floating-tool', 'image-ocr');
        ocr.setAttribute('data-floating-available', 'true');
        // The four-action sorter treated OCR as unknown and moved it ahead of its known buttons.
        menu.insertBefore(ocr, menuTools(harness)[0]);
        const legacyOrder = menuTools(harness);
        harness.triggerMutation([ocr], { target: menu });
        assert.deepEqual(menuTools(harness), legacyOrder);
        assert.deepEqual(styledMenuOrder(harness), ['archive', 'mobile', 'dark', 'translate', 'image-ocr']);
        assert.equal(menu.querySelectorAll('[data-floating-order]').length, 1);
        const style = menu.querySelector('[data-floating-order]');
        menu.removeChild(style);
        harness.triggerMutation([], { target: menu, removedNodes: [style] });
        assert.equal(menu.querySelectorAll('[data-floating-order]').length, 1);
        assert.deepEqual(menuTools(harness), legacyOrder);
    });

    test('unavailable translation control and empty menu stay hidden', () => {
        const onlyTranslation = run(['translate']);
        assert.equal(onlyTranslation.document.getElementById('tm-shared-floating-menu').hidden, true);
        const harness = run(['dark', 'translate']);
        harness.document.querySelector('[data-floating-toggle]').click();
        assert.equal(harness.document.querySelector('[data-floating-tool="dark"]').hidden, false);
        assert.equal(harness.document.querySelector('[data-floating-tool="translate"]').hidden, true);
    });

    test('horizontal scrolling keeps the menu at the visible edge without expanding page width', () => {
        const harness = run(['dark']);
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.position, 'fixed');
        assert.equal(menu.style.left, '1235px');
        for (const offset of [0, 300, 600, 120, 0]) {
            harness.window.scrollX = offset;
            harness.dispatchWindowEvent('scroll');
            assert.equal(menu.style.left, '1235px');
            assert.equal(menu.style.position, 'fixed');
        }
        harness.window.visualViewport.offsetLeft = 150;
        harness.window.visualViewport.width = 550;
        harness.dispatchVisualViewportEvent('scroll');
        assert.equal(menu.style.left, '655px');
        harness.window.visualViewport.offsetLeft = 0;
        harness.window.visualViewport.width = 400;
        harness.window.innerWidth = 400;
        harness.document.documentElement.clientWidth = 400;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.left, '355px');
    });

    test('default gap scales with auto-fit, but dragging can reach the right edge', () => {
        const harness = run(['dark'], { scale: 0.4 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const toggle = menu.querySelector('[data-floating-toggle]');
        assert.equal(menu.style.left, '1224.5px');
        let prevented = false;
        toggle.dispatchEvent({ type: 'mousedown', clientX: 1260, clientY: 80, preventDefault() { prevented = true; } });
        harness.document.dispatchEvent({ type: 'mousemove', clientX: 1280, clientY: 80, preventDefault() {} });
        harness.document.dispatchEvent({ type: 'mouseup' });
        assert.equal(prevented, true);
        assert.equal(menu.style.left, '1242px');
        assert.equal(JSON.parse(harness.window.localStorage.getItem(key)).x, 1242);
        const css = harness.document.getElementById('tm-shared-floating-menu-style').textContent;
        assert(css.includes('outline: none !important;'));
        assert(css.includes('button:focus-visible { box-shadow: inset'));
    });

    test('previously saved X is clamped to the visible viewport when horizontal scrolling', () => {
        const harness = run(['dark'], { localStorageSeed: { [key]: JSON.stringify({ x: 100000, y: 70 }) } });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.left, '1242px');
        harness.window.scrollX = 600;
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.left, '1242px');
        harness.window.innerWidth = 400;
        harness.window.visualViewport.width = 400;
        harness.document.documentElement.clientWidth = 400;
        harness.dispatchWindowEvent('resize');
        assert.equal(menu.style.left, '362px');
    });

    test('reset position removes only saved coordinates without reloading', () => {
        const saved = JSON.stringify({ x: 550, y: 95, disabledPaths: ['/unrelated/'] });
        const harness = run(['archive'], { localStorageSeed: { [key]: saved } });
        assert.equal(harness.document.getElementById('tm-shared-floating-menu').style.left, '550px');
        harness.document.querySelector('[data-floating-toggle]').click();
        harness.document.querySelector('[data-floating-close]').click();
        harness.document.querySelector('[data-floating-dialog]').dispatchEvent({
            type: 'click',
            target: harness.document.querySelector('[data-floating-hide-scope="reset"]'),
        });
        assert.deepEqual(JSON.parse(harness.window.localStorage.getItem(key)), { disabledPaths: ['/unrelated/'] });
        assert.equal(harness.location.reloadCallCount, 0);
        assert.equal(harness.document.querySelector('[data-floating-toggle]').getAttribute('aria-expanded'), 'false');
        assert.equal(harness.document.getElementById('tm-shared-floating-menu').style.left, '1235px');
        assert.equal(harness.document.getElementById('tm-shared-floating-menu').style.top, '70px');
    });

    test('drag position is saved by hostname and restored on the next page', () => {
        const first = run(['archive']);
        const toggle = first.document.querySelector('[data-floating-toggle]');
        toggle.dispatchEvent({ type: 'mousedown', clientX: 1270, clientY: 80 });
        first.document.dispatchEvent({ type: 'mousemove', clientX: 1070, clientY: 180, preventDefault() {} });
        first.document.dispatchEvent({ type: 'mouseup' });
        const saved = first.window.localStorage.getItem(key);
        assert.deepEqual(JSON.parse(saved), { x: 1035, y: 170 });
        const next = run(['mobile'], { localStorageSeed: { [key]: saved } });
        const menu = next.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.left, '1035px');
        assert.equal(menu.style.top, '170px');
    });

    test('normal scrolling reaches the viewport top and restores the page-top clearance', () => {
        for (const feature of Object.keys(files)) {
            const harness = run([feature], { pre: true });
            const menu = harness.document.getElementById('tm-shared-floating-menu');
            if (!menu) continue; // The fallback only registers on supported Wayback pages.
            for (const [scroll, top] of [[0, 70], [30, 70], [120, 120], [20, 70], [0, 70]]) {
                harness.window.scrollY = scroll;
                harness.dispatchWindowEvent('scroll');
                assert.equal(menu.style.top, `${Math.max(0, top - scroll)}px`);
                assert.equal(menu.style.position, 'fixed');
            }
        }
    });

    test('legacy page auto-fit and vertical scroll keep the menu in the visible area without pinch', () => {
        const harness = run(['translate'], { pre: true, scale: 0.4 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.top, '70px');
        assert.equal(menu.style.position, 'fixed');
        assert.equal(menu.style.transform, 'scale(2.5)', 'Initial browser shrink-to-fit must not shrink the menu');
        // Auto-fit, browser toolbar movement and scroll are not pinch gestures.
        for (const [scale, scrollY, offsetTop, top] of [
            [0.43, 100, 15, 0],
            [0.55, 800, 145, 0],
            [0.48, 1700, 190, 0],
            [0.4, 30, 20, 40],
            [0.4, 0, 0, 70]
        ]) {
            harness.window.visualViewport.scale = scale;
            harness.window.scrollY = scrollY;
            harness.window.visualViewport.offsetTop = offsetTop;
            harness.dispatchVisualViewportEvent('resize');
            harness.dispatchVisualViewportEvent('scroll');
            harness.dispatchWindowEvent('scroll');
            assert.equal(menu.style.position, 'fixed');
            assert.equal(menu.style.top, `${top}px`, `scale=${scale}, scrollY=${scrollY}`);
            assert.equal(menu.style.transform, 'scale(' + (1 / scale) + ')', 'menu compensates for browser auto-fit without changing layout');
        }
    });


    test('Xena 0.508 browser auto-fit changes only the floating controls, never article layout', () => {
        const url = 'https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/';
        const harness = run(['mobile', 'dark'], { url, scale: 0.5075991749763489 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const body = harness.document.body;
        const beforeHtml = body.innerHTML;
        const beforeWidth = harness.document.documentElement.scrollWidth;
        const save = harness.window.localStorage.getItem('tm-floating-menu-v1:xenaproject.wordpress.com');
        assert.equal(menu.style.position, 'fixed');
        assert.equal(menu.style.transform, 'scale(' + (1 / 0.5075991749763489) + ')');
        assert.equal(menu.style.getPropertyValue('transform-origin'), 'top right');
        assert.equal(harness.document.querySelector('meta[name="viewport"]'), null);
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        assert.equal(harness.document.getElementById('tm-force-width-style'), null);
        menu.querySelector('[data-floating-toggle]').click();
        assert.equal(menu.getAttribute('data-floating-expanded'), 'true');
        assert(menu.querySelector('[data-floating-tool="mobile"]') && !menu.querySelector('[data-floating-tool="mobile"]').hidden);
        assert.equal(body.innerHTML, beforeHtml);
        assert.equal(harness.document.documentElement.scrollWidth, beforeWidth);
        assert.equal(harness.location.reloadCallCount, 0);
        assert.equal(harness.window.localStorage.getItem('tm-floating-menu-v1:xenaproject.wordpress.com'), save);
        harness.window.visualViewport.scale = 1;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.transform || '', '');
        assert.equal(harness.location.reloadCallCount, 0);
    });

    test('settings panel remains inside viewport after control-only inverse scaling', () => {
        const harness = run(['dark'], { scale: 0.4 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        harness.window.visualViewport.width = 800; // 320 physical CSS px after auto-fit
        harness.dispatchVisualViewportEvent('resize');
        menu.getBoundingClientRect = () => ({
            left: 685, right: 780, top: 70, bottom: 150, width: 95, height: 80
        });
        menu.querySelector('[data-floating-toggle]').click();
        menu.querySelector('[data-floating-close]').click();
        const dialog = menu.querySelector('[data-floating-dialog]');
        assert.equal(dialog.hidden, false);
        assert.equal(menu.style.transform, 'scale(2.5)');
        assert.equal(dialog.style.width, '290px');
        const visualLeft = 685 + Number.parseFloat(dialog.style.left) * 2.5;
        assert(Math.abs(visualLeft - 45) < 0.001, 'panel left is clamped in transformed viewport coordinates');
        assert(visualLeft >= 12 / 0.4);
        assert(visualLeft + 290 / 0.4 <= 800 - 12 / 0.4);
        assert.equal(harness.location.reloadCallCount, 0);
    });

    test('OpenSSH-style body scrolling docks the handle without window.scrollY', () => {
        const harness = run(['archive'], { scale: 0.4 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        harness.window.visualViewport.offsetTop = 130;
        harness.document.body.scrollTop = 900;
        harness.document.dispatchEvent({ type: 'scroll', target: harness.document.body });
        assert.equal(menu.style.position, 'fixed');
        assert.equal(menu.style.top, '0px');

        harness.document.body.scrollTop = 0;
        harness.document.documentElement.scrollTop = 650;
        harness.document.dispatchEvent({ type: 'scroll', target: harness.document.documentElement });
        assert.equal(menu.style.top, '0px');
        harness.document.documentElement.scrollTop = 0;
        harness.window.visualViewport.offsetTop = 0;
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.top, '70px');
    });

    test('OpenSSH release notes follow the visible document vertically before and after conversion', () => {
        const harness = run(['dark', 'translate'], {
            url: 'https://www.openssh.org/releasenotes.html', scale: 0.4, pre: true,
        });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.position, 'absolute');
        assert.equal(menu.style.top, '70px');
        for (const offset of [100, 500, 1300, 2600, 400, 0]) {
            harness.window.scrollY = offset;
            harness.dispatchWindowEvent('scroll');
            assert.equal(menu.style.position, 'absolute');
            assert.equal(menu.style.top, `${Math.max(70, offset)}px`,
                'the document-anchored menu must not disappear when scrolling');
        }
        // Translation changes element layout but must not be required for docking.
        const translate = harness.document.querySelector('.tm-translate-pre-one');
        assert(translate);
        harness.window.scrollY = 750;
        harness.dispatchWindowEvent('scroll');
        translate.click();
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.top, '750px');
        translate.click();
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.top, '750px');
    });

    test('OpenSSH horizontal pan follows visible edge but never enlarges saved document width', () => {
        const harness = run(['dark'], {
            url: 'https://www.openssh.org/releasenotes.html', scale: 0.4,
        });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        const oldWidth = harness.document.documentElement.scrollWidth || 1280;
        assert.equal(menu.style.position, 'absolute');
        assert.equal(menu.style.left, '1224.5px');
        harness.window.visualViewport.width = 320;
        for (const offset of [0, 180, 440, 920, 2500]) {
            harness.window.scrollX = offset;
            harness.dispatchWindowEvent('scroll');
            assert.equal(menu.style.left,
                `${Math.min(offset + 264.5, Math.max(1280, oldWidth) - 38)}px`);
            assert.equal(menu.style.position, 'absolute');
        }
    });

    test('OpenSSH pinch freezes its document position and restores scrolling afterward', () => {
        const harness = run(['dark'], {
            url: 'https://www.openssh.org/releasenotes.html', scale: 0.4,
        });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        harness.window.scrollY = 800;
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.top, '800px');
        harness.document.dispatchEvent({ type: 'touchstart', touches: [{}, {}] });
        harness.window.visualViewport.scale = 0.8;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.transform, 'scale(1.25)');
        harness.window.scrollY = 1200;
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.top, '800px');
        harness.window.visualViewport.scale = 0.4;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.position, 'absolute');
        assert.equal(menu.style.top, '1200px');
        assert.equal(menu.style.transform, 'scale(2.5)');
    });

    test('pinch zoom and panning do not reposition or save the menu', () => {
        const saved = JSON.stringify({ x: 1000, y: 170 });
        const harness = run(['translate', 'dark'], { pre: true, localStorageSeed: { [key]: saved } });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        harness.document.dispatchEvent({ type: 'touchstart', touches: [{}, {}] });
        harness.window.visualViewport.scale = 3;
        harness.window.visualViewport.offsetTop = 250;
        harness.window.visualViewport.offsetLeft = 500;
        harness.window.visualViewport.width = 400;
        harness.window.innerWidth = 400;
        harness.window.scrollY = 300;
        harness.dispatchVisualViewportEvent('resize');
        harness.dispatchVisualViewportEvent('scroll');
        harness.dispatchWindowEvent('resize');
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.position, 'absolute');
        assert.equal(menu.style.top, '470px');
        assert.equal(menu.style.left, '1000px');
        assert.equal(menu.style.transform, 'scale(0.3333333333333333)');
        assert.equal(harness.window.localStorage.getItem(key), saved);
        harness.window.scrollX = 200;
        harness.window.scrollY = 400;
        harness.window.visualViewport.offsetLeft = 700;
        harness.dispatchVisualViewportEvent('scroll');
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.left, '1000px');
        assert.equal(menu.style.top, '470px');
        harness.window.visualViewport.scale = 1;
        harness.window.visualViewport.offsetLeft = 0;
        harness.window.visualViewport.offsetTop = 0;
        harness.window.visualViewport.width = 1280;
        harness.window.innerWidth = 1280;
        harness.window.scrollX = 0;
        harness.window.scrollY = 0;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.position, 'fixed');
        assert.equal(menu.style.transform || '', '');
        assert.equal(menu.style.top, '170px');
        assert.equal(menu.style.left, '1000px');
    });

    test('dragging on a scrolled page stays put and preserves the page-top clearance', () => {
        const harness = run(['mobile']);
        harness.window.scrollY = 400;
        harness.dispatchWindowEvent('scroll');
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.dispatchEvent({ type: 'mousedown', clientX: 1270, clientY: 10 });
        harness.document.dispatchEvent({ type: 'mousemove', clientX: 1070, clientY: 180, preventDefault() {} });
        harness.document.dispatchEvent({ type: 'mouseup' });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.top, '170px');
        assert.deepEqual(JSON.parse(harness.window.localStorage.getItem(key)), { x: 1035, y: 70 });
        for (const [scroll, viewportTop] of [[420, 150], [500, 70], [570, 0], [800, 0], [400, 0], [20, 50], [0, 70]]) {
            harness.window.scrollY = scroll;
            harness.dispatchWindowEvent('scroll');
            assert.equal(parseFloat(menu.style.top), viewportTop);
        }
    });

    test('upward scrolling after a temporary drag smoothly restores the saved top clearance', () => {
        const harness = run(['dark'], { localStorageSeed: { [key]: JSON.stringify({ x: 1100, y: 100 }) } });
        harness.window.scrollY = 400;
        harness.dispatchWindowEvent('scroll');
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.dispatchEvent({ type: 'mousedown', clientX: 1110, clientY: 10 });
        harness.document.dispatchEvent({ type: 'mousemove', clientX: 1110, clientY: 180, preventDefault() {} });
        harness.document.dispatchEvent({ type: 'mouseup' });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        for (const [scroll, viewportTop] of [[400, 170], [200, 135], [0, 100]]) {
            harness.window.scrollY = scroll;
            harness.dispatchWindowEvent('scroll');
            assert.equal(parseFloat(menu.style.top), viewportTop);
        }
        assert.equal(JSON.parse(harness.window.localStorage.getItem(key)).y, 100);
    });

    test('dragging to the top edge saves and restores zero clearance', () => {
        const harness = run(['archive']);
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.dispatchEvent({ type: 'mousedown', clientX: 1270, clientY: 80 });
        harness.document.dispatchEvent({ type: 'mousemove', clientX: 1270, clientY: -50, preventDefault() {} });
        harness.document.dispatchEvent({ type: 'mouseup' });
        const saved = harness.window.localStorage.getItem(key);
        assert.equal(JSON.parse(saved).y, 0);
        assert.equal(harness.document.getElementById('tm-shared-floating-menu').style.top, '0px');
        const next = run(['translate'], { pre: true, localStorageSeed: { [key]: saved } });
        assert.equal(next.document.getElementById('tm-shared-floating-menu').style.top, '0px');
    });

    test('outside clicks and menu actions collapse the menu while handle clicks stay inside', () => {
        const harness = run(['translate', 'dark'], { pre: true });
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.click();
        const button = harness.document.querySelector('[data-floating-tool="translate"]');
        harness.document.dispatchEvent({ type: 'click', target: toggle });
        assert.equal(toggle.getAttribute('aria-expanded'), 'true');
        button.click();
        assert.equal(toggle.getAttribute('aria-expanded'), 'false');
        assert(menuTools(harness).every((action) => action.hidden));
        toggle.click();
        harness.document.dispatchEvent({ type: 'click', target: harness.document.body });
        assert.equal(toggle.getAttribute('aria-expanded'), 'false');
        toggle.click();
        harness.document.dispatchEvent({ type: 'click', target: harness.document.body, composedPath: () => [harness.document.body, harness.document] });
        assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    });

    test('shared stylesheet isolates text decoration and provides inactive and active hover colors', () => {
        const harness = run(['archive']);
        const css = harness.document.getElementById('tm-shared-floating-menu-style').textContent;
        // The local harness does not implement the browser CSS cascade or pointer hover.
        assert.match(css, /button:active\s*\{ text-decoration: none !important;/);
        assert.match(css, /button:hover\s*\{ background: rgba\(0,0,0,\.75\) !important;/);
        assert.match(css, /button\[aria-pressed="true"\]:hover\s*\{ background: rgba\(34,139,34,1\) !important;/);
    });

    test('pinch zoom is detected on pages whose initial fit scale is below one', () => {
        const harness = run(['archive'], { scale: 0.4 });
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        harness.document.dispatchEvent({ type: 'touchstart', touches: [{}, {}] });
        harness.window.visualViewport.scale = 0.8;
        harness.window.scrollY = 300;
        harness.dispatchWindowEvent('scroll');
        assert.equal(menu.style.position, 'absolute');
        assert.equal(menu.style.top, '370px');
        assert.equal(menu.style.transform, 'scale(1.25)');
        harness.window.visualViewport.scale = 0.4;
        harness.window.scrollY = 0;
        harness.dispatchVisualViewportEvent('resize');
        assert.equal(menu.style.top, '70px');
    });

    test('translation action leaves both active and inactive colors to the shared stylesheet', () => {
        const harness = run(['translate'], { pre: true });
        const button = harness.document.querySelector('[data-floating-tool="translate"]');
        harness.document.querySelector('[data-floating-toggle]').click();
        for (const active of ['false', 'true', 'false']) {
            assert.equal(button.getAttribute('aria-pressed'), active);
            assert.equal(button.style.getPropertyValue('background-color'), '');
            assert.equal(button.style.getPropertyValue('color'), '');
            button.click();
        }
    });

    test('reset on Nieman Lab preserves the article DOM and scroll without reloading', () => {
        const url = 'https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/';
        const storageKey = 'tm-floating-menu-v1:www.niemanlab.org';
        const harness = run(['archive', 'mobile', 'dark'], {
            url, localStorageSeed: { [storageKey]: JSON.stringify({ x: 100, y: 120 }) }
        });
        const article = harness.document.createElement('article');
        const title = harness.document.createElement('h1');
        title.textContent = 'AI is becoming an information gateway';
        article.appendChild(title);
        harness.appendToBody(article);
        harness.window.scrollY = 400;
        harness.dispatchWindowEvent('scroll');
        harness.document.querySelector('[data-floating-toggle]').click();
        harness.document.querySelector('[data-floating-close]').click();
        harness.document.querySelector('[data-floating-dialog]').dispatchEvent({
            type: 'click',
            target: harness.document.querySelector('[data-floating-hide-scope="reset"]'),
        });
        assert.equal(harness.location.reloadCallCount, 0);
        assert.equal(harness.window.scrollY, 400);
        assert.equal(article.isConnected, true);
        assert.equal(article.querySelector('h1').textContent, 'AI is becoming an information gateway');
        const menu = harness.document.getElementById('tm-shared-floating-menu');
        assert.equal(menu.style.left, '1235px');
        assert.equal(menu.style.top, '0px');
        assert.deepEqual(JSON.parse(harness.window.localStorage.getItem(storageKey)), {});
    });

    test('dialog stays inside a narrow viewport when the handle is dragged left', () => {
        const harness = run(['archive'], {
            url: 'https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/'
        });
        const root = harness.document.getElementById('tm-shared-floating-menu');
        harness.window.visualViewport.width = 360;
        root._rect = { left: 35, right: 73, width: 38, top: 70, bottom: 102, height: 32 };
        harness.document.querySelector('[data-floating-toggle]').click();
        harness.document.querySelector('[data-floating-close]').click();
        const dialog = root.querySelector('[data-floating-dialog]');
        assert.equal(dialog.style.getPropertyValue('width'), '290px');
        assert.equal(dialog.style.getPropertyValue('left'), '-23px');
        assert.equal(dialog.style.getPropertyValue('right'), 'auto');
    });

    test('close asks for a scope and cancel keeps the menu available', () => {
        const harness = run(['archive']);
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.click();
        harness.document.querySelector('[data-floating-close]').click();
        const dialog = harness.document.querySelector('[data-floating-dialog]');
        assert.equal(dialog.hidden, false);
        dialog.dispatchEvent({
            type: 'click',
            target: harness.document.querySelector('[data-floating-hide-scope="cancel"]'),
        });
        assert.equal(dialog.hidden, true);
        assert.equal(harness.location.reloadCallCount, 0);
        assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    });

    for (const scopeCase of [
        { scope: 'page', url: 'https://example.com/articles/story?mode=reader', saved: { disabledPages: ['/articles/story?mode=reader'] }, hiddenUrl: 'https://example.com/articles/story?mode=reader', visibleUrl: 'https://example.com/articles/other' },
        { scope: 'path', url: 'https://example.com/articles/story', saved: { disabledPaths: ['/articles/'] }, hiddenUrl: 'https://example.com/articles/other', visibleUrl: 'https://example.com/news/other' },
        { scope: 'domain', url: 'https://example.com/articles/story', saved: { disabledDomain: true }, hiddenUrl: 'https://example.com/anything', visibleUrl: null },
    ]) {
        test(`hide scope ${scopeCase.scope} persists only at the selected scope`, () => {
            const first = run(['archive', 'translate', 'dark', 'mobile'], { url: scopeCase.url, pre: true });
            first.document.querySelector('[data-floating-toggle]').click();
            first.document.querySelector('[data-floating-close]').click();
            const dialog = first.document.querySelector('[data-floating-dialog]');
            dialog.dispatchEvent({
                type: 'click',
                target: first.document.querySelector(`[data-floating-hide-scope="${scopeCase.scope}"]`),
            });
            assert.equal(first.location.reloadCallCount, 1);
            const saved = first.window.localStorage.getItem(key);
            assert.deepEqual(JSON.parse(saved), scopeCase.saved);
            const hidden = run(['archive', 'translate', 'dark', 'mobile'], { url: scopeCase.hiddenUrl, pre: true, localStorageSeed: { [key]: saved } });
            assert.equal(hidden.document.getElementById('tm-shared-floating-menu'), null);
            assert.equal(hidden.document.getElementById('tm-force-dark-mode-style'), null);
            assert.equal(hidden.document.getElementById('tm-force-width-style'), null);
            assert.equal(hidden.document.querySelectorAll('.tm-translate-pre-one').length, 1);
            if (scopeCase.visibleUrl) {
                const visible = run(['archive'], { url: scopeCase.visibleUrl, localStorageSeed: { [key]: saved } });
                assert(visible.document.getElementById('tm-shared-floating-menu'));
            }
        });
    }

    test('legacy site-wide disabled setting remains supported', () => {
        const saved = JSON.stringify({ disabled: true });
        const harness = run(['archive'], { localStorageSeed: { [key]: saved } });
        assert.equal(harness.document.getElementById('tm-shared-floating-menu'), null);
    });

    test('forbidden domain has no menu or floating effects', () => {
        const harness = run(['archive', 'translate', 'dark', 'mobile'], { url: 'https://sub.christorng.idv.tw/article', pre: true });
        assert.equal(harness.document.getElementById('tm-shared-floating-menu'), null);
        assert.equal(harness.document.getElementById('tm-force-dark-mode-style'), null);
        assert.equal(harness.document.querySelectorAll('.tm-translate-pre-one').length, 0);
        for (const [feature, text] of Object.entries(source)) {
            assert.match(text, /@exclude\s+\*:\/\/\*\.christorng\.idv\.tw\/\*/);
            if (feature === 'translate') {
                // Allow only the standalone reader on the root domain; all
                // other owned pages return before shared controls initialize.
                assert.match(text, /if \(isOwnerSite\) return;/);
                assert.match(text, /location\.pathname === '\/TampermonkeyScripts\/IframeViewer\.html'/);
                assert.doesNotMatch(text, /@exclude\s+\*:\/\/christorng\.idv\.tw\/\*/);
            } else if (feature === 'mobile') {
                // The exact HTTPS updater is the only exception; the root host otherwise returns early.
                assert.match(text, /const isPagesHost = location\.hostname === 'christorng\.idv\.tw'/);
                assert.match(text, /location\.pathname === '\/TampermonkeyScripts\/tests\/SharedFloatingMenuUpdates\/index\.html'/);
                assert.doesNotMatch(text, /@exclude\s+\*:\/\/christorng\.idv\.tw\/\*/);
            } else {
                assert.match(text, /@exclude\s+\*:\/\/christorng\.idv\.tw\/\*/);
            }
        }
        for (const url of ['https://christorng.idv.tw/article', 'https://christorng.github.io/article', 'https://christorng.idv.tw/TampermonkeyScripts/tests/SharedFloatingMenuUpdates/index.html']) {
            const owned = run(['mobile'], { url, pre: true });
            assert.equal(owned.document.getElementById('tm-shared-floating-menu'), null);
        }
    });

    test('Wayback fallback registers the archive action in the same menu', () => {
        const harness = run(['archive', 'archiveFallback'], {
            url: 'https://web.archive.org/web/20250106005830/https://www.rawstory.com/story/',
        });
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        const buttons = menuTools(harness);
        assert(toggle);
        assert.equal(buttons.length, 1);
        assert.equal(buttons[0].getAttribute('data-floating-tool'), 'archive');
        toggle.click();
        buttons[0].click();
        assert.equal(harness.location.href, 'https://archive.is/submit/?url=https://www.rawstory.com/story/');
    });

    test('copied shared code matches the canonical source', () => {
        const shared = fs.readFileSync(path.join(root, 'src', 'FloatingMenu.js'), 'utf8').trimEnd();
        for (const text of Object.values(source)) {
            const match = text.match(/    \/\/ BEGIN SHARED FLOATING MENU\r?\n([\s\S]*?)\r?\n    \/\/ END SHARED FLOATING MENU/);
            assert(match);
            assert.equal(match[1].replace(/\r\n/g, '\n'), shared.replace(/\r\n/g, '\n'));
        }
    });
});


test('shared edge-scroll controller follows direction without changing viewport anchors', () => {
    const source = fs.readFileSync(path.join(root, 'src/FloatingMenu.js'), 'utf8');
    const block = source.split('// BEGIN EDGE SCROLL CONTROLS')[1].split('// END EDGE SCROLL CONTROLS')[0];
    const attrs = {}, listeners = {}, styles = {};
    const html = { clientHeight: 760, setAttribute(k,v) { attrs[k]=v; }, appendChild(el) { styles[el.id]=el; } };
    const doc = { documentElement: html, scrollingElement: { scrollTop: 0 }, getElementById: id=>styles[id],
        createElement: ()=>({}), querySelectorAll: ()=>[], addEventListener(k, fn) { listeners[k]=fn; } };
    const viewport = { scale: 1, pageTop: 0, addEventListener(k, fn) { listeners['viewport:' + k] = fn; } };
    const win = { innerHeight:760, visualViewport:viewport, addEventListener(){} };
    win.top=win.self=win;
    vm.runInNewContext(block, {document:doc, window:win});
    const scroll = y => { doc.scrollingElement.scrollTop=y; listeners.scroll({target:doc}); };
    scroll(5); assert.notEqual(attrs['data-tm-edge-scroll-hidden'], 'true');
    scroll(20); assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    scroll(16); assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    scroll(3); assert.equal(attrs['data-tm-edge-scroll-hidden'], 'false');
    scroll(50); listeners.touchstart({touches:[{},{}],target:doc});
    viewport.scale=2; scroll(30);
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    viewport.pageTop=40; listeners['viewport:scroll']({target:viewport});
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    listeners.touchend({touches:[]});
    viewport.pageTop=36; listeners['viewport:scroll']({target:viewport});
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'false');
    viewport.pageTop=48; listeners['viewport:scroll']({target:viewport});
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    scroll(65);
    scroll(62);
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'false');
    viewport.scale=1; viewport.pageTop=0; scroll(62);
    win.scrollY=180; scroll(0);
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'true');
    win.scrollY=174; scroll(0);
    assert.equal(attrs['data-tm-edge-scroll-hidden'], 'false');
    vm.runInNewContext(block, {document:doc,window:win});
    assert.equal(Object.keys(styles).length,1);
    assert.doesNotMatch(Object.values(styles)[0].textContent, /tm-blog-bookmarks-save/,
        'Per-article bookmark stars must not be targeted by edge-scroll CSS');
});
