// ==UserScript==
// @name         Shared Floating Menu — All in One
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts/all-in-one
// @version      2026-12-31_1.0.86
// @description  Bundle six shared floating-menu scripts with on-demand image OCR and immediate main-version notices.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.user.js
// @updateURL    https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.meta.js
// @match        *://*/*
// @exclude      *://challenges.cloudflare.com/*
// @exclude      *://*.challenges.cloudflare.com/*
// @run-at       document-start
// @sandbox      raw
// @grant        GM_info
// @grant        GM_openInTab
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        GM_getTabs
// @grant        window.focus
// @grant        GM_xmlhttpRequest
// @connect      raw.githubusercontent.com
// @connect      self
// @connect      storage.googleapis.com
// @connect      substackcdn.com
// @connect      substack-post-media.s3.amazonaws.com
// @connect      pbs.twimg.com
// @connect      cdn.jsdelivr.net
// @require      https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js
// ==/UserScript==

// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Shared Floating Menu — All in One","version":"2026-12-31_1.0.86","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts/all-in-one","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';
    function runBundle() {
    // A small DOM marker independently confirms the running test build.
    if (window.top === window.self && document.documentElement) {
        const id = "tm-shared-menu-build-" + "2026-12-31_1.0.86";
        if (!document.getElementById(id)) {
            const marker = document.createElement("meta"); marker.id = id;
            (document.head || document.documentElement).appendChild(marker);
        }
    }
    // Runtime dispatch preserves the exact original userscript scope.
    function matchesPattern(pattern, url) {
        const parts = pattern.split('*');
        if (parts.length === 1) return pattern === url;
        if (!url.startsWith(parts[0])) return false;
        let offset = parts[0].length;
        for (let i = 1; i < parts.length - 1; i++) {
            const index = url.indexOf(parts[i], offset);
            if (index < 0) return false;
            offset = index + parts[i].length;
        }
        return url.slice(offset).endsWith(parts[parts.length - 1]);
    }
    function applies(matches, excludes) {
        const url = location.href;
        return matches.some(pattern => matchesPattern(pattern, url))
            && !excludes.some(pattern => matchesPattern(pattern, url));
    }
    const __tmOriginalGMInfo = typeof GM_info === "undefined" ? null : GM_info;
    // BEGIN BUNDLED AllGoInternetArchive
    if (applies(["*://*/*"], ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://christorng.github.io/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://*ycombinator.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://*.vercel.app/*","*://vercel.app/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["*://*/*"], excludes: ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://christorng.github.io/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://*ycombinator.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://*.vercel.app/*","*://vercel.app/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"All Go InternetArchive Redirect","version":"2026-12-30_1.3.32","namespace":"http://tampermonkey.net/","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU

    // Ensure execution only in the top-level window
    if (window.self !== window.top) {
        return;
    }
    if (floatingMenuForbiddenHost()) return;

    const hostname = window.location.hostname.toLowerCase();
    // Keep publisher hosts in sync with ArchiveToday.user.js.
    const archiveTodayHosts = new Set([
        'archive.is',
        'archive.ph',
        'nymag.com',
        'www.404media.co',
        'www.bloomberg.com',
        'www.economist.com',
        'www.ft.com',
        'www.nature.com',
        'www.newscientist.com',
        'www.newyorker.com',
        'www.nytimes.com',
        'www.theatlantic.com',
        'www.wired.com',
        'www.wsj.com',
    ]);
    // Generated from the public UnWall directory by scripts/update-unwall.py.
    const unwallDomains = new Set('11freunde.de 20minutes.fr 20minutos.es 21news.be 24heures.ch 360dx.com 4029tv.com 404media.co 60millions-mag.com 9to5google.com 9to5mac.com 9to5toys.com aachener-zeitung.de aamulehti.fi aargauerzeitung.ch abajournal.com abc.es abc.net.au abcmais.com abendblatt.de abendzeitung-muenchen.de abovethelaw.com abqjournal.com abril.com.br acadienouvelle.com actu-environnement.com actu.fr ad.nl adage.com addisonindependent.com adelaidenow.com.au adformatie.nl adn.com adweek.com aefinfo.fr aerokurier.de aerztezeitung.de afr.com africaintelligence.com africaintelligence.fr aftenposten.no aftermath.site aftonbladet.se aip.org airmail.news aisnenouvelle.fr ajc.com al-monitor.com al.com algonquinbeyond.com aljazeera.com allafrica.com allgaeuer-zeitung.de allgemeine-zeitung.de alternatives-economiques.fr amarillo.com ambito.com americanaffairsjournal.org americanbanker.com americanpurpose.com americastestkitchen.com anandabazar.com aoc.media apnews.com apollo-magazine.com app.com ara.cat arabalears.cat arabianbusiness.com architecturaldigest.com arcinfo.ch argaam.com argusleader.com arkansasonline.com arstechnica.com artforum.com artnet.com artsprofessional.co.uk as.com as.es asahi.com asia.nikkei.com atavist.com athensreviewofbooks.com atlantico.fr augsburger-allgemeine.de augustachronicle.com australianjewishnews.com auto-motor-und-sport.de auto-swiat.pl autocar.co.uk autofinancenews.net autohebdo.de autohebdo.fr autohebdo.it autohebdo.jp autohebdo.nl autohebdo.pl autohebdof1.com automobilwoche.de autonews.com autoplus.fr autosport.com axios.com azcentral.com backpacker.com balkaninsight.com baltimoresun.com bangkokpost.com barandbench.com barrons.com baseballamerica.com battlecreekenquirer.com bauernzeitung.ch bazonline.ch bbc.co.uk bbc.com bd.nl beauxarts.com beleggersbelangen.nl belfasttelegraph.co.uk bendigoadvertiser.com.au benzinga.com beobachter.ch berliner-zeitung.de berlingske.dk bernerzeitung.ch betamtb.com betternutrition.com betterprogramming.pub bhaskar.com bicycling.com bienpublic.com bilan.ch bild.de billboard.com bisnow.com bizjournals.com bizwest.com blick.ch bloomberg.com bm-online.de bnd.com bndestem.nl boersen-zeitung.de bonappetit.com bonasavoir.ch bookriot.com booksandpublishing.com.au bordermail.com.au boredpanda.com boston.com bostonglobe.com bostonherald.com bostonmagazine.com bote.ch brainly.com brandonsun.com braunschweiger-zeitung.de bremgarterbezirksanzeiger.ch brisbanetimes.com.au britannica.com brusselstimes.com bt.no btc-echo.de buffalonews.com bulletinquotidien.fr burlingtonfreepress.com business-standard.com businessam.be businessdailyafrica.com businessday.co.za businessdesk.co.nz businessgreen.com businessinsider.com businessinsider.com.pl businessinsider.de businessinsider.jp businessinsider.nl businesslive.co.za businessoffashion.com businesspost.ie businesstimes.com.sg businesstoday.in buzzfeed.com buzzfeednews.com cadenaser.com cafe.com cairnspost.com.au calgaryherald.com cambiocolombia.com canarias7.es canberratimes.com.au cannabiz.com.au cantonrep.com capecodtimes.com capital.bg capital.de capital.fr capitalaberto.com.br capitalgazette.com caravanmagazine.in cardiologie-pratique.com cargofacts.com cartacapital.com.br catholicherald.co.uk causeur.fr cbsnews.com cdt.ch cen.acs.org centralwesterndaily.com.au centrepresseaveyron.fr cerveauetpsycho.fr challenges.fr charentelibre.fr charliehebdo.fr charlotteobserver.com chicago.suntimes.com chicagobusiness.com chicagotribune.com chieftain.com chillicothegazette.com christianitytoday.com chronicle.com chunichi.co.jp churchtimes.co.uk cicero.de cincinnati.com citywire.com clareecho.ie clarin.com clarionledger.com cleaneatingmag.com cleveland.com climatechangenews.com climbing.com cmjornal.pt cnbc.com cnn.com cntraveler.com cnv-medien.de codesports.com.au coloradoan.com coloradopolitics.com columbian.com columbiatribune.com commentary.org commercialappeal.com commercialobserver.com commercialtyrebusiness.com computerweekly.com connaissancedesarts.com connexionfrance.com cope.es cornwallreports.co.uk correiodopovo.com.br corren.se correofarmaceutico.com corriere.it corriereadriatico.it corrieredellosport.it cosmopolitan.com cosmopolitan.fr countryliving.com courant.com courier-journal.com couriermail.com.au courrier-picard.fr courrierinternational.com craftscouncil.org.uk crainscleveland.com crainsdetroit.com crainsgrandrapids.com crainsnewyork.com crikey.com.au cronista.com crusoe.com.br csmonitor.com cspdailynews.com ctinsider.com ctpost.com curbed.com cw.com.tw cyclingnews.com dagen.no dagensmedicin.se dagsavisen.no dailyadvertiser.com.au dailycaller.com dailyherald.com dailyliberal.com.au dailymail.co.uk dailymail.com dailymaverick.co.za dailypress.com dailyrecord.co.uk dailysabah.com dailysceptic.org dailystar.co.uk dailytelegraph.com.au dallasnews.com dasinvestment.com dawn.com daytondailynews.com deadline.com decanter.com defector.com deia.eus delawareonline.com delish.com democratandchronicle.com demorgen.be denhaagcentraal.net denik.cz denikn.cz dennikn.sk denvergazette.com denverpost.com derbund.ch derfreiaemter.ch derpatriot.de derstandard.at desertsun.com desmoinesregister.com destentor.nl detroitnews.com df.cl dhnet.be di.se diabeteshealth.co.in diariocordoba.com diariocorreo.pe diariodemallorca.es diariodenavarra.es diariodesevilla.es diariodonordeste.verdesmares.com.br diariomedico.com diariosur.es diariovasco.com die-tagespost.de diegruene.ch diepresse.com digiday.com digiday.jp diplomatique.org.br discovermagazine.com dispatch.com dk-online.de dn.no dn.pt dn.se dna.fr dnevnik.bg document.no doorbraak.be drapersonline.com dronedj.com dvhn.nl dwell.com e24.no eadt.co.uk eastbaytimes.com eastwest.eu eater.com echo-online.de echoancenis.fr echoduberry.fr economictimes.com economictimes.indiatimes.com economist.com ecran-total.fr ed.nl editorialedomani.it edmontonjournal.com edweek.org ekuriren.se elcomercio.es elcomercio.pe elconfidencial.com elcorreo.com eldeber.com.bo eldia.es eldiario.es eldiarioar.com eldiariomontanes.es eleconomista.com.ar eleconomista.es electrek.co elespanol.com elespectador.com elfinancierocr.com elindependiente.com elle.com elle.fr elledecor.com elmercurio.com elmundo.es elnacional.com elnortedecastilla.es elnuevoherald.com elobservador.com.uy elpais.com elpais.com.uy elpais.es elperiodico.com elpuntavui.cat eltiempo.com eltribuno.com eluniversal.com.mx eluniverso.com em.com.br emma.de endpoints.news energeia.nl energyvoice.com engadget.com engineersireland.ie english.hani.co.kr enotes.com enterprisenews.com entrepreneur.com epaper.indiatimes.com epe.es epicurious.com epoch.org.il escapecollective.com espn.com esprit.presse.fr esquire.com estadao.com.br estrepublicain.fr eurogamer.net euroinvestor.dk euromoney.com euronews.com european-rubber-journal.com eurotransport.de eveningsun.com eviemagazine.com exame.com examiner.com.au expansion.com express.co.uk expressen.se expressnews.com expresso.pt falter.at farmersjournal.ie farodevigo.es fastcompany.com faz.net femmesdaujourdhui.be fieldandstream.com filmcomment.com finainews.com finance.si financialexpress.com financialpost.com firstthings.com flair.be flair.nl flamman.se floridatoday.com flugrevue.de flz.de fmrmagazine.com fnarena.com fnlondon.com focusplus.de fokus.se football-italia.net forbes.com forbes.pl forbes.sk forbes.ua foreignaffairs.com foreignpolicy.com fortune.com foxbusiness.com foxnews.com fr.de fraenkischertag.de franc-tireur.fr freep.com freiepresse.de freitag.de fresnobee.com frieze.com ft.com ftm.eu ftm.nl fuw.ch ga.de gainesville.com gauchazh.clicrbs.com.br gaytimes.com gazetadopovo.com.br gazette.com gazzetta.it gbnews.com gea.de geelongadvertiser.com.au gelderlander.nl gelocal.it genomeweb.com geo.de gestion.pe glassdoor.com glitz.paris globes.co.il globo.com glossy.co gocomics.com goerie.com goettinger-tageblatt.de goldcoastbulletin.com.au golem.de golf.com goodhousekeeping.com gothamcity.ch gothamcity.fr gothamist.com goupstate.com gplanet.co.il gq.com gramophone.co.uk grandprix.info granta.com grassrootsmotorsports.com greenbaypressgazette.com greenvilleonline.com groene.nl ground.news grubstreet.com gruporeforma.com gulfcoastnewsnow.com gulfnews.com gutepillen-schlechtepillen.de gva.be haaretz.co.il haaretz.com haarlemsdagblad.nl halifaxherald.com haller-kreisblatt.de handelsblatt.com handelszeitung.ch harpers.org harpersbazaar.com hartenergy.com hartfordbusiness.com harzkurier.de hautanjou.fr hawaiitribune-herald.com haz.de hbook.com hbr.org hbrtaiwan.com hbvl.be hcn.org hd.se heatmap.news heidi.news heise.de henleystandard.co.uk heraldnews.com heraldo.es heraldsun.com.au heraldtribune.com hillsdale.net hilltimes.com himalmag.com hindustantimes.com historischnieuwsblad.nl historyextra.com historytoday.com hln.be hochparterre.ch hola.com honest-broker.com hotnews.ro housebeautiful.com houstonchronicle.com hoy.es hpdetijd.nl hs.fi hsfo.dk hsj.co.uk huffingtonpost.co.uk huffingtonpost.com huffingtonpost.it huffpost.com huisartsvandaag.nl humanite.fr humo.be hurriyetdailynews.com iai.tv ibj.com ideal.es idnes.cz idowa.de if.com.au iflr.com iflscience.com igen.fr ign.com ikz-online.de ilfattoquotidiano.it ilfoglio.it ilgazzettino.it ilgiorno.it ilglobo.com illawarramercury.com.au ilmanifesto.it ilmattino.it ilmessaggero.it ilrestodelcarlino.it ilsecoloxix.it ilsole24ore.com iltelegrafolivorno.it iltirreno.it impactalpha.com impactloop.com impactloop.se inc.com inc42.com independent.co.uk independent.ie indianexpress.com indiatoday.in indystar.com inews.co.uk infolibre.es informacion.es infzm.com inquirer.com inscript.me insidehighered.com insideindianabusiness.com insidermonkey.com insiderwire.com insights.citeline.com intelligenceonline.com intelligenceonline.fr intelligentinvestor.com.au interestingengineering.com internationalepolitik.de internationalinvestment.net internationaltaxreview.com internazionale.it investing.com investmentnews.com investmentweek.co.uk investors.com investorschronicle.co.uk ipe.com ipolitics.ca iraqoilreport.com irishexaminer.com irishmirror.ie irishnews.com irishtimes.com is.fi italian.tech italiaoggi.it jacksonville.com jacobin.com jacobin.de japantimes.co.jp jazzwise.com jerseyeveningpost.com jewishinsider.com jgnt.co joc.com jornaldocomercio.com journaldemillau.fr journaldemontreal.com journaldequebec.com journaldunet.com journalnow.com journalstar.com jpost.com jsonline.com kalkinemedia.com kansas.com kansascity.com kathimerini.gr kcci.com kcra.com kentucky.com ketv.com key.aero keymilitary.com keymodelworld.com kinotico.es kitsapsun.com kleinezeitung.at kmbc.com kn-online.de knack.be knoxnews.com koat.com koco.com kommersant.ru komputerswiat.pl koreaherald.com koreatimes.co.kr krautreporter.de kristeligt-dagblad.dk ksbw.com ksta.de ktipp.ch kurier.at kw.be kyivpost.com la-croix.com labusinessjournal.com lacote.ch ladepeche.fr ladiaria.com.uy lagaceta.com.ar lagazettedemontpellier.fr lagazettedenimes.fr lalettre.fr lalibre.be lalsace.fr lamanchelibre.fr lamontagne.fr lanacion.com.ar lanazione.it lance.com.br lanouvellerepublique.fr lansingstatejournal.com lanuovasardegna.it lapost.com lapresse.ca laprovincia.es larazon.es lardennais.fr larenaissancehebdo.fr larep.fr larepublica.co larepubliquedespyrenees.fr largus.fr larioja.com lasegunda.com lasemainedespyrenees.fr lasprovincias.es lastampa.it lasvegasadvisor.com lasvegassun.com lataco.com latercera.com latimes.com lavanguardia.com lavenir.net laverdad.es lavialibera.it lavoixdelain.fr lavoixdunord.fr lavoz.com.ar lavozdegalicia.es lavozdigital.es law.com lc.nl le-pays.fr le1hebdo.fr lebanonlocalnews.com leberry.fr lecho.be lechorepublicain.fr lecourriercauchois.fr lecourrierdelamayenne.fr lecourrierdesstrateges.fr ledauphine.com ledevoir.com lefigaro.fr legalbites.in legrandcontinent.eu lehighvalleylive.com leidschdagblad.nl lejdc.fr lejdd.fr lejsl.com lemagit.fr lemessager.fr lemonde.fr lenordvaudois.ch lenouveleconomiste.fr lenouvelliste.ch leparisien.fr lepoint.fr lepopulaire.fr leprogres.fr lequipe.fr lequotidiendumedecin.fr lequotidiendupharmacien.fr lerevenu.com lesaffaires.com lescienze.it lesechos.fr lesinrocks.com lesoir.be lesoleil.com lesportiudecatalunya.cat lessor.org lest-eclair.fr letelegramme.fr letemps.ch levante-emv.com leveil.fr levernews.com levif.be lexpress.fr libelle.be libelle.nl liberation-champagne.fr liberation.fr libertaddigital.com libertiesjournal.com libraryjournal.com liga.net limburger.nl limelight-arts.com.au limesonline.com lindependant.fr literaryreview.co.uk livelaw.in livemint.com livescience.com lkz.de ln-online.de lne.es lobservateur.fr loebclassics.com loeildelaphotographie.com lohud.com loksatta.com lopinion.fr losandes.com.ar lrb.co.uk luatkhoa.net lubbockonline.com lunion.fr luxurydaily.com luzernerzeitung.ch lvz.de lydogbilde.no lydogbillede.dk lyonne.fr lz.de macg.co macrobusiness.com.au madison.com madraspaper.com main-echo.de mainpost.de makorrishon.co.il mallorcazeitung.es mamamia.com.au manager-magazin.de managingip.com manilatimes.net manoramaonline.com mansfieldnewsjournal.com marca.com margriet.nl marketnews.com marketscreener.com marketwatch.com masslive.com maz-online.de mcall.com mcclatchydc.com mediabask.eus mediapart.fr medieninsider.com mediterraneodigital.com medium.com medonet.pl medpagetoday.com medscape.com menorca.info menshealth.com mensjournal.com mercurynews.com meretmarine.com merkur.de metro.co.uk mexiconewsdaily.com mg.co.za miamiherald.com mid-day.com middleeasteye.net midilibre.fr milanofinanza.it milenio.com military.com mims.com mining-journal.com mirror.co.uk mittelbayerische.de mlive.com modernhealthcare.com modernrailways.com modernretail.co monacomatin.mc monocle.com montgomeryadvertiser.com montrealgazette.com morgenbladet.no morgenpost.de motherjones.com motorradonline.de motorsportmagazine.com moustique.be mt.de mundodeportivo.com muse.jhu.edu museumsassociation.org musicomh.com mv-voice.com myanmar-now.org mynbc5.com mz.de nachrichten.at nacion.com naiz.eus narcity.com natgeomedia.com nation.africa nationalgeographic.com nationalgeographic.com.es nationalgeographic.it nationalgeographic.nl nationalobserver.com nationalpost.com nationalreview.com naturalgasworld.com nature.com nautil.us nbcnews.com ndtvprofit.com neuepresse.de newcastleherald.com.au newcriterion.com newleftreview.org newoxfordreview.org newportri.com newrepublic.com news-press.com news.com.au newsblues.com newscientist.com newsday.com newslaundry.com newsobserver.com newspicks.com newsroom.co.nz newstatesman.com newsweek.com newsweek.pl newyorker.com nextcity.org nhregister.com niagarafallsreview.ca nicematin.com nieuwsblad.be nj.com nn.de nola.com noordhollandsdagblad.nl nordjyske.dk nordlittoral.fr nordsee-zeitung.de northerndailyleader.com.au northjersey.com norwichbulletin.com notebookcheck.biz noticiasdealava.eus noticiasdegipuzkoa.eus noticiasdenavarra.com nouvelobs.com novethic.fr noz.de npr.org nrc.nl nrpyrenees.fr nrz.de nsctotal.com.br ntnews.com.au ntz.de nu.nl nv.ua nw.de nwaonline.com nwitimes.com nwzonline.de nybooks.com nydailynews.com nymag.com nypost.com nypost.djservices.io nysun.com nyteknik.se nytimes.com nzgeo.com nzherald.co.nz nzz.ch oakridger.com observador.pt observer.co.uk observer.com ocala.com ocbj.com ocregister.com odt.co.nz ogj.com oklahoman.com oko.press ole.com.ar omaha.com onet.pl onlineathens.com opopular.com.br opovo.com.br oprahdaily.com orangebloods.com oregonlive.com orlandosentinel.com ostdeutscheallgemeine.com ostsee-zeitung.de ottawacitizen.com otz.de ouest-france.fr outdoorlife.com outlookbusiness.com outlookindia.com outsideonline.com ovb-online.de overwaar.de oxygenmag.com palermotoday.it palmbeachpost.com paloaltoonline.com parade.com paris-normandie.fr parismatch.be parismatch.com parkiet.com parool.nl pastemagazine.com patriotledger.com pb.pl pbn.com pcgamer.com pebmed.com.br pennlive.com perspectivemedia.com petitbleu.fr pharmaceutical-journal.com philanthropy.com phillymag.com philomag.com philomag.de philonomist.com philosophynow.org physicsworld.com pilotonline.com pionline.com pitchfork.com pjstar.com plasticsnews.com ploetzblog.de pmg.be pnj.com pnp.de pokerindustrypro.com policinginsight.com politicaexterior.com politico.com politico.eu politiken.dk polityka.pl polygon.com popsci.com popularmechanics.com post-gazette.com postandcourier.com postcrescent.com pourlascience.fr pourleco.com precisionmedicineonline.com prensa.com prephoops.com pressandjournal.co.uk pressconnects.com pressenterprise.com pressgazette.co.uk prevention.com professionaladviser.com professionalpensions.com profi.de profil.at project-syndicate.org propublica.org prospectmagazine.co.uk provecho.co providencejournal.com proxcskiing.com psychologie-heute.de publico.es publico.pt publishersweekly.com puck.news punters.com.au pv-digest.de pzc.nl qcintel.com qpbriefing.com quadrant.org.au quechoisir.org quest.nl quickmath.com quora.com quotidiano.net quotidianodipuglia.it qz.com racenet.com.au racketmn.com racquetmag.com radiotimes.com rampart.news rapporteur.com rawstory.com rd.nl recordonline.com redding.com reforma.com reforme.net registerguard.com reporter.lu reporternews.com repubblica.it republicain-lorrain.fr researchprofessionalnews.com restaurantbusinessonline.com retreadingbusiness.com reuters.com reviewjournal.com revistaoeste.com revue21.fr revueconflits.com rheinpfalz.de richmond.com riotimesonline.com rnd.de roadandtrack.com rockdelux.com rojadirectamas.com rollingstone.com romania-insider.com rotowire.com rp-online.de rp.pl rte.ie rtoinsider.com rubbernews.com rugbypass.com rugbyrama.fr ruhrnachrichten.de rundschau-online.de runnersworld.com saarbruecker-zeitung.de sabado.pt sacbee.com saechsische.de sandiegouniontribune.com santa.lv savannahnow.com sbnation.com scholastic.com schweizermonat.ch science-et-vie.com science.org sciencenews.org sciencesetavenir.fr scientific.net scientificamerican.com scmp.com scotsman.com screendaily.com scroll.in sctimes.com sdbj.com seacoastonline.com seafoodsource.com seattletimes.com seekingalpha.com semafor.com semana.com serenitymarkets.com sfchronicle.com sfstandard.com sfvbj.com shreveportbossieradvocate.com shrm.org shz.de si.com siliconrepublic.com silive.com sinarharian.com.my skepticalinquirer.org skimag.com sky.it slate.com slideshare.net slj.com sloanreview.mit.edu smartcompany.com.au smh.com.au sn.at sobrief.com sofrep.com solarserver.de solicitorsjournal.com sourcingjournal.com southbendtribune.com southcoasttoday.com southernstar.ie southwarknews.co.uk spaceexplored.com speakup.it spectator.com spectator.com.au spectator.org spectrejournal.com spektrum.de speld.nl spglobal.com spiegel.de spiked-online.com splainer.in splinter.com spokesman.com sportico.com sportsbusinessjournal.com springermedizin.de stabmag.com standaard.be standard.co.uk standard.net.au standardmedia.co.ke standcolumbia.org star-telegram.com staradvertiser.com startribune.com statesman.com statesmanjournal.com statnews.com status.news stcatharinesstandard.ca stereogum.com stern.de stimme.de stltoday.com stocknews.com straitstimes.com strategies.fr stratford-herald.com stripes.com study.com stuff.co.nz stylist.co.uk subscriptioninsider.com sudinfo.be sudouest.fr sueddeutsche.de suedkurier.de sun-sentinel.com sundaypost.com suomensotilas.fi supchina.com superdeporte.es sustainableviews.com svd.se swarajyamag.com sydsvenskan.se syracuse.com t-nation.com ta.no table.media tagblatt.ch tagesanzeiger.ch tagesschau.de tagesspiegel.de talkingpointsmemo.com tallahassee.com tampabay.com tarnkappe.info taxscan.in tcpalm.com tdg.ch teachingprofessor.com teachingtimes.com techinasia.com technologyreview.com techtarget.com telecompaper.com telegraaf.nl telegram.com telegram.hr telegraph.co.uk telerama.fr telva.com tennessean.com tes.com tetu.com texasmonthly.com the-american-interest.com the-decoder.com the-fence.com the-independent.com the-londoner.co.uk the-past.com the-scientist.com the-star.co.ke the-tls.com the42.ie theadvocate.com theadvocate.com.au theage.com.au theamericanconservative.com theamericanscholar.org theankler.com theartnewspaper.com theathletic.com theatlantic.com theaustralian.com.au thebaffler.com thebanker.com thebanner.com thebell.io theblaze.com thebookseller.com thebulletin.org thebulwark.com thecapitalistmag.com thecaterer.com thechronicle.com.au thecitizen.co.tz theconversation.com thecore.in thecourier.co.uk thecourier.com.au thecritic.co.uk thecut.com thedailybeast.com theday.com thediplomat.com thedispatch.com thedriftmag.com theepochtimes.com thefashionlaw.com thefederal.com theferret.scot thefp.com thefranklinnewspost.com thegardenisland.com thegardnernews.com theglobeandmail.com theguardian.com theheadline.jp thehill.com thehindu.com thehindubusinessline.com thehub.ca theijf.org theindianalawyer.com theinformation.com theintercept.com theirishfield.ie thejakartapost.com thejc.com thejuggernaut.com thekitchn.com thelampmagazine.com thelawyer.com theleaflet.in theledger.com theloadstar.com thelogic.co themandarin.com.au themarker.com themarket.ch themercury.com.au themonthly.com.au themoscowtimes.com thenation.com thenational.scot thenationalnews.com thenationalpulse.com thenewatlantis.com thenewslens.com thenewsminute.com thenewworld.co.uk thepeterboroughexaminer.com thepointmag.com thepost.co.nz thepress.co.nz theprovince.com theqt.online thequint.com therealdeal.com therecord.com thesaturdaypaper.com.au theschooloflife.com thescottishsun.co.uk thespec.com thestage.co.uk thestar.com thestate.com thesun.co.uk thesun.ie thetablet.co.uk thetablet.org thetimes.co.uk thetimes.com thetimesherald.com theurbandeveloper.com theverge.com theweek.com thewest.com.au thewrap.com thisismoney.co.uk thueringer-allgemeine.de tidningenridsport.se tijd.be tijorifinance.com time.com timesfreepress.com timeshighereducation.com timeslive.co.za timesofindia.indiatimes.com timesunion.com tirebusiness.com tlz.de tokyo-np.co.jp toledoblade.com tomshardware.com toolshero.com topagrar.com torontosun.com totalfootballanalysis.com towardsdatascience.com townandcountrymag.com townsvillebulletin.com.au trailrunnermag.com tri-cityherald.com triathlete.com tribune.com.pk tribunedelyon.fr tribuneindia.com trouw.nl truckandbusnews.net tubantia.nl tucson.com tulsaworld.com tuttosport.com tvnewscheck.com twincities.com tygodnikpowszechny.pl tyremanmagazine.com ultimahora.es undercurrentnews.com unherd.com united.no uol.com.br usatoday.com usinenouvelle.com usmagazine.com utech-polyurethane.com utilityweek.co.uk valeursactuelles.com valueresearchonline.com vancouversun.com vanityfair.com vanityfair.it variety.com varmatin.com vccircle.com vcstar.com vegetariantimes.com velikeprice.com vg.no vibilagare.se vice.com vikatan.com ville-rail-transports.com visegradinsight.eu vl.no vn.at vn.nl vogue.co.uk vogue.com vol.at volksfreund.de volkskrant.nl volksstimme.de vosgesmatin.fr vox.com vsin.com vulture.com waikatotimes.co.nz wapt.com warontherocks.com washingtonexaminer.com washingtonpost.com washingtonsun.com washingtontimes.com watchgeneration.fr watoday.com.au watson.ch waz.de wbaltv.com wbez.org wbjournal.com wcvb.com wdsu.com weekendavisen.dk weeklytimesnow.com.au wellandtribune.ca welt.de weltkunst.de weser-kurier.de wesh.com westcoastpreps.com westernadvocate.com.au westernjournal.com westernstandard.news westhawaiitoday.com wgal.com wickedlocal.com wiesbadener-kurier.de winnipegfreepress.com wired.com wisn.com wissenschaft.de wiwo.de wjcl.com wlky.com wlwt.com wmtw.com wmur.com wohleranzeiger.ch womenshealth.de womenshealthmag.com womensrunning.com wonderzine.com worldeconomics.com worldview.ranenetwork.com wp.de wpbf.com wr.de wsj.com wtae.com wvtm13.com wwd.com wxii12.com wyborcza.biz wyborcza.pl wyff4.com wysokieobcasy.pl wz-net.de xakep.ru xiaohu.ai yahoo.com ydr.com ynet.co.il yogajournal.com yorkshirepost.co.uk zeit.de zeitzeichen.net zerohedge.com'.split(' '));
    function useUnwall(u) {
        return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
            (unwallDomains.has(u.hostname) || unwallDomains.has(u.hostname.replace(/^www\./,''))) &&
            u.pathname !== '/' && !/^\/(?:login|signin|sign-in|account|auth|oauth|checkout|subscribe|settings|logout|password)(?:\/|$)/i.test(u.pathname) &&
            !/[?&](?:token|access_token|code|password|session|signature|key)=/i.test(u.search);
    }
    // The directory is only a manual-reader capability list.
    // ArchiveToday and InternetArchive own their legacy automatic routes.
    function nextReader(href) {
        let u = new URL(href);
        const reader = u.hostname === 'unwall.app';
        for (let i=0; i<6; i++) {
            if (u.hostname === 'unwall.app') {
                const raw = u.pathname.slice(1).replace(/^https?:\/\//i,'') + u.search;
                if (!/^[a-z0-9.-]+\.[a-z]+\//i.test(raw)) return null;
                u = new URL('https://' + raw);
            } else if (u.hostname === 'web.archive.org') {
                const m = u.pathname.match(/^\/(?:web\/[^/]+\/)?(https?:\/\/.+)$/);
                if (!m) return null;
                u = new URL(m[1] + u.search);
            } else if (/^archive\.(is|today|ph|fo|li|md|vn)$/.test(u.hostname)) {
                const raw = u.searchParams.get('url') || u.searchParams.get('q');
                if (!/^https?:\/\//i.test(raw)) return null;
                u = new URL(raw);
            } else {
                if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
                u.hash = '';
                if (!reader && useUnwall(u)) return 'https://unwall.app/' + u.href.slice(8);
                return archiveTodayHosts.has(u.hostname)
                    ? 'https://archive.is/submit/?url=' + encodeURIComponent(u.href)
                    : 'https://web.archive.org/' + u.href;
            }
        }
        return null;
    }

    const excludedHosts = new Set(['web.archive.org', 'archive.is', 'archive.ph']);

    if (excludedHosts.has(hostname)) {
        return;
    }

    const archiveTodayIconUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAABTVBMVEX///8AAADz8/Pr6+vj4+Pw8PD29vaB//94eHheXl5vb2++vr6lpaUvLy9HR0d6///Y2NhlZWWfn58RERGIiIh+fn5YWFgjIyNMTExRUVGWlpbHx8ewsLAcHBySfI4wKy8iRSwtSDlgS1TVztGgkKAFDQVKuFx9/6QZQCN4+a8xck1WvY1n7b0cSjk4Jip0aXQmbyV//4qF/5ssYzVawXiF/8gTLx6B/+Ne2bljzmJw5310/6Fs66skUjyN//Yra1wQOhA5gTkgSSASLBNMl1tp4YZn3o9p1aUPJBkva1Nj08Bh4M46Kzps9mx8/3xTtWM4fkhAk2RKn3tBkHIZQj1y/95d39tvV1lCmkKK/51Gn1KB/9MKMREaPzaVgZBd2HsmOztSpnR0/8BMODho375AkYI4jo4QJyFStKpWtJEpcnIYCg4jVFACGhhImJUNUiOiAAAB30lEQVQ4jW2T+1+aUBjGX0Q5igReV97KrQhwUaOGp8202sxLhVlJuzDdshmtWf//j6MUGpfnBz7nvOd7nsP7wAGwlCACBY6i4RDpVQSSznoqHexge1CxDNDgVSqcTcyr8Xg0Grz/lQ3QVNbnwFAsLMzHi6GlXNgjMr9QyNpAJMMGncDEk2Hbbsl3AkDR6qE0H9uRLK+UCeL1m9V5NeIQM2CNXxdEqfJ2Q96cVUPO0vNz652yvfNeUKsq3k1TNvDisMV/UD7uCDVpr97A+4QPWD1QDj99bh61Wu1OVz4+2fQCp5rWU8Szfr9/fnHZwGiQcAPkQU/T1g+3BUkaj+tYx1df3MDa157Wa54ptZog6dWGjrlFN7CsKcq370fWftVodJGlgRvI/xBFsVMVxXK5LPPD4WCQdgOjn4IgNVtjVTUwqj85/HIDBSuB2vX10ysaWEaY4248bfKS1UB33G7v/j6eoAZ3m/IAo3Njr0JUJpPbiWnecVzaF3Wp3t34c2ElgIbocWrGfQDwho47WOfu7zh0T/s/FsBfK2IZnUzR1UMGggAYlfan5sOjeUNBMABAFpliwal6AIqh2ViSpmNsLp/wAVSMTTKUPS9kc2zx+Z90APKFtiH473YHXv/8DPgHzf5GQr2yBUMAAAAASUVORK5CYII=';
    const archiveTodayIconSymbol = Symbol('archiveTodayIconElement');

    function createArchiveTodayIconWrapper() {
        const wrapper = document.createElement('span');
        wrapper.className = 'agi-archive-today-icon';
        wrapper.style.display = 'inline-block';
        wrapper.style.verticalAlign = 'middle';
        wrapper.style.lineHeight = '1';
        wrapper.style.margin = '0 4px';
        
        const icon = document.createElement('img');
        icon.src = archiveTodayIconUrl;
        icon.alt = 'Archive Today';
        icon.style.width = '16px';
        icon.style.height = '16px';
        icon.style.borderRadius = '2px';
        icon.style.display = 'block';
        icon.style.margin = '0';

        wrapper.appendChild(icon);
        return wrapper;
    }

    function removeArchiveTodayIcon(link) {
        const existing = link[archiveTodayIconSymbol];
        if (existing) {
            if (typeof existing.remove === 'function') {
                existing.remove();
            } else if (existing.parentNode) {
                existing.parentNode.removeChild(existing);
            }
            delete link[archiveTodayIconSymbol];
        }
    }

    function addArchiveTodayIcon(link) {
        if (link[archiveTodayIconSymbol]) {
            return;
        }

        const wrapper = createArchiveTodayIconWrapper();
        link.insertBefore(wrapper, link.firstChild);
        link[archiveTodayIconSymbol] = wrapper;
    }

    function updateArchiveTodayIcon(link) {
        if (!(link instanceof HTMLAnchorElement)) {
            return;
        }

        const href = link.getAttribute('href');
        if (!href) {
            removeArchiveTodayIcon(link);
            return;
        }

        let url;
        try {
            url = new URL(href, document.baseURI);
        } catch (error) {
            removeArchiveTodayIcon(link);
            return;
        }

        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            removeArchiveTodayIcon(link);
            return;
        }

        const linkHost = url.hostname.toLowerCase();
        if (archiveTodayHosts.has(linkHost)) {
            addArchiveTodayIcon(link);
        } else {
            removeArchiveTodayIcon(link);
        }
    }

    function updateArchiveTodayIconsInRoot(root) {
        if (!root || typeof root.querySelectorAll !== 'function') {
            return;
        }

        const links = root.querySelectorAll('a[href]');
        for (let i = 0; i < links.length; i += 1) {
            updateArchiveTodayIcon(links[i]);
        }
    }

    function processAddedNode(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE || node.closest?.('mjx-container')) {
            return;
        }

        const element = node;
        const tagName = element.tagName ? element.tagName.toUpperCase() : '';
        if (tagName === 'A' && element.hasAttribute('href')) {
            updateArchiveTodayIcon(element);
        }

        updateArchiveTodayIconsInRoot(element);
    }

    function initializeArchiveTodayLinkIcons() {
        if (!document.body) {
            return;
        }

        updateArchiveTodayIconsInRoot(document);

        const observer = new MutationObserver((mutationsList) => {
            for (let i = 0; i < mutationsList.length; i += 1) {
                const mutation = mutationsList[i];
                // MathJax renderer mutations do not add outbound article links.
                if (mutation.target?.closest?.('mjx-container')) continue;
                if (mutation.type === 'childList') {
                    const addedNodes = mutation.addedNodes;
                    for (let j = 0; j < addedNodes.length; j += 1) {
                        processAddedNode(addedNodes[j]);
                    }
                } else if (mutation.type === 'attributes' &&
                           mutation.attributeName === 'href' &&
                           mutation.target &&
                           mutation.target.tagName &&
                           mutation.target.tagName.toUpperCase() === 'A') {
                    updateArchiveTodayIcon(mutation.target);
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['href'],
        });
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    onDocumentReady(initializeArchiveTodayLinkIcons);

    if (floatingMenuDisabled()) return;

    function createFloatingGoButton() {
        if (!document.body) {
            return;
        }

        const goButton = document.createElement('button');
        goButton.type = 'button';
        goButton.textContent = '→';
        const destination = nextReader(window.location.href);
        if (!destination) return;
        const readerHost = new URL(destination).hostname;
        goButton.title = readerHost === 'unwall.app' ? 'Unwall supported — open reader' : readerHost;
        if (readerHost === 'unwall.app') {
            // Override the shared menu's border reset without changing its size.
            goButton.style.setProperty('border', '2px solid #75d8ff', 'important');
        }
        goButton.addEventListener('click', () => {
            const target = nextReader(window.location.href);
            if (target) window.location.assign(target);
        });
        registerFloatingButton('archive', goButton);
    }

    onDocumentReady(createFloatingGoButton);
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: AllGoInternetArchive failed", error); }
    }
    // END BUNDLED AllGoInternetArchive
    // BEGIN BUNDLED InternetArchive
    if (applies(["https://web.archive.org/*","https://fortune.com/*","https://nautil.us/*","https://www.australiangeographic.com.au/*","https://www.bbc.com/*","https://www.cnbc.com/*","https://www.lrb.co.uk/*","https://www.scientificamerican.com/*","https://www.rawstory.com/*","https://www.scmp.com/*","https://www.smh.com.au/*","https://www.thetimes.com/*","https://www.theverge.com/*","https://www.washingtonpost.com/*"], ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["https://web.archive.org/*","https://fortune.com/*","https://nautil.us/*","https://www.australiangeographic.com.au/*","https://www.bbc.com/*","https://www.cnbc.com/*","https://www.lrb.co.uk/*","https://www.scientificamerican.com/*","https://www.rawstory.com/*","https://www.scmp.com/*","https://www.smh.com.au/*","https://www.thetimes.com/*","https://www.theverge.com/*","https://www.washingtonpost.com/*"], excludes: ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"InternetArchive Redirect","version":"2026-12-31_1.5.31","namespace":"http://tampermonkey.net/","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU

    if (window.location.hostname === 'web.archive.org') {
        const match = window.location.href.match(/^https?:\/\/web\.archive\.org\/(?:web\/[^/]+\/)?(https?:\/\/.+)$/i);
        if (match && !floatingMenuDisabled()) {
            const mount = () => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = '→';
                button.title = 'Archive.today';
                button.addEventListener('click', () => {
                    let source = match[1];
                    for (let i=0; i<5; i++) {
                        const next = source.replace(/^https?:\/\/unwall\.app\/(?:https?:\/\/)?/i,'https://')
                            .replace(/^https?:\/\/web\.archive\.org\/(?:web\/[^/]+\/)?(?=https?:\/\/)/i,'');
                        if (next === source) break;
                        source = next;
                    }
                    window.location.assign('https://archive.is/submit/?url=' + encodeURIComponent(source.split('#')[0]));
                });
                registerFloatingButton('archive', button);
            };
            if (document.body) mount();
            else document.addEventListener('DOMContentLoaded', mount, {once:true});
        }

        // 等待 DOM 完全載入後再執行
        window.addEventListener('load', function () {
            try {
                let timer;

                function handleWmIppBase() {
                    const wmIppBase = document.getElementById('wm-ipp-base');
                    if (wmIppBase) {
                        wmIppBase.style = 'display: none !important';
                        console.log('已成功隱藏標題列元素');
                        return true;
                    }
                    console.log('尚未找到標題列元素，繼續等待...');
                    return false;
                }

                // 設定 MutationObserver 監控 DOM 變化
                const observer = new MutationObserver((mutations, obs) => {
                    if (handleWmIppBase()) {
                        console.log('成功：停止監控 DOM 變化');
                        obs.disconnect(); // 成功後停止觀察
                        clearTimeout(timer);
                    }
                });

                observer.observe(document.documentElement, {
                    childList: true,
                    subtree: true
                });

                // 設定 10 秒後停止觀察
                timer = setTimeout(() => {
                    observer.disconnect();
                    console.log('觀察超時：停止監控 DOM 變化');
                }, 10000);

            } catch (error) {
                console.error('執行腳本時發生錯誤:', error);
            }
        });
        return;
    }

    // Generated from the public UnWall directory by scripts/update-unwall.py.
    const unwallDomains = new Set('bbc.com cnbc.com fortune.com lrb.co.uk nautil.us rawstory.com scientificamerican.com scmp.com smh.com.au thetimes.com theverge.com washingtonpost.com'.split(' '));
    function useUnwall(u) {
        return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
            (unwallDomains.has(u.hostname) || unwallDomains.has(u.hostname.replace(/^www\./,''))) &&
            u.pathname !== '/' && !/^\/(?:login|signin|sign-in|account|auth|oauth|checkout|subscribe|settings|logout|password)(?:\/|$)/i.test(u.pathname) &&
            !/[?&](?:token|access_token|code|password|session|signature|key)=/i.test(u.search);
    }
    function redirectOnce() {
        const history = window.history;
        if (window.self !== window.top || history.state?.tmArticleSource === window.location.href ||
            window.performance?.getEntriesByType?.('navigation')[0]?.type === 'back_forward') return;
        let left = false, timer;
        const cancel = () => { if (timer !== undefined) window.clearTimeout(timer); };
        window.addEventListener('pagehide', () => { left = true; cancel(); }, {once:true});
        const go = () => {
            cancel();
            if (left) return;
            // Publishers can normalize query parameters while loading. Resolve
            // the actual current URL, and do not mark an unfinished navigation.
            const u = new URL(window.location.href);
            u.hash = '';
            if (unwallDomains.has(u.hostname.replace(/^www\./,'')) && !useUnwall(u)) return;
            const target = useUnwall(u) ? 'https://unwall.app/' + u.href.slice(8)
                : 'https://web.archive.org/' + u.href;
            const source = window.location.href;
            const state = {...history.state, tmArticleSource:source};
            // Chromium replaces the initial entry when navigation starts
            // before load. Reserve a same-URL entry and replace just that
            // entry, so a stalled resource cannot lose the original page.
            if (document.readyState !== 'complete') {
                try {
                    history.replaceState(state, '', source);
                    history.pushState(state, '', source);
                } catch (_) { return; } // Normal load can still retry.
                left = true;
                window.location.replace(target);
            } else {
                try { history.replaceState(state, '', source); } catch (_) {}
                left = true;
                window.location.assign(target);
            }
        };
        // Navigate shortly after DOM readiness instead of waiting for images,
        // ads, or analytics. A brief grace period accommodates URL normalization;
        // if load completes sooner, retain the native assign/history behavior.
        const ready = () => { timer = window.setTimeout(go, 150); };
        if (document.readyState === 'complete') go();
        else {
            window.addEventListener('load', () => window.setTimeout(go, 0), {once:true});
            if (document.readyState === 'loading')
                document.addEventListener('DOMContentLoaded', ready, {once:true});
            else ready();
        }
    }
    const u = new URL(window.location.href);
    u.hash = '';
    if (unwallDomains.has(u.hostname.replace(/^www\./,'')) && !useUnwall(u)) return;
    redirectOnce();
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: InternetArchive failed", error); }
    }
    // END BUNDLED InternetArchive
    // BEGIN BUNDLED ForceMobileView
    if (applies(["https://news.ycombinator.com/item?*","https://archive.is/*","https://paulbourke.net/*","https://www.paulbourke.net/*","*://*/*"], ["*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["https://news.ycombinator.com/item?*","https://archive.is/*","https://paulbourke.net/*","https://www.paulbourke.net/*","*://*/*"], excludes: ["*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Force Mobile View","version":"2026-12-25_2.1.39","namespace":"http://tampermonkey.net/","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // Keep both GitHub Pages hosts and Vercel excluded from layout changes.
    // Only the exact official Pages updater may open userscript tabs.
    const isPagesHost = location.hostname === 'christorng.idv.tw'
        || location.hostname === 'christorng.github.io';
    if (isPagesHost || location.hostname === 'vercel.app' || location.hostname.endsWith('.vercel.app')) {
        const isUpdater = isPagesHost && location.protocol === 'https:'
            && location.pathname === '/TampermonkeyScripts/tests/SharedFloatingMenuUpdates/index.html';
        if (isUpdater && typeof GM_openInTab === 'function') {
            const files = new Set([
                'TranslatePreformattedText.user.js',
                'AllGoInternetArchive.user.js',
                'InternetArchive.user.js',
                'ForceMobileView.user.js',
                'ForceDarkMode.user.js'
            ]);
            document.addEventListener('click', (event) => {
                if (!event.target || !event.target.closest
                    || !event.target.closest('#open-all')) return;
                const links = Array.from(document.querySelectorAll('#links a[href]'));
                const urls = links.map((link) => {
                    try { return new URL(link.href); }
                    catch (_) { return null; }
                });
                const names = urls.map((url) => url && url.pathname.split('/').pop());
                // No arbitrary open-URL bridge: exact repository, ref, and five files.
                const valid = urls.length === files.size
                    && names.every((name) => files.has(name))
                    && new Set(names).size === files.size
                    && urls.every((url) => url && url.origin === 'https://github.com'
                        && url.pathname.startsWith('/ChrisTorng/TampermonkeyScripts/raw/refs/heads/')
                        && url.pathname.endsWith('/src/' + url.pathname.split('/').pop())
                        && !url.search && !url.hash);
                if (!valid) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                for (const url of urls) GM_openInTab(url.href, { active: false, insert: true });
                const status = document.getElementById('status');
                if (status) status.textContent =
                    'Requested five Tampermonkey update tabs. Confirm Update separately in each tab.';
            }, true);
        }
        return;
    }

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU

    if (window !== window.top || floatingMenuDisabled()) return;

    const STYLE_ID = 'tm-force-width-style';
    const DEFAULT_MIN_FONT_SIZE_PX = 12;
    const MAX_MIN_FONT_SIZE_PX = 40;
    const PORTRAIT_MAX_CHARS = 20;
    const LANDSCAPE_MAX_CHARS = 40;
    const MIN_LINE_HEIGHT_RATIO = 1.4;
    const MIN_FONT_FLAG_ATTR = 'data-tm-force-width-min-font';
    const MIN_FONT_VALUE_ATTR = 'data-tm-force-width-font-value';
    const MIN_FONT_PRIORITY_ATTR = 'data-tm-force-width-font-priority';
    const MIN_LINE_HEIGHT_VALUE_ATTR = 'data-tm-force-width-line-height-value';
    const MIN_LINE_HEIGHT_PRIORITY_ATTR = 'data-tm-force-width-line-height-priority';
    const MIN_LINE_HEIGHT_ONLY_FLAG_ATTR = 'data-tm-force-width-min-line-height-only';
    const MIN_LINE_HEIGHT_ONLY_VALUE_ATTR = 'data-tm-force-width-min-line-height-only-value';
    const MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR = 'data-tm-force-width-min-line-height-only-priority';
    const SPACING_FLAG_ATTR = 'data-tm-force-width-spacing-trimmed';
    const SPACING_MARGIN_LEFT_ATTR = 'data-tm-force-width-margin-left';
    const SPACING_MARGIN_LEFT_PRIORITY_ATTR = 'data-tm-force-width-margin-left-priority';
    const SPACING_MARGIN_RIGHT_ATTR = 'data-tm-force-width-margin-right';
    const SPACING_MARGIN_RIGHT_PRIORITY_ATTR = 'data-tm-force-width-margin-right-priority';
    const SPACING_PADDING_LEFT_ATTR = 'data-tm-force-width-padding-left';
    const SPACING_PADDING_LEFT_PRIORITY_ATTR = 'data-tm-force-width-padding-left-priority';
    const SPACING_PADDING_RIGHT_ATTR = 'data-tm-force-width-padding-right';
    const SPACING_PADDING_RIGHT_PRIORITY_ATTR = 'data-tm-force-width-padding-right-priority';
    const SPACING_TARGET_SELECTOR = 'main, article, section, div, aside, header, footer, nav, ul, ol, li, p, blockquote, pre, figure, table';
    const MAX_SIDE_SPACING_PX = 2;
    let isEnabled = false;
    let styleObserver;
    let isObserving = false;
    let currentMinFontSizePx = null;
    let resizeTimer;
    let autoMode = false;
    let autoRestoreError = false;
    let autoTimer = null;
    const AUTO_STYLE_ID = 'tm-force-mobile-auto-style';
    const AUTO_STORAGE = 'tm-force-mobile-auto-v2:' + location.hostname.toLowerCase();
    const AUTO_FAILURE = 'tm-force-mobile-failed:' + location.pathname + location.search;

    const AUTO_FAILURE_V2 = 'tm-force-mobile-failed-v2:' + location.pathname + location.search;
    const isScottBlog = /^(?:www\.)?scottaaronson\.blog$/i.test(location.hostname);
    const isDataExplorer = location.hostname.toLowerCase() === 'data.stackexchange.com';
    // Archive snapshots contain an independent toolbar and captured-site document.
    // Auto-enlarge only their #CONTENT, keeping the archive toolbar unchanged.
    const isArchiveSnapshot = /^archive\.(?:is|ph|today|md|li)$/i.test(location.hostname);
    // Raw .txt documents commonly arrive without a viewport and shrink every
    // 38px floating control to roughly 14 visible pixels on Android.
    const isPlainTextUrl = /\.txt$/i.test(location.pathname);
    const SIMPLE_PRE_STORAGE = 'tm-force-mobile-simple-pre:' + location.pathname + location.search;
    function simplePreReloadRequested() {
        try { return sessionStorage.getItem(SIMPLE_PRE_STORAGE) === 'yes'; }
        catch (_) { return false; }
    }
    let earlyReflow = false;

    // Hacker News listing/profile pages should keep their own compact layout.
    // The explicit auto-enable rule is reserved for numeric story comment IDs.
    function isHackerNewsNonDiscussion() {
        return location.hostname.toLowerCase() === 'news.ycombinator.com'
            && (location.pathname !== '/item'
                || !/^\d+$/.test(new URLSearchParams(location.search).get('id') || ''));
    }

    // HN discussions use a stable table layout, including comments inserted
    // during parsing and native translation. CSS can size them without a
    // per-element computed-style read/write loop.
    const isHackerNewsDiscussion = location.hostname.toLowerCase() === 'news.ycombinator.com'
        && !isHackerNewsNonDiscussion();

    function isAndroidBrowser() {
        return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
    }

    function canStartEarlyReflow() {
        if (!isAndroidBrowser()) return false;
        try {
            if (localStorage.getItem(AUTO_STORAGE) === 'off'
                || sessionStorage.getItem(AUTO_FAILURE_V2) === 'failed') return false;
            return isScottBlog || isDataExplorer || isPlainTextUrl || simplePreReloadRequested();
        } catch (_) {
            return isScottBlog || isDataExplorer || isPlainTextUrl;
        }
    }

    function installEarlyReflow() {
        if (!document.head) return false;
        if (isScottBlog) {
            // The captured legacy theme has a 760px page, a 200px image
            // header and no viewport. Reflow before first layout, only on
            // this verified host; do not enable the generic font multiplier.
            const authored = document.querySelector('meta[name="viewport"]');
            if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return true;
            if (!authored) {
                const meta = document.createElement('meta');
                meta.setAttribute('name', 'viewport');
                meta.setAttribute('content', 'width=device-width, initial-scale=1');
                meta.setAttribute('data-tm-force-mobile-auto', 'true');
                document.head.appendChild(meta);
            }
            if (!document.getElementById(AUTO_STYLE_ID)) {
                const style = document.createElement('style');
                style.id = AUTO_STYLE_ID;
                style.textContent = `
                    html, body { max-width: 100% !important; min-width: 0 !important;
                        -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }
                    body { margin: 0 !important; font-size: 16px !important; line-height: 1.5 !important; }
                    body #page { box-sizing: border-box !important; width: 100% !important;
                        max-width: 100% !important; margin: 0 auto !important;
                        background-image: none !important; background-color: #fff; }
                    body #header, body #headerimg { box-sizing: border-box !important;
                        width: 100% !important; height: auto !important; margin: 0 !important;
                        min-height: 0 !important; background-size: cover !important; }
                    body #headerimg { padding: 16px 8px !important; }
                    body #headerimg h1 { margin: 0 0 6px !important; padding: 0 !important;
                        font-size: 25px !important; line-height: 1.2 !important; overflow-wrap: anywhere !important; }
                    body #headerimg .description { font-size: 12px !important;
                        line-height: 1.4 !important; overflow-wrap: anywhere !important; }
                    body #headerimg .description font { font-size: inherit !important; line-height: inherit !important; }
                    body #content, body .widecolumn, body .narrowcolumn, body #sidebar, body #footer {
                        box-sizing: border-box !important; width: 100% !important; max-width: 100% !important;
                        min-width: 0 !important; margin: 0 !important; padding: 10px 12px !important;
                        float: none !important; clear: both !important; }
                    /* Each column is at most one viewport. Allow the document
                       to scroll horizontally instead of compressing or overlaying columns. */
                    html, body { overflow-x: auto !important; }
                    body #page:has(> #sidebar) {
                        display: grid !important;
                        grid-template-columns: repeat(2, minmax(0, 100vw)) !important;
                        grid-template-rows: auto auto auto auto !important;
                        align-items: start !important;
                        width: 200vw !important; max-width: none !important;
                    }
                    body #page:has(> #sidebar) > #header { grid-column: 1 / -1; grid-row: 1; width: 100vw !important; }
                    body #page:has(> #sidebar) > hr { display: none !important; }
                    body #page:has(> #sidebar) > #content { grid-column: 1; grid-row: 2; }
                    body #page:has(> #sidebar) > #sidebar {
                        grid-column: 2; grid-row: 2; position: static !important;
                        inset: auto !important; width: 100% !important;
                        max-width: 100vw !important; padding: 10px 12px !important;
                        overflow-wrap: anywhere !important; font-size: 16px !important;
                    }
                    body #page:has(> #sidebar) > #footer { grid-column: 1 / -1; grid-row: 3; width: 100vw !important; }
                    body #sidebar img, body #sidebar iframe, body #sidebar input,
                    body #sidebar select { box-sizing: border-box !important; max-width: 100% !important; }
                    body #content { font-size: 16px !important; line-height: 1.5 !important; }
                    body #content h2 { font-size: 23px !important; line-height: 1.3 !important; }
                    body #content .entry p, body #content .commentlist p { font-size: 16px !important;
                        line-height: 1.55 !important; overflow-wrap: anywhere !important; }
                    body #content img, body #content video, body #content iframe { max-width: 100% !important; }
                    body #content img { height: auto !important; }
                    body #content pre, body #content mjx-container[display="true"] {
                        max-width: 100% !important; overflow-x: auto !important; }
                    body #content .navigation { display: flow-root !important; overflow-wrap: anywhere !important; }
                    body #content .alignleft, body #content .alignright { max-width: 48% !important; }
                    body #content .commentlist { padding-left: 16px !important; overflow-wrap: anywhere !important; }
                    body #content .commentlist ul, body #content .commentlist ol { padding-left: 12px !important; }
                    body #content textarea { box-sizing: border-box !important; max-width: 100% !important; }
                `;
                document.head.appendChild(style);
            }
            earlyReflow = true;
            autoMode = true;
            isEnabled = true;
            return true;
        }
        if ((isPlainTextUrl || simplePreReloadRequested()) && !isDataExplorer) {
            // Set the viewport before the browser's first text-inflation pass.
            // Do not rewrite the PRE or body: the translation userscript owns
            // only temporary, reversible text-node substitution.
            const authored = document.querySelector('meta[name="viewport"]');
            if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return false;
            if (!authored) {
                const meta = document.createElement('meta');
                meta.setAttribute('name', 'viewport');
                meta.setAttribute('content', 'width=device-width, initial-scale=1');
                meta.setAttribute('data-tm-force-mobile-auto', 'true');
                document.head.appendChild(meta);
            }
            if (!document.getElementById(AUTO_STYLE_ID)) {
                const style = document.createElement('style');
                style.id = AUTO_STYLE_ID;
                style.textContent = `
                    html, body { -webkit-text-size-adjust: 100% !important;
                        text-size-adjust: 100% !important; }
                    body > pre,
                    body > [data-tm-translatable-pre-wrapper] > pre,
                    body > [data-tm-translatable-pre-wrapper] > [data-tm-translatable-pre-converted] {
                        max-width: 100% !important;
                        white-space: pre-wrap !important; overflow-wrap: anywhere !important;
                        font-size: 15px !important; line-height: 1.45 !important; }
                `;
                document.head.appendChild(style);
            }
            earlyReflow = true;
            autoMode = true;
            isEnabled = true;
            return true;
        }
        // If Data Explorer adopts a genuine mobile layout later, leave that authored viewport alone.
        const authored = document.querySelector('meta[name="viewport"]');
        if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return true;
        if (!authored) {
            const meta = document.createElement('meta');
            meta.setAttribute('name', 'viewport');
            meta.setAttribute('content', 'width=device-width, initial-scale=1');
            meta.setAttribute('data-tm-force-mobile-auto', 'true');
            document.head.appendChild(meta);
        }
        const style = document.createElement('style');
        style.id = AUTO_STYLE_ID;
        style.textContent = "\nhtml, body { max-width: 100% !important; min-width: 0 !important;\n  -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }\nbody { font-size: 15px !important; line-height: 1.45 !important; }\nbody p, body li, body blockquote, body article, body section,\nbody h1, body h2, body h3, body h4, body h5, body h6 {\n  line-height: 1.45 !important; height: auto !important; max-height: none !important;\n  overflow-wrap: break-word !important; }\nbody img, body video { max-width: 100% !important; height: auto !important; }\nbody .page, body #topbar .page, body .footerwrap,\nbody #mainbar, body #mainbar-full, body #sidebar,\nbody #query, body #queryText, body #queryText #queryInfo,\nbody #query #aboutSite, body #queryText #aboutSite,\nbody #query-results, body #query-results .subheader .group, body #execution-stats,\nbody #resultsetStats, body #footer-menu, body #metadata .info, body #graph {\n  box-sizing: border-box !important; width: 100% !important;\n  min-width: 0 !important; max-width: 100% !important;\n  margin-left: 0 !important; margin-right: 0 !important; }\nbody .page { padding-left: 6px !important; padding-right: 6px !important; }\nbody #mainbar, body #mainbar-full, body #sidebar,\nbody #queryText #queryInfo, body #query #aboutSite, body #queryText #aboutSite {\n  float: none !important; clear: both !important; }\nbody #header, body #queryText, body #queryText .title,\nbody #query-results .subheader {\n  display: flow-root !important; height: auto !important; min-height: 0 !important; }\nbody #header #logo { max-width: 100% !important; }\nbody #header #menu, body #header .menu,\nbody #header .navigation-links, body #topbar .topbar-links {\n  max-width: 100% !important; height: auto !important; line-height: 1.45 !important;\n  white-space: normal !important; }\nbody #queryText .title h2, body #queryText .title p {\n  float: none !important; clear: both !important; max-width: 100% !important;\n  height: auto !important; line-height: 1.45 !important;\n  white-space: normal !important; overflow-wrap: anywhere !important; }\nbody #query-results .panel, body #query-results .slick-viewport,\nbody .CodeMirror, body .CodeMirror-wrapping, body #sql {\n  box-sizing: border-box !important; max-width: 100% !important; }\nbody pre, body .CodeMirror-scroll, body .slick-viewport {\n  max-width: 100% !important; overflow-x: auto !important; }\nbody .CodeMirror { font-size: 14px !important; line-height: 1.4 !important; }\nbody #graph { overflow-x: auto !important; }\nbody #topbar .page, body #topbar .topbar-links,\nbody #topbar .search-form, body #header #search { max-width: 100% !important; }\nbody #header #search, body #topbar .search-form { float: none !important; clear: both !important; }\nbody #topbar input[type=\"text\"], body #topbar input {\n  box-sizing: border-box !important; max-width: 100% !important; }\nbody #footer, body .footerwrap { overflow-wrap: anywhere !important; }\n/* Header CSS has an independent 710px-wide, floated navigation bar. */\nbody #header #logo {\n  float: none !important; clear: both !important;\n  width: min(230px, 100%) !important; max-width: 100% !important;\n  margin-top: 4px !important; margin-bottom: 4px !important;\n}\nbody nav.primary {\n  box-sizing: border-box !important; float: none !important; clear: both !important;\n  display: block !important; width: 100% !important; min-width: 0 !important;\n  max-width: 100% !important; padding: 0 !important; margin: 0 !important;\n}\nbody nav.primary .nav {\n  float: none !important; width: 100% !important; max-width: 100% !important;\n  font-size: 100% !important;\n}\nbody nav.primary .nav ul {\n  display: flex !important; flex-wrap: wrap !important; gap: 4px !important;\n  margin: 0 !important; padding: 0 !important; width: 100% !important;\n  line-height: normal !important;\n}\nbody nav.primary .nav li {\n  float: none !important; display: inline-block !important;\n  margin: 0 !important; line-height: 1.45 !important;\n  width: auto !important; max-width: 100% !important;\n}\nbody nav.primary .nav a {\n  display: block !important; height: auto !important; min-height: 0 !important;\n  font-size: 15px !important; line-height: 1.45 !important;\n  padding: 5px 8px !important; white-space: normal !important;\n}\nbody .subheader, body .subheader h2 {\n  height: auto !important; min-height: 0 !important; line-height: 1.45 !important;\n}\nbody .subheader h2, body #tabs, body .miniTabs { float: none !important; clear: both !important; }\nbody #tabs a, body .miniTabs a {\n  display: inline-block !important; float: none !important;\n  width: auto !important; height: auto !important; min-height: 0 !important;\n  line-height: 1.4 !important; margin: 3px !important; padding: 4px 6px !important;\n}\n/* Keep very long result table cells inside their own scrolling region. */\nbody #query-results .panel { max-width: 100% !important; overflow-x: auto !important; }\n\nbody #topbar .page { display: flow-root !important; }\n";
        document.head.appendChild(style);
        earlyReflow = true;
        autoMode = true;
        isEnabled = true;
        return true;
    }

    // Set the viewport before the first browser layout to avoid a second text-inflation pass.
    if (canStartEarlyReflow() && !installEarlyReflow()) {
        const earlyObserver = new MutationObserver(() => {
            if (installEarlyReflow()) earlyObserver.disconnect();
        });
        earlyObserver.observe(document, { childList: true, subtree: true });
    }



    // The automatic path deliberately avoids the legacy body * layout overrides.
    // A reversible viewport adjustment is only attempted for a scaled-down desktop layout.
    function mobileAutoEligible() {
        if (isArchiveSnapshot || isHackerNewsNonDiscussion()) return false;
        if (!shouldEnforceMinFontSize() || !document.body || document.hidden) return false;
        const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
        return /Android/i.test(agent) || (!agent && window.innerWidth <= 1100);
    }

    function autoDisabledByUser() {
        try {
            return window.localStorage.getItem(AUTO_STORAGE) === 'off'
                || sessionStorage.getItem(AUTO_FAILURE) === 'failed';
        } catch (_) {
            return false;
        }
    }

    function setAutomaticPreference(disabled) {
        try {
            if (disabled) window.localStorage.setItem(AUTO_STORAGE, 'off');
            else window.localStorage.removeItem(AUTO_STORAGE);
        } catch (_) { /* Ignore unavailable site storage. */ }
    }

    function scaledPageMetrics() {
        const vv = window.visualViewport;
        const scale = vv && Number.isFinite(vv.scale) ? vv.scale : 1;
        const layoutWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
        const physicalWidth = (window.screen && window.screen.width)
            || (vv && vv.width && vv.scale ? vv.width * vv.scale : 0)
            || layoutWidth;
        return { scale, layoutWidth, physicalWidth,
            legacy: scale < 0.85 && layoutWidth > physicalWidth * 1.4 };
    }

    function ownReadableText(element) {
        if (element.childNodes) {
            return Array.from(element.childNodes).filter((child) => child.nodeType === 3)
                .map((child) => child.textContent || '').join('').trim();
        }
        return (element.textContent || '').trim();
    }

    // Graphics and formula renderers own their internal coordinate systems.
    const GRAPHIC_TAGS = ['svg', 'math', 'mjx-container'];
    const GRAPHIC_CLASSES = ['MathJax', 'MathJax_Display', 'MathJax_SVG',
        'MathJax_CHTML', 'MathJax_Preview', 'katex', 'katex-display'];
    const GRAPHIC_ROOTS = [...GRAPHIC_TAGS, ...GRAPHIC_CLASSES.map(name => '.' + name)];
    const GRAPHIC_EXCLUSION = ':not(:where(' +
        GRAPHIC_ROOTS.flatMap(selector => [selector, selector + ' *']).join(', ') + '))';
    const outsideGraphics = selectors => selectors.split(',').map(selector =>
        selector.trim() + GRAPHIC_EXCLUSION).join(', ');
    const pinnedDiagramFonts = new Map();

    // Enlarge standalone article figures, not inline icons, formula SVGs,
    // or multiple side-by-side illustrations. The viewBox/intrinsic aspect
    // ratio scales the entire graphic without changing any internal text.
    function figureFitStyle() {
        const svg = 'figure > svg[viewBox]:only-of-type:not(:where(' +
            GRAPHIC_ROOTS.map(selector => selector + ' *').join(', ') + '))';
        // A mixed-media figure may intentionally arrange several panels.
        const singleMedia = ':not(figure:has(> :is(svg, img, picture, a) ~ :is(svg, img, picture, a)) *)';
        return '@media (max-width: 768px), (pointer: coarse) { ' +
            [svg, ...['figure > img:only-of-type', 'figure > picture:only-of-type > img',
                'figure > a:only-of-type > img:only-of-type'].map(selector => selector + GRAPHIC_EXCLUSION)]
                .map(selector => selector + singleMedia).join(', ') +
            ' { width: 100% !important; max-width: min(100%, 100vw) !important;' +
            ' height: auto !important; max-height: none !important; } }';
    }

    function isGraphicRoot(element) {
        return GRAPHIC_TAGS.includes((element.tagName || '').toLowerCase()) ||
            GRAPHIC_CLASSES.some(name => element.classList?.contains(name));
    }

    function isProtectedGraphic(element) {
        for (let node = element; node; node = node.parentElement) {
            if (isGraphicRoot(node)) return true;
        }
        return false;
    }

    // Preserve inherited typography before enlarging surrounding HTML.
    // Keep all authored child styles and coordinate systems unchanged.
    function preserveDiagramTypography(root) {
        if (!root) return;
        const diagrams = [];
        if ((root.tagName || '').toLowerCase() === 'svg') diagrams.push(root);
        if (root.querySelectorAll) diagrams.push(...root.querySelectorAll('svg'));
        for (const svg of diagrams) {
            if (pinnedDiagramFonts.has(svg) || isProtectedGraphic(svg.parentElement) ||
                !isArchiveReadingElement(svg) || !svg.querySelector('text, foreignObject')) continue;
            const css = window.getComputedStyle(svg);
            const original = ['font-size', 'line-height'].map(name =>
                [name, svg.style.getPropertyValue(name), svg.style.getPropertyPriority(name)]);
            const fontSize = css.fontSize, lineHeight = css.lineHeight;
            pinnedDiagramFonts.set(svg, original);
            if (Number.isFinite(Number.parseFloat(fontSize))) {
                svg.style.setProperty('font-size', fontSize, 'important');
            }
            if (lineHeight) svg.style.setProperty('line-height', lineHeight, 'important');
        }
    }

    function restoreDiagramTypography() {
        for (const [svg, properties] of pinnedDiagramFonts) {
            for (const [name, value, priority] of properties) {
                if (value) svg.style.setProperty(name, value, priority);
                else svg.style.removeProperty(name);
            }
        }
        pinnedDiagramFonts.clear();
    }

    function isReadingElement(element) {
        if (!element || !element.tagName || isProtectedGraphic(element)) return false;
        for (let parent = element; parent && parent !== document.body; parent = parent.parentElement) {
            const tag = parent.tagName;
            if (['NAV', 'FOOTER', 'BUTTON', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS', 'IFRAME', 'INPUT', 'TEXTAREA'].includes(tag)) return false;
            if (parent.id === FLOATING_MENU_ID || parent.id === AUTO_STYLE_ID ||
                (parent.classList && (parent.classList.contains('CodeMirror') || parent.classList.contains('monaco-editor')))) return false;
        }
        const css = window.getComputedStyle(element);
        if (css.display === 'none' || css.visibility === 'hidden') return false;
        if (typeof element.getClientRects === 'function' && element.getClientRects().length === 0) return false;
        return true;
    }

    function sampleReadingText(scale) {
        const candidates = document.body.querySelectorAll('p, li, td, th, blockquote, pre, span, div, a, label, h1, h2, h3');
        let all = 0, tiny = 0, count = 0;
        for (const element of candidates) {
            if (count >= 260 || all >= 10000) break;
            if (!isReadingElement(element)) continue;
            const content = ownReadableText(element).replace(/\s+/g, ' ');
            if (content.length < 8) continue;
            const size = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(size) || size <= 0) continue;
            const weight = Math.min(content.length, 300);
            all += weight;
            if (size * scale < 13.5) tiny += weight;
            count += 1;
        }
        return { all, tiny, count, ratio: all ? tiny / all : 0 };
    }

    function detectUnreadableMobilePage() {
        const geometry = scaledPageMetrics();
        const text = sampleReadingText(geometry.scale);
        // Desktop pages shrunk by the browser need less text to establish confidence.
        const legacy = geometry.legacy && text.all >= 60 && text.count >= 2 && text.ratio >= 0.55;
        // Normal mobile pages require sustained, text-heavy evidence; never trigger on a tiny caption.
        const tinyText = !geometry.legacy && geometry.scale >= 0.95
            && text.all >= 180 && text.count >= 3 && text.ratio >= 0.8;
        return { needed: legacy || tinyText, legacy, geometry, text };
    }

    function setAutomaticButtonState() {
        const button = document.querySelector('[data-floating-tool="mobile"]');
        if (!button) return;
        button.setAttribute('aria-pressed', String(isEnabled));
        button.title = isEnabled ? 'Force Mobile View is ON (click to disable)' : 'Force Mobile View is OFF (click to enable)';
    }

    function clearAutoFontOverrides() {
        clearMinimumFontSize();
    }

    function applyAutoTextSize(root) {
        if (!root) return;
        const elements = root.querySelectorAll('p, li, td, th, blockquote, span, div, a, label');
        const targets = [];
        for (const element of elements) {
            if (targets.length >= 300 || !isReadingElement(element) || ownReadableText(element).length < 8) continue;
            targets.push(element);
        }
        for (const element of targets) {
            if (element.hasAttribute(MIN_FONT_FLAG_ATTR)) continue;
            const current = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(current) || current >= 15) continue;
            const lineHeight = window.getComputedStyle(element).lineHeight;
            element.setAttribute(MIN_FONT_FLAG_ATTR, 'true');
            element.setAttribute(MIN_FONT_VALUE_ATTR, element.style.getPropertyValue('font-size'));
            element.setAttribute(MIN_FONT_PRIORITY_ATTR, element.style.getPropertyPriority('font-size'));
            element.setAttribute(MIN_LINE_HEIGHT_VALUE_ATTR, element.style.getPropertyValue('line-height'));
            element.setAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('line-height'));
            element.style.setProperty('font-size', '15px', 'important');
            element.style.setProperty('line-height', '1.45', 'important');
        }
    }

    function applyAutomaticReadability(detection) {
        // Do not inject a viewport after rendering: browser font boosting can become enormous.
        // Unknown desktop-only layouts are intentionally left unchanged in this safe pilot.
        if (detection.legacy) return;
        autoMode = true;
        isEnabled = true;
        preserveDiagramTypography(document.body);
        const style = document.createElement('style');
        style.id = AUTO_STYLE_ID;
        style.textContent = [
            outsideGraphics('body p, body li, body blockquote, body article, body section, body h1, body h2, body h3, body h4, body h5, body h6') + ' {',
            'line-height: 1.45 !important; height: auto !important; max-height: none !important;',
            'overflow-wrap: break-word !important; }',
            figureFitStyle(),
        ].join(String.fromCharCode(10));
        (document.head || document.documentElement).appendChild(style);
        applyAutoTextSize(document.body);
        setAutomaticButtonState();
        setTimeout(() => validateAutomaticReadability(detection), 700);
    }

    function undoAutomaticReadability(userDisabled = false) {
        if (earlyReflow) {
            // A navigation is required to restore the pre-viewport desktop layout.
            if (userDisabled) setAutomaticPreference(true);
            autoMode = false;
            isEnabled = false;
            window.location.reload();
            return;
        }
        autoMode = false;
        isEnabled = false;
        const style = document.getElementById(AUTO_STYLE_ID);
        if (style) style.remove();
        clearAutoFontOverrides();
        restoreDiagramTypography();
        if (userDisabled) setAutomaticPreference(true);
        setAutomaticButtonState();
    }

    function validateAutomaticReadability(before = { legacy: false, text: { ratio: 0 } }) {
        if (!autoMode) return;
        // This verified theme uses explicit bounded geometry, not text sampling.
        // Never enter an automatic reload loop on long comment threads.
        if (isScottBlog && earlyReflow) return;
        // CodeMirror caches text and line geometry; refresh only when its API is available.
        for (const element of document.querySelectorAll('.CodeMirror')) {
            if (element.CodeMirror && typeof element.CodeMirror.refresh === 'function') {
                try { element.CodeMirror.refresh(); } catch (_) { /* Keep the rest of the page usable. */ }
            }
        }
        const after = scaledPageMetrics();
        const measuredText = sampleReadingText(after.scale);
        const viewport = Math.max(1, window.innerWidth || after.layoutWidth);
        const horizontalOverflow = document.documentElement.scrollWidth || 0;
        const overflowing = horizontalOverflow > viewport + Math.max(24, viewport * 0.05);
        const failedViewport = before.legacy && after.legacy &&
            measuredText.all >= 60 && measuredText.ratio > 0.55;
        const unreadableStill = !before.legacy && measuredText.all >= 180
            && measuredText.ratio > 0.8 && measuredText.ratio > before.text.ratio - 0.1;
        if (overflowing || failedViewport || unreadableStill) {
            if (earlyReflow) {
                try { sessionStorage.setItem(AUTO_FAILURE_V2, 'failed'); } catch (_) { /* Session only. */ }
                window.location.reload();
                return;
            }
            undoAutomaticReadability();
            try { sessionStorage.setItem(AUTO_FAILURE, 'failed'); } catch (_) { /* Session only. */ }
            autoRestoreError = true;
        }
    }

    // A hidden desktop viewport can shrink a 38px menu handle to ~14 CSS
    // display pixels. Do not retroactively replace the viewport on a live
    // document: request one early-render reload only for single-PRE prose.
    function requestSimpleProseReflow() {
        if (!isAndroidBrowser() || isPlainTextUrl || simplePreReloadRequested()
            || isEnabled || autoDisabledByUser() || !document.body
            || isHackerNewsNonDiscussion()) return false;
        const toggle = document.querySelector('#tm-shared-floating-menu [data-floating-toggle]');
        if (!toggle || typeof toggle.getBoundingClientRect !== 'function') return false;
        const rect = toggle.getBoundingClientRect();
        const scale = window.visualViewport?.scale || 1;
        if (!(rect.width > 0 && rect.width <= 70 && rect.width * scale < 28)) return false;
        const topChildren = Array.from(document.body.children || []);
        const directPre = topChildren.find((element) => element.tagName === 'PRE');
        const wrappedPre = topChildren.find((element) =>
            element.hasAttribute?.('data-tm-translatable-pre-wrapper'))?.querySelector('pre');
        const pre = directPre || wrappedPre;
        if (!pre) return false;
        const contentRoot = pre.closest('[data-tm-translatable-pre-wrapper]') || pre;
        const topLevel = Array.from(document.body.children || [])
            .filter((element) => element.tagName !== 'SCRIPT' && element.tagName !== 'STYLE'
                && element.id !== FLOATING_MENU_ID
                && !element.id?.startsWith('tm-'));
        if (topLevel.length !== 1 || topLevel[0] !== contentRoot) return false;
        const prose = pre.textContent || '';
        const words = prose.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
        if (words.length < 60) return false;
        const common = words.filter((word) =>
            /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
        if (common / words.length < 0.12) return false;
        try { sessionStorage.setItem(SIMPLE_PRE_STORAGE, 'yes'); }
        catch (_) { return false; }
        window.location.reload();
        return true;
    }

    function scheduleAutomaticDetection() {
        if (requestSimpleProseReflow()) return;
        if (isEnabled || autoMode || !mobileAutoEligible() || autoDisabledByUser() || autoRestoreError) return;
        if (autoTimer) clearTimeout(autoTimer);
        autoTimer = setTimeout(() => {
            autoTimer = null;
            if (isEnabled || autoDisabledByUser() || !mobileAutoEligible()) return;
            const detection = detectUnreadableMobilePage();
            if (detection.needed) applyAutomaticReadability(detection);
        }, 250);
    }


    function hackerNewsDiscussionStyle() {
        // HN owns a nested table layout. Avoid universal selectors and
        // forcing every table to full width during native translation.
        // The captured Android viewport is 288px, below HN's breakpoint.
        return `
            @media (max-width: 768px), (pointer: coarse) {
                html, body { max-width: 100vw !important; }
                body { margin: 0 !important; -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }
                #hnmain { width: 100% !important; min-width: 0 !important; --tm-hn-reading-font: clamp(10pt, 5vw, 40px); }
                #hnmain td, #hnmain .title, #hnmain .subtext, #hnmain .comhead,
                #hnmain .comment, #hnmain .pagetop, #hnmain .default {
                    font-size: var(--tm-hn-reading-font) !important; line-height: 1.4 !important;
                }
                #hnmain .comment, #hnmain .toptext, #hnmain .title { overflow-wrap: anywhere; }
                #hnmain .comment { max-width: none !important; }
                #hnmain .commtext p { margin-inline: 0 !important; padding-inline: 0 !important; }
                /* HN's default #828282 stays muted in Chromium auto-dark mode.
                   Use darker authored text on the light page so auto-dark can
                   brighten it; leave links and downvote fading distinguishable.
                   Normal priority lets the explicit Force Dark Mode override it. */
                #hnmain .toptext, #hnmain .titleline > a,
                #hnmain .commtext.c00 { color: #484848; }
                #hnmain .subtext, #hnmain .subtext a,
                #hnmain .comhead, #hnmain .comhead a { color: #606060; }
                #hnmain .commtext.c5a { color: #555555; }
                #hnmain .commtext.c73 { color: #666666; }
                #hnmain .commtext.c82 { color: #737373; }
                #hnmain .ind img { max-width: 18vw; }
                #hnmain pre { white-space: pre-wrap; overflow-wrap: anywhere; }
                #hnmain textarea { max-width: 90vw; }
            }
            @media (orientation: landscape) and (pointer: coarse), (orientation: landscape) and (max-width: 768px) {
                #hnmain { --tm-hn-reading-font: clamp(10pt, 2.5vw, 40px); }
            }
        `;
    }

    function buildStyleContent() {
        if (isArchiveSnapshot) {
            // Static Archive.today snapshots preserve desktop inline coordinates.
            // Their parent/header must NOT receive generic width, table or font rewrites.
            return `
                #CONTENT { overflow-wrap: break-word !important; }
                ${outsideGraphics('#CONTENT p, #CONTENT li, #CONTENT blockquote, #CONTENT article, #CONTENT section, #CONTENT h1, #CONTENT h2, #CONTENT h3, #CONTENT h4, #CONTENT h5, #CONTENT h6')} {
                    line-height: 1.45 !important; max-height: none !important;
                }
                ${outsideGraphics('#CONTENT img, #CONTENT video')} { max-width: 100% !important; height: auto !important; }
            `;
        }
        return `:root, body {\n` +
            `    width: auto !important;\n` +
            `    min-width: 0 !important;\n` +
            `    max-width: 100vw !important;\n` +
            `    overflow-x: auto !important;\n` +
            `}\n` +
        `body {\n` +
            `    margin-left: auto !important;\n` +
            `    margin-right: auto !important;\n` +
            `    padding-left: 0 !important;\n` +
            `    padding-right: 0 !important;\n` +
            `}\n` +
            `body, body *${GRAPHIC_EXCLUSION} {\n` +
            `    box-sizing: border-box !important;\n` +
            `}\n` +
            `@media (max-width: 768px), (pointer: coarse) {\n` +
            `    :root, body {\n` +
            `        font-size: 16px !important;\n` +
            `        -webkit-text-size-adjust: 100% !important;\n` +
            `        text-size-adjust: 100% !important;\n` +
            `    }\n` +
            `    body > *${GRAPHIC_EXCLUSION} {\n` +
            `        margin-left: 0 !important;\n` +
            `        margin-right: 0 !important;\n` +
            `        padding-left: min(0.6vw, 2px) !important;\n` +
            `        padding-right: min(0.6vw, 2px) !important;\n` +
            `    }\n` +
            `}\n` +
            `body *:not(#tm-shared-floating-menu):not(#tm-shared-floating-menu *):not(.tm-fullscreen-game-view-button)${GRAPHIC_EXCLUSION} {\n` +
            `    max-width: 100% !important;\n` +
            `    min-width: 0 !important;\n` +
            `    word-break: break-word !important;\n` +
            `    overflow-wrap: anywhere !important;\n` +
            `}\n` +
            `${outsideGraphics('img, video, canvas, iframe')} {\n` +
            `    max-width: 100% !important;\n` +
            `    height: auto !important;\n` +
            `}\n` +
            `svg[viewBox]:not(svg *):not(:where(math *, mjx-container *, .MathJax *, .MathJax_SVG *, .MathJax_CHTML *, .katex *)) {\n` +
            `    max-width: 100% !important;\n` +
            `    height: auto !important;\n` +
            `}\n` +
            `${outsideGraphics('table')} {\n` +
            `    width: 100% !important;\n` +
            `    max-width: 100vw !important;\n` +
            `    table-layout: auto !important;\n` +
            `    border-collapse: collapse !important;\n` +
            `    border-spacing: 0 !important;\n` +
            `}\n` +
            `${outsideGraphics('td, th')} {\n` +
            `    word-break: break-word !important;\n` +
            `    overflow-wrap: anywhere !important;\n` +
            `}\n` +
            `${outsideGraphics('pre, code, kbd, samp')} {\n` +
            `    white-space: pre-wrap !important;\n` +
            `}\n` +
            `${outsideGraphics('textarea, input, select')} {\n` +
            `    max-width: 100% !important;\n` +
            `    width: 100% !important;\n` +
            `    box-sizing: border-box !important;\n` +
            `}\n` +
            `@media (max-width: 768px), (pointer: coarse) {\n` +
            `  ${outsideGraphics('p, li, article, blockquote, h1, h2, h3, h4, h5, h6')} {\n` +
            `    line-height: 1.45 !important; height: auto !important; max-height: none !important;\n` +
            `  }\n` +
            `}\n` + figureFitStyle();
    }

    function insertStyle() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        style.textContent = isHackerNewsDiscussion ? hackerNewsDiscussionStyle() : buildStyleContent();

        const target = document.head || document.documentElement;
        target.appendChild(style);
    }

    function removeStyle() {
        const style = document.getElementById(STYLE_ID);
        if (style && style.parentNode) {
            style.parentNode.removeChild(style);
        }
    }

    function ensureObserver() {
        if (!styleObserver) {
            styleObserver = new MutationObserver((mutations) => {
                if (isEnabled && !document.getElementById(STYLE_ID)) {
                    insertStyle();
                }
                if (isEnabled && shouldEnforceMinFontSize()) {
                    const minFontSizePx = getActiveMinFontSizePx();
                    mutations.forEach((mutation) => {
                        mutation.addedNodes.forEach((node) => {
                            if (node.nodeType === Node.ELEMENT_NODE) {
                                preserveDiagramTypography(node);
                                applyMinimumFontSize(node, minFontSizePx);
                                applyHorizontalSpacingNormalization(node);
                            }
                        });
                    });
                }
            });
        }
        if (!isObserving) {
            styleObserver.observe(document.documentElement, { childList: true, subtree: true });
            isObserving = true;
        }
    }

    function stopObserver() {
        if (styleObserver && isObserving) {
            styleObserver.disconnect();
            isObserving = false;
        }
    }

    function enableForceWidth() {
        if (isEnabled) {
            return;
        }
        isEnabled = true;
        if (isHackerNewsDiscussion) {
            // Do not attach the legacy DOM observer or force synchronous
            // layout during the streaming parse of a long discussion.
            insertStyle();
            return;
        }
        preserveDiagramTypography(document.body || document.documentElement);
        insertStyle();
        ensureObserver();
        applyMinimumFontSizeIfNeeded();
        applyHorizontalSpacingNormalization(document.body || document.documentElement);
    }

    function disableForceWidth() {
        if (autoMode) {
            undoAutomaticReadability(true);
            return;
        }
        if (!isEnabled) {
            return;
        }
        isEnabled = false;
        removeStyle();
        stopObserver();
        if (isHackerNewsDiscussion) return;
        clearMinimumFontSize();
        clearHorizontalSpacingNormalization();
        restoreDiagramTypography();
        currentMinFontSizePx = null;
    }

    function toggleForceWidth() {
        if (isEnabled) {
            disableForceWidth();
         } else if ((isScottBlog || isDataExplorer || isPlainTextUrl || simplePreReloadRequested()) && isAndroidBrowser()) {
            // Restore the early mobile viewport instead of running the destructive legacy CSS.
            setAutomaticPreference(false);
            try { sessionStorage.removeItem(AUTO_FAILURE_V2); } catch (_) { /* Optional. */ }
            window.location.reload();
        } else {
            setAutomaticPreference(false);
            enableForceWidth();
        }
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    function shouldEnforceMinFontSize() {
        return window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
    }

    function isArchiveReadingElement(element) {
        if (!isArchiveSnapshot) return true;
        const content = document.getElementById('CONTENT');
        for (let node = element; content && node; node = node.parentElement) {
            if (node === content) return true;
        }
        return false;
    }

    function getMaxCharsPerLine() {
        const isPortrait = window.matchMedia('(orientation: portrait)').matches || window.innerHeight >= window.innerWidth;
        return isPortrait ? PORTRAIT_MAX_CHARS : LANDSCAPE_MAX_CHARS;
    }

    function getContentWidthPx() {
        // Read the layout viewport, never a content box or the pinch-dependent
        // visual viewport. A body with min-width:60em grows when we raise its
        // font size; using body.clientWidth feeds that growth back into the font.
        const layout = document.documentElement?.clientWidth;
        if (Number.isFinite(layout) && layout > 0) return layout;
        const inner = window.innerWidth;
        return Number.isFinite(inner) && inner > 0 ? inner : 0;
    }

    function calculateMinimumFontSizePx() {
        if (isArchiveSnapshot) {
            // Use visual scale rather than the 1028px archive wrapper width.
            // Clamp at 40 CSS px to avoid enormous fonts if Edge changes auto-fit.
            const scale = window.visualViewport?.scale;
            const factor = Number.isFinite(scale) && scale > 0 ? scale : 1;
            return Math.min(40, Math.max(15, Math.round(16 / factor)));
        }
        const contentWidth = getContentWidthPx();
        if (!Number.isFinite(contentWidth) || contentWidth <= 0) {
            return DEFAULT_MIN_FONT_SIZE_PX;
        }
        const maxChars = getMaxCharsPerLine();
        return Math.min(MAX_MIN_FONT_SIZE_PX, Math.max(1, Math.floor(contentWidth / maxChars)));
    }

    function getActiveMinFontSizePx() {
        if (currentMinFontSizePx === null) {
            currentMinFontSizePx = calculateMinimumFontSizePx();
        }
        return currentMinFontSizePx;
    }

    function refreshMinimumFontSize() {
        // Automatic reflow has its own bounded styles and font handling.
        // Do not switch to the legacy minimum-font algorithm on resize.
        if (autoMode || isHackerNewsDiscussion) return;
        if (!shouldEnforceMinFontSize()) {
            if (currentMinFontSizePx !== null) {
                clearMinimumFontSize();
                currentMinFontSizePx = null;
            }
            clearHorizontalSpacingNormalization();
            return;
        }
        const nextMinFontSizePx = calculateMinimumFontSizePx();
        if (currentMinFontSizePx === nextMinFontSizePx) {
            return;
        }
        if (currentMinFontSizePx !== null) {
            clearMinimumFontSize();
        }
        currentMinFontSizePx = nextMinFontSizePx;
        if (!document.body) {
            onDocumentReady(() => {
                applyMinimumFontSize(document.body, currentMinFontSizePx);
                applyHorizontalSpacingNormalization(document.body);
            });
            return;
        }
        applyMinimumFontSize(document.body, currentMinFontSizePx);
        applyHorizontalSpacingNormalization(document.body);
    }

    function getSidePixels(value) {
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    function getElementsForSpacingNormalization(root) {
        const targets = [];
        if (!root || root.nodeType !== Node.ELEMENT_NODE) {
            return targets;
        }
        if (root.matches && root.matches(SPACING_TARGET_SELECTOR) && isArchiveReadingElement(root)) {
            targets.push(root);
        }
        targets.push(...Array.from(root.querySelectorAll(SPACING_TARGET_SELECTOR)).filter(isArchiveReadingElement));
        return targets;
    }

    function applyHorizontalSpacingNormalization(root) {
        if (!root || isProtectedGraphic(root) || !shouldEnforceMinFontSize()) {
            return;
        }
        const elements = getElementsForSpacingNormalization(root);
        elements.forEach((element) => {
            if (isProtectedGraphic(element) || element.hasAttribute(SPACING_FLAG_ATTR)) {
                return;
            }
            const computedStyle = window.getComputedStyle(element);
            const marginLeft = getSidePixels(computedStyle.marginLeft);
            const marginRight = getSidePixels(computedStyle.marginRight);
            const paddingLeft = getSidePixels(computedStyle.paddingLeft);
            const paddingRight = getSidePixels(computedStyle.paddingRight);
            const hasExcessiveSpacing = marginLeft > MAX_SIDE_SPACING_PX ||
                marginRight > MAX_SIDE_SPACING_PX ||
                paddingLeft > MAX_SIDE_SPACING_PX ||
                paddingRight > MAX_SIDE_SPACING_PX;
            if (!hasExcessiveSpacing) {
                return;
            }

            element.setAttribute(SPACING_FLAG_ATTR, 'true');
            element.setAttribute(SPACING_MARGIN_LEFT_ATTR, element.style.getPropertyValue('margin-left'));
            element.setAttribute(SPACING_MARGIN_LEFT_PRIORITY_ATTR, element.style.getPropertyPriority('margin-left'));
            element.setAttribute(SPACING_MARGIN_RIGHT_ATTR, element.style.getPropertyValue('margin-right'));
            element.setAttribute(SPACING_MARGIN_RIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('margin-right'));
            element.setAttribute(SPACING_PADDING_LEFT_ATTR, element.style.getPropertyValue('padding-left'));
            element.setAttribute(SPACING_PADDING_LEFT_PRIORITY_ATTR, element.style.getPropertyPriority('padding-left'));
            element.setAttribute(SPACING_PADDING_RIGHT_ATTR, element.style.getPropertyValue('padding-right'));
            element.setAttribute(SPACING_PADDING_RIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('padding-right'));

            element.style.setProperty('margin-left', '0px', 'important');
            element.style.setProperty('margin-right', '0px', 'important');
            element.style.setProperty('padding-left', `${MAX_SIDE_SPACING_PX}px`, 'important');
            element.style.setProperty('padding-right', `${MAX_SIDE_SPACING_PX}px`, 'important');
        });
    }

    function scheduleMinimumFontRefresh() {
        if (!isEnabled || isHackerNewsDiscussion) {
            return;
        }
        if (resizeTimer) {
            clearTimeout(resizeTimer);
        }
        resizeTimer = setTimeout(() => {
            resizeTimer = null;
            refreshMinimumFontSize();
        }, 150);
    }

    function getUserScriptMatches() {
        if (typeof GM_info !== 'undefined' && GM_info && GM_info.script && Array.isArray(GM_info.script.matches)) {
            return GM_info.script.matches;
        }
        return [];
    }

    function isCatchAllMatch(matchPattern) {
        return matchPattern === '*://*/*';
    }

    function matchPatternToRegExp(matchPattern) {
        const escapedPattern = matchPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
        const regexPattern = escapedPattern.replace(/\*/g, '.*');
        return new RegExp(`^${regexPattern}$`);
    }

    function shouldAutoEnableForUrl() {
        if (isHackerNewsNonDiscussion()) return false;
        if (isArchiveSnapshot) {
            // Enable only capture URLs, not archive submission/search/navigation pages.
            const segment = location.pathname.split('/').filter(Boolean)[0] || '';
            const reserved = ['search', 'submit', 'faq', 'help', 'blog', 'login',
                'settings', 'download', 'robots', 'sitemap', 'favicon'];
            return ((/^[A-Za-z0-9]{4,10}$/.test(segment)
                && !reserved.includes(segment.toLowerCase()))
                || /^\d{4}\.\d{2}\.\d{2}-/.test(segment));
        }
        const matches = getUserScriptMatches().filter((matchPattern) => !isCatchAllMatch(matchPattern));
        if (matches.length === 0) {
            return false;
        }
        const currentUrl = window.location.href;
        return matches.some((matchPattern) => matchPatternToRegExp(matchPattern).test(currentUrl));
    }

    function applyMinimumFontSizeIfNeeded() {
        refreshMinimumFontSize();
    }

    function applyMinimumFontSize(root, minFontSizePx) {
        if (!root || isProtectedGraphic(root) || !Number.isFinite(minFontSizePx)) {
            return;
        }
        const enforcedAncestors = new Set();
        const elements = [];
        if (root.nodeType === Node.ELEMENT_NODE) {
            elements.push(root);
        }
        elements.push(...root.querySelectorAll('*'));
        elements.forEach((element) => {
            if (!isArchiveReadingElement(element) || isProtectedGraphic(element)) return;
            if (element.hasAttribute(MIN_FONT_FLAG_ATTR)) {
                return;
            }
            const computedSize = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(computedSize) || computedSize >= minFontSizePx) {
                return;
            }
            const inlineValue = element.style.getPropertyValue('font-size');
            const inlinePriority = element.style.getPropertyPriority('font-size');
            const lineHeightValue = element.style.getPropertyValue('line-height');
            const lineHeightPriority = element.style.getPropertyPriority('line-height');
            element.setAttribute(MIN_FONT_FLAG_ATTR, 'true');
            element.setAttribute(MIN_FONT_VALUE_ATTR, inlineValue);
            element.setAttribute(MIN_FONT_PRIORITY_ATTR, inlinePriority);
            element.setAttribute(MIN_LINE_HEIGHT_VALUE_ATTR, lineHeightValue);
            element.setAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR, lineHeightPriority);
            element.style.setProperty('font-size', `${minFontSizePx}px`, 'important');
            const minimumLineHeightPx = minFontSizePx * MIN_LINE_HEIGHT_RATIO;
            element.style.setProperty('line-height', `${minimumLineHeightPx}px`, 'important');
            let parent = element.parentElement;
            while (parent && parent !== document.documentElement) {
                if (!enforcedAncestors.has(parent)) {
                    enforceReadableLineHeight(parent);
                    enforcedAncestors.add(parent);
                }
                parent = parent.parentElement;
            }
        });
    }

    function enforceReadableLineHeight(element) {
        if (!element || isProtectedGraphic(element) || element.hasAttribute(MIN_FONT_FLAG_ATTR) || element.hasAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR)) {
            return;
        }
        const computedStyle = window.getComputedStyle(element);
        const computedFontSize = Number.parseFloat(computedStyle.fontSize);
        const computedLineHeight = Number.parseFloat(computedStyle.lineHeight);
        if (!Number.isFinite(computedFontSize) || !Number.isFinite(computedLineHeight)) {
            return;
        }
        const minimumLineHeightPx = computedFontSize * MIN_LINE_HEIGHT_RATIO;
        if (computedLineHeight >= minimumLineHeightPx) {
            return;
        }
        const lineHeightValue = element.style.getPropertyValue('line-height');
        const lineHeightPriority = element.style.getPropertyPriority('line-height');
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR, 'true');
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR, lineHeightValue);
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR, lineHeightPriority);
        element.style.setProperty('line-height', `${minimumLineHeightPx}px`, 'important');
    }

    function clearMinimumFontSize() {
        const elements = document.querySelectorAll(`[${MIN_FONT_FLAG_ATTR}="true"]`);
        elements.forEach((element) => {
            const inlineValue = element.getAttribute(MIN_FONT_VALUE_ATTR) || '';
            const inlinePriority = element.getAttribute(MIN_FONT_PRIORITY_ATTR) || '';
            const lineHeightValue = element.getAttribute(MIN_LINE_HEIGHT_VALUE_ATTR) || '';
            const lineHeightPriority = element.getAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR) || '';
            if (inlineValue) {
                element.style.setProperty('font-size', inlineValue, inlinePriority);
            } else {
                element.style.removeProperty('font-size');
            }
            if (lineHeightValue) {
                element.style.setProperty('line-height', lineHeightValue, lineHeightPriority);
            } else {
                element.style.removeProperty('line-height');
            }
            element.removeAttribute(MIN_FONT_FLAG_ATTR);
            element.removeAttribute(MIN_FONT_VALUE_ATTR);
            element.removeAttribute(MIN_FONT_PRIORITY_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_VALUE_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR);
        });
        const lineHeightOnlyElements = document.querySelectorAll(`[${MIN_LINE_HEIGHT_ONLY_FLAG_ATTR}="true"]`);
        lineHeightOnlyElements.forEach((element) => {
            const lineHeightValue = element.getAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR) || '';
            const lineHeightPriority = element.getAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR) || '';
            if (lineHeightValue) {
                element.style.setProperty('line-height', lineHeightValue, lineHeightPriority);
            } else {
                element.style.removeProperty('line-height');
            }
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR);
        });
    }

    function restoreInlineProperty(element, propertyName, valueAttr, priorityAttr) {
        const inlineValue = element.getAttribute(valueAttr) || '';
        const inlinePriority = element.getAttribute(priorityAttr) || '';
        if (inlineValue) {
            element.style.setProperty(propertyName, inlineValue, inlinePriority);
        } else {
            element.style.removeProperty(propertyName);
        }
        element.removeAttribute(valueAttr);
        element.removeAttribute(priorityAttr);
    }

    function clearHorizontalSpacingNormalization() {
        const elements = document.querySelectorAll(`[${SPACING_FLAG_ATTR}="true"]`);
        elements.forEach((element) => {
            restoreInlineProperty(element, 'margin-left', SPACING_MARGIN_LEFT_ATTR, SPACING_MARGIN_LEFT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'margin-right', SPACING_MARGIN_RIGHT_ATTR, SPACING_MARGIN_RIGHT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'padding-left', SPACING_PADDING_LEFT_ATTR, SPACING_PADDING_LEFT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'padding-right', SPACING_PADDING_RIGHT_ATTR, SPACING_PADDING_RIGHT_PRIORITY_ATTR);
            element.removeAttribute(SPACING_FLAG_ATTR);
        });
    }

    function createFloatingToggleButton() {
        if (!document.body) return;
        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.textContent = '↔';
        function updateButtonAppearance() {
            toggleButton.setAttribute('aria-pressed', String(isEnabled));
            toggleButton.title = isEnabled ? 'Force Mobile View is ON (click to disable)' : 'Force Mobile View is OFF (click to enable)';
        }
        toggleButton.addEventListener('click', (event) => {
            event.preventDefault();
            toggleForceWidth();
            updateButtonAppearance();
        });
        updateButtonAppearance();
        registerFloatingButton('mobile', toggleButton);
        if (autoMode) setAutomaticButtonState();
    }

    if (!autoMode && shouldAutoEnableForUrl()) {
        enableForceWidth();
    } else if (!autoMode) {
        onDocumentReady(scheduleAutomaticDetection);
        window.addEventListener('load', scheduleAutomaticDetection, { once: true });
    } else {
        onDocumentReady(() => {
            setAutomaticButtonState();
            setTimeout(validateAutomaticReadability, 1600);
        });
    }

    window.addEventListener('resize', scheduleMinimumFontRefresh);
    window.addEventListener('orientationchange', scheduleMinimumFontRefresh);
    if (window.visualViewport) {
        // Archive snapshots intentionally compensate for browser auto-fit.
        // Other pages use layout resize only, not pinch/visual viewport resize.
        if (isArchiveSnapshot) window.visualViewport.addEventListener('resize', scheduleMinimumFontRefresh);
    }

    onDocumentReady(createFloatingToggleButton);
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: ForceMobileView failed", error); }
    }
    // END BUNDLED ForceMobileView
    // BEGIN BUNDLED ForceDarkMode
    if (applies(["https://www.lesswrong.com/*","*://*/*"], ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://christorng.github.io/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://*ycombinator.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://*.vercel.app/*","*://vercel.app/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["https://www.lesswrong.com/*","*://*/*"], excludes: ["*://christorng.idv.tw/*","*://*.christorng.idv.tw/*","*://hackernews.betacat.io/*","*://*.hackernews.betacat.io/*","*://theneurondaily.com/*","*://*.theneurondaily.com/*","*://tam.gov.taipei/*","*://*.tam.gov.taipei/*","*://wiwi.*/*","*://*.wiwi.*/*","*://*.kagi.com/*","*://kagi.com/*","*://chatgpt.com/*","*://*.chatgpt.com/*","*://christorng.github.io/*","*://github.com/*","*://*.github.com/*","*://discord.com/*","*://*.discord.com/*","*://ebird.org/*","*://*.ebird.org/*","*://newsminimalist.com/*","*://*.newsminimalist.com/*","*://*ycombinator.com/*","*://huggingface.co/*","*://*.huggingface.co/*","*://youtube.com/*","*://*.youtube.com/*","*://x.com/*","*://*.x.com/*","*://nitter.net/*","*://*.nitter.net/*","*://bing.com/*","*://*.bing.com/*","*://wikipedia.org/*","*://*.wikipedia.org/*","*://reddit.com/*","*://*.reddit.com/*","*://arxiv.org/*","*://*.arxiv.org/*","*://cht.com.tw/*","*://*.cht.com.tw/*","*://*.vercel.app/*","*://vercel.app/*","*://openai.com/*","*://*.openai.com/*","*://anthropic.com/*","*://*.anthropic.com/*","*://claude.ai/*","*://*.claude.ai/*","*://google.com/*","*://*.google.com/*","*://facebook.com/*","*://*.facebook.com/*","*://*.cwa.gov.tw/*","*://cwa.gov.tw/*","*://chrisrtxubuntu:*/*","*://microsoft.com/*","*://*.microsoft.com/*","*://instagram.com/*","*://*.instagram.com/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Force Dark Mode","version":"2026-12-29_2.0.32","namespace":"http://tampermonkey.net/","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU

    if (window !== window.top || floatingMenuDisabled()) return;

    const STYLE_ID = 'tm-force-dark-mode-style';
    const isScottBlog = /^(?:www\.)?scottaaronson\.blog$/i.test(location.hostname);
    let isEnabled = false;
    let styleObserver;
    let isObserving = false;

    function buildStyleContent() {
        return `:root {\n` +
            `    color-scheme: dark !important;\n` +
            `}\n` +
            // A light page texture can cover the dark root color completely.
            // Scope removal to the page canvas; keep content backgrounds/images.
            `html, html body {\n` +
            `    background-color: #121212 !important;\n` +
            `    background-image: none !important;\n` +
            `    color: #e6e6e6 !important;\n` +
            `}\n` +
            `body, body * {\n` +
            `    color: #e6e6e6 !important;\n` +
            `    background-color: transparent !important;\n` +
            `    border-color: #3a3a3a !important;\n` +
            `}\n` +
            `a {\n` +
            `    color: #8ab4f8 !important;\n` +
            `}\n` +
            `a:visited {\n` +
            `    color: #c58af9 !important;\n` +
            `}\n` +
            `button, input, select, textarea {\n` +
            `    background-color: #1e1e1e !important;\n` +
            `    color: #e6e6e6 !important;\n` +
            `    border-color: #4a4a4a !important;\n` +
            `}\n` +
            `pre, code, kbd, samp {\n` +
            `    background-color: #1a1a1a !important;\n` +
            `    color: #f1f1f1 !important;\n` +
            `}\n` +
            `table {\n` +
            `    background-color: #161616 !important;\n` +
            `}\n` +
            `th, td {\n` +
            `    background-color: #1a1a1a !important;\n` +
            `}\n` +
            `hr {\n` +
            `    border-color: #333333 !important;\n` +
            `}\n` +
            `::selection {\n` +
            `    background-color: #2b4f81 !important;\n` +
            `    color: #ffffff !important;\n` +
            `}`;
    }

    function insertStyle() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        style.textContent = buildStyleContent() + (isScottBlog ? `
            /* The captured Kubrick theme paints the white article using a
               repeated JPEG; preserve the separate decorative header image. */
            html body, html body #page { background-color: #121212 !important; }
            html body #page { background-image: none !important; }
            html body #headerimg, html body #headerimg h1,
            html body #headerimg h1 a, html body #headerimg .description {
                color: #fff !important;
            }
            html body #headerimg .description font { color: inherit !important; }
        ` : '');

        const target = document.head || document.documentElement;
        target.appendChild(style);
    }

    function removeStyle() {
        const style = document.getElementById(STYLE_ID);
        if (style && style.parentNode) {
            style.parentNode.removeChild(style);
        }
    }

    function ensureObserver() {
        if (!styleObserver) {
            styleObserver = new MutationObserver(() => {
                if (isEnabled && !document.getElementById(STYLE_ID)) {
                    insertStyle();
                }
            });
        }
        if (!isObserving) {
            styleObserver.observe(document.documentElement, { childList: true, subtree: true });
            isObserving = true;
        }
    }

    function stopObserver() {
        if (styleObserver && isObserving) {
            styleObserver.disconnect();
            isObserving = false;
        }
    }

    function enableForceDarkMode() {
        if (isEnabled) {
            return;
        }
        isEnabled = true;
        // At document-start, even the root can be absent. Do not leave the
        // toggle enabled after a failed insertion; install once the DOM exists.
        if (!document.documentElement) {
            document.addEventListener('DOMContentLoaded', () => {
                if (isEnabled) {
                    insertStyle();
                    ensureObserver();
                }
            }, { once: true });
            return;
        }
        insertStyle();
        ensureObserver();
    }

    function disableForceDarkMode() {
        if (!isEnabled) {
            return;
        }
        isEnabled = false;
        removeStyle();
        stopObserver();
    }

    function toggleForceDarkMode() {
        if (isEnabled) {
            disableForceDarkMode();
        } else {
            enableForceDarkMode();
        }
    }

    function getUserScriptMatches() {
        if (typeof GM_info !== 'undefined' && GM_info && GM_info.script && Array.isArray(GM_info.script.matches)) {
            return GM_info.script.matches;
        }
        return [];
    }

    function isCatchAllMatch(matchPattern) {
        return matchPattern === '*://*/*';
    }

    function matchPatternToRegExp(matchPattern) {
        const escapedPattern = matchPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
        const regexPattern = escapedPattern.replace(/\*/g, '.*');
        return new RegExp(`^${regexPattern}$`);
    }

    function shouldAutoEnableForUrl() {
        // Android Edge's native dark theme leaves these documented sites light.
        // Keep desktop Dark Reader (and normal desktop appearance) independent.
        if (/^(?:www\.)?(?:smithsonianmag\.com|echo\.ls)$/i.test(location.hostname) &&
            typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) return true;
        const matches = getUserScriptMatches().filter((matchPattern) => !isCatchAllMatch(matchPattern));
        if (matches.length === 0) {
            return false;
        }
        const currentUrl = window.location.href;
        return matches.some((matchPattern) => matchPatternToRegExp(matchPattern).test(currentUrl));
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    function createFloatingToggleButton() {
        if (!document.body) return;
        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.textContent = '☽';
        function updateButtonAppearance() {
            toggleButton.setAttribute('aria-pressed', String(isEnabled));
            toggleButton.title = isEnabled ? 'Force Dark Mode is ON (click to disable)' : 'Force Dark Mode is OFF (click to enable)';
        }
        toggleButton.addEventListener('click', (event) => {
            event.preventDefault();
            toggleForceDarkMode();
            updateButtonAppearance();
        });
        updateButtonAppearance();
        registerFloatingButton('dark', toggleButton);
    }

    onDocumentReady(createFloatingToggleButton);

    if (shouldAutoEnableForUrl() || (isScottBlog && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        enableForceDarkMode();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: ForceDarkMode failed", error); }
    }
    // END BUNDLED ForceDarkMode
    // BEGIN BUNDLED TranslatePreformattedText
    if (applies(["*://*/*"], ["*://*.christorng.idv.tw/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["*://*/*"], excludes: ["*://*.christorng.idv.tw/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Translate Preformatted Text","version":"2026-12-31_1.5.77","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';



    // BEGIN EARLY MISSING LANGUAGE
    function englishEvidence(text) {
        const words = (text.match(/\b(?:the|and|of|to|in|is|for|that|with|on|as|are|by|from|this|which|have|will|can|their|you|your|our|a|an|it|its)\b/gi) || [])
            .map(word => word.toLowerCase());
        const latin = (text.match(/[A-Za-z]/g) || []).length;
        return { words: words.length, unique: new Set(words).size, latin,
            other: (text.match(/\p{L}/gu) || []).length - latin };
    }

    const atPostPath = pathname => pathname.replace(/\/$/, '');
    const normalizePostText = text => text.trim().replace(/\s+/g, ' ');
    let atPostLanguageRepair;

    function englishAtPostDescription(head, url) {
        const path = atPostPath(url.pathname);
        const post = path.match(/^\/profile\/[^/]+\/post\/([a-z2-7]{13})$/);
        if (!post || !head) return '';
        const record = head.querySelector('meta[name="at:canonical"]')?.getAttribute('content') || '';
        const recordKey = record.match(/^at:\/\/did:[^/]+\/app\.bsky\.feed\.post\/([a-z2-7]{13})$/)?.[1];
        if (recordKey !== post[1]) return '';
        const canonical = head.querySelector('link[rel="canonical"]')?.getAttribute('href');
        if (!canonical) return '';
        const permalink = new URL(canonical, url.href);
        if (permalink.origin !== url.origin || atPostPath(permalink.pathname) !== path) return '';

        const description = normalizePostText(head.querySelector('meta[name="description"]')?.getAttribute('content') || '');
        const prose = description.replace(/https?:\/\/\S+|[@#]\S+/g, '');
        const { latin, other, words, unique } = englishEvidence(prose);
        return latin >= 60 && other * 20 < latin && words >= 5 && unique >= 4 ? description : '';
    }

    function repairAtPostLanguage(doc) {
        const view = doc.defaultView;
        const html = doc.documentElement;
        if (!view?.location || !html) return false;
        const path = atPostPath(view.location.pathname);
        const language = html.getAttribute('lang');
        const previous = atPostLanguageRepair;
        if (previous && previous.path !== path) {
            previous.stop?.();
            view.navigation?.removeEventListener('currententrychange', previous.refresh);
            atPostLanguageRepair = undefined;
            if (language === 'en') {
                if (previous.originalLanguage === null) html.removeAttribute('lang');
                else html.setAttribute('lang', previous.originalLanguage);
            }
            return false;
        }
        if (previous?.finished || /^en(?:-|$)/i.test(language || '')) return Boolean(previous);

        let description;
        try { description = englishAtPostDescription(doc.head, view.location); }
        catch (_) { return false; }
        if (!description) return false;
        // The web app sets the interface language at hydration. Before correcting
        // that write, confirm the rendered post still contains its original text.
        const shellLanguage = Boolean(language?.trim());
        if (shellLanguage && !normalizePostText(doc.querySelector('main')?.textContent || '')
            .includes(description.slice(0, 80))) return false;

        if (previous) {
            previous.originalLanguage = language;
            previous.stop();
        } else {
            const refresh = () => repairAtPostLanguage(doc);
            const repair = { path, originalLanguage: language, finished: shellLanguage, refresh };
            atPostLanguageRepair = repair;
            view.navigation?.addEventListener('currententrychange', refresh);
            if (!shellLanguage) {
                const observer = new MutationObserver(refresh);
                repair.stop = () => {
                    observer.disconnect();
                    clearTimeout(timeout);
                    repair.finished = true;
                };
                const timeout = setTimeout(repair.stop, 15000);
                observer.observe(html, { attributes: true, attributeFilter: ['lang'] });
            }
        }
        html.setAttribute('lang', 'en');
        return true;
    }

    // Dynamic pages can discard their initial HTML before native language
    // detection. Use independent, strongly English head metadata only when
    // the author has not declared a language. Never rewrite translated DOM.
    function inferEarlyEnglishLanguage(doc) {
        const html = doc.documentElement;
        if (!html || (html.getAttribute('lang') || '').trim()) return false;
        const head = doc.head;
        if (!head) return false;
        const locale = head.querySelector('meta[property="og:locale"]');
        const contentLanguage = head.querySelector('meta[http-equiv="content-language" i]');
        if ([locale, contentLanguage].some(meta => {
            const value = (meta?.getAttribute('content') || '').trim();
            return value && !/^en(?:[-_]|$)/i.test(value);
        })) return false;
        const title = (head.querySelector('title')?.textContent || '').trim().slice(0, 250);
        const description = (head.querySelector('meta[name="description" i]')?.getAttribute('content') || '').trim().slice(0, 1000);
        const t = englishEvidence(title), d = englishEvidence(description);
        if (t.latin < 18 || t.words < 2 || d.latin < 70 || d.words < 7 || d.unique < 5
            || t.other * 10 > t.latin || d.other * 10 > d.latin) return false;
        html.setAttribute('lang', 'en');
        return true;
    }

    function watchEarlyMissingLanguage() {
        if (window !== window.top) return;
        let observer, timeout, watched;
        const stop = () => {
            observer?.disconnect();
            clearTimeout(timeout);
            document.removeEventListener('DOMContentLoaded', finish);
        };
        const check = () => {
            if (repairAtPostLanguage(document) || (document.documentElement?.getAttribute('lang') || '').trim()
                || inferEarlyEnglishLanguage(document)) {
                stop();
                return;
            }
            // Observe only the head once it exists, never dynamic app content.
            const target = document.head || document;
            if (watched !== target && observer) {
                observer.disconnect();
                observer.observe(target, { childList: true, subtree: true,
                    characterData: true, attributes: true, attributeFilter: ['content'] });
                watched = target;
            }
        };
        const finish = () => {
            check();
            stop();
        };
        if (document.readyState !== 'loading') {
            if (!repairAtPostLanguage(document)) inferEarlyEnglishLanguage(document);
            return;
        }
        observer = new MutationObserver(check);
        timeout = setTimeout(stop, 3000);
        document.addEventListener('DOMContentLoaded', finish, { once: true });
        check();
    }
    watchEarlyMissingLanguage();
    // END EARLY MISSING LANGUAGE

    // BEGIN EMBEDDED READER BRIDGE
    // Runs in both top-level pages and their accessible iframes. A frame must
    // actively report readable content before any control is displayed.
    // Never reuse the iframe URL as the standalone reading URL.
    const readerBridgeChannel = 'tm-embedded-reader-v1';
    const readerBridgeUrl = 'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html';
    const readerBridgeKey = 'tm-embedded-reader:';
    const readerHandoffLifetime = 10 * 60 * 1000; // GM storage is only a short handoff.
    const readerReplayKey = 'tm-embedded-replay:';
    const readerReplayRawLimit = 12 * 1024 * 1024;
    const readerReplayPackedLimit = 8 * 1024 * 1024;
    const readerReplayChunkSize = 192 * 1024;
    const readerReplayVersion = '2026-11-27_1.5.52';

    // Cross-frame GM updates can arrive after a window message on mobile.
    async function readerWaitValue(key, accept, attempts = 8) {
        let value;
        for (let i = 0; i < attempts; i++) {
            value = await Promise.resolve(GM_getValue(key, null));
            if (accept(value)) return value;
            if (i + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 100));
        }
        return value;
    }

    function readerValidManifest(value) {
        return !!value && ['plain', 'gzip-base64'].includes(value.encoding) &&
            ['response', 'dom'].includes(value.method) &&
            Number.isInteger(value.bytes) && value.bytes > 0 && value.bytes <= readerReplayRawLimit &&
            Number.isInteger(value.length) && value.length > 0 && value.length <= readerReplayPackedLimit &&
            value.chunks === Math.ceil(value.length / readerReplayChunkSize);
    }

    async function readerSaveChunks(key, replay) {
        const manifest = { encoding: replay.encoding, method: replay.method, bytes: replay.bytes,
            length: replay.data.length, chunks: Math.ceil(replay.data.length / readerReplayChunkSize) };
        const expires = Date.now() + readerHandoffLifetime;
        try {
            for (let i = 0; i < manifest.chunks; i++) {
                await Promise.resolve(GM_setValue(key + ':' + i, { expires,
                    data: replay.data.slice(i * readerReplayChunkSize, (i + 1) * readerReplayChunkSize) }));
            }
            return manifest;
        } catch (error) {
            await readerDeleteChunks(key, manifest);
            throw error;
        }
    }

    async function readerDeleteChunks(key, manifest) {
        if (!readerValidManifest(manifest)) return;
        for (let i = 0; i < manifest.chunks; i++) {
            try { await Promise.resolve(GM_deleteValue(key + ':' + i)); } catch (_) {}
        }
    }

    async function readerLoadChunks(key, manifest) {
        if (!readerValidManifest(manifest)) return null;
        const parts = [];
        for (let i = 0; i < manifest.chunks; i++) {
            const part = await readerWaitValue(key + ':' + i, v => typeof v?.data === 'string', 4);
            const expected = Math.min(readerReplayChunkSize, manifest.length - i * readerReplayChunkSize);
            if (typeof part?.data !== 'string' || part.data.length !== expected ||
                !Number.isFinite(part.expires) || part.expires < Date.now()) return null;
            parts.push(part.data);
        }
        const replay = { encoding: manifest.encoding, method: manifest.method,
            bytes: manifest.bytes, data: parts.join('') };
        return readerValidReplay(replay) ? replay : null;
    }
    const readerReplayChannel = 'tm-embedded-replay-v1';
    const readerReturnKey = 'tm-embedded-return:';
    const readerReturnSelector = 'svg,canvas,video,audio,button,input,select,textarea,[role="button"],[role="slider"]';
    function readerValidTarget(value) {
        return typeof value === 'string' && /^(?:[0-9]{1,5})$/.test(value);
    }
    function readerTargetIndex(nodes, node) {
        const index = nodes.indexOf(node);
        return index >= 0 ? String(index) : null;
    }
    function readerTabCall(fn) {
        return new Promise(resolve => {
            let done = false;
            const finish = value => { if (!done) { done = true; clearTimeout(timer); resolve(value); } };
            const timer = setTimeout(() => finish(null), 1200);
            try { fn(finish); } catch (_) { finish(null); }
        });
    }
    function readerFrameAddress(value) {
        try { const u = new URL(value, location.href); return u.origin + u.pathname; }
        catch (_) { return ''; }
    }
    function readerScrollTarget(value, savedNodes) {
        if (!readerValidTarget(value)) return false;
        const saved = savedNodes?.[Number(value)];
        const element = saved?.isConnected ? saved : document.querySelectorAll(readerReturnSelector)[Number(value)];
        if (!element?.isConnected) return false;
        element.scrollIntoView({ block: 'center', inline: 'nearest' });
        return true;
    }

    // The source tab listens only for its own private handoff ID. A real
    // browser tab focus is requested through Tampermonkey's window.focus grant,
    // not by navigating a new tab or transferring the source document.
    const readerReturnRegistrations = new Map();
    function readerRegisterReturn(id, frame, frameOrigin) {
        if (typeof GM_addValueChangeListener !== 'function' || readerReturnRegistrations.has(id)) return;
        const sourceUrl = location.href;
        const frameAddress = readerFrameAddress(frame.getAttribute('src'));
        const key = readerReturnKey + id;
        const listener = GM_addValueChangeListener(key, (_key, _old, request, remote) => {
            if (!remote || !request || request.sourceUrl !== sourceUrl ||
                request.state !== 'request' || Date.now() > request.expires ||
                location.href !== sourceUrl || !frame.isConnected ||
                readerFrameAddress(frame.getAttribute('src')) !== frameAddress) return;
            if (readerValidTarget(request.target)) {
                frame.scrollIntoView({ block: 'center', inline: 'nearest' });
                frame.contentWindow?.postMessage({ channel: readerBridgeChannel,
                    type: 'return-target', id, target: request.target, reopened: true }, frameOrigin);
            }
            try { window.focus(); } catch (_) {}
            GM_setValue(key, { state: 'ack', nonce: request.nonce, expires: request.expires });
        });
        readerReturnRegistrations.set(id, listener);
        if (typeof GM_getTab === 'function' && typeof GM_saveTab === 'function') {
            GM_getTab(tab => {
                tab = tab || {};
                const entries = (tab.tmIframeReturn || []).filter(x => x.id !== id).slice(-15);
                entries.push({ id, sourceUrl, frameAddress });
                tab.tmIframeReturn = entries;
                GM_saveTab(tab);
            });
        }
        window.addEventListener('pagehide', event => {
            if (!event.persisted && typeof GM_removeValueChangeListener === 'function')
                GM_removeValueChangeListener(listener);
        }, { once: true });
    }
    function readerAttachReturn(link, target, originalUrl, id, record) {
        if (!link || !originalUrl) return;
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        let busy = false;
        async function go(value) {
            if (busy) return;
            busy = true;
            const key = readerReturnKey + id;
            const nonce = Date.now().toString(36) + Math.random().toString(36).slice(2);
            const request = { state: 'request', nonce, sourceUrl: originalUrl,
                target: readerValidTarget(value) ? value : null, expires: Date.now() + 4000 };
            try {
                await Promise.resolve(GM_setValue(key, request));
                const result = await readerWaitValue(key, v => v?.state === 'ack' && v.nonce === nonce, 24);
                if (result?.state === 'ack' && result.nonce === nonce) return;
                const tabs = typeof GM_getTabs === 'function' ?
                    await readerTabCall(done => GM_getTabs(done)) : null;
                const known = tabs && Object.values(tabs).some(tab =>
                    tab?.tmIframeReturn?.some(entry => entry.id === id && entry.sourceUrl === originalUrl));
                if (known || tabs === null) {
                    const status = document.getElementById('iframe-viewer-mode');
                    if (status) status.textContent = known ?
                        '來源頁仍開啟，請切回該頁籤' : '無法確認來源頁，長按標題可另開';
                    return;
                }
                // The original tab has gone away. Open the source once and
                // pass a private, short-lived target request to the new tab.
                if (record.live?.url) {
                    await Promise.resolve(GM_setValue(readerReturnKey + 'reopen:' + originalUrl, {
                        ...request, id, frameAddress: readerFrameAddress(record.live.url),
                        expires: Date.now() + 60000
                    }));
                }
                GM_openInTab(originalUrl, { active: true });
            } finally {
                try { await Promise.resolve(GM_deleteValue(key)); } catch (_) {}
                busy = false;
            }
        }
        link.addEventListener('click', event => {
            if (event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            void go(null);
        });
        for (const element of target.querySelectorAll('[data-tm-reader-target]')) {
            const value = element.getAttribute('data-tm-reader-target');
            if (!readerValidTarget(value)) continue;
            element.setAttribute('role', 'link');
            element.setAttribute('tabindex', '0');
            element.setAttribute('title', '靜態快照，點選返回原始互動項目');
            element.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                void go(value);
            });
            element.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    void go(value);
                }
            });
        }
    }

    // Capture self-contained documents only. No server upload, cookies, GM grants,
    // privileged requests or external dependencies are transferred into the replay.
    function readerReplayCandidate(doc) {
        if (!doc?.documentElement || !doc.body ||
            doc.querySelector('input[type="password"],iframe,object,embed')) return false;
        const scripts = Array.from(doc.querySelectorAll('script'));
        return scripts.some(node => {
            const type = (node.getAttribute('type') || '').trim().toLowerCase();
            return !node.hasAttribute('src') && (!type || type === 'module' ||
                /^(?:text|application)\/(?:java|ecma)script$/.test(type)) &&
                (node.textContent || '').trim();
        }) && !scripts.some(node => node.hasAttribute('src'));
    }

    async function readerReadBounded(stream, limit) {
        const reader = stream.getReader();
        const parts = [];
        let length = 0;
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                length += value.byteLength;
                if (length > limit) throw new Error('Replay size limit');
                parts.push(value);
            }
        } catch (error) {
            try { await reader.cancel(); } catch (_) {}
            throw error;
        } finally { reader.releaseLock(); }
        return new Blob(parts);
    }

    async function readerPackReplay(html, method) {
        if (typeof html !== 'string' || html.length > readerReplayRawLimit) return null;
        const raw = new Blob([html], { type: 'text/html;charset=utf-8' });
        if (raw.size > readerReplayRawLimit) return null;
        if (typeof CompressionStream !== 'function') {
            return raw.size <= readerReplayPackedLimit ?
                { encoding: 'plain', data: html, bytes: raw.size, method } : null;
        }
        const packed = await readerReadBounded(raw.stream().pipeThrough(new CompressionStream('gzip')),
            Math.floor(readerReplayPackedLimit * .75));
        const bytes = new Uint8Array(await packed.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x4000) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
        }
        return { encoding: 'gzip-base64', data: btoa(binary), bytes: raw.size, method };
    }

    function readerValidReplay(value) {
        return !!value && ['plain', 'gzip-base64'].includes(value.encoding) &&
            ['response', 'dom'].includes(value.method) && typeof value.data === 'string' &&
            value.data.length > 0 && value.data.length <= readerReplayPackedLimit &&
            Number.isInteger(value.bytes) && value.bytes > 0 && value.bytes <= readerReplayRawLimit;
    }

    async function readerUnpackReplay(value) {
        if (!readerValidReplay(value)) throw new Error('Invalid replay record');
        let blob;
        if (value.encoding === 'plain') blob = new Blob([value.data]);
        else {
            const binary = atob(value.data);
            const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
            blob = await readerReadBounded(new Blob([bytes]).stream()
                .pipeThrough(new DecompressionStream('gzip')), readerReplayRawLimit);
        }
        if (blob.size !== value.bytes) throw new Error('Incomplete replay record');
        return blob.text();
    }

    async function readerCaptureReplay(trace = {}) {
        if (!readerReplayCandidate(document)) { trace.capture = 'not-self-contained'; return null; }
        trace.capture = 'fetching';
        // Prefer the original response instead of replaying scripts over an
        // already-rendered tree. Only re-read this document, with no redirects.
        let html, method;
        const url = new URL(location.href);
        url.hash = '';
        if (/^https?:$/.test(url.protocol)) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 4200);
            try {
                const response = await fetch(url.href, {
                    credentials: 'same-origin', redirect: 'error', signal: controller.signal,
                    cache: 'default'
                });
                if (response.ok && /^text\/html\b/i.test(response.headers.get('content-type') || '') &&
                    response.body) {
                    const raw = await readerReadBounded(response.body, readerReplayRawLimit);
                    const text = await raw.text();
                    // Parse in the source document's context; never execute this copy here.
                    const parsed = new DOMParser().parseFromString(text, 'text/html');
                    if (readerReplayCandidate(parsed)) { html = text; method = 'response'; }
                    else trace.fetch = 'not-self-contained';
                }
            } catch (error) { trace.fetch = error?.name === 'AbortError' ? 'timeout' : 'failed'; }
            finally { clearTimeout(timeout); }
        }
        if (!html) {
            const clone = document.documentElement.cloneNode(true);
            // Exclude this project's injected UI/styles and current editable values.
            for (const node of clone.querySelectorAll('[id^="tm-"],.tm-iframe-translate-open')) node.remove();
            for (const node of clone.querySelectorAll('input,textarea,select,[contenteditable]')) {
                node.removeAttribute('value');
                node.removeAttribute('checked');
                node.removeAttribute('selected');
                if (node.tagName === 'TEXTAREA' || node.hasAttribute('contenteditable')) node.textContent = '';
            }
            html = '<!doctype html>\n' + clone.outerHTML;
            method = 'dom';
        }
        trace.method = method;
        trace.sourceCharacters = html.length;
        trace.capture = 'packing';
        const replay = await readerPackReplay(html, method);
        trace.capture = replay ? 'packed' : 'size-limit';
        if (replay) { trace.bytes = replay.bytes; trace.packedCharacters = replay.data.length; }
        return replay;
    }

    // Executed only in an opaque-origin sandbox. Report rendered content and
    // resize; no privileged bridge, code evaluation request or application data.
    // Compare rendered charts/media rather than decorative SVG icons. The
    // original and replay can have different icon counts or responsive layouts.
    function readerMeaningfulGraphics(root) {
        let count = 0;
        for (const element of root.querySelectorAll('svg,canvas,video')) {
            const bounds = element.getBoundingClientRect();
            if (bounds.width >= 32 && bounds.height >= 32) count++;
        }
        return count;
    }

    function readerGraphicsReady(expected, actual) {
        if (Number.isInteger(expected.meaningfulGraphics) && expected.meaningfulGraphics >= 0 &&
            Number.isInteger(actual.meaningfulGraphics) && actual.meaningfulGraphics >= 0) {
            return actual.meaningfulGraphics >= Math.ceil(expected.meaningfulGraphics * .6);
        }
        // Compatibility for older captures/acknowledgements.
        return !expected.graphics || (Number.isFinite(actual.graphics) &&
            actual.graphics >= Math.max(1, expected.graphics * .6));
    }

    function readerReplayMonitor(token, channel, measureGraphics) {
        const errors = Object.create(null);
        const note = key => { errors[key] = Math.min(999, (errors[key] || 0) + 1); };
        addEventListener('error', event => note(event.error?.name || 'error'));
        addEventListener('unhandledrejection', event => note(event.reason?.name || 'rejection'));
        addEventListener('securitypolicyviolation', event => note('csp:' + event.effectiveDirective));
        parent.postMessage({ channel, token, type: 'replay-boot' }, '*');
        function report() {
            if (!document.body || document.readyState === 'loading') return;
            const body = document.body;
            const bounds = body.getBoundingClientRect();
            parent.postMessage({
                channel, token, type: 'replay-ready', errors,
                textLength: (body.innerText || '').trim().length,
                graphics: body.querySelectorAll('svg,canvas,video').length,
                meaningfulGraphics: measureGraphics(body),
                controls: body.querySelectorAll('button,input,select,textarea,[role="button"],[role="slider"]').length,
                height: Math.max(body.scrollHeight, Math.ceil(bounds.height + Math.max(0, bounds.top)))
            }, '*');
        }
        addEventListener('DOMContentLoaded', report);
        addEventListener('load', report);
        addEventListener('hashchange', () => setTimeout(report, 0));
        setInterval(report, 900);
    }

    function readerReplayDocument(html, token) {
        // Insert the policy BEFORE any source script. Keep source meta policies
        // too; they may further restrict execution. No same-origin permission.
        const doc = new DOMParser().parseFromString(html, 'text/html');
        if (!readerReplayCandidate(doc)) throw new Error('Not a self-contained document');
        for (const element of doc.querySelectorAll('base,meta[http-equiv="refresh" i]')) element.remove();
        // Host-injected runtime is not the artifact application. Remove only
        // explicitly delimited wrapper blocks, never arbitrary application code.
        const walker = doc.createTreeWalker(doc, 128 /* SHOW_COMMENT */);
        const starts = [];
        let comment;
        while ((comment = walker.nextNode())) {
            if (comment.nodeValue.trim() === 'frame-runtime') starts.push(comment);
        }
        for (const first of starts) {
            let last = first.nextSibling;
            const nodes = [];
            while (last && !(last.nodeType === 8 && last.nodeValue.trim() === '/frame-runtime')) {
                if (last.nodeType === 1 && last.localName !== 'script') break;
                nodes.push(last);
                last = last.nextSibling;
            }
            if (last?.nodeType === 8 && last.nodeValue.trim() === '/frame-runtime') {
                for (const node of [first, ...nodes, last]) node.remove();
            }
        }
        const policy = doc.createElement('meta');
        policy.httpEquiv = 'Content-Security-Policy';
        policy.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
            "img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; " +
            "form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";
        const monitor = doc.createElement('script');
        monitor.textContent = '(' + readerReplayMonitor.toString() + ')(' +
            JSON.stringify(token) + ',' + JSON.stringify(readerReplayChannel) + ',(' +
            readerMeaningfulGraphics.toString() + '));';
        doc.head.prepend(monitor);
        doc.head.prepend(policy);
        return '<!doctype html>\n' + doc.documentElement.outerHTML;
    }
    const isReaderDocument = location.origin === 'https://christorng.idv.tw'
        && location.pathname === '/TampermonkeyScripts/IframeViewer.html';
    const isOwnerSite = /(^|\.)christorng\.idv\.tw$/i.test(location.hostname);
    const readerForbiddenTags = new Set([
        'SCRIPT', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT',
        'BUTTON', 'SELECT', 'TEXTAREA', 'META', 'BASE', 'LINK', 'STYLE',
        'TEMPLATE', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO'
    ]);
    const readerStyleProperties = [
        'display', 'font-family', 'font-size', 'font-weight', 'font-style',
        'line-height', 'letter-spacing', 'color', 'background-color',
        'text-align', 'text-decoration', 'white-space', 'word-break',
        'list-style-type', 'list-style-position', 'margin', 'padding',
        'border', 'border-radius', 'vertical-align'
    ];

    const readerImageLimit = 600000;
    const readerGraphicStyles = [
        'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity',
        'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset',
        'opacity', 'color', 'font-family', 'font-size', 'font-weight', 'font-style',
        'text-anchor', 'dominant-baseline', 'visibility', 'display',
        'stop-color', 'stop-opacity', 'clip-path', 'mask', 'filter',
        'vector-effect', 'paint-order'
    ];
    const readerGraphicLayout = ['width', 'max-width', 'height', 'aspect-ratio'];
    function readerIsImageData(value) {
        return value.length <= readerImageLimit && (
            /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(value) ||
            /^data:image\/svg\+xml;charset=utf-8,/i.test(value));
    }

    // The SVG is an image resource, never inserted as active SVG markup.
    // Preserve drawing geometry, local definitions and computed presentation.
    function readerGraphicSnapshot(source, computed) {
        const kind = String(source.localName || source.tagName).toLowerCase();
        const bounds = source.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return null;
        let uri;
        if (kind === 'svg') {
            const clone = source.cloneNode(true);
            const originals = [source, ...source.querySelectorAll('*')];
            const copies = [clone, ...clone.querySelectorAll('*')];
            for (let index = 0; index < originals.length; index++) {
                const node = copies[index];
                const tag = String(node.localName || node.tagName).toLowerCase();
                if (['script', 'foreignobject', 'iframe', 'object', 'embed', 'style',
                    'animate', 'animatemotion', 'animatetransform', 'set'].includes(tag)) {
                    node.remove();
                    continue;
                }
                for (const attr of Array.from(node.attributes)) {
                    const key = attr.name.toLowerCase();
                    if (key.startsWith('on') || key === 'style' ||
                        ((key === 'href' || key === 'xlink:href') && !/^#[\w:.-]+$/.test(attr.value))) {
                        node.removeAttribute(attr.name);
                    } else if (/url\s*\(/i.test(attr.value) &&
                        !/^url\(\s*['"]?#[\w:.-]+['"]?\s*\)$/.test(attr.value)) {
                        node.removeAttribute(attr.name);
                    }
                }
                const css = getComputedStyle(originals[index]);
                for (const property of readerGraphicStyles) {
                    let value = css.getPropertyValue(property);
                    // Computed local paint references may be resolved to absolute document URLs.
                    if (/url\s*\(/i.test(value)) {
                        const ref = value.match(/^url\(\s*['"]?(.*?)#([\w:.-]+)['"]?\s*\)$/);
                        if (!ref || (ref[1] && ref[1] !== location.href.split('#')[0])) continue;
                        value = 'url(#' + ref[2] + ')';
                    }
                    if (value && value.length <= 300) node.style.setProperty(property, value);
                }
            }
            // XMLSerializer emits the SVG namespace from the DOM namespace.
            clone.setAttribute('width', String(Math.max(1, Math.round(bounds.width))));
            clone.setAttribute('height', String(Math.max(1, Math.round(bounds.height))));
            // The original viewBox is essential; do not replace it with CSS dimensions.
            uri = 'data:image/svg+xml;charset=utf-8,' +
                encodeURIComponent(new XMLSerializer().serializeToString(clone));
        } else {
            // Bound large bitmap transfers; a tainted canvas throws and uses the placeholder.
            let bitmap = source;
            if (Math.max(source.width, source.height) > 1200) {
                bitmap = document.createElement('canvas');
                const scale = 1200 / Math.max(source.width, source.height);
                bitmap.width = Math.max(1, Math.round(source.width * scale));
                bitmap.height = Math.max(1, Math.round(source.height * scale));
                bitmap.getContext('2d').drawImage(source, 0, 0, bitmap.width, bitmap.height);
            }
            uri = bitmap.toDataURL('image/png');
        }
        if (!readerIsImageData(uri)) return null;
        const image = document.createElement('img');
        image.setAttribute('src', uri);
        image.setAttribute('alt', source.getAttribute('aria-label') || source.getAttribute('title') ||
            (kind === 'svg' ? 'SVG graphic' : 'Canvas graphic'));
        image.setAttribute('style', 'display:' + (computed.display === 'block' ? 'block' : 'inline-block') +
            ';width:' + Math.round(bounds.width) + 'px;max-width:100%;height:auto;aspect-ratio:' +
            Math.max(1, Math.round(bounds.width)) + '/' + Math.max(1, Math.round(bounds.height)) +
            ';vertical-align:middle');
        return image;
    }

    function readerFrameMetrics() {
        const body = document.body;
        if (!body) return { textLength: 0, graphics: 0, meaningfulGraphics: 0, controls: 0, height: 0 };
        return {
            textLength: readerText().length,
            graphics: body.querySelectorAll('svg,canvas,video').length,
            meaningfulGraphics: readerMeaningfulGraphics(body),
            controls: body.querySelectorAll('button,input,select,textarea,[role="button"],[role="slider"]').length,
            height: Math.max(body.scrollHeight || 0, document.documentElement.scrollHeight || 0)
        };
    }

    function readerLiveUrl(value) {
        try {
            const url = new URL(value);
            if (url.protocol !== 'https:' || url.username || url.password ||
                /(^|\.)christorng\.idv\.tw$/i.test(url.hostname)) return null;
            return url;
        } catch (_) { return null; }
    }

    function readerCleanAttributes(element, baseUrl, allowStyle = false) {
        for (const attr of Array.from(element.attributes || [])) {
            const name = attr.name.toLowerCase();
            if (!['href', 'src', 'alt', 'title', 'colspan', 'rowspan'].includes(name)
                && !(allowStyle && name === 'data-tm-reader-target' && readerValidTarget(attr.value))
                && !(allowStyle && name === 'style')) {
                element.removeAttribute(attr.name);
                continue;
            }
            if (name !== 'href' && name !== 'src') continue;
            try {
                const value = new URL(attr.value, baseUrl);
                const isImageData = name === 'src' && element.tagName === 'IMG'
                    && readerIsImageData(attr.value);
                if (!['https:', 'http:'].includes(value.protocol) && !isImageData) {
                    element.removeAttribute(attr.name);
                } else {
                    element.setAttribute(attr.name, isImageData ? attr.value : value.href);
                }
            } catch (_) {
                element.removeAttribute(attr.name);
            }
        }
        if (element.tagName === 'A') element.setAttribute('rel', 'noopener noreferrer');
    }

    function readerText() {
        return (document.body && (document.body.innerText || document.body.textContent) || '').trim();
    }

    function readerCapture(targetNodes = Array.from(document.querySelectorAll(readerReturnSelector))) {
        const text = readerText();
        if (text.length < 100 || !document.body) throw new Error('No readable article content');
        if (document.body.querySelector('input[type="password"]')) throw new Error('Login form excluded');
        const sourceNodes = [document.body, ...document.body.querySelectorAll('*')];
        if (sourceNodes.length > 3000) throw new Error('Article exceeds element limit');
        const copy = document.body.cloneNode(true);
        const copyNodes = [copy, ...copy.querySelectorAll('*')];
        for (let index = 0; index < sourceNodes.length; index++) {
            const source = sourceNodes[index];
            const target = copyNodes[index];
            if (!target) continue;
            const tag = String(source.localName || source.tagName).toUpperCase();
            // The graphic root is handled atomically; never strip attributes from its descendants.
            if (source.parentElement?.closest?.('svg,canvas')) continue;
            const computed = getComputedStyle(source);
            if (computed.display === 'none' || computed.visibility === 'hidden') {
                target.remove();
                continue;
            }
            if (tag === 'SVG' || tag === 'CANVAS') {
                let image = null;
                try { image = readerGraphicSnapshot(source, computed); } catch (_) { /* Fallback below. */ }
                const bounds = source.getBoundingClientRect();
                const position = readerTargetIndex(targetNodes, source);
                const replacement = image || document.createElement('span');
                if (!image) replacement.textContent = '圖形快照不可用';
                if (position !== null && (bounds.width >= 32 || bounds.height >= 32 || tag === 'CANVAS')) {
                    replacement.setAttribute('data-tm-reader-target', position);
                }
                target.replaceWith(replacement);
                continue;
            }
            if (readerForbiddenTags.has(tag)) {
                const position = readerTargetIndex(targetNodes, source);
                if (position !== null && ['BUTTON','INPUT','SELECT','TEXTAREA','VIDEO','AUDIO'].includes(tag)) {
                    const note = document.createElement('span');
                    // Never copy input values or current editable contents.
                    note.textContent = (tag === 'BUTTON' ? source.textContent.trim().slice(0, 120) : '') ||
                        source.getAttribute('aria-label') || source.getAttribute('title') || '互動元件';
                    note.setAttribute('data-tm-reader-target', position);
                    target.replaceWith(note);
                } else target.remove();
                continue;
            }
            readerCleanAttributes(target, location.href);
            if (source.getAttribute('role') === 'button' || source.getAttribute('role') === 'slider') {
                const position = readerTargetIndex(targetNodes, source);
                if (position !== null) target.setAttribute('data-tm-reader-target', position);
            }
            const declarations = [];
            for (const property of readerStyleProperties) {
                const value = computed.getPropertyValue(property);
                if (value && value.length <= 160 && !/url\s*\(/i.test(value)) {
                    declarations.push(property + ':' + value);
                }
            }
            if (declarations.length) target.setAttribute('style', declarations.join(';'));
        }
        const wrapper = document.createElement('div');
        wrapper.setAttribute('lang', document.documentElement.lang || 'en');
        if (copy.hasAttribute('style')) wrapper.setAttribute('style', copy.getAttribute('style'));
        wrapper.innerHTML = copy.innerHTML;
        const html = wrapper.outerHTML;
        if (html.length > 1800000) throw new Error('Article exceeds capture limit');
        return { html, title: document.title.slice(0, 160), metrics: readerFrameMetrics() };
    }

    function startReaderInFrame() {
        if (window === window.parent) return;
        const capturedTargets = new Map();
        function announce() {
            if (!document.body || document.body.querySelector('input[type="password"]')) return;
            const text = readerText();
            if (text.length >= 100) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'ready', textLength: text.length
                }, '*');
            }
        }
        window.addEventListener('message', async (event) => {
            if (event.source !== window.parent) return;
            const data = event.data;
            if (!data || data.channel !== readerBridgeChannel) return;
            if (data.type === 'probe') announce();
            if (data.type === 'return-target' && readerValidTarget(data.target)) {
                const saved = capturedTargets.get(data.id);
                if (saved || data.reopened === true) readerScrollTarget(data.target, saved);
                return;
            }
            if (data.type === 'live-probe' && event.origin === 'https://christorng.idv.tw' &&
                /^[a-z0-9-]{8,80}$/i.test(data.id || '') && document.readyState === 'complete' &&
                document.body && !document.body.querySelector('input[type="password"]')) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'live-ready', id: data.id,
                    ...readerFrameMetrics()
                }, event.origin);
                return;
            }
            if (data.type !== 'capture' || !/^[a-z0-9-]{8,80}$/i.test(data.id || '')) return;
            try {
                const targets = Array.from(document.querySelectorAll(readerReturnSelector));
                const result = readerCapture(targets);
                capturedTargets.set(data.id, targets);
                if (capturedTargets.size > 16) capturedTargets.delete(capturedTargets.keys().next().value);
                const key = readerReplayKey + data.id;
                const trace = { version: readerReplayVersion, capture: 'no-authorization' };
                // Keep source bytes in private GM storage; only status crosses postMessage.
                const request = await readerWaitValue(key, v => v?.state === 'request');
                if (request?.state === 'request' && request.parentOrigin === event.origin &&
                    request.frameOrigin === location.origin && Date.now() <= request.expires &&
                    request.expires - Date.now() <= 30000 &&
                    (result.metrics.graphics || result.metrics.controls)) {
                    let replay = null, manifest = null;
                    try {
                        replay = await readerCaptureReplay(trace);
                        if (readerValidReplay(replay)) {
                            trace.capture = 'writing-chunks';
                            manifest = await readerSaveChunks(key, replay);
                            trace.capture = 'chunks-written';
                        }
                    } catch (error) {
                        trace.capture = trace.capture === 'packing' ? 'pack-failed' :
                            trace.capture === 'writing-chunks' ? 'storage-write-failed' : 'capture-failed';
                    }
                    const pending = await Promise.resolve(GM_getValue(key, null));
                    if (pending?.state === 'request' && pending.expires === request.expires &&
                        Date.now() <= pending.expires) {
                        try {
                            await Promise.resolve(GM_setValue(key, { state: 'response',
                                expires: Date.now() + readerHandoffLifetime, manifest, trace }));
                        } catch (_) { trace.capture = 'manifest-write-failed'; }
                    } else {
                        trace.capture = 'authorization-expired';
                        await readerDeleteChunks(key, manifest);
                    }
                } else if (request?.state === 'request') trace.capture = 'authorization-mismatch';
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'captured', id: data.id,
                    html: result.html, title: result.title, metrics: result.metrics, replayTrace: trace
                }, '*');
            } catch (error) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'failed', id: data.id,
                    message: String(error && error.message || error)
                }, '*');
            }
        });
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', announce, { once: true });
        } else announce();
        window.addEventListener('load', announce);
        [500, 1500, 4000].forEach((delay) => setTimeout(announce, delay));
    }

    function startReaderInParent() {
        if (window !== window.top) return;
        const known = new WeakMap();
        let sequence = 0;
        function eligible(frame) {
            if (!frame || !frame.isConnected || !frame.contentWindow) return false;
            const raw = frame.getAttribute('src');
            if (!raw) return false;
            try {
                const address = new URL(raw, document.baseURI || location.href);
                if (!['http:', 'https:'].includes(address.protocol)) return false;
                if (/^(?:www\.)?(?:youtube\.com|youtube-nocookie\.com|vimeo\.com|google\.com|recaptcha\.net|doubleclick\.net)$/.test(address.hostname)) return false;
            } catch (_) { return false; }
            const bounds = frame.getBoundingClientRect();
            return bounds.width >= 180 && bounds.height >= 85;
        }
        function sourceFrame(source) {
            return Array.from(document.querySelectorAll('iframe[src]'))
                .find((frame) => frame.contentWindow === source && eligible(frame));
        }
        function probe() {
            for (const frame of document.querySelectorAll('iframe[src]')) {
                if (eligible(frame)) frame.contentWindow.postMessage({
                    channel: readerBridgeChannel, type: 'probe'
                }, '*');
            }
        }
        function addButton(frame) {
            if (known.has(frame) || !document.body) return known.get(frame);
            const bounds = frame.getBoundingClientRect();
            const button = document.createElement('button');
            const width = 44;
            button.type = 'button';
            button.className = 'tm-iframe-translate-open';
            button.textContent = '譯↗';
            button.title = '擷取 iframe 內容，另開獨立檢視頁';
            // Document coordinates, not fixed/sticky; scrolling never follows the button.
            const left = Math.max(0, Math.round((window.scrollX || 0)
                + Math.min(bounds.right, document.documentElement.clientWidth) - width - 6));
            const top = Math.max(0, Math.round((window.scrollY || 0) + bounds.top + 6));
            button.style.cssText = 'position:absolute !important;left:' + left
                + 'px !important;top:' + top + 'px !important;right:auto !important;'
                + 'bottom:auto !important;width:44px !important;'
                + 'height:32px !important;padding:0 3px !important;'
                + 'background:rgba(0,0,0,.35) !important;color:rgba(255,255,255,.75) !important;'
                + 'opacity:.5 !important;border:0 !important;box-shadow:none !important;'
                + 'border-radius:4px !important;font:600 15px/22px system-ui,sans-serif !important;'
                + 'z-index:2147483646 !important;cursor:pointer !important;touch-action:none !important;';
            button.addEventListener('pointerenter', () => { button.style.opacity = '.9'; });
            button.addEventListener('pointerleave', () => { button.style.opacity = '.5'; });
            let drag = null;
            let ignoreClick = false;
            let currentLeft = left, currentTop = top;
            button.addEventListener('pointerdown', (event) => {
                if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
                drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                    left: currentLeft, top: currentTop, moved: false };
                ignoreClick = false;
                button.setPointerCapture?.(event.pointerId);
                event.stopPropagation?.();
            });
            button.addEventListener('pointermove', (event) => {
                if (!drag || event.pointerId !== drag.id) return;
                const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
                if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
                drag.moved = true;
                event.preventDefault?.();
                const pageWidth = document.documentElement.scrollWidth
                    || document.documentElement.clientWidth || window.innerWidth;
                const pageHeight = document.documentElement.scrollHeight
                    || document.documentElement.clientHeight || window.innerHeight;
                const maxX = Math.max(0, pageWidth - width);
                const maxY = Math.max(0, pageHeight - 32);
                currentLeft = Math.min(maxX, Math.max(0, drag.left + dx));
                currentTop = Math.min(maxY, Math.max(0, drag.top + dy));
                button.style.setProperty('left', currentLeft + 'px', 'important');
                button.style.setProperty('top', currentTop + 'px', 'important');
            });
            const finish = (event) => {
                if (!drag || event.pointerId !== drag.id) return;
                ignoreClick = drag.moved;
                drag = null;
                if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
            };
            button.addEventListener('pointerup', finish);
            button.addEventListener('pointercancel', finish);
            button.addEventListener('click', (event) => {
                if (ignoreClick) {
                    ignoreClick = false;
                    event.preventDefault?.();
                    event.stopImmediatePropagation?.();
                }
            }, true);
            button.addEventListener('click', async () => {
                const info = known.get(frame);
                if (!info || info.pending) return;
                const id = Date.now().toString(36) + '-' + (++sequence).toString(36)
                    + '-' + Math.random().toString(36).slice(2, 9);
                info.pending = id;
                button.disabled = true;
                button.textContent = '擷取中';
                const frameUrl = new URL(frame.getAttribute('src'), document.baseURI || location.href);
                try {
                    await Promise.resolve(GM_setValue(readerReplayKey + id, { state: 'request', parentOrigin: location.origin,
                        frameOrigin: frameUrl.origin, expires: Date.now() + 28000 }));
                } catch (_) {}
                frame.contentWindow.postMessage({
                    channel: readerBridgeChannel, type: 'capture', id
                }, '*');
                setTimeout(() => {
                    if (info.pending !== id) return;
                    try { GM_deleteValue(readerReplayKey + id); } catch (_) {}
                    info.pending = null;
                    button.disabled = false;
                    button.textContent = '重試↗';
                }, 30000);
            });
            document.body.appendChild(button);
            const info = { button, pending: null };
            known.set(frame, info);
            return info;
        }
        window.addEventListener('message', async (event) => {
            const frame = sourceFrame(event.source);
            if (!frame) return;
            const data = event.data;
            if (!data || data.channel !== readerBridgeChannel) return;
            if (data.type === 'ready' && Number(data.textLength) >= 100) {
                addButton(frame);
                const address = readerFrameAddress(frame.getAttribute('src'));
                if (typeof GM_getTab === 'function') {
                    GM_getTab(tab => {
                        for (const entry of tab?.tmIframeReturn || []) {
                            if (entry.sourceUrl === location.href && entry.frameAddress === address &&
                                typeof entry.id === 'string') readerRegisterReturn(entry.id, frame, event.origin);
                        }
                    });
                }
                const reopenKey = readerReturnKey + 'reopen:' + location.href;
                const pending = GM_getValue(reopenKey, null);
                if (pending?.sourceUrl === location.href && pending.frameAddress === address &&
                    (pending.target === null || readerValidTarget(pending.target)) && Date.now() <= pending.expires) {
                    GM_deleteValue(reopenKey);
                    if (readerValidTarget(pending.target)) {
                        frame.scrollIntoView({ block: 'center', inline: 'nearest' });
                        frame.contentWindow.postMessage({ channel: readerBridgeChannel, type: 'return-target',
                            id: 'reopened', target: pending.target, reopened: true }, event.origin);
                    }
                    if (typeof pending.id === 'string') readerRegisterReturn(pending.id, frame, event.origin);
                }
                return;
            }
            const info = known.get(frame);
            if (!info || !info.pending || info.pending !== data.id) return;
            if (data.type === 'failed') {
                try { GM_deleteValue(readerReplayKey + data.id); } catch (_) {}
                info.pending = null;
                info.button.disabled = false;
                info.button.textContent = '重試↗';
                return;
            }
            if (data.type !== 'captured' || typeof data.html !== 'string'
                || data.html.length > 1800000) return;
            const id = info.pending;
            info.pending = null;
            try {
                const rawFrameUrl = new URL(frame.getAttribute('src'), document.baseURI || location.href);
                const liveUrl = readerLiveUrl(rawFrameUrl.href);
                const metrics = data.metrics || {};
                const count = n => Number.isInteger(n) && n >= 0 && n <= 1000000 ? n : 0;
                const live = liveUrl && event.origin === liveUrl.origin &&
                    count(metrics.textLength) >= 100 &&
                    (count(metrics.graphics) || count(metrics.controls)) ? {
                        url: liveUrl.href, textLength: count(metrics.textLength),
                        graphics: count(metrics.graphics),
                        ...(Number.isInteger(metrics.meaningfulGraphics) && metrics.meaningfulGraphics >= 0 ?
                            { meaningfulGraphics: count(metrics.meaningfulGraphics) } : {}),
                        controls: count(metrics.controls),
                        height: count(metrics.height)
                    } : null;
                let replay = null, manifest = null;
                const replayKey = readerReplayKey + id;
                const trace = { parentVersion: readerReplayVersion,
                    childVersion: data.replayTrace?.version === readerReplayVersion ? readerReplayVersion : 'unknown',
                    childCapture: ['no-authorization','authorization-mismatch','authorization-expired','not-self-contained',
                        'fetching','packing','size-limit','pack-failed','capture-failed','storage-write-failed',
                        'manifest-write-failed','chunks-written'].includes(data.replayTrace?.capture)
                        ? data.replayTrace.capture : 'unknown' };
                for (const key of ['sourceCharacters','bytes','packedCharacters']) {
                    const n = data.replayTrace?.[key];
                    if (Number.isInteger(n) && n >= 0 && n <= readerReplayRawLimit) trace[key] = n;
                }
                try {
                    const saved = data.replayTrace?.capture === 'chunks-written' ?
                        await readerWaitValue(replayKey, v => v?.state === 'response') :
                        GM_getValue(replayKey, null);
                    if (live && saved?.state === 'response' && Date.now() <= saved.expires) {
                        if (readerValidManifest(saved.manifest)) manifest = saved.manifest;
                        else if (readerValidReplay(saved.replay)) replay = saved.replay;
                    }
                    trace.handoff = manifest ? 'manifest-received' : replay ? 'legacy-received' :
                        (saved?.state === 'response' ? 'no-replay' : 'no-response');
                    await Promise.resolve(GM_deleteValue(replayKey));
                } catch (_) { trace.handoff = 'storage-read-failed'; }
                const record = { html: data.html, createdAt: Date.now(), ...(live ? { live } : {}),
                    replayTrace: trace, ...(manifest ? { replayManifest: manifest } : {}) };
                try {
                    await Promise.resolve(GM_setValue(readerBridgeKey + id,
                        replay ? { ...record, replay } : record));
                } catch (error) {
                    if (!replay) throw error;
                    await Promise.resolve(GM_setValue(readerBridgeKey + id, record));
                }
                // Every opener receives a distinct ID; source metadata stays in
                // the URL even if the HTML session cache is later unavailable.
                const query = new URLSearchParams({
                    id,
                    title: document.title || String(data.title || ''),
                    url: location.href
                });
                readerRegisterReturn(id, frame, event.origin);
                GM_openInTab(readerBridgeUrl + '?' + query.toString(), { active: true });
                void readerPruneHandoffs();
                info.button.textContent = '譯↗';
            } catch (_) {
                info.button.textContent = '重試↗';
            }
            info.button.disabled = false;
        });
        function whenReady() {
            probe();
            let times = 0;
            const timer = setInterval(() => {
                probe();
                if (++times >= 12) clearInterval(timer);
            }, 1000);
            new MutationObserver((mutations) => {
                if (mutations.some((mutation) => !isRenderedMathNode(mutation.target)
                    && Array.from(mutation.addedNodes || [])
                        .some((node) => node.nodeType === 1 && !isRenderedMathNode(node)
                            && (node.tagName === 'IFRAME' || node.querySelector?.('iframe'))))) {
                    probe();
                }
            }).observe(document.documentElement, { childList: true, subtree: true });
        }
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', whenReady, { once: true });
        } else whenReady();
    }

    // The persistent GM slot is only a temporary cross-origin handoff. Once
    // a reader tab imports the HTML, it keeps its own copy in sessionStorage.
    // That copy survives refresh and expires when the tab is closed.
    async function readerPruneHandoffs() {
        try {
            const allKeys = await Promise.resolve(GM_listValues());
            for (const key of allKeys.filter(key => key.startsWith(readerReplayKey))) {
                const value = await Promise.resolve(GM_getValue(key, null));
                if (!value || !Number.isFinite(value.expires) || Date.now() > value.expires)
                    await Promise.resolve(GM_deleteValue(key));
            }
            const keys = allKeys.filter((key) => key.startsWith(readerBridgeKey));
            const valid = [];
            for (const key of keys) {
                const entry = await Promise.resolve(GM_getValue(key, null));
                if (!entry || typeof entry.html !== 'string'
                    || !Number.isFinite(entry.createdAt)
                    || Date.now() - entry.createdAt > readerHandoffLifetime) {
                    await Promise.resolve(GM_deleteValue(key));
                } else valid.push({ key, createdAt: entry.createdAt });
            }
            valid.sort((a, b) => b.createdAt - a.createdAt);
            for (const stale of valid.slice(6)) await Promise.resolve(GM_deleteValue(stale.key));
        } catch (_) { /* Optional cleanup must not block the reader. */ }
    }

    function readerOriginalUrl(value) {
        if (!value) return null;
        try {
            const url = new URL(value);
            if (!['http:', 'https:'].includes(url.protocol)
                || url.href === location.href
                || url.href.startsWith(readerBridgeUrl + '?')) return null;
            return url.href;
        } catch (_) { return null; }
    }

    // Re-embed the actual remote document, not copied application scripts.
    // A browser load event alone also fires for blocked frames; require the
    // child userscript's origin-checked content acknowledgement.
    function readerStartLive(target, record, id) {
        const info = record.live;
        const url = info && readerLiveUrl(info.url);
        if (!url || !Number.isFinite(info.textLength) || info.textLength < 100) return;
        const host = document.getElementById('iframe-viewer-live');
        const status = document.getElementById('iframe-viewer-mode');
        const toggle = document.getElementById('iframe-viewer-mode-toggle');
        if (!host || !status || !toggle) return;
        let frame, probeTimer, deadline, ready = false, visible = false;
        let lastAck = 0, stopped = false, replaying = false, replayToken = '', generation = 0;
        const diagnostic = document.getElementById('iframe-viewer-replay-diagnostic');
        function replayNote(values) {
            if (!diagnostic) return;
            try { diagnostic.textContent = JSON.stringify({ ...JSON.parse(diagnostic.textContent), ...values }); }
            catch (_) {}
        }
        function mode(show) {
            visible = show;
            host.classList.toggle('is-active', show);
            target.hidden = show;
            toggle.textContent = show ? '翻譯閱讀' : '互動模式';
            status.textContent = show ? (replaying ? '本機互動重播（' +
                (record.replay.method === 'response' ? '原始 HTML' : 'DOM') + '）' : '原始互動內容') : '靜態翻譯閱讀';
        }
        function stop(message) {
            const tryReplay = !replaying && readerValidReplay(record.replay);
            stopped = true;
            ++generation;
            clearInterval(probeTimer);
            clearTimeout(deadline);
            window.removeEventListener('message', onMessage);
            frame?.remove();
            ready = false;
            mode(false);
            status.textContent = message;
            toggle.hidden = false;
            toggle.textContent = '重試互動';
            if (tryReplay) void startReplay();
        }
        function probe() {
            if (stopped || replaying) return;
            if (ready && Date.now() - lastAck > 12000) {
                stop('互動內容已中斷，顯示靜態快照');
                return;
            }
            frame?.contentWindow?.postMessage({
                channel: readerBridgeChannel, type: 'live-probe', id
            }, url.origin);
        }
        function onMessage(event) {
            const data = event.data;
            if (event.source !== frame?.contentWindow) return;
            if (replaying) {
                if (event.origin !== 'null' || data?.channel !== readerReplayChannel ||
                    data.token !== replayToken) return;
                if (data.type === 'replay-boot') { replayNote({ replayBoot: true }); return; }
                if (data.type !== 'replay-ready') return;
                const safeErrors = {};
                for (const [key, value] of Object.entries(data.errors || {}).slice(0, 12)) {
                    if (/^(?:[A-Za-z]+Error|error|rejection|csp:[a-z-]+)$/.test(key) && Number.isInteger(value))
                        safeErrors[key] = Math.min(999, Math.max(0, value));
                }
                replayNote({ replayBoot: true, replayText: Number(data.textLength) || 0,
                    replayGraphics: Number(data.graphics) || 0, replayControls: Number(data.controls) || 0,
                    sourceMeaningfulGraphics: info.meaningfulGraphics,
                    replayMeaningfulGraphics: data.meaningfulGraphics,
                    replayErrors: safeErrors });
            } else if (event.origin !== url.origin || data?.channel !== readerBridgeChannel ||
                data.type !== 'live-ready' || data.id !== id) return;
            const textOK = Number.isFinite(data.textLength) &&
                data.textLength >= Math.max(100, info.textLength * .25);
            const graphicsOK = readerGraphicsReady(info, data);
            const controlsOK = !info.controls || (Number.isFinite(data.controls) && data.controls >= 1);
            if (!ready && (!textOK || !graphicsOK || !controlsOK)) return;
            if (ready && !replaying && (!Number.isFinite(data.textLength) || data.textLength < 100)) return;
            lastAck = Date.now();
            if (Number.isFinite(data.height) && data.height > 0) {
                frame.style.height = Math.min(100000, Math.max(320, Math.ceil(data.height))) + 'px';
            }
            if (!ready) {
                ready = true;
                clearTimeout(deadline);
                toggle.hidden = false;
                mode(true);
            }
        }
        async function startReplay() {
            const run = ++generation;
            replaying = true;
            stopped = false;
            ready = false;
            mode(false);
            toggle.hidden = true;
            status.textContent = '正在載入本機互動重播…';
            try {
                const html = await readerUnpackReplay(record.replay);
                if (run !== generation) return;
                replayToken = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID() : String(Date.now()) + Math.random();
                const srcdoc = readerReplayDocument(html, replayToken);
                replayNote({ replayStage: 'srcdoc-created', replayBoot: false });
                frame = document.createElement('iframe');
                frame.title = 'Independent interactive replay';
                frame.setAttribute('sandbox', 'allow-scripts');
                frame.setAttribute('referrerpolicy', 'no-referrer');
                frame.style.height = Math.min(100000, Math.max(420, Number(info.height) || 600)) + 'px';
                frame.addEventListener('error', () => {
                    if (run === generation) stop('本機重播失敗，顯示靜態快照');
                });
                window.addEventListener('message', onMessage);
                frame.addEventListener('load', () => {
                    if (run === generation) replayNote({ replayFrameLoaded: true });
                });
                frame.srcdoc = srcdoc;
                host.appendChild(frame);
                deadline = setTimeout(() => {
                    if (run === generation && !ready) stop('本機重播未完成，顯示靜態快照');
                }, 20000);
            } catch (_) {
                if (run === generation) stop('本機重播失敗，顯示靜態快照');
            }
        }
        function start() {
            const run = ++generation;
            replaying = false;
            stopped = false;
            ready = false;
            lastAck = 0;
            mode(false);
            toggle.hidden = true;
            status.textContent = '正在載入原始互動內容…';
            frame = document.createElement('iframe');
            frame.title = 'Original interactive content';
            // External HTTPS origin only; no top navigation or popup privileges.
            frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
            frame.setAttribute('referrerpolicy', 'no-referrer');
            frame.style.height = Math.min(100000, Math.max(420, Number(info.height) || 600)) + 'px';
            frame.addEventListener('load', probe);
            frame.addEventListener('error', () => {
                if (run === generation) stop('互動載入失敗，顯示靜態快照');
            });
            window.addEventListener('message', onMessage);
            frame.src = url.href;
            host.appendChild(frame);
            probeTimer = setInterval(probe, 1000);
            deadline = setTimeout(() => {
                if (run === generation && !ready) stop('未能確認互動內容載入，顯示靜態快照');
            }, readerValidReplay(record.replay) ? 5000 : 15000);
        }
        toggle.addEventListener('click', () => {
            if (ready) mode(!visible);
            else if (stopped) start();
        });
        start();
    }

    function startStandaloneReader() {
        const query = new URL(location.href).searchParams;
        const id = query.get('id');
        if (!/^[a-z0-9-]{8,80}$/i.test(id || '')) return;
        const originalUrl = readerOriginalUrl(query.get('url'));
        const originalTitle = query.get('title') || originalUrl || '原始網頁';
        // @run-at document-start: these elements are not necessarily parsed
        // yet, so render the permanent source link only after the body exists.
        function renderSourceHeader() {
            const link = document.getElementById('iframe-viewer-source-link');
            const sourceAddress = document.getElementById('iframe-viewer-source-url');
            if (link) {
                link.textContent = originalTitle;
                if (originalUrl) link.href = originalUrl;
                else link.removeAttribute('href');
            }
            if (sourceAddress) { sourceAddress.textContent = ''; sourceAddress.hidden = true; }
            document.title = originalTitle;
            document.documentElement.lang = 'en';
        }

        const sessionKey = 'tm-iframe-viewer:' + id;
        const handoffKey = readerBridgeKey + id;
        let attempts = 0, completed = false, loading = false;
        async function load() {
            if (completed || loading) return;
            const target = document.getElementById('iframe-viewer-content');
            if (!target) return;
            renderSourceHeader();
            loading = true;
            try {
                let record = null;
                try {
                    const cached = sessionStorage.getItem(sessionKey);
                    if (cached) record = JSON.parse(cached);
                } catch (_) { /* Cache may be disabled. */ }
                let transferred = false;
                if (!record || typeof record.html !== 'string') {
                    record = await Promise.resolve(GM_getValue(handoffKey, null));
                    transferred = true;
                }
                if (record && typeof record.html === 'string'
                    && (!transferred || Date.now() - record.createdAt <= readerHandoffLifetime)) {
                    const template = document.createElement('template');
                    template.innerHTML = record.html;
                    for (const item of Array.from(template.content.querySelectorAll('*'))) {
                        if (readerForbiddenTags.has(String(item.localName || item.tagName).toUpperCase())) {
                            item.remove();
                            continue;
                        }
                        readerCleanAttributes(item, readerBridgeUrl, true);
                        if (item.hasAttribute('style')) {
                            for (const property of Array.from(item.style)) {
                                if ((!readerStyleProperties.includes(property) &&
                                    !(item.tagName === 'IMG' && readerGraphicLayout.includes(property)))
                                    || /url\s*\(/i.test(item.style.getPropertyValue(property))) {
                                    item.style.removeProperty(property);
                                }
                            }
                        }
                    }
                    target.replaceChildren(template.content);
                    readerAttachReturn(document.getElementById('iframe-viewer-source-link'), target, originalUrl, id, record);
                    if (readerValidManifest(record.replayManifest) && !readerValidReplay(record.replay)) {
                        try { record.replay = await readerLoadChunks(readerReplayKey + id, record.replayManifest); }
                        catch (_) { record.replay = null; }
                    }
                    const diagnostic = document.createElement('div');
                    diagnostic.id = 'iframe-viewer-replay-diagnostic';
                    diagnostic.hidden = true;
                    diagnostic.textContent = JSON.stringify({
                        viewerVersion: readerReplayVersion,
                        ...record.replayTrace,
                        manifest: readerValidManifest(record.replayManifest),
                        viewerReplay: readerValidReplay(record.replay) ? 'available' : 'missing',
                        ...(readerValidReplay(record.replay) ? { method: record.replay.method,
                            packedCharacters: record.replay.data.length } : {})
                    });
                    target.parentElement?.appendChild(diagnostic);
                    readerStartLive(target, record, id);
                    if (transferred) {
                        let saved = false;
                        try {
                            sessionStorage.setItem(sessionKey, JSON.stringify(record));
                            saved = true;
                        } catch (_) { /* Retain GM copy if session cache is not available. */ }
                        if (saved) {
                            await Promise.resolve(GM_deleteValue(handoffKey));
                            if (readerValidReplay(record.replay))
                                await readerDeleteChunks(readerReplayKey + id, record.replayManifest);
                        }
                    }
                    completed = true;
                    clearInterval(interval);
                    return;
                }
                if (++attempts >= 32) {
                    completed = true;
                    clearInterval(interval);
                    if (originalUrl) location.replace(originalUrl);
                    else target.textContent = '找不到暫存內容，且沒有有效的原始網址。';
                }
            } finally {
                loading = false;
            }
        }
        const interval = setInterval(() => { void load(); }, 250);
        void load();
        void readerPruneHandoffs();
    }

    if (isReaderDocument) { startStandaloneReader(); return; }
    // The main site was excluded by @exclude before introducing the reader.
    if (isOwnerSite) return;
    if (window === window.top) startReaderInParent();
    else startReaderInFrame();
    // END EMBEDDED READER BRIDGE

    // Keep the real frame on screen. A rendered top-document copy supplies
    // text to native page translation without importing any frame markup.
    function startUnwallTranslation() {
        if (location.hostname !== 'unwall.app' || window !== window.top) return;
        const selector = 'iframe[title="Article content"]:not([src]):not([srcdoc])';
        const ignored = 'script,style,template,noscript,svg,canvas,iframe,form,input,textarea,select,button,nav,footer,[contenteditable],[hidden],[aria-hidden="true"],[translate="no"],.notranslate';
        const blocks = /^(ADDRESS|ARTICLE|BLOCKQUOTE|BR|DIV|FIGCAPTION|FIGURE|H[1-6]|HEADER|LI|MAIN|P|SECTION|TR)$/;
        let frame, path, timer, deadline, source, view, observer, sourceObserver, sourceTimer, rebind, scrollWindow, raf, backing;
        let compact = false;
        const mirrorStyle = 'position:fixed;inset:0;z-index:-1;pointer-events:none;user-select:none;overflow:hidden;font:18px/1.6 system-ui';
        function retireOverlay() {
            const toggle = document.getElementById('tm-unwall-toggle');
            if (!toggle) return;
            toggle.remove();
            document.querySelector('article#tm-unwall-reader:not([data-unwall-mirror])')?.remove();
        }
        function read(root) {
            const groups = [];
            let group = [], count = 0, size = 0;
            function flush() {
                if (group.length) groups.push(group);
                group = [];
            }
            function visit(node, depth) {
                if (++count > 40000 || depth > 100) throw new RangeError();
                if (node.nodeType === 3) {
                    size += node.length;
                    if (size > 400000) throw new RangeError();
                    if (node.data.trim() || group.length) group.push(node);
                    return;
                }
                if (node.nodeType !== 1 || node.matches(ignored)) return;
                const block = blocks.test(node.tagName);
                if (block) flush();
                for (const child of node.childNodes) visit(child, depth + 1);
                if (block) flush();
            }
            visit(root, 0);
            flush();
            return groups;
        }

        // The original includes figures and a different font. Its scroll
        // percentage drifts from the copy as translated paragraphs shrink.
        let visibility, anchors;
        const nearby = new Set();
        function followScroll() {
            if (raf || !view || compact) return;
            raf = requestAnimationFrame(() => {
                raf = 0;
                if (!view || !source || compact) return;
                const focus = scrollWindow.innerHeight * 0.32;
                let best = Infinity, top;
                for (const element of nearby) {
                    const line = anchors.get(element);
                    if (!line?.isConnected || !element.isConnected) continue;
                    const box = element.getBoundingClientRect();
                    if (!box.height) continue;
                    const distance = Math.max(box.top - focus, focus - box.bottom, 0);
                    if (distance >= best) continue;
                    best = distance;
                    const fraction = Math.max(0, Math.min(1, (focus - box.top) / box.height));
                    top = line.offsetTop + fraction * line.offsetHeight - view.clientHeight * 0.32;
                }
                if (top !== undefined && Math.abs(top - view.scrollTop) > 1) view.scrollTop = top;
            });
        }
        // Mobile translation can process only the viewport of a clipped,
        // independently scrolling mirror. Keep short articles fully within
        // that viewport without changing the visible publisher frame.
        // Larger documents retain the existing paragraph-aligned scroll mode.
        function fitMirror() {
            if (!view) return;
            const width = window.innerWidth, height = window.innerHeight;
            compact = false;
            if (view.children.length <= 500 && width > 0 && height > 0) {
                for (const line of view.children) line.style.margin = '0';
                for (const scale of [1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.25]) {
                    view.style.cssText = mirrorStyle + ';inset:0 auto auto 0;overflow:visible;' +
                        'width:' + Math.floor(width / scale) + 'px;height:auto;max-height:none;' +
                        'transform-origin:top left;transform:scale(' + scale + ')';
                    if (view.getBoundingClientRect().bottom <= height * 0.95) {
                        compact = true;
                        view.dataset.unwallLayout = 'compact';
                        view.scrollTop = 0;
                        return;
                    }
                }
            }
            for (const line of view.children) line.style.removeProperty('margin');
            view.style.cssText = mirrorStyle;
            view.dataset.unwallLayout = 'scroll';
            followScroll();
        }
        function reset() {
            clearTimeout(timer);
            cancelAnimationFrame(raf);
            raf = 0;
            observer?.disconnect();
            sourceObserver?.disconnect();
            clearTimeout(sourceTimer);
            sourceTimer = sourceObserver = rebind = null;
            visibility?.disconnect();
            nearby.clear();
            visibility = anchors = null;
            try { scrollWindow?.removeEventListener('scroll', followScroll); } catch (_) {}
            window.removeEventListener('resize', fitMirror);
            view?.remove();
            backing?.remove();
            view = source = observer = scrollWindow = null;
            compact = false;
        }
        function mount(groups) {
            view = document.createElement('article');
            view.id = 'tm-unwall-reader';
            view.dataset.unwallMirror = 'true';
            view.lang = 'en';
            view.translate = true;
            view.setAttribute('aria-hidden', 'true');
            view.style.cssText = mirrorStyle;
            const links = new Map();
            let records = [], nextKey = 0;
            function bindAnchors(currentGroups) {
                visibility?.disconnect();
                nearby.clear();
                anchors = new WeakMap();
                visibility = new IntersectionObserver(entries => {
                    for (const entry of entries) {
                        if (entry.isIntersecting) nearby.add(entry.target);
                        else nearby.delete(entry.target);
                    }
                    followScroll();
                }, {root:source.ownerDocument, rootMargin:'100% 0px'});
                currentGroups.forEach((group, index) => {
                    const parent = group[0].parentElement;
                    const anchor = parent.closest('p,h1,h2,h3,h4,h5,h6,li,figcaption,blockquote,div') || parent;
                    if (!anchors.has(anchor)) {
                        anchors.set(anchor, view.children[index]);
                        visibility.observe(anchor);
                    }
                });
            }
            function makeRecord(group) {
                const line = document.createElement('p');
                const items = [];
                for (const node of group) {
                    if (!node.data.trim()) {
                        line.append(node.data);
                        continue;
                    }
                    const slot = group.length === 1 ? line : document.createElement('span');
                    slot.textContent = node.data;
                    const key = String(nextKey++);
                    slot.dataset.unwallSlot = key;
                    const link = {key, node, original:node.data, last:node.data, wanted:node.data};
                    links.set(key, link);
                    items.push(link);
                    if (slot !== line) line.append(slot);
                }
                return {line, items};
            }
            records = groups.map(makeRecord);
            for (const record of records) view.append(record.line);
            bindAnchors(groups);
            function apply(link) {
                // Respect independent frame translations and new publisher text.
                // A reset to the exact original is safe to replay, even if a
                // native translator already translated the top-level mirror.
                if (!source.contains(link.node) || link.node.data === link.wanted ||
                    (link.node.data !== link.last && link.node.data !== link.original)) return;
                link.node.data = link.last = link.wanted;
            }
            function reconnect(body = source) {
                // A reader can mount before its publisher inserts the long
                // article paragraphs. Reconcile the live text groups, not
                // just detached nodes or an identical old group signature.
                if (!body || body.querySelector('input[type=password]')) return false;
                let next;
                try { next = read(body.querySelector('main,article,[role=main]') || body); }
                catch (_) { return false; }
                if (!next.length) return false;
                const byNode = new Map(), byText = new Map();
                for (const record of records) {
                    const first = record.items[0];
                    if (!first) continue;
                    byNode.set(first.node, record);
                    for (const value of new Set([first.original, first.last, first.wanted])) {
                        if (!byText.has(value)) byText.set(value, []);
                        byText.get(value).push(record);
                    }
                }
                const used = new Set(), chosen = [];
                for (const group of next) {
                    const nodes = group.filter(node => node.data.trim());
                    const matches = record => record && !used.has(record) &&
                        record.items.length === nodes.length &&
                        record.items.every((link,i) => nodes[i] === link.node ||
                            nodes[i].data === link.original || nodes[i].data === link.last ||
                            nodes[i].data === link.wanted);
                    let record = byNode.get(nodes[0]);
                    if (!matches(record)) {
                        const candidates = (byText.get(nodes[0]?.data) || []).filter(matches);
                        record = candidates.length === 1 ? candidates[0] : null;
                    }
                    if (record) used.add(record);
                    chosen.push({group, nodes, record});
                }
                // A temporary blank/replaced document must not erase the
                // mirror. The normal frame loader can retry once content exists.
                if (!used.size && body !== source) return false;
                // A native translator can wrap or clone slots. Locate each
                // retained line by its stable slot ID before moving anything.
                const slotLines = new Map();
                for (const slot of view.querySelectorAll('[data-unwall-slot]')) {
                    let top = slot;
                    while (top.parentElement && top.parentElement !== view) top = top.parentElement;
                    if (top.parentElement === view) slotLines.set(slot.dataset.unwallSlot, top);
                }
                const retained = new Set();
                for (const item of chosen) if (item.record) {
                    const line = slotLines.get(item.record.items[0]?.key) ||
                        (item.record.line.parentElement === view ? item.record.line : null);
                    if (!line || retained.has(line)) return false;
                    retained.add(line);
                    item.record.line = line;
                }
                const changedDocument = source.ownerDocument !== body.ownerDocument;
                const structureChanged = chosen.length !== records.length ||
                    chosen.some((item,i) => item.record !== records[i]);
                source = body;
                for (const record of records) if (!used.has(record)) {
                    for (const link of record.items) links.delete(link.key);
                }
                records = chosen.map(item => {
                    const record = item.record || makeRecord(item.group);
                    record.items.forEach((link,i) => { link.node = item.nodes[i]; apply(link); });
                    return record;
                });
                if (structureChanged) {
                    const keep = new Set(records.map(record => record.line));
                    for (const line of [...view.children]) if (!keep.has(line)) line.remove();
                    records.forEach((record,i) => {
                        const current = view.children[i];
                        if (current !== record.line) view.insertBefore(record.line, current || null);
                    });
                    fitMirror();
                }
                bindAnchors(next);
                if (changedDocument) {
                    try { scrollWindow?.removeEventListener('scroll', followScroll); } catch (_) {}
                    scrollWindow = source.ownerDocument.defaultView;
                    scrollWindow.addEventListener('scroll', followScroll, {passive:true});
                    watchSource();
                }
                return true;
            }
            rebind = reconnect;
            function watchSource() {
                sourceObserver?.disconnect();
                let structureChanged = false;
                sourceObserver = new MutationObserver(mutations => {
                    const root = source?.querySelector('main,article,[role=main]') || source;
                    if (mutations.some(record => record.type === 'childList' &&
                        (root?.contains(record.target) || record.target.contains?.(root))))
                        structureChanged = true;
                    if (sourceTimer) return;
                    // Yield between publisher and mirror observers. A page that
                    // continually resets its text must not trap the browser in
                    // an unbounded MutationObserver microtask loop.
                    sourceTimer = setTimeout(() => {
                        sourceTimer = null;
                        if (!view || !source) return;
                        const body = frame?.contentDocument?.body;
                        if (body !== source) { check(); return; }
                        const needsReconcile = structureChanged ||
                            [...links.values()].some(link => !source.contains(link.node));
                        structureChanged = false;
                        if (needsReconcile) reconnect();
                        for (const link of links.values()) apply(link);
                    }, 100);
                });
                sourceObserver.observe(source.ownerDocument, {subtree:true, childList:true, characterData:true});
            }
            watchSource();
            // Only text writes, only to verified matching nodes. Never replay
            // HTML, replace inline links or overwrite independent translations.
            observer = new MutationObserver(records => {
                const changed = new Set();
                function collect(node, descendants) {
                    const el = node.nodeType === 1 ? node : node.parentElement;
                    if (!el || !view.contains(el)) return;
                    const slot = el.closest('[data-unwall-slot]');
                    if (slot && view.contains(slot)) changed.add(slot.dataset.unwallSlot);
                    if (descendants) for (const child of el.querySelectorAll('[data-unwall-slot]')) {
                        changed.add(child.dataset.unwallSlot);
                    }
                }
                for (const record of records) {
                    collect(record.target, false);
                    // Native translators may clone a span or wrap a whole
                    // paragraph in a new FONT. Resolve preserved slot IDs
                    // rather than relying on the original element identity.
                    for (const node of record.addedNodes || []) collect(node, true);
                }
                if (!changed.size) return;
                const present = new Map();
                for (const el of view.querySelectorAll('[data-unwall-slot]')) {
                    const key = el.dataset.unwallSlot;
                    if (changed.has(key)) present.set(key, present.has(key) ? null : el);
                }
                for (const key of changed) {
                    const link = links.get(key);
                    const el = present.get(key);
                    if (!link || !el) continue;
                    const text = el.textContent;
                    if (!el.isConnected || !text.trim()) continue;
                    if (text === link.original || /[\u3400-\u9fff]/.test(text)) {
                        link.wanted = text;
                        apply(link);
                    }
                }
                if (compact && view.getBoundingClientRect().bottom > window.innerHeight) fitMirror();
                else followScroll();
            });
            observer.observe(view, {subtree:true, childList:true, characterData:true});
            // The frame can be transparent. Paint a blank backing above the
            // copy and below the real page so no English text bleeds through.
            backing = document.createElement('div');
            backing.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background:Canvas;color-scheme:light dark';
            document.body.append(view, backing);
            fitMirror();
            window.addEventListener('resize', fitMirror, {passive:true});
            scrollWindow = source.ownerDocument.defaultView;
            scrollWindow.addEventListener('scroll', followScroll, {passive:true});
            followScroll();
        }
        function check() {
            clearTimeout(timer);
            if (!frame?.isConnected || path !== location.pathname) return sync();
            const body = frame.contentDocument?.body;
            if (view && source === body) return;
            if (view && rebind?.(body)) return;
            if (view) reset();
            if (body && !body.querySelector('input[type=password]')) {
                const root = body.querySelector('main,article,[role=main]') || body;
                const lang = body.ownerDocument.documentElement.lang;
                if (lang && !/^en(-|$)/i.test(lang)) return;
                if (root.textContent.length > 500) {
                    let groups;
                    try { groups = read(root); } catch (_) { return; }
                    const lines = groups.map(group => group.map(n => n.data).join(''));
                    const sample = lines.join(' ').slice(0, 5000);
                    if ((sample.match(/[A-Za-z]/g) || []).length > 350 &&
                        (sample.match(/[\u3400-\u9fff]/g) || []).length < 300 &&
                        lines.filter(line => line.length > 100).length >= 2) {
                        source = body;
                        mount(groups);
                        return;
                    }
                }
            }
            if (performance.now() < deadline) timer = setTimeout(check, 300);
        }
        function start() {
            deadline = performance.now() + 20000;
            check();
        }
        function sync() {
            const next = document.querySelector(selector);
            if (frame === next && path === location.pathname) return;
            reset();
            frame?.removeEventListener('load', start);
            path = location.pathname;
            frame = next;
            if (frame) {
                frame.addEventListener('load', start);
                start();
            }
        }
        new MutationObserver(records => {
            // The retired 1.0.0 reader may still be installed during migration.
            for (const record of records) {
                if (record.target !== document.body) continue;
                for (const el of record.addedNodes) {
                    if (el.id === 'tm-unwall-toggle') retireOverlay();
                }
            }
            if (frame?.isConnected && frame.matches(selector) && path === location.pathname) return;
            sync();
        }).observe(document, {childList:true, subtree:true, attributeFilter:['title','src','srcdoc']});
        retireOverlay();
        window.addEventListener('popstate', sync);
        sync();
    }
    startUnwallTranslation();

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU

    if (floatingMenuForbiddenHost()) return;

    // BEGIN SHARED TRANSIENT CONTROL
    // Shared source for draggable in-content controls. Run scripts/sync-transient-controls.js after editing.
    const transientControlLayouts = new Set();
    let transientControlFrame = null;
    function refreshTransientControls() {
        if (transientControlFrame !== null) return;
        transientControlFrame = window.requestAnimationFrame(() => {
            transientControlFrame = null;
            transientControlLayouts.forEach((layout) => layout());
        });
    }
    window.addEventListener('scroll', refreshTransientControls, { capture: true, passive: true });
    window.addEventListener('resize', refreshTransientControls);
    document.addEventListener('fullscreenchange', refreshTransientControls);
    if (window.visualViewport) {
        window.visualViewport.addEventListener('scroll', refreshTransientControls);
        window.visualViewport.addEventListener('resize', refreshTransientControls);
    }

    function makeTransientControlDraggable(button, container, { bottom = false, size = 24, height = size, inset = 6,
        stationaryOnPinchZoom = false, avoidFloatingMenu = false } = {}) {
        let placement = null;
        let drag = null;
        let suppressClick = false;
        let observer;
        let positioned = false;
        let normalScale = Math.min(1, window.visualViewport?.scale || 1);
        const isPinchZoomed = () => {
            if (!window.visualViewport) return false;
            normalScale = Math.min(normalScale, window.visualViewport.scale);
            return window.visualViewport.scale > normalScale * 1.01;
        };
        const geometry = () => {
            const rect = container.getBoundingClientRect();
            const viewport = stationaryOnPinchZoom ? null : window.visualViewport;
            let left = viewport ? viewport.offsetLeft : 0;
            let top = viewport ? viewport.offsetTop : 0;
            let right = left + (viewport ? viewport.width : window.innerWidth);
            let lower = top + (viewport ? viewport.height : window.innerHeight);
            // A block may be wider than an ancestor's scrollport even when it fits the screen.
            // Intersect every clipping ancestor, excluding borders and scrollbar gutters.
            for (let ancestor = container; ancestor && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
                const css = window.getComputedStyle(ancestor);
                const clips = (axis) => /^(auto|scroll|hidden|clip|overlay)$/.test(
                    css[`overflow${axis}`] || css.getPropertyValue?.(`overflow-${axis.toLowerCase()}`) || css.overflow || '');
                if (!clips('X') && !clips('Y')) {
                    if (ancestor === document.fullscreenElement) break;
                    continue;
                }
                const bounds = ancestor.getBoundingClientRect();
                const innerLeft = bounds.left + (ancestor.clientLeft || 0);
                const innerTop = bounds.top + (ancestor.clientTop || 0);
                if (clips('X')) {
                    left = Math.max(left, innerLeft);
                    right = Math.min(right, innerLeft + ancestor.clientWidth);
                }
                // In quirks mode BODY can report the viewport's clientHeight
                // while its bounding rectangle spans the entire scrolled document.
                // That is not a nested clipping scrollport. The viewport was
                // already intersected above; do not offset it by BODY's page scroll.
                const quirksBodyViewportHeight = ancestor === document.body
                    && document.compatMode === 'BackCompat'
                    && Math.abs(ancestor.clientHeight - window.innerHeight) <= 2
                    && bounds.height > ancestor.clientHeight + 32;
                if (clips('Y') && !quirksBodyViewportHeight) {
                    top = Math.max(top, innerTop);
                    lower = Math.min(lower, innerTop + ancestor.clientHeight);
                }
                // Native fullscreen content escapes clipping by ancestors outside the top layer.
                if (ancestor === document.fullscreenElement) break;
            }
            // Absolute child coordinates start at the container's inner border edge.
            const originX = rect.left + (container.clientLeft || 0) - (container.scrollLeft || 0);
            const originY = rect.top + (container.clientTop || 0) - (container.scrollTop || 0);
            const minX = Math.max(rect.left, left) - originX;
            const minY = Math.max(rect.top, top) - originY;
            const maxX = Math.min(rect.right, right) - originX - size;
            const maxY = Math.min(rect.bottom, lower) - originY - height;
            return { originX, originY, minX, minY, maxX, maxY };
        };
        const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
        const place = (x, y) => {
            button.style.setProperty('left', `${x}px`, 'important');
            button.style.setProperty('top', `${y}px`, 'important');
            button.style.setProperty('right', 'auto', 'important');
            button.style.setProperty('bottom', 'auto', 'important');
        };
        const avoidMenuOverlap = (x, y, area) => {
            if (!avoidFloatingMenu) return { x, y };
            const menu = document.getElementById('tm-shared-floating-menu');
            if (!menu || menu.hidden) return { x, y };
            const elements = [menu, menu.querySelector('[data-floating-close]'),
                menu.querySelector('[data-floating-dialog]')];
            const obstacles = elements.filter((element) => element && !element.hidden)
                .map((element) => element.getBoundingClientRect())
                .filter((rect) => rect.width > 0 && rect.height > 0);
            const gap = 4;
            const overlaps = (px, py) => obstacles.some((rect) =>
                area.originX + px < rect.right + gap && area.originX + px + size > rect.left - gap &&
                area.originY + py < rect.bottom + gap && area.originY + py + height > rect.top - gap);
            if (!overlaps(x, y)) return { x, y };
            const candidates = obstacles.flatMap((rect) => [
                { x: rect.left - area.originX - size - gap, y },
                { x: rect.right - area.originX + gap, y },
                { x, y: rect.top - area.originY - height - gap },
                { x, y: rect.bottom - area.originY + gap },
            ]);
            // Prefer placing the independent button beside the menu, never on top of it.
            candidates.sort((a, b) => (Number(a.x === x) - Number(b.x === x)) ||
                (Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)));
            return candidates.find((candidate) =>
                candidate.x >= area.minX && candidate.x <= area.maxX &&
                candidate.y >= area.minY && candidate.y <= area.maxY &&
                !overlaps(candidate.x, candidate.y)) || { x, y };
        };
        const layout = () => {
            if (!button.isConnected) {
                transientControlLayouts.delete(layout);
                if (observer) observer.disconnect();
                return;
            }
            // Pinch zoom must neither reposition the button nor enlarge its screen footprint.
            const zoomed = stationaryOnPinchZoom && isPinchZoomed();
            if (zoomed) {
                button.style.setProperty('transform', `scale(${normalScale / window.visualViewport.scale})`, 'important');
                button.style.setProperty('transform-origin', 'top left', 'important');
                if (positioned) return;
            } else if (stationaryOnPinchZoom) {
                button.style.removeProperty('transform');
            }
            const area = geometry();
            const hidden = area.maxX < area.minX || area.maxY < area.minY;
            if (button.hidden !== hidden) button.hidden = hidden;
            if (hidden || drag) return;
            const x = clamp(placement ? placement.x : area.maxX - inset, area.minX, area.maxX);
            const y = clamp(placement ? placement.y : bottom ? area.maxY - inset : area.minY + inset, area.minY, area.maxY);
            const clear = avoidMenuOverlap(x, y, area);
            place(clear.x, clear.y);
            positioned = true;
        };
        button.style.setProperty('touch-action', 'none', 'important');
        button.style.setProperty('text-decoration', 'none', 'important');
        button.addEventListener('pointerdown', (event) => {
            if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
            suppressClick = false;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                left: parseFloat(button.style.left), top: parseFloat(button.style.top), moved: false };
            button.setPointerCapture?.(event.pointerId);
            event.stopPropagation?.();
        });
        button.addEventListener('pointermove', (event) => {
            if (!drag || event.pointerId !== drag.id) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (!drag.moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
            drag.moved = true;
            event.preventDefault();
            event.stopPropagation?.();
            const area = geometry();
            placement = { x: clamp(drag.left + dx, area.minX, area.maxX), y: clamp(drag.top + dy, area.minY, area.maxY) };
            place(placement.x, placement.y);
        });
        const finish = (event) => {
            if (!drag || event.pointerId !== drag.id) return;
            suppressClick = drag.moved;
            drag = null;
            if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
            layout();
        };
        button.addEventListener('pointerup', finish);
        button.addEventListener('pointercancel', finish);
        button.addEventListener('lostpointercapture', finish);
        // Register before the action handler so a drag never activates translation or fullscreen.
        button.addEventListener('click', (event) => {
            if (!suppressClick) return;
            suppressClick = false;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        transientControlLayouts.add(layout);
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(refreshTransientControls);
            observer.observe(container);
        }
        layout();
        return layout;
    }
    // END SHARED TRANSIENT CONTROL

    const wrapperAttribute = 'data-tm-translatable-pre-wrapper';
    const convertedAttribute = 'data-tm-translatable-pre-converted';
    const inlineCodeAttribute = 'data-tm-translatable-inline-code';
    const inlineCodeOriginalAttribute = 'data-tm-translatable-inline-code-original';
    const originalBlocks = new WeakMap();
    const originalTranslateAttributes = new WeakMap();
    const autoTranslateStorageKey = 'tm-pre-auto-off:' + location.pathname + location.search;
    let autoTranslateTimer = null;
    let autoTranslationDecided = false;
    let manualTranslationChoice = false;
    let autoTranslationReady = document.readyState !== 'loading';
    const isWikipedia = /(^|\.)wikipedia\.org$/i.test(location.hostname);
    const isOpenSSHReleaseNotes = /(^|\.)openssh\.org$/i.test(location.hostname)
        && location.pathname === '/releasenotes.html';
    let astroNavigationEnabled = false;

    // Shared opt-out handling for code replacements, Mastodon and article roots.
    // Explicit "yes" is needed inside apps that may inherit an ancestor's "no".
    function makeContentTranslatable(element, overrideAncestor = false) {
        if (overrideAncestor) element.setAttribute('translate', 'yes');
        else element.removeAttribute('translate');
        element.classList.remove('notranslate');
    }

    // A translated-looking document language may hide a genuinely English
    // article from native browser translation. Use strong evidence from the
    // readable article, not the domain, navigation language or URL.
    // Remember the corrected article so a browser's later translation to
    // Chinese is not mistaken for a new language mismatch.
    let lastArticleLanguageRepair = null;
    let lastMastodonMetadataRepairPath = null;

    // Mastodon's status show template emits og:locale from @status.language
    // before the React web app loads. Require the matching ActivityPub status
    // link and canonical post URL so ordinary sites' og:locale, or stale SPA
    // metadata from another post, cannot change the document language.
    function repairMastodonHeadLanguage(html) {
        const status = location.pathname.match(/^\/@[^/]+\/(\d+)\/?$/);
        if (!status || lastMastodonMetadataRepairPath === location.pathname) return false;
        const activity = document.querySelector('link[type="application/activity+json"]');
        const locale = document.querySelector('meta[property="og:locale"]');
        const type = document.querySelector('meta[property="og:type"]');
        const canonical = document.querySelector('meta[property="og:url"]');
        if (!activity || !locale || !canonical || type?.getAttribute('content') !== 'article'
            || !/^en(?:[-_]|$)/i.test((locale.getAttribute('content') || '').trim())) return false;
        try {
            const ap = new URL(activity.getAttribute('href'), location.href);
            const url = new URL(canonical.getAttribute('content'), location.href);
            if (ap.origin !== location.origin || url.origin !== location.origin
                || !ap.pathname.endsWith('/statuses/' + status[1])
                || url.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '')) return false;
        } catch (_) { return false; }
        lastMastodonMetadataRepairPath = location.pathname;
        html.setAttribute('lang', 'en');
        return true;
    }

    function restoreReadableArticleLanguage() {
        if (window !== window.top) return;
        if (repairAtPostLanguage(document)) return;
        const html = document.documentElement;
        const declaredLanguage = (html?.getAttribute('lang') || '').trim();
        // An absent language marker lets the browser perform its own detection.
        // Keep English variants as-is; avoid changes to normal English pages.
        if (!declaredLanguage || /^en(?:-|$)/i.test(declaredLanguage)) return;

        if (lastMastodonMetadataRepairPath === location.pathname) return;
        if (repairMastodonHeadLanguage(html)) return;

        const pageKey = location.pathname + location.search;
        // Mastodon localizes its application shell independently of the
        // primary post. The device capture shows a headingless English
        // detailed status under a zh-TW document after asynchronous hydration.
        const mastodon = document.getElementById('mastodon');
        if (mastodon?.classList.contains('app-holder')) {
            const detail = mastodon.querySelector('.detailed-status');
            const post = detail?.querySelector('.status__content__text');
            if (post && /^en(?:-|$)/i.test(post.getAttribute('lang') || '')
                && !(lastArticleLanguageRepair?.article === detail
                    && lastArticleLanguageRepair.pageKey === pageKey)) {
                const prose = (post.textContent || '').trim();
                const latin = (prose.match(/[A-Za-z]/g) || []).length;
                const han = (prose.match(/[\u3400-\u9fff]/g) || []).length;
                const common = (prose.match(/\b(?:the|and|of|to|in|is|for|that|with|on|are|by|from|this|they|their|will|can|also|not)\b/gi) || []).length;
                if (latin >= 60 && han * 20 < latin && common >= 4) {
                    lastArticleLanguageRepair = { article: detail, pageKey };
                    html.setAttribute('lang', 'en');
                    return;
                }
            }
        }
        for (const article of document.querySelectorAll('article, main')) {
            if (lastArticleLanguageRepair?.article === article
                && lastArticleLanguageRepair.pageKey === pageKey) continue;
            if (article.querySelector('input[type="password"], [contenteditable="true"]')) continue;
            const heading = article.querySelector('h1, h2');
            const title = (heading?.textContent || '').trim();
            if ((title.match(/[A-Za-z]/g) || []).length < 8
                || /[\u3400-\u9fff]/.test(title)) continue;

            let longParagraphs = 0;
            let latin = 0, han = 0, commonEnglishWords = 0, distinctiveEnglishWords = 0;
            for (const paragraph of article.querySelectorAll('p')) {
                const prose = (paragraph.textContent || '').trim();
                if (prose.length < 70) continue;
                longParagraphs++;
                const excerpt = prose.slice(0, 1800);
                latin += (excerpt.match(/[A-Za-z]/g) || []).length;
                han += (excerpt.match(/[\u3400-\u9fff]/g) || []).length;
                commonEnglishWords += (excerpt.match(/\b(?:the|and|of|to|in|is|for|that|with|on|as|are|by|from|this|which|have|will|can|their|you|our)\b/gi) || []).length;
                // These function words help separate English prose from a
                // German or other European-language article with Latin text.
                distinctiveEnglishWords += (excerpt.match(/\b(?:the|and|of|that|which|with|from|their|this|these|they|would|could)\b/gi) || []).length;
                if (longParagraphs >= 8) break;
            }
            if (longParagraphs < 4 || latin < 700 || han * 20 >= latin
                || commonEnglishWords < 35 || distinctiveEnglishWords < 14) continue;

            lastArticleLanguageRepair = { article, pageKey };
            // This changes only the language hint; Edge remains responsible
            // for deciding if/when to offer or start native translation.
            html.setAttribute('lang', 'en');
            return;
        }
    }

    // Document-level translation opt-outs suppress native browser prompts,
    // even if the article itself is readable. A Google "notranslate" meta tag
    // can have the same effect as an inherited root translate=no. Leave both
    // untouched on short applications until a substantial article is present.
    function allowTranslationForReadableArticle() {
        if (window !== window.top) return;
        const html = document.documentElement;
        if (!html) return;
        const rootBlocked = (html.getAttribute('translate') || '').toLowerCase() === 'no'
            || html.classList.contains('notranslate');
        const blockingMetas = Array.from(document.querySelectorAll('meta[name]'))
            .filter(meta => /^google$/i.test(meta.getAttribute('name') || '')
                && /(^|[\s,;])notranslate(?=$|[\s,;])/i.test(meta.getAttribute('content') || ''));
        if (!rootBlocked && !blockingMetas.length) return;

        const candidates = document.querySelectorAll('article, main');
        for (const candidate of candidates) {
            if (candidate.querySelector('input[type="password"], [contenteditable="true"]')) continue;
            const heading = candidate.querySelector('h1, h2');
            if (!heading || (heading.textContent || '').trim().length < 8) continue;

            let paragraphCount = 0;
            let substantialLength = 0;
            for (const paragraph of candidate.querySelectorAll('p')) {
                const length = (paragraph.textContent || '').trim().length;
                if (length < 70) continue;
                paragraphCount += 1;
                substantialLength += length;
                if (paragraphCount >= 2 && substantialLength >= 300) break;
            }
            if (paragraphCount < 2 || substantialLength < 300) continue;

            // Preserve the real article DOM, inherited child opt-outs, and
            // unrelated meta directives. The browser still decides whether
            // and when to start translation.
            if (rootBlocked) makeContentTranslatable(html);
            for (const meta of blockingMetas) {
                const remaining = (meta.getAttribute('content') || '')
                    .split(/[\s,;]+/).filter(token => token && token.toLowerCase() !== 'notranslate');
                if (remaining.length) meta.setAttribute('content', remaining.join(', '));
                else meta.remove();
            }
            break;
        }
    }

    const style = document.createElement('style');
    style.textContent = `
        [${wrapperAttribute}] {
            position: relative !important;
        }
        .tm-translate-pre-button {
            appearance: none !important;
            align-items: center !important;
            background: rgba(0, 0, 0, .35) !important;
            border: 0 !important;
            border-radius: 4px !important;
            box-shadow: none !important;
            color: rgba(255, 255, 255, .75) !important;
            cursor: pointer !important;
            display: inline-flex !important;
            font: 600 12px/1 system-ui, sans-serif !important;
            height: 24px !important;
            justify-content: center !important;
            min-height: 0 !important;
            min-width: 24px !important;
            opacity: .5 !important;
            padding: 0 5px !important;
            text-transform: none !important;
            transition: opacity .15s ease !important;
            user-select: none !important;
            width: auto !important;
            z-index: 2147483646 !important;
        }
        .tm-translate-pre-button:hover,
        .tm-translate-pre-button:focus-visible {
            opacity: .9 !important;
        }
        .tm-translate-pre-button[aria-pressed="true"] {
            background-color: rgba(34, 139, 34, .85) !important;
            color: #fff !important;
        }
        .tm-translate-pre-one {
            position: absolute !important;
            right: 6px !important;
            bottom: 6px !important;
            top: auto !important;
            box-sizing: border-box !important;
            width: 24px !important;
            padding: 0 !important;
            touch-action: none !important;
            text-decoration: none !important;
        }
        .tm-translate-pre-one[hidden] {
            display: none !important;
        }
        [data-tm-pre-indent] {
            all: unset !important;
        }
        /* GitHub renders line numbers in a separate sibling column. An actual
           wrapper would break its flex layout; display: contents preserves it. */
        [${wrapperAttribute}][data-tm-github-line-wrapper] {
            display: contents !important;
        }
        [${convertedAttribute}][data-tm-github-code-lines],
        [${convertedAttribute}][data-tm-github-code-lines] .react-code-line-contents,
        [${convertedAttribute}][data-tm-github-code-lines] [data-testid="code-cell"] {
            white-space: pre !important;
            overflow-wrap: normal !important;
            word-break: normal !important;
            hyphens: none !important;
        }
        [${convertedAttribute}][data-tm-github-code-lines] [data-testid="code-cell"] {
            display: block !important;
            text-wrap: nowrap !important;
        }
        [${inlineCodeAttribute}] {
            display: inline;
            font-family: monospace;
            white-space: break-spaces;
        }
    `;
    const styleRoot = document.head || document.documentElement;
    if (styleRoot) styleRoot.appendChild(style);
    else document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style), { once: true });

    const allButton = document.createElement('button');
    allButton.id = 'tm-translate-all-pre';
    allButton.className = 'tm-translate-pre-button';
    allButton.type = 'button';
    allButton.textContent = '譯';
    allButton.setAttribute('aria-label', 'Translate all preformatted blocks');
    allButton.title = 'Turn every preformatted block into translatable content';
    allButton.hidden = true;

    function copyAttributes(source, target) {
        Array.from(source.attributes || []).forEach((attribute) => {
            if (Array.isArray(attribute)) {
                target.setAttribute(attribute[0], attribute[1]);
            } else {
                target.setAttribute(attribute.name, attribute.value);
            }
        });
        if (typeof source.className === 'string' && source.className && !target.className) {
            target.className = source.className;
        }
        if (source.id && !target.id) target.id = source.id;
    }

    const inlineCodeStyleProperties = [
        'background-color', 'background-image', 'border', 'border-radius', 'box-shadow',
        'color', 'display', 'font-family', 'font-size', 'font-style', 'font-weight',
        'letter-spacing', 'line-height', 'margin', 'padding', 'text-decoration',
        'text-transform', 'vertical-align', 'white-space', 'word-break',
    ];

    function preserveComputedStyle(source, target) {
        if (typeof window.getComputedStyle !== 'function') {
            return;
        }
        const computedStyle = window.getComputedStyle(source);
        if (!computedStyle || typeof computedStyle.getPropertyValue !== 'function') {
            return;
        }
        inlineCodeStyleProperties.forEach((property) => {
            const value = computedStyle.getPropertyValue(property);
            if (value) {
                target.style.setProperty(property, value);
            }
        });
    }

    function getProtectedInlineCode(target) {
        if (!target) {
            return null;
        }
        if (target.nodeType === 1) {
            if (target.hasAttribute(inlineCodeAttribute)) {
                return target;
            }
            return typeof target.closest === 'function' ? target.closest(`[${inlineCodeAttribute}]`) : null;
        }
        const parent = target.parentElement || target.parentNode;
        if (!parent) {
            return null;
        }
        if (parent.hasAttribute && parent.hasAttribute(inlineCodeAttribute)) {
            return parent;
        }
        return typeof parent.closest === 'function' ? parent.closest(`[${inlineCodeAttribute}]`) : null;
    }

    function restoreInlineCode(target) {
        const inlineCode = getProtectedInlineCode(target);
        if (!inlineCode) {
            return false;
        }
        const originalText = inlineCode.getAttribute(inlineCodeOriginalAttribute);
        if (originalText === null || inlineCode.textContent === originalText) {
            return false;
        }
        inlineCode.textContent = originalText;
        return true;
    }

    function prepareInlineCodeReplacement(code) {
        if (!code || !code.parentNode || code.closest('pre') || code.closest(`[${wrapperAttribute}]`) || code.hasAttribute(inlineCodeAttribute)) {
            return;
        }

        const replacement = document.createElement('span');
        const originalText = code.textContent;
        copyAttributes(code, replacement);
        replacement.setAttribute(inlineCodeAttribute, 'true');
        replacement.setAttribute(inlineCodeOriginalAttribute, originalText);
        replacement.setAttribute('translate', 'no');
        preserveComputedStyle(code, replacement);
        return { code, replacement, originalText };
    }

    function replaceInlineCodes(codes) {
        // Snapshot all live computed styles before changing the document.
        // A long changelog can contain hundreds of inline code elements;
        // alternating reads and writes forces a layout for every one.
        const prepared = Array.from(new Set(codes), prepareInlineCodeReplacement).filter(Boolean);
        for (const { code, replacement, originalText } of prepared) {
            if (!code.parentNode) continue;
            replaceInlineCode(code, replacement, originalText);
        }
    }

    function replaceInlineCode(code, replacement, originalText) {
        if (code.firstChild) {
            while (code.firstChild) {
                replacement.appendChild(code.firstChild);
            }
        } else {
            replacement.textContent = originalText;
        }
        code.parentNode.insertBefore(replacement, code);
        code.parentNode.removeChild(code);
    }

    function setButtonState(button, isActive, scope) {
        button.setAttribute('aria-pressed', String(isActive));
        if (button !== allButton) {
            button.style.setProperty('background-color', isActive ? 'rgba(34, 139, 34, .85)' : 'rgba(0, 0, 0, .35)', 'important');
            button.style.setProperty('color', isActive ? '#fff' : 'rgba(255, 255, 255, .75)', 'important');
        }
        button.title = isActive
            ? `Show original ${scope} preformatted content`
            : `Make ${scope} preformatted content translatable`;
    }

    function updateAllButton() {
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const hasBlocks = wrappers.length > 0;
        const allConverted = hasBlocks && wrappers.every((wrapper) => wrapper.querySelector(`[${convertedAttribute}]`));
        setFloatingButtonAvailable(allButton, hasBlocks);
        setButtonState(allButton, allConverted, 'all');
    }

    // Tags skipped by the browser translator need neutral elements. Copy the
    // styles that would otherwise be lost to tag and ancestor selectors.
    const formattedStyleProperties = [
        'display', 'font-family', 'font-size', 'font-style', 'font-weight',
        'font-stretch', 'font-kerning', 'font-feature-settings', 'font-variation-settings',
        'font-variant', 'font-size-adjust', 'font-optical-sizing',
        'line-height', 'letter-spacing', 'word-spacing', 'tab-size', 'text-indent', 'text-align',
        'text-transform', 'text-decoration', 'vertical-align', 'direction', 'writing-mode',
        'white-space', 'word-break', 'word-wrap', 'overflow-wrap',
        'overflow-x', 'overflow-y', 'color', 'background', 'border-radius', 'box-shadow',
        'box-decoration-break', '-webkit-box-decoration-break', 'outline', 'outline-offset',
        'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'border-top', 'border-right', 'border-bottom', 'border-left',
        'box-sizing', 'min-width', 'max-width', 'min-height', 'max-height'
    ];

    function preserveFormattedStyle(source, target, css = window.getComputedStyle?.(source)) {
        if (!css) return;
        for (const name of formattedStyleProperties) {
            const camel = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
            const value = css.getPropertyValue?.(name) || css[camel];
            if (typeof value === 'string' && value) target.style.setProperty(name, value);
        }
    }

    function getBlockText(node) {
        if (node.nodeType === 1 && node.classList.contains('react-code-lines')) {
            return Array.from(node.querySelectorAll('[data-testid="code-cell"]'))
                .map((line) => line.textContent)
                .join('\n');
        }
        if (node.nodeType === 3) {
            return node.nodeValue || node.textContent || '';
        }
        if (node.nodeType === 1 && node.tagName === 'BR') {
            return '\n';
        }
        const children = Array.from(node.childNodes || node.children || []);
        if (children.length === 0) {
            return node.textContent || '';
        }
        return children.map((child) => getBlockText(child)).join('');
    }

    const skippedCopyTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
    const inlineTags = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'CITE', 'DEL', 'DFN', 'EM', 'I',
        'INS', 'MARK', 'Q', 'S', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'U', 'WBR']);
    const skippedTranslationTags = new Set(['PRE', 'CODE', 'KBD', 'SAMP', 'TT']);
    function copyTranslatableBlock(source, replacedAncestor = false, ignoreTranslateAttribute = false) {
        const changeTag = skippedTranslationTags.has(source.tagName);
        const tag = changeTag ? (source.tagName === 'PRE' ? 'div' : 'span') : source.tagName.toLowerCase();
        const copy = document.createElement(tag);
        copyAttributes(source, copy);
        copy.removeAttribute('translate');
        copy.classList.remove('notranslate');
        const preserveStyle = changeTag || replacedAncestor || (!ignoreTranslateAttribute && source.hasAttribute('translate'))
            || source.classList.contains('notranslate');
        const css = window.getComputedStyle?.(source);
        if (preserveStyle) preserveFormattedStyle(source, copy, css);

        const children = Array.from(source.childNodes || source.children || []);
        if (!children.length) copy.textContent = source.textContent || '';
        // Keep each authored line independent when the translator replaces text nodes.
        const preserveBreaks = ['pre', 'pre-wrap', 'pre-line', 'break-spaces'].includes(css?.whiteSpace)
            || ['preserve', 'preserve-breaks', 'break-spaces'].includes(css?.whiteSpaceCollapse);
        const preserveIndent = preserveBreaks && css.whiteSpace !== 'pre-line'
            && css.whiteSpaceCollapse !== 'preserve-breaks';
        let atLineStart = true;
        for (const child of children) {
            if (child.nodeType === 3) {
                const lines = preserveBreaks ? child.nodeValue.split(/\r\n?|\n/) : [child.nodeValue];
                lines.forEach((line, index) => {
                    if (index) {
                        copy.appendChild(document.createElement('br'));
                        atLineStart = true;
                    }
                    const indent = preserveIndent && atLineStart ? line.match(/^[ \t]+/)?.[0] : '';
                    if (indent) {
                        const padding = document.createElement('span');
                        padding.setAttribute('data-tm-pre-indent', '');
                        padding.setAttribute('translate', 'no');
                        padding.textContent = indent;
                        copy.appendChild(padding);
                        line = line.slice(indent.length);
                    }
                    if (line) {
                        copy.appendChild(document.createTextNode(line));
                        atLineStart = false;
                    }
                });
            } else if (child.nodeType === 1 && !skippedCopyTags.has(child.tagName)) {
                copy.appendChild(copyTranslatableBlock(child, preserveStyle));
                atLineStart = child.tagName === 'BR';
            }
        }
        return copy;
    }

    function isGithubMarkdownSource() {
        if (location.hostname !== 'github.com') return false;
        try {
            return /^\/[^/]+\/[^/]+\/blob\/.+\.(?:md|markdown|mdown)$/i.test(
                decodeURIComponent(location.pathname));
        } catch (_) {
            return false;
        }
    }

    // The line-number gutter and the text column are siblings in GitHub's
    // source viewer. Preserve every row, its anchors, and its syntax markup.
    function copyGithubRowNode(source, translateText) {
        if (source.nodeType === 3) {
            return document.createTextNode(source.nodeValue || source.textContent || '');
        }
        if (source.nodeType !== 1) return null;
        const clone = document.createElement(source.tagName.toLowerCase());
        copyAttributes(source, clone);
        if (translateText) {
            clone.removeAttribute('translate');
            clone.classList.remove('notranslate');
        }
        const isCell = source.getAttribute('data-testid') === 'code-cell';
        if (isCell) {
            clone.setAttribute('translate', translateText ? 'yes' : 'no');
            clone.style.setProperty('white-space', 'pre', 'important');
            clone.style.setProperty('overflow-wrap', 'normal', 'important');
            clone.style.setProperty('word-break', 'normal', 'important');
        }
        const children = Array.from(source.childNodes || source.children || []);
        for (const child of children) {
            const copied = copyGithubRowNode(child, translateText);
            if (copied) clone.appendChild(copied);
        }
        if (!children.length) {
            clone.textContent = source.textContent || (isCell ? ' ' : '');
        }
        return clone;
    }

    function copyGithubCodeLines(source, target) {
        target.setAttribute('data-tm-github-code-lines', 'true');
        // Keep the same CSS class so GitHub's code column retains its flex
        // width, tab size, font, and alignment with the numbered gutter.
        target.classList.add('react-code-lines');
        let fenced = false;
        for (const row of Array.from(source.children || [])) {
            const originalCell = row.querySelector('[data-testid="code-cell"]');
            if (!originalCell) continue;
            const text = originalCell.textContent || '';
            const fenceMarker = /^\s*(?:```|~~~)/.test(text);
            const translateText = !fenced && !fenceMarker && !githubLineIsCode(text);
            if (fenceMarker) fenced = !fenced;
            const copy = copyGithubRowNode(row, translateText);
            if (!copy?.querySelector('[data-testid="code-cell"]')) continue;
            const height = row.getBoundingClientRect?.().height || 0;
            if (height >= 10 && height <= 75) {
                copy.style.setProperty('height', `${height}px`, 'important');
                copy.style.setProperty('min-height', `${height}px`, 'important');
                copy.style.setProperty('max-height', `${height}px`, 'important');
            }
            target.appendChild(copy);
        }
    }

    function githubLineIsCode(text) {
        const trimmed = text.trim();
        return !trimmed
            || /^(?:```|~~~|\$ |>>> |#include\b|(?:import|export|const|let|var|function|class|def|SELECT|INSERT|UPDATE)\b)/i.test(trimmed)
            || /^(?:\{|\}|\[\s*\{|\]|<\/?[A-Za-z])/i.test(trimmed)
            || /https?:\/\//i.test(trimmed)
            || /^\s{2,}(?:[\w.-]+[:=]|[{}\[\]])/.test(text);
    }

    // Markdown mixes prose with badges, trees, fences and snippets. Judge its
    // prose excluding fenced code and URLs; never use this for .js/.cs files.
    function githubMarkdownProse(text) {
        if (!isGithubMarkdownSource() || !text) return false;
        const lines = text.split(/\r?\n/);
        if (lines.length < 12) return false;
        let fenced = false, proseChars = 0, otherChars = 0, proseLines = 0;
        for (const line of lines.slice(0, 1200)) {
            const trimmed = line.trim();
            if (/^(?:```|~~~)/.test(trimmed)) {
                fenced = !fenced;
                continue;
            }
            if (fenced || githubLineIsCode(line) || /^\s{4,}\S/.test(line)) {
                otherChars += trimmed.length;
                continue;
            }
            const cleaned = trimmed
                .replace(/!?\[([^\]]*)\]\((?:https?:\/\/|\.{0,2}\/)[^)]+\)/g, '$1')
                .replace(/https?:\/\/\S+/g, '')
                .replace(/`[^`]*`/g, '');
            const words = cleaned.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
            const common = words.filter((word) =>
                /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
            if (words.length >= 6 && common >= 2) {
                proseChars += cleaned.length;
                proseLines++;
            } else {
                otherChars += cleaned.length;
            }
        }
        return proseLines >= 5 && proseChars >= 500
            && proseChars / Math.max(1, proseChars + otherChars) >= 0.24;
    }

    function setConverted(wrapper, shouldConvert) {
        if (!wrapper) {
            return;
        }
        const current = shouldConvert ? originalBlocks.get(wrapper) : wrapper.querySelector(`[${convertedAttribute}]`);
        if (!current) {
            return;
        }
        const githubLines = shouldConvert && current.classList.contains('react-code-lines')
            && current.querySelector('[data-testid="code-cell"]');
        const replacement = shouldConvert
            ? (githubLines ? document.createElement('div')
                : copyTranslatableBlock(current, false, originalTranslateAttributes.get(wrapper) === null))
            : originalBlocks.get(wrapper);
        if (!replacement) {
            return;
        }
        if (shouldConvert) {
            if (githubLines) {
                copyAttributes(current, replacement);
                replacement.classList.remove('notranslate');
                preserveFormattedStyle(current, replacement);
                copyGithubCodeLines(current, replacement);
            }
            replacement.setAttribute(convertedAttribute, 'true');
            makeContentTranslatable(replacement, true);
        } else {
            replacement.removeAttribute(convertedAttribute);
            const saved = originalTranslateAttributes.get(wrapper);
            if (saved === null) replacement.removeAttribute('translate');
            else if (saved !== undefined) replacement.setAttribute('translate', saved);
        }
        wrapper.insertBefore(replacement, current);
        wrapper.removeChild(current);
        setButtonState(wrapper.querySelector('.tm-translate-pre-one'), shouldConvert, 'this');
        updateAllButton();
        refreshTransientControls();
    }

    function enhance(block) {
        if (!block || !block.parentNode || block.closest(`[${wrapperAttribute}]`)) {
            return;
        }
        // GitHub draws the diagram in a separate frame. Its hidden PRE is not
        // the visible content and must not replace the drawing.
        if (block.tagName === 'PRE' && block.getAttribute('aria-label') === 'Raw mermaid code'
            && block.closest('[data-type="mermaid"]')) return;

        const wrapper = document.createElement('div');
        wrapper.setAttribute(wrapperAttribute, 'true');
        const githubSource = block.classList?.contains('react-code-lines')
            && Boolean(block.querySelector('[data-testid="code-cell"]'));
        if (githubSource) wrapper.setAttribute('data-tm-github-line-wrapper', 'true');
        const parent = block.parentNode;
        parent.insertBefore(wrapper, block);
        parent.removeChild(block);
        originalTranslateAttributes.set(wrapper, block.hasAttribute('translate') ? block.getAttribute('translate') : null);
        block.setAttribute('translate', 'no');
        wrapper.appendChild(block);
        originalBlocks.set(wrapper, block);

        const button = document.createElement('button');
        button.className = 'tm-translate-pre-button tm-translate-pre-one';
        button.type = 'button';
        button.textContent = '譯';
        button.setAttribute('aria-label', 'Translate this preformatted block');
        setButtonState(button, false, 'this');
        wrapper.appendChild(button);
        // display:contents makes the code column behave as a direct flex child.
        // The overlay instead uses the enclosing code viewer's coordinates.
        const controlContainer = githubSource ? parent : wrapper;
        if (githubSource && parent.style) {
            const css = window.getComputedStyle(parent);
            if (!css || css.position === 'static') {
                parent.style.setProperty('position', 'relative', 'important');
            }
        }
        makeTransientControlDraggable(button, controlContainer, { bottom: true });
        button.addEventListener('click', () => {
            const enabling = !wrapper.querySelector(`[${convertedAttribute}]`);
            rememberManualTranslationChoice(enabling);
            setConverted(wrapper, enabling);
        });
    }

    // OpenSSH uses long, sometimes non-PRE release-note blocks. Convert only
    // the release body siblings, never the headings or navigation.
    function enhanceOpenSSHReleaseNotes() {
        if (!isOpenSSHReleaseNotes) return;
        for (const heading of document.querySelectorAll('h3')) {
            if (!/^OpenSSH\s+\d/i.test(heading.textContent.trim())) continue;
            let element = heading.nextElementSibling;
            while (element && !/^H[1-6]$/.test(element.tagName)) {
                const next = element.nextElementSibling;
                const tag = element.tagName;
                if (['P', 'DIV', 'BLOCKQUOTE', 'TT', 'SAMP'].includes(tag)
                    && !element.closest(`[${wrapperAttribute}]`)
                    && !element.querySelector('pre')
                    && element.textContent.trim().length >= 100) {
                    enhance(element);
                }
                element = next;
            }
        }
    }

    function rememberManualTranslationChoice(enabled) {
        manualTranslationChoice = true;
        try {
            if (enabled) sessionStorage.removeItem(autoTranslateStorageKey);
            else sessionStorage.setItem(autoTranslateStorageKey, 'off');
        } catch (_) { /* The current document still respects the manual choice. */ }
    }

    function naturalProse(text) {
        if (!text || text.length < 240) return false;
        const words = text.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
        if (words.length < 45) return false;
        const commonWords = words.filter((word) =>
            /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|it's|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
        if (commonWords < Math.max(9, words.length * 0.12)) return false;
        const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 160);
        const codeLines = lines.filter((line) =>
            /^(?:import |export |const |let |var |function |class |def |#include|using |public |private |SELECT |INSERT |UPDATE |<\/?[\w!]|\{|\}|\[|\]|\/\/|\*\/|\+[-+]{3,})/i.test(line)
            || /[{};]/.test(line) && /[=<>]|\b(?:return|throw|await|function)\b/.test(line)).length;
        return !lines.length || codeLines / lines.length < 0.32;
    }

    function automaticTranslationDisabled() {
        try { return sessionStorage.getItem(autoTranslateStorageKey) === 'off'; }
        catch (_) { return false; }
    }

    function tryAutomaticTranslation() {
        if (autoTranslationDecided || manualTranslationChoice || automaticTranslationDisabled() || !document.body) return;
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const candidates = wrappers.filter((wrapper) =>
            !wrapper.querySelector(`[${convertedAttribute}]`)
            && (naturalProse(getBlockText(originalBlocks.get(wrapper)))
                || githubMarkdownProse(getBlockText(originalBlocks.get(wrapper)))));
        // Only leaf, text-oriented opt-out elements may be replaced. Do not
        // disturb a translated application's container or a code editor.
        const protectedLeaves = Array.from(document.querySelectorAll('[translate="no"], .notranslate'))
            .filter((element) => ['DIV', 'P', 'SPAN', 'BLOCKQUOTE', 'SECTION', 'ARTICLE'].includes(element.tagName)
                && !element.closest(`[${wrapperAttribute}]`)
                && !element.querySelector('pre, code, textarea, input, button, iframe, script')
                && !Array.from(element.children || []).some((child) =>
                    !inlineTags.has(child.tagName) && child.tagName !== 'BR')
                && !element.closest('[contenteditable="true"]')
                && naturalProse(getBlockText(element)));
        if (!candidates.length && !protectedLeaves.length) return;
        const bodyText = document.body.innerText || getBlockText(document.body) || '';
        const pageSize = bodyText.replace(/\s/g, '').length;
        const untranslatedSize = candidates.reduce((sum, wrapper) =>
            sum + getBlockText(originalBlocks.get(wrapper)).replace(/\s/g, '').length, 0)
            + protectedLeaves.reduce((sum, element) =>
                sum + getBlockText(element).replace(/\s/g, '').length, 0);
        if (pageSize < 240 || untranslatedSize <= pageSize / 2) return;
        autoTranslationDecided = true;
        protectedLeaves.forEach(enhance);
        const eligible = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`))
            .filter((wrapper) => naturalProse(getBlockText(originalBlocks.get(wrapper)))
                || githubMarkdownProse(getBlockText(originalBlocks.get(wrapper))));
        eligible.forEach((wrapper) => setConverted(wrapper, true));
    }

    function scheduleAutomaticTranslation() {
        if (!autoTranslationReady || autoTranslateTimer !== null || autoTranslationDecided
            || manualTranslationChoice || automaticTranslationDisabled()) return;
        if (!document.querySelector(`[${wrapperAttribute}]`)
            && !document.querySelector('[translate="no"], .notranslate')) return;
        autoTranslateTimer = setTimeout(() => {
            autoTranslateTimer = null;
            tryAutomaticTranslation();
        }, 180);
    }

    function scan(root = document, globalChecks = true, inlineCodes = null) {
        // Hydration can append thousands of unrelated gallery items in one
        // mutation delivery. Rechecking every existing article for EACH item
        // scales quadratically and stalls mobile browser main threads.
        if (globalChecks) {
            restoreReadableArticleLanguage();
            allowTranslationForReadableArticle();
        }
        if (root === document) enhanceOpenSSHReleaseNotes();
        enableAstroFullPageNavigation(root);
        enableMastodonTranslation(root);
        preserveWikipediaCollapsedTranslation();
        if (root.nodeType === 1 && isSpecialBlock(root)) {
            enhance(root);
        }
        if (root.querySelectorAll) {
            root.querySelectorAll('.react-code-lines').forEach((block) => {
                if (isSpecialBlock(block)) {
                    enhance(block);
                }
            });
        }
        const containingQuote = root.nodeType === 1 && root.closest ? root.closest('blockquote') : null;
        if (isCodeQuote(containingQuote)) {
            enhance(containingQuote);
        }
        if (root.nodeType === 1 && (root.tagName === 'PRE' || isCodeQuote(root))) {
            enhance(root);
        }
        if (root.querySelectorAll) {
            root.querySelectorAll('pre').forEach(enhance);
            root.querySelectorAll('blockquote').forEach((blockquote) => {
                if (isCodeQuote(blockquote)) {
                    enhance(blockquote);
                }
            });
        }
        const codes = inlineCodes || new Set();
        if (root.nodeType === 1 && root.tagName === 'CODE') codes.add(root);
        if (root.querySelectorAll) {
            root.querySelectorAll('code').forEach(code => codes.add(code));
        }
        if (!inlineCodes) replaceInlineCodes(codes);
        if (globalChecks) {
            updateAllButton();
            scheduleAutomaticTranslation();
        }
    }

    function enableAstroFullPageNavigation(root) {
        if (!astroNavigationEnabled) {
            // Astro publishes its router marker in HEAD. Searching the whole
            // document for every hydration/translation mutation is quadratic.
            if (!document.head?.querySelector('meta[name="astro-view-transitions-enabled"][content="true"]')) return;
            astroNavigationEnabled = true;
            // The router marker can arrive after links when running at document-start.
            root = document;
        }

        const links = [];
        if (root.nodeType === 1 && root.tagName === 'A' && root.hasAttribute('href')) {
            links.push(root);
        }
        if (root.querySelectorAll) links.push(...root.querySelectorAll('a[href]'));
        links.forEach((link) => {
            let url;
            try {
                url = new URL(link.getAttribute('href'), document.baseURI || location.href);
            } catch {
                return;
            }
            if (url.origin !== location.origin) return;
            if (url.pathname === location.pathname && url.search === location.search) return;
            // Astro's supported opt-out gives browser translation a new document to process.
            link.setAttribute('data-astro-reload', 'true');
        });
    }

    function enableMastodonTranslation(root) {
        const candidates = [];
        if (root.nodeType === 1 && root.id === 'mastodon' && root.classList.contains('app-holder')) {
            candidates.push(root);
        }
        if (root.querySelectorAll) {
            candidates.push(...root.querySelectorAll('#mastodon.app-holder'));
        }
        candidates.forEach((app) => {
            makeContentTranslatable(app, true);
        });
    }

    function isCodeQuote(element) {
        if (!element || element.tagName !== 'BLOCKQUOTE' || element.querySelector('pre')) {
            return false;
        }
        const codeText = Array.from(element.querySelectorAll('code'))
            .map((code) => code.textContent.trim())
            .join(' ');
        if (codeText.length < 80) return false;
        // Preserve the original nested-quote conversion when an inner
        // quotation itself contains predominantly code. The outer wrapper
        // keeps the relative quotation layout intact during replacement.
        const nestedQuotes = Array.from(element.querySelectorAll('blockquote'));
        if (nestedQuotes.some(quote => isCodeQuote(quote))) return true;
        // A prose quotation can mention many small snippets whose total
        // length exceeds 80 characters. Do not suppress translation for
        // the whole quotation unless code truly dominates its content.
        const readableText = getBlockText(element).trim();
        return codeText.length / Math.max(1, readableText.length) >= 0.65;
    }

    function isSpecialBlock(element) {
        return element?.classList.contains('react-code-lines')
            && Boolean(element.querySelector('[data-testid="code-cell"]'));
    }

    function preserveWikipediaCollapsedTranslation() {
        if (!isWikipedia || document.getElementById('tm-wikipedia-collapsed-translation')) return;
        // Minerva hides article sections via display:none before its JS starts
        // and via hidden="until-found" afterward. Chromium applies
        // content-visibility:hidden to the latter, so changing display alone
        // leaves the paragraphs unrendered. Keep the marker for Wikipedia's
        // toggle, and clip only these article bodies with their layout enabled.
        const style = document.createElement('style');
        style.id = 'tm-wikipedia-collapsed-translation';
        const heading = 'body.mf-collapsible-sections #mw-content-text '
            + '.mw-parser-output[data-mw-parsoid-version] > section > .mw-heading';
        const clipped = `{
            display: block !important;
            content-visibility: visible !important;
            height: 0 !important; min-height: 0 !important; max-height: 0 !important;
            overflow: hidden !important;
            padding-block: 0 !important; margin-block: 0 !important;
            border-block-width: 0 !important; pointer-events: none !important;
        }`;
        // Match Minerva's responsive initial collapse breakpoint. Sections
        // start expanded on wide screens, even when using the Minerva skin.
        style.textContent = `
            @media screen and (max-width: 639px) {
                .client-js.mf-expand-sections-clientpref-0 ${heading}:not(:has(:target))
                    + .mw-collapsible-content:not(.mf-collapsible-content, :has(:target)) ${clipped}
            }
            ${heading} + .mw-collapsible-content[hidden="until-found"] ${clipped}
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    allButton.addEventListener('click', (event) => {
        event.preventDefault();
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const shouldConvert = !wrappers.every((wrapper) => wrapper.querySelector(`[${convertedAttribute}]`));
        rememberManualTranslationChoice(shouldConvert);
        wrappers.forEach((wrapper) => setConverted(wrapper, shouldConvert));
    });
    function mountAllButton() {
        if (!document.body || window !== window.top || floatingMenuDisabled()) return;
        registerFloatingButton('translate', allButton, document.querySelectorAll(`[${wrapperAttribute}]`).length > 0);
        scan();
    }
    mountAllButton();
    if (!document.body) {
        document.addEventListener('DOMContentLoaded', mountAllButton, { once: true });
    }
    scan();
    document.addEventListener('DOMContentLoaded', () => {
        restoreReadableArticleLanguage();
        autoTranslationReady = true;
        scheduleAutomaticTranslation();
    }, { once: true });
    window.addEventListener('load', scheduleAutomaticTranslation, { once: true });

    // HN is server-rendered; expanding/collapsing comments does not insert
    // new comments. A final scan retains PRE and inline code controls.
    // Do not rescan its native translator's ordinary text wrappers.
    if (location.hostname === 'news.ycombinator.com') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => scan(), { once: true });
        }
        return;
    }

    // MathJax owns its rendered formula subtree. Native translation and
    // typesetting may create thousands of glyph/wrapper mutations there.
    // None needs preformatted-text enhancement; avoid rescanning its
    // surrounding quotation and running page-wide checks for these records.
    function isRenderedMathNode(node) {
        const element = node?.nodeType === 1 ? node : node?.parentElement;
        return Boolean(element?.closest?.('mjx-container'));
    }

    new MutationObserver((mutations) => {
        let addedContent = false;
        const inlineCodes = new Set();
        mutations.forEach((mutation) => {
            if (isRenderedMathNode(mutation.target)) return;
            if (restoreInlineCode(mutation.target)) return;
            if (mutation.type === 'attributes') {
                preserveWikipediaCollapsedTranslation();
                if ((mutation.target === document.documentElement && mutation.attributeName === 'translate')
                    || (mutation.target?.tagName === 'META'
                        && ['content', 'name'].includes(mutation.attributeName))) {
                    allowTranslationForReadableArticle();
                }
                return;
            }
            mutation.addedNodes.forEach((node) => {
                if (isRenderedMathNode(node)) return;
                restoreInlineCode(node);
                if (node.nodeType !== Node.ELEMENT_NODE) return;
                // Per-subtree code/quote controls remain synchronous, but
                // costly document-wide article and floating-menu checks only
                // run ONCE after all nodes in this mutation batch.
                scan(node, false, inlineCodes);
                addedContent = true;
            });
        });
        if (addedContent) {
            replaceInlineCodes(inlineCodes);
            restoreReadableArticleLanguage();
            allowTranslationForReadableArticle();
            updateAllButton();
            scheduleAutomaticTranslation();
        }
    }).observe(document.documentElement || document, {
        attributes: true,
        attributeFilter: ['translate', 'content', 'name'],
        characterData: true,
        childList: true,
        subtree: true,
    });
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: TranslatePreformattedText failed", error); }
    }
    // END BUNDLED TranslatePreformattedText
    // BEGIN BUNDLED ImageTextOCR
    if (window.top === window.self && applies(["http://*/*","https://*/*"], ["*://*.christorng.idv.tw/*"])) {
        try {
        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ["http://*/*","https://*/*"], excludes: ["*://*.christorng.idv.tw/*"] }) }) : undefined;


// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Image Text OCR","version":"2026-12-25_1.0.32","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":"2026-12-31_1.0.86"});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // Legacy OCR model blobs were stored in GM storage, which can be loaded
    // during userscript injection on every page. Remove only that obsolete key.
    // Keep model bytes in Tesseract's normal site-local IndexedDB cache instead.
    function removeLegacyModel() {
        try {
            const key = 'tm-ocr-model-eng-best-int-1.0.0-gzip-v1';
            if (typeof GM_listValues === 'function' && typeof GM_deleteValue === 'function'
                && GM_listValues().includes(key)) GM_deleteValue(key);
        } catch (_) { /* Storage cleanup must not prevent page initialization. */ }
    }

    const MAX_EDGE = 3200;
    const MAX_PIXELS = 8000000;
    const MAX_BYTES = 20 * 1024 * 1024;
    const IDLE_MS = 60000;

    // Reconstruct physical lines from word boxes before restoring paragraphs.
    // Tesseract sparse-text mode can return one block per line, or mix columns.
    function ocrWords(data) {
        const words = [];
        function add(text, b, confidence) {
            if (!text?.trim() || !b || ![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)
                || b.x1 <= b.x0 || b.y1 <= b.y0) return;
            words.push({ text: text.trim(), x: b.x0, right: b.x1, y: b.y0,
                bottom: b.y1, h: b.y1-b.y0, confidence });
        }
        for (const block of data.blocks || []) {
            for (const para of block.paragraphs || []) {
                if (!para.lines?.length) add(para.text, para.bbox, para.confidence);
                else for (const line of para.lines) {
                    if (line.words?.length) for (const w of line.words) add(w.text,w.bbox,w.confidence);
                    else add(line.text,line.bbox,line.confidence);
                }
            }
        }
        return words;
    }

    function readingColumns(data, width) {
        const words = data.positionedWords || ocrWords(data);
        if (!words.length) return [{ heading: '', paragraphs: (data.text || '').trim()
            .split(/\n\s*\n/).map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean) }];
        const hs = words.map(w=>w.h).sort((a,b)=>a-b);
        const h = hs[Math.floor(hs.length/2)];
        function lines(ws) {
            const rows=[];
            for (const w of [...ws].sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2)||a.x-b.x)) {
                const row=rows[rows.length-1];
                if (row && Math.abs(w.y+w.h/2-row.center)<=h*.55) row.words.push(w);
                else rows.push({center:w.y+w.h/2,words:[w]});
            }
            return rows.map(row=>{
                const a=row.words.sort((a,b)=>a.x-b.x);
                let text=a.map(w=>w.text).join(' ');
                // OCR occasionally drops the dot after an isolated list number.
                if(a.length>1 && /^\d{1,2}$/.test(a[0].text) &&
                    /^[A-Z]/.test(a[1].text) && a[1].x-a[0].right>=h*.45) {
                    text=a[0].text+'. '+a.slice(1).map(w=>w.text).join(' ');
                }
                text=text.replace(/^(\d+)\s+([.)])\s*/, '$1$2 ');
                return {text,words:a,x:a[0].x,
                    right:Math.max(...a.map(w=>w.right)),y:Math.min(...a.map(w=>w.y)),
                    bottom:Math.max(...a.map(w=>w.bottom))};
            });
        }
        // A sustained central gutter with text on both sides on several rows
        // is evidence of independent columns. Never interleave their reading order.
        const physical=lines(words);
        let best=null;
        for(let cut=width*.32;cut<=width*.68;cut+=Math.max(2,width*.01)){
            const crossing=words.filter(w=>w.x<cut && w.right>cut);
            if(crossing.length) continue;
            const left=words.filter(w=>w.right<=cut),right=words.filter(w=>w.x>=cut);
            if(left.length<4||right.length<4) continue;
            const gap=Math.min(...right.map(w=>w.x))-Math.max(...left.map(w=>w.right));
            if(gap<Math.max(h*.65,width*.012))continue;
            const a=lines(left),b=lines(right);
            if(a.length<3||b.length<3)continue;
            const overlap=a.filter(l=>b.some(r=>Math.abs(l.y-r.y)<h*1.5)).length;
            if(overlap<2)continue;
            const score=gap+Math.min(a.length,b.length)*h*.15;
            if(!best||score>best.score)best={score,groups:[a,b]};
        }
        const numbered=/^\s*\d{1,3}\s*[.)](?:\s|$)/;
        function paragraphs(rows) {
            const out=[];let heading='',current='',previous;
            const firstNumber=rows.findIndex(r=>numbered.test(r.text));
            if(firstNumber===1 && rows[0].text.length<120) {
                heading=rows[0].text;rows=rows.slice(1);
            }
            for(const row of rows){
                const text=row.text.replace(/^(\d+)\s+([.)])\s*/, '$1$2 ').trim();
                const isNew=numbered.test(text)||!previous||row.y-previous.bottom>h*1.15;
                if(isNew&&current){out.push(current);current='';}
                if(current.endsWith('-') && /^[a-z]/.test(text))current=current.slice(0,-1)+text;
                else current+=(current?' ':'')+text;
                previous=row;
            }
            if(current)out.push(current);
            return {heading,paragraphs:out};
        }
        if(best)return best.groups.map(paragraphs);
        // Full-width titles and scale labels can conceal a local gutter.
        // Separate vertically spaced bands, then look for non-crossing gaps
        // inside each band. Keep a numeric scale together and keep wrapped
        // prose together unless the geometry supports distinct text regions.
        const bands=[];
        for(const row of physical){
            const band=bands[bands.length-1];
            if(!band||row.y-band.bottom>h*1.15)bands.push({rows:[row],bottom:row.bottom});
            else {band.rows.push(row);band.bottom=Math.max(band.bottom,row.bottom);}
        }
        function regions(rows){
            const ws=rows.flatMap(row=>row.words);
            if(ws.every(w=>/^\d+$/.test(w.text)))return [rows];
            const ordered=[...ws].sort((a,b)=>a.x-b.x);
            const cuts=[];
            let right=ordered[0].right;
            for(let i=1;i<ordered.length;i++){
                const next=ordered[i];
                const gap=next.x-right;
                if(gap>=Math.max(h*1.2,width*.012))cuts.push({i,gap});
                right=Math.max(right,next.right);
            }
            if(!cuts.length)return [rows];
            // Check adjacent regions rather than requiring a page-wide gutter.
            // At least one wrapped side or a very wide gap must support a cut.
            const groups=[];let start=0;
            for(let k=0;k<cuts.length;k++){
                const {i,gap}=cuts[k];
                const a=lines(ordered.slice(start,i));
                const b=lines(ordered.slice(i,cuts[k+1]?.i||ordered.length));
                const sameRow=a.some(l=>b.some(r=>l.y<=r.bottom+h*.55&&r.y<=l.bottom+h*.55));
                if(sameRow&&(a.length>1||b.length>1||gap>=h*3)){
                    groups.push(a);start=i;
                }
            }
            if(!groups.length)return [rows];
            groups.push(lines(ordered.slice(start)));
            return groups;
        }
        const local=bands.map(band=>regions(band.rows));
        if(local.every(groups=>groups.length===1))return [paragraphs(physical)];
        // Mixed-width layouts read from top to bottom, then left to right
        // within a band. Emit distinct DOM paragraphs for native translation.
        return [{heading:'',paragraphs:local.flatMap(groups=>groups.flatMap(rows=>{
            const part=paragraphs(rows);
            return [part.heading,...part.paragraphs].filter(Boolean);
        }))}];
    }

    // Detect repeated glyph-sized, contrasting components on common baselines.
    // Test both dark and light text against an adaptive local background.
    // A photograph's edges alone are not sufficient evidence of text.
    function photoLike(rgba, width, height) {
        const n=width*height, gray=new Uint8Array(n), stride=width+1;
        const sum=new Uint32Array(stride*(height+1));
        for(let y=0;y<height;y++){
            let row=0;
            for(let x=0;x<width;x++){
                const i=y*width+x,k=i*4;
                gray[i]=(rgba[k]*3+rgba[k+1]*6+rgba[k+2])/10;
                row+=gray[i];sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;
            }
        }
        const radius=Math.max(5,Math.round(Math.min(width,height)*.035));
        for(const polarity of [-1,1]){
            const mask=new Uint8Array(n),q=new Int32Array(n),glyphs=[];
            for(let y=0;y<height;y++)for(let x=0;x<width;x++){
                const x0=Math.max(0,x-radius),x1=Math.min(width,x+radius+1);
                const y0=Math.max(0,y-radius),y1=Math.min(height,y+radius+1);
                const avg=(sum[y1*stride+x1]-sum[y1*stride+x0]-sum[y0*stride+x1]+sum[y0*stride+x0])/((x1-x0)*(y1-y0));
                if(polarity*(gray[y*width+x]-avg)>30)mask[y*width+x]=1;
            }
            for(let i=0;i<n;i++){
                if(!mask[i])continue;
                let head=0,tail=1,x0=width,x1=0,y0=height,y1=0;q[0]=i;mask[i]=0;
                while(head<tail){
                    const k=q[head++],x=k%width,y=Math.floor(k/width);
                    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
                    for(let yy=Math.max(0,y-1);yy<=Math.min(height-1,y+1);yy++)
                        for(let xx=Math.max(0,x-1);xx<=Math.min(width-1,x+1);xx++){
                            const j=yy*width+xx;if(mask[j]){mask[j]=0;q[tail++]=j;}
                        }
                }
                const w=x1-x0+1,h=y1-y0+1,fill=tail/(w*h);
                if(h>=4&&h<=Math.max(14,height*.14)&&w>=2&&w<=h*2.2&&fill>=.12&&fill<=.94&&tail>=5)
                    glyphs.push({x:x0,right:x1,y:y0,bottom:y1,h});
            }
            if(glyphs.length<7)continue;
            // Bucket by baseline, allowing the small height differences of
            // real letters. Require a run of nearby similarly sized glyphs.
            const rows=[];
            for(const g of glyphs.sort((a,b)=>a.bottom-b.bottom||a.x-b.x)){
                const row=rows[rows.length-1];
                if(row&&Math.abs(g.bottom-row.bottom)<=Math.max(2,row.h*.25)&&g.h>=row.h*.5&&g.h<=row.h*2)
                    row.glyphs.push(g);
                else rows.push({bottom:g.bottom,h:g.h,glyphs:[g]});
            }
            let textRows=0;
            for(const row of rows){
                let count=0,maxRun=0,previous;
                for(const g of row.glyphs.sort((a,b)=>a.x-b.x)){
                    if(!previous||g.x-previous.right>row.h*2.8)count=0;
                    count++;maxRun=Math.max(maxRun,count);previous=g;
                }
                if(maxRun>=12)return false;
                if(maxRun>=6)textRows++;
            }
            if(textRows>=2)return false;
        }
        return true;
    }

    function hasRecognizedText(data) {
        const text=String(data.text||'');
        const words=text.match(/[A-Za-z]{2,}/g)||[];
        return words.length>=3&&words.join('').length>=10
            &&(!Number.isFinite(data.confidence)||data.confidence>=35);
    }

    // Look for sizeable unrecognized gaps, both between text lines and in
    // sparsely read side columns. Candidate geometry is in first-pass pixels.
    function recoveryCandidates(words, width, height) {
        if (width < 220 || height < 220) return [];
        const out=[], padding=Math.min(18,Math.round(height*.025));
        const minBand=Math.max(54,Math.min(145,height*.12));
        function gaps(x,w,present) {
            const ranges=present.map(({y,bottom})=>[Math.max(0,y-padding),Math.min(height,bottom+padding)])
                .filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
            let cursor=0;
            function add(end) {
                if(end-cursor<minBand)return;
                const span=end-cursor;
                const parts=Math.max(1,Math.ceil(span/(height*.57)));
                for(let part=0;part<parts;part++){
                    const y=Math.max(0,Math.round(cursor+part*span/parts-padding/2));
                    const bottom=Math.min(height,Math.round(cursor+(part+1)*span/parts+padding/2));
                    out.push({x,y,w,h:bottom-y});
                }
            }
            for(const [a,b] of ranges){add(a);cursor=Math.max(cursor,b);}
            add(height);
        }
        gaps(0,width,words);
        if(width>=560 && words.length){
            const edge=Math.round(width*.52);
            gaps(0,edge,words.filter(w=>w.x<edge&&w.right>0));
            gaps(width-edge,edge,words.filter(w=>w.right>width-edge&&w.x<width));
        }
        return out;
    }

    // Score local mixed-polarity strokes on a small readback. Continuous
    // gradients, backgrounds and isolated dividers are weak candidates.
    function regionEvidence(rgba, width, height, bounds) {
        const x0=Math.max(1,Math.floor(bounds.x)), y0=Math.max(0,Math.floor(bounds.y));
        const x1=Math.min(width,Math.ceil(bounds.x+bounds.w)), y1=Math.min(height,Math.ceil(bounds.y+bounds.h));
        const brightness=i=>(rgba[i]*3+rgba[i+1]*6+rgba[i+2])/10;
        let rows=0, best=0, active=0;
        for(let y=y0;y<y1;y++){
            let up=0,down=0,previous=brightness((y*width+x0-1)*4);
            for(let x=x0;x<x1;x++){
                const gray=brightness((y*width+x)*4),delta=gray-previous;
                if(delta>=5)up++;
                else if(delta<=-5)down++;
                previous=gray;
            }
            const paired=Math.min(up,down);
            if(paired>=4&&paired<(x1-x0)*.38){rows++;active+=paired;best=Math.max(best,paired);}
        }
        return rows>=3?best+Math.sqrt(active):0;
    }

    function intersect(a,b){
        return Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*
            Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
    }

    // Bring supplemental word boxes back into the original coordinate system.
    // An overlapping result never replaces the primary OCR's existing words.
    function combineRecoveredWords(existing, data, region, tileWidth, tileHeight) {
        const result=[...existing], source=ocrWords(data);
        const bins=new Map(),step=32;
        function visit(word,fn) {
            for(let i=Math.floor(word.y/step);i<=Math.floor(word.bottom/step);i++)if(fn(i))return true;
            return false;
        }
        function index(word) {
            visit(word,i=>{
                if(!bins.has(i))bins.set(i,[]);
                bins.get(i).push(word);
                return false;
            });
        }
        for(const word of result)index(word);
        const good=source.filter(w=>w.confidence>=40&&/[A-Za-z]{2}/.test(w.text));
        if(good.length<3||good.map(w=>w.text).join('').length<10)return result;
        const x=tileWidth/region.w, y=tileHeight/region.h;
        for(const word of source){
            if(!Number.isFinite(word.confidence)||word.confidence<40)continue;
            const box={...word,x:region.x+word.x/x,right:region.x+word.right/x,
                y:region.y+word.y/y,bottom:region.y+word.bottom/y,h:word.h/y};
            const area=(box.right-box.x)*box.h;
            if(visit(box,i=>bins.get(i)?.some(other=>intersect(box,other)>=.35*Math.min(area,(other.right-other.x)*other.h))))continue;
            result.push(box);index(box);
        }
        return result;
    }

    function scaledSize(width, height) {
        const scale = Math.min(1, MAX_EDGE / Math.max(width, height),
            Math.sqrt(MAX_PIXELS / (width * height)));
        return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    }

    if (typeof document === 'undefined' && typeof module !== 'undefined') {
        module.exports = { readingColumns, scaledSize, photoLike, hasRecognizedText, ocrWords,
            recoveryCandidates, regionEvidence, combineRecoveredWords };
        return;
    }
    const directImageDocument = /^image\/(?:jpeg|png|webp|gif|avif|bmp|tiff|x-icon|vnd\.microsoft\.icon)$/i.test(document.contentType);
    if (window.top !== window.self || (!directImageDocument && document.contentType !== 'text/html')) return;
    // The native image viewer has no source language. OCR uses the English
    // model; identify that source so the browser can offer its own translation.
    if (directImageDocument && document.documentElement && !document.documentElement.lang)
        document.documentElement.lang = 'en';
    // The old key is already removed by the bundle migration; do not enumerate
    // every GM value on ordinary page loads. Standalone cleanup is on OCR request.
    // The bundle starts early; OCR UI waits for the body. The standalone and
    // bundled entry points share a DOM guard to prevent double initialization.
    function init() {
    if (!document.body || document.getElementById('tm-image-ocr-all') || document.getElementById('tm-image-ocr-style')) return;
    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU
    if (floatingMenuDisabled()) return;

    const own = 'data-tm-image-ocr';
    const states = new Map();
    let worker, idleTimer, queue = Promise.resolve(), pending = 0;
    let allOpen=false, selectionOpen=false, activated=false;
    let scanTimer=null, scanGeneration=0;
    const SCAN_BATCH=6;
    const passiveQueue=new Set(), watched=new WeakSet();
    let passiveTimer=null, passiveCount=0, anchorSerial=0;
    const PASSIVE_LIMIT=24;
    const ARTICLE_FIGURE_LIMIT=24;
    const style=document.createElement('style');
    style.id='tm-image-ocr-style';
    style.textContent = [
        'div['+own+'="controls"]{display:flex!important;justify-content:flex-end!important;align-items:center!important;box-sizing:border-box!important;max-width:min(100%,calc(100vw - 12px))!important;margin:0!important;padding:0!important;clear:both!important;}',
        '@supports (right:anchor(right)){div['+own+'="controls"][data-image-anchor]{position:absolute!important;top:anchor(bottom)!important;right:anchor(right)!important;bottom:auto!important;left:auto!important;transform:translateY(-100%)!important;width:max-content!important;max-width:none!important;min-height:0!important;z-index:2!important;pointer-events:none!important;}}',
        'button['+own+'="button"]{pointer-events:auto!important;appearance:none!important;box-sizing:border-box!important;border:0!important;border-radius:5px!important;padding:0!important;width:27px!important;height:24px!important;font:14px/24px system-ui,sans-serif!important;color:#888!important;background:rgba(140,140,140,.12)!important;cursor:pointer!important;opacity:.85!important;flex:none!important;}',
        '['+own+'][hidden]{display:none!important;}',
        'div['+own+'="controls"][data-direct-image]{width:100%!important;--tm-ocr-btn-height:32px;min-height:calc(var(--tm-ocr-btn-height) + 4px)!important;padding-top:4px!important;}',
        '[data-direct-image] > button['+own+'="button"]{width:36px!important;height:32px!important;font-size:17px!important;color:#fff!important;background:rgba(22,22,22,.84)!important;}',
        '@media(pointer:coarse){[data-direct-image]{--tm-ocr-btn-height:calc(40px * var(--tm-ocr-direct-scale,1))!important;}[data-direct-image] > button['+own+'="button"]{width:var(--tm-ocr-btn-height)!important;height:var(--tm-ocr-btn-height)!important;font-size:calc(17px * var(--tm-ocr-direct-scale,1))!important;}}',
        '@supports (right:anchor(right)){body>img:has(+[data-direct-image]){anchor-name:--tm-ocr-direct-image;}div['+own+'="controls"][data-direct-image]{position:absolute!important;position-anchor:--tm-ocr-direct-image;top:calc(anchor(bottom) + 4px);right:anchor(right);width:max-content!important;min-height:0!important;padding:0!important;z-index:2147483638;}div[data-direct-image]+div['+own+'="panel"]{margin-top:40px!important;}@media(pointer:coarse){div[data-direct-image]+div['+own+'="panel"]{margin-top:calc(40px * var(--tm-ocr-direct-scale,1) + 8px)!important;}}}',
        'div['+own+'="panel"]{pointer-events:auto!important;display:block!important;box-sizing:border-box!important;max-width:min(100%,calc(100vw - 12px))!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important;margin:4px 0 10px!important;padding:6px 8px!important;border:2px solid #888!important;border-radius:5px!important;line-height:1.5!important;overflow-wrap:anywhere!important;white-space:normal!important;}',
        'div['+own+'="controls"][data-direct-image]+div['+own+'="panel"]{width:calc(var(--tm-ocr-direct-width,100vw) - 12px * var(--tm-ocr-direct-scale,1))!important;max-width:none!important;border-width:calc(2px * var(--tm-ocr-direct-scale,1))!important;font:calc(16px * var(--tm-ocr-direct-scale,1))/1.5 system-ui,sans-serif!important;padding:calc(6px * var(--tm-ocr-direct-scale,1)) calc(8px * var(--tm-ocr-direct-scale,1))!important;}',
        'div['+own+'="controls"][data-direct-image]+div['+own+'="panel"] ['+own+']{font-size:inherit!important;}',
        'div['+own+'="columns"]{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))!important;gap:12px!important;}',
        'div['+own+'="column"]{min-width:0!important;}',
        'div['+own+'="paragraph"]{display:block!important;white-space:normal!important;margin:0 0 .55em!important;text-align:start!important;overflow-wrap:anywhere!important;}'
    ].join('');
    const sourceOf=image=>image.currentSrc||image.src;
    function articleFigure(image) {
        const figure=image.closest('figure');
        return figure?.closest('article,main,[role="main"]') ? figure : null;
    }
    function sufficientDecodedSize(image) {
        if(image.naturalWidth>=160&&image.naturalHeight>=80)return true;
        // Responsive srcset density correction can make a full-size chart
        // report small natural CSS dimensions. Keep the rendered figure
        // eligible without screening tiny avatars or fetching more pixels.
        return image.naturalWidth>=100&&image.naturalHeight>=40&&
            !!articleFigure(image)&&
            !!(image.getAttribute('srcset')||image.closest('picture')?.querySelector('source[srcset]'))&&
            image.width>=100&&image.height>=50;
    }
    function candidate(image) {
        if(!image.isConnected||(image.complete&&!sufficientDecodedSize(image)))return false;
        if(image.closest('header,nav,footer,button,[role="button"],[hidden],#tm-webdiag-host,[data-tm-image-ocr],#tm-shared-floating-menu'))return false;
        const hidden=image.closest('[aria-hidden="true"]');
        if(!hidden)return true;
        // A modal can temporarily aria-hide the entire article (Substack).
        // Keep text-figure controls ready for when the modal closes. Never
        // admit a hidden image/figure itself or a decorative hidden subtree.
        const figure=articleFigure(image);
        return !!figure && hidden!==figure && hidden.contains(figure) && !!hidden.querySelector('article,main,[role="main"]');
    }
    function eligible(image) { return candidate(image)&&image.complete&&sufficientDecodedSize(image)&&image.width>=100&&image.height>=50; }
    function makeButton(text,title,click) {
        const button=document.createElement('button');
        button.type='button';button.setAttribute('translate','no');
        button.textContent=text;button.title=title;button.setAttribute('aria-label',title);
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();click();});
        return button;
    }
    const all=makeButton('圖譯','Recognize text in all loaded images',()=>void toggleAll());
    all.id='tm-image-ocr-all';
    all.title+=' (OCR 1.0.31)';
    const select=makeButton('選圖','Show per-image translation controls without recognizing text',()=>void toggleSelection());
    select.id='tm-image-ocr-select';
    // The normal image buttons return automatically. Passive discovery is
    // bounded, uses only existing readable pixels, and never starts OCR.
    registerFloatingButton('image-ocr',all,true);
    registerFloatingButton('image-ocr-select',select,true);
    function refreshMenu(){
        const update=(button,value)=>{
            const pressed=String(value);
            if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
        };
        update(all,allOpen);update(select,selectionOpen);
    }
    function stateFor(image){
        let state=states.get(image);
        if(!state){state={image,src:'',open:false,busy:false,panel:null,result:null,button:null,controls:null,screened:null,handled:false};states.set(image,state);}
        const src=sourceOf(image);
        if(state.src!==src){
            state.src=src;state.result=null;state.open=false;state.screened=null;state.handled=false;
            state.panel?.remove();state.panel=null;
        }
        return state;
    }
    function label(state,value){if(state.button)state.button.textContent=value;}
    function anchor(image){
        let node=image.closest('picture')||image;
        node=node.closest('a')||node;
        node=node.closest('figure,p')||node;
        // Escape bounded media containers without altering the original crop.
        // Inspect only at control insertion, never during scrolling.
        let target=node;
        for(let parent=node.parentElement;parent&&parent!==document.body&&parent!==document.documentElement;parent=parent.parentElement){
            const css=getComputedStyle(parent);
            // A real scroll container can already expose all of its content.
            // Do not escape it or its ancestors.
            if(/^(auto|scroll)$/.test(css.overflowY)&&
               (css.maxHeight!=='none'||parent.scrollHeight>parent.clientHeight+1))break;
            if(!/^(hidden|clip)$/.test(css.overflowY))continue;
            const specifiedHeight=parent.computedStyleMap?.().get('height')?.toString();
            const fixedClip=specifiedHeight&&specifiedHeight!=='auto';
            if(css.maxHeight!=='none'||parent.scrollHeight>parent.clientHeight+1||fixedClip)target=parent;
        }
        return target;
    }
    function insertControls(state, controls){
        const target=anchor(state.image);
        state.anchor=target;
        // CSS anchors follow the actual image, even inside a grid card or a
        // scrolling dialog. Keep the control outside interactive links.
        if(!directImageDocument&&window.CSS?.supports?.('right:anchor(right)')){
            const name=state.cssAnchor||(state.cssAnchor='--tm-ocr-image-'+(++anchorSerial));
            const existing=getComputedStyle(state.image).anchorName;
            if(!existing?.split(',').map(x=>x.trim()).includes(name))
                state.image.style.setProperty('anchor-name',existing&&existing!=='none'?existing+', '+name:name);
            controls.setAttribute('data-image-anchor','');
            controls.style.setProperty('position-anchor',name);
        }
        const images=target.contains(state.image)?Array.from(target.getElementsByTagName('img')).filter(candidate):[];
        const peers=images.length>1?[...states.values()].filter(other=>other!==state&&other.anchor===target&&other.controls?.isConnected):[];
        // Preserve image order when several controls share a gallery.
        const following=peers.filter(other=>state.image.compareDocumentPosition(other.image)&Node.DOCUMENT_POSITION_FOLLOWING)
            .sort((a,b)=>a.image.compareDocumentPosition(b.image)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)[0];
        if(following)following.controls.before(controls);
        else{
            let last=target;
            while(last.nextElementSibling?.hasAttribute(own)&&
                  /^(controls|panel)$/.test(last.nextElementSibling.getAttribute(own)))last=last.nextElementSibling;
            last.after(controls);
        }
        if(images.length>1&&!controls.hasAttribute('data-image-anchor')){
            const label=document.createElement('span');
            label.setAttribute('translate','no');
            label.textContent=(images.indexOf(state.image)+1)+'/'+images.length;
            label.style.cssText='font:12px system-ui;opacity:.65;margin-right:4px;';
            controls.prepend(label);
        }
    }
    function prepare(image, passive=false){
        if(!eligible(image))return;
        const state=stateFor(image);
        if(!state.controls?.isConnected){
            const controls=document.createElement('div');controls.setAttribute(own,'controls');
            if(directImageDocument){
                controls.setAttribute('data-direct-image','');
                // Native mobile image viewers may start at a shrink-to-fit scale.
                // Size the touch target once; its position stays CSS-anchored.
                const scale=window.visualViewport?.scale;
                if(scale>0&&scale<1)controls.style.setProperty('--tm-ocr-direct-scale',Math.min(4,1/scale));
            }
            const button=makeButton('譯','Recognize image text',()=>void toggle(state));
            button.setAttribute(own,'button');controls.append(button);
            insertControls(state,controls);state.controls=controls;state.button=button;
            if(state.panel?.isConnected)controls.after(state.panel);
            if(state.open&&state.result)render(state);
        }
        if(passive&&!allOpen&&!selectionOpen&&!state.open&&!state.result&&state.screened===null){
            state.screened=screenPhoto(image);
        }
        if(allOpen&&!state.handled){
            state.handled=true;
            void setOpen(state,true,true);
        }else if(selectionOpen&&!state.open){
            state.controls.hidden=false;
        }else if(!state.result&&!state.open){
            state.controls.hidden=state.screened===true;
        }
    }
    function screenPhoto(image){
        // Unknown (cross-origin, too many images, or failed readback) must
        // stay manually translatable. Never fetch an image on passive visits.
        const caption=image.closest('figure')?.querySelector('figcaption')?.textContent||'';
        if(/\b(slide|screenshot|diagram|table|document|transcript|presentation)\b|投影片|螢幕截圖|表格/i.test(caption))return false;
        try{
            const src=new URL(sourceOf(image),location.href);
            if(/^https?:$/.test(src.protocol)&&src.origin!==location.origin&&!image.crossOrigin)return false;
            // An explicitly decorative, text-labelled link thumbnail uses
            // DOM text for its label and is usually not a document. Skip its
            // pixel readback; the explicit selection mode can still show it.
            const link=image.closest('a[href]');
            if(image.getAttribute('alt')===''&&link&&link.textContent.trim()){
                const css=getComputedStyle(image);
                if(css.position==='absolute'&&css.objectFit==='cover')return true;
            }
            if(passiveCount>=PASSIVE_LIMIT)return false;
            passiveCount++;
            const scale=Math.min(1,480/Math.max(image.naturalWidth,image.naturalHeight));
            const canvas=document.createElement('canvas');
            canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0,canvas.width,canvas.height);
            return photoLike(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
        }catch(_){return false;}
    }
    function queuePassive(image){
        if(!candidate(image)||!image.complete)return;
        const state=states.get(image);
        if(state?.controls?.isConnected&&state.src===sourceOf(image))return;
        passiveQueue.add(image);
        if(passiveTimer===null)passiveTimer=setTimeout(drainPassive,80);
    }
    function drainPassive(){
        passiveTimer=null;
        const image=passiveQueue.values().next().value;
        if(image){
            passiveQueue.delete(image);
            if(image.isConnected&&eligible(image))prepare(image,true);
        }
        if(passiveQueue.size)passiveTimer=setTimeout(drainPassive,80);
    }
    function startPassive(){
        const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
            for(const entry of entries){
                if(!entry.isIntersecting||!entry.target.complete||!eligible(entry.target))continue;
                observer.unobserve(entry.target);
                watched.delete(entry.target);
                queuePassive(entry.target);
            }
        },{rootMargin:'200px'}):null;
        const watch=image=>{
            if(!candidate(image)||watched.has(image)||passiveQueue.has(image))return;
            const state=states.get(image);
            // Dynamic articles and native translation can replace a figure's
            // siblings without replacing its image. Re-arm only missing controls.
            if(state?.controls?.isConnected&&state.src===sourceOf(image))return;
            if(observer){watched.add(image);observer.observe(image);}
        };
        // Some sites insert an already-decoded image: no load event follows.
        // Coalesce meaningful additions into a sliced live-image scan, rather
        // than traversing every changed subtree inside the observer callback.
        let cursor=0, discoveryTimer=null, dirty=false;
        function prioritizeArticleFigures(){
            // Semantic content figures are a bounded exception to viewport
            // discovery; prepare controls, not OCR, even when IO misses them.
            const images=document.querySelectorAll('article figure img,main figure img,[role="main"] figure img');
            for(let i=0;i<Math.min(images.length,ARTICLE_FIGURE_LIMIT);i++){
                const image=images[i];
                if(candidate(image)&&image.complete)queuePassive(image);
            }
        }
        function scheduleDiscovery(){
            if(discoveryTimer!==null){dirty=true;return;}
            cursor=0;dirty=false;discoveryTimer=setTimeout(discover,160);
        }
        function discover(){
            if(cursor===0)prioritizeArticleFigures();
            const images=document.images,end=Math.min(images.length,cursor+32);
            while(cursor<end){const image=images[cursor++];if(image)watch(image);}
            if(cursor<images.length){discoveryTimer=setTimeout(discover,50);return;}
            discoveryTimer=null;
            if(dirty)scheduleDiscovery();
        }
        discover();
        if(typeof MutationObserver==='function'){
            const ignored='[data-tm-image-ocr],#tm-shared-floating-menu,#tm-webdiag-host,mjx-container';
            new MutationObserver(records=>{
                for(const record of records.slice(0,32)){
                    if(record.target?.closest?.(ignored))continue;
                    if(record.type==='attributes'){
                        if(record.target.querySelector?.('figure img'))scheduleDiscovery();
                        continue;
                    }
                    for(let i=0;i<Math.min(record.removedNodes.length,8);i++){
                        const node=record.removedNodes[i];
                        if(node.nodeType===1&&node.getAttribute?.(own)==='controls'){
                            scheduleDiscovery();return;
                        }
                    }
                    for(let i=0;i<Math.min(record.addedNodes.length,8);i++){
                        const node=record.addedNodes[i];
                        if(node.nodeType===1&&!node.matches?.(ignored)&&
                            (node.matches?.('img,picture,figure')||node.querySelector?.('img'))){scheduleDiscovery();return;}
                    }
                }
            }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-hidden']});
        }
        document.addEventListener('load',event=>{
            const image=event.target;
            if(image?.tagName!=='IMG'||!candidate(image))return;
            if(watched.has(image))observer?.unobserve(image);
            watched.delete(image);
            if(articleFigure(image))queuePassive(image);
            watch(image);
        },true);
    }
    function activate(){
        if(activated)return;
        activated=true;
        (document.head||document.documentElement).append(style);
        // The explicit session may process a late-loading image. Never
        // observe arbitrary mutations, rescan on scroll, or read pixels passively.
        document.addEventListener('load',event=>{
            if(!allOpen&&!selectionOpen)return;
            const image=event.target;
            if(image?.tagName!=='IMG'||!candidate(image))return;
            setTimeout(()=>{if(allOpen||selectionOpen)prepare(image);},30);
        },true);
    }
    function stopScan(){
        scanGeneration++;
        if(scanTimer!==null){clearTimeout(scanTimer);scanTimer=null;}
    }
    function scanOnRequest(){
        stopScan();activate();
        const generation=scanGeneration;
        const images=Array.from(document.images);
        let cursor=0;
        for(const [image,state] of states){
            if(!image.isConnected){state.controls?.remove();state.panel?.remove();states.delete(image);}
        }
        function slice(){
            scanTimer=null;
            if(generation!==scanGeneration||(!allOpen&&!selectionOpen))return;
            const end=Math.min(images.length,cursor+SCAN_BATCH);
            while(cursor<end){
                const image=images[cursor++];
                if(!candidate(image))continue;
                if(allOpen&&image.loading==='lazy')image.loading='eager';
                prepare(image);
            }
            if(cursor<images.length)scanTimer=setTimeout(slice,30);
        }
        scanTimer=setTimeout(slice,0);
    }
    function panelFor(state){
        if(state.panel?.isConnected)return state.panel;
        const panel=document.createElement('div');panel.setAttribute(own,'panel');
        panel.setAttribute('translate','yes');panel.lang='en';panel.hidden=true;
        if(directImageDocument){
            const scale=state.controls.style.getPropertyValue('--tm-ocr-direct-scale');
            if(scale)panel.style.setProperty('--tm-ocr-direct-scale',scale);
            const width=window.visualViewport?.width;
            if(width>0)panel.style.setProperty('--tm-ocr-direct-width',width+'px');
        }
        // The translated text and fallback actions are not a card navigation target.
        panel.addEventListener('click', event => event.stopPropagation());
        state.controls.after(panel);state.panel=panel;return panel;
    }
    // No clipboard access, file access, or uploads on passive page visits.
    // Keep local input attached to the failed image, not a global paste handler.
    function localImageActions(state, panel) {
        const row = document.createElement('div');
        row.setAttribute(own, 'local-input');
        row.setAttribute('translate', 'no');
        row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;';
        const message = document.createElement('div');
        message.setAttribute('role', 'status');
        const expectedSrc = state.src;
        const stillCurrent = () => state.image.isConnected && sourceOf(state.image) === expectedSrc &&
            state.open && state.panel === panel && state.result?.imageError;
        function action(text, callback) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = text;
            button.style.cssText = 'font:14px system-ui;padding:5px 9px;min-height:32px;cursor:pointer;';
            button.addEventListener('click', event => {
                event.preventDefault(); event.stopPropagation();
                if (!stillCurrent() || state.busy) return;
                callback();
            });
            row.append(button);
        }
        function recognize(blob) {
            if (!stillCurrent() || state.busy) return;
            if (!blob?.size || blob.size > MAX_BYTES || (blob.type && !blob.type.startsWith('image/'))) {
                message.textContent = 'Please choose an image up to 20 MB.';
                return;
            }
            state.automatic = false;
            state.result = null;
            state.panel?.remove();
            state.panel = null;
            void enqueue(state, blob);
        }
        action('Choose image / screenshot', () => {
            // Detached input avoids adding selected file data to the page DOM.
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.addEventListener('change', () => {
                const file = input.files?.[0];
                if (file) recognize(file);
            }, { once: true });
            input.click();
        });
        if (typeof navigator.clipboard?.read === 'function') {
            action('Paste image', async () => {
                try {
                    const items = await navigator.clipboard.read();
                    for (const item of items) {
                        const type = item.types.find(type => type.startsWith('image/'));
                        if (type) { recognize(await item.getType(type)); return; }
                    }
                    if (stillCurrent()) message.textContent = 'No image in clipboard. Choose an image instead.';
                } catch (_) {
                    if (stillCurrent()) message.textContent = 'Clipboard unavailable. Choose an image or screenshot instead.';
                }
            });
        }
        panel.append(row, message);
    }

    // Strict site CSP can block a blob worker's remote importScripts. Use an
    // explicit, separate OCR page on our own origin, without changing the
    // site's policy, uploading the image, or storing it in GM storage.
    function isolatedOcr(state){
        const src=state.src;
        const nonce=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('');
        const address=new URL('https://christorng.idv.tw/TampermonkeyScripts/ImageOCR.html');
        address.hash=new URLSearchParams({id:nonce,origin:location.origin}).toString();
        let popup=null, timer=null, finished=false, ready=false, imageBlob=null, sent=false, width=0;
        const status=value=>{if(state.button)state.button.title='OCR: '+value;};
        function finish(error,data){
            if(finished)return;
            finished=true;clearTimeout(timer);window.removeEventListener('message',receive);
            state.busy=false;label(state,'譯');
            if(!state.image.isConnected||sourceOf(state.image)!==src||!state.open)return;
            state.result=error?{error:'OCR failed: '+error,engineError:true}
                :hasRecognizedText(data)?{columns:readingColumns(data,width)}:{noText:true,columns:[]};
            state.panel?.remove();state.panel=null;render(state);
        }
        function send(){
            if(finished||sent||!ready||!imageBlob||!popup)return;
            sent=true;status('isolated:recognition');
            popup.postMessage({type:'tm-ocr-image-v1',id:nonce,image:imageBlob},address.origin);
            imageBlob=null;
        }
        function receive(event){
            if(event.origin!==address.origin||event.source!==popup||event.data?.id!==nonce)return;
            if(event.data.type==='tm-ocr-ready-v1'){ready=true;send();}
            else if(event.data.type==='tm-ocr-result-v1'&&sent){
                const data=event.data;
                if(data.error)finish(String(data.error).slice(0,500));
                else if(typeof data.text==='string'&&data.text.length<=200000)
                    finish(null,{text:data.text,confidence:Number(data.confidence)});
                else finish('Invalid isolated OCR result');
            }
        }
        window.addEventListener('message',receive);
        try{popup=window.open(address.href,'_blank');}catch(error){finish(error?.message||String(error));return;}
        if(!popup){finish('Popup blocked; allow the OCR helper page');return;}
        state.busy=true;label(state,'…');status('isolated:preparing');
        timer=setTimeout(()=>finish('Isolated OCR timed out or the browser disconnected the tabs'),220000);
        void pixels(state.image,src,status).then(({canvas,width:w})=>{
            width=w;
            canvas.toBlob(blob=>{
                if(finished)return;
                if(!blob||blob.size>MAX_BYTES){finish('Image unavailable or too large');return;}
                imageBlob=blob;send();
            },'image/png');
        }).catch(error=>finish(error?.message||String(error)));
    }
    function isolatedAction(state,panel){
        const button=document.createElement('button');
        button.type='button';button.textContent='另開本機辨識';
        button.title='Run OCR in a separate page; image stays in the browser';
        button.style.cssText='display:block;margin-top:6px;padding:5px 9px;cursor:pointer;';
        button.addEventListener('click',event=>{
            event.preventDefault();event.stopPropagation();
            if(!state.busy&&state.open)isolatedOcr(state);
        });
        panel.append(button);
    }

    async function translateDirectWithReadyModel(state,panel,grid){
        const api=globalThis.Translator;
        const language=navigator.language||'';
        const targetLanguage=/^zh(?:-TW|-HK|-MO|-Hant)(?:-|$)/i.test(language)?'zh-Hant':
            /^zh(?:-|$)/i.test(language)?'zh-Hans':'';
        if(!targetLanguage||typeof api?.availability!=='function')return;
        const options={sourceLanguage:'en',targetLanguage};
        const parts=Array.from(grid.querySelectorAll('strong, ['+own+'="paragraph"]'));
        const original=parts.map(node=>node.textContent);
        if(!original.length||original.length>80||original.join('').length>12000)return;
        const unchanged=()=>state.open&&state.panel===panel&&panel.isConnected&&
            !/^zh(?:-|$)/i.test(document.documentElement.lang)&&
            parts.every((node,index)=>node.isConnected&&node.textContent===original[index]);
        let session;
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),20000);
        try{
            if(await timeout(api.availability(options),3000,'Local translation availability')!=='available'||!unchanged())return;
            session=await api.create({...options,signal:controller.signal});
            const translated=[];
            for(const value of original){
                if(!unchanged())return;
                translated.push(await session.translate(value,{signal:controller.signal}));
            }
            if(!unchanged())return;
            parts.forEach((node,index)=>{node.textContent=translated[index];});
            panel.lang=targetLanguage;panel.setAttribute('translate','no');
        }catch(_){ /* Keep the English DOM available for native browser page translation. */ }
        finally{clearTimeout(timer);try{session?.destroy();}catch(_){}}
    }

    function render(state){
        if(!state.image.isConnected||!state.result||!state.controls?.isConnected)return;
        if(state.result.noText&&state.automatic){state.controls.hidden=true;state.panel?.remove();state.panel=null;return;}
        state.controls.hidden=false;
        const panel=panelFor(state);
        if(!panel.childNodes.length){
            const {columns,error}=state.result;
            if(error) {
                panel.textContent=error;
                if(state.result.imageError) localImageActions(state, panel);
                if(state.result.engineError) isolatedAction(state,panel);
            }
            else if(state.result.noText)panel.textContent='No readable English text found.';
            else {
                const grid=document.createElement('div');grid.setAttribute(own,'columns');
                for(const group of columns){
                    const column=document.createElement('div');column.setAttribute(own,'column');
                    if(group.heading){const title=document.createElement('strong');title.textContent=group.heading;column.append(title);}
                    for(const text of group.paragraphs){
                        const para=document.createElement('div');para.setAttribute(own,'paragraph');
                        para.textContent=text;column.append(para);
                    }
                    grid.append(column);
                }
                if(columns.some(c=>c.heading||c.paragraphs.length)){
                     panel.append(grid);
                     if(directImageDocument){
                         // Keep the pre-translation OCR text separate from the translatable panel.
                         // The bookmark script only reads it after an explicit send click.
                         const source=document.createElement('template');
                         source.setAttribute('data-tm-direct-image-ocr-source','');
                         source.content.textContent=columns.flatMap(c=>[c.heading,...c.paragraphs]).filter(Boolean).join('\n\n').slice(0,90000);
                         panel.append(source);
                         void translateDirectWithReadyModel(state,panel,grid);
                     }
                 }
                else panel.textContent='No readable English text found.';
            }
        }
        panel.hidden=!state.open;
    }

    function draw(image, width, height) {
        const [w, h] = scaledSize(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(image, 0, 0, w, h);
        // Force a security check before returning the canvas to the OCR library.
        ctx.getImageData(0, 0, 1, 1);
        return { canvas, width: w, height: h };
    }

    // Only the explicitly requested OCR queue may call this function.
    function requestBinary(src, maxBytes, responseType, kind) {
        const url = new URL(src, location.href);
        if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error('Unsupported ' + kind + ' URL');
        return new Promise((resolve, reject) => {
            const request = GM_xmlhttpRequest({
                method: 'GET', url: url.href, anonymous: true, responseType, timeout: 30000,
                onprogress: event => {
                    if (event.loaded > maxBytes) { reject(new Error(kind + ' too large')); request.abort(); }
                },
                onload: response => {
                    const bytes = response.response?.size ?? response.response?.byteLength;
                    if (response.status < 200 || response.status >= 300 || !bytes || bytes > maxBytes)
                        reject(new Error(kind + ' HTTP ' + response.status + ' or invalid size'));
                    else resolve(response.response);
                },
                onerror: () => reject(new Error(kind + ' request failed (' + url.hostname + ')')),
                ontimeout: () => reject(new Error(kind + ' request timed out')),
                onabort: () => reject(new Error(kind + ' request cancelled'))
            });
        });
    }

    async function cachedImage(src) {
        const url = new URL(src, location.href);
        if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error('Unsupported image URL');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch(url.href, { mode: 'cors', credentials: 'omit', cache: 'force-cache', signal: controller.signal });
            if (!response.ok) throw new Error('Image HTTP ' + response.status);
            if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('Image too large');
            if (!response.body) throw new Error('Image response body unavailable');
            const reader = response.body.getReader();
            const chunks = [];
            let total = 0;
            try {
                while (true) {
                    const {value, done} = await reader.read();
                    if (done) break;
                    total += value.byteLength;
                    if (total > MAX_BYTES) throw new Error('Image too large');
                    chunks.push(value);
                }
            } finally { await reader.cancel().catch(() => {}); }
            return new Blob(chunks, {type: response.headers.get('content-type') || ''});
        } finally { clearTimeout(timer); }
    }

    async function drawBlob(blob) {
        const bitmap = await createImageBitmap(blob);
        try { return draw(bitmap, bitmap.width, bitmap.height); }
        finally { bitmap.close(); }
    }

    async function pixels(image, src, status = () => {}, localBlob = null, existingOnly = false) {
        if (localBlob) {
            status('image:local-file');
            if (!localBlob.size || localBlob.size > MAX_BYTES || (localBlob.type && !localBlob.type.startsWith('image/')))
                throw new Error('Invalid local image or image too large');
            return drawBlob(localBlob);
        }
        try {
            const result = draw(image, image.naturalWidth, image.naturalHeight);
            status('image:existing');
            return result;
        } catch (_) { /* A cross-origin image may display but taint the canvas. */ }
        if(existingOnly)throw new Error('Image pixels unavailable. Click the OCR button to retry.');
        status('image:browser-cache');
        try { return await drawBlob(await cachedImage(src)); }
        catch (_) { /* Browser CORS or cache miss: explicit privileged fallback. */ }
        status('image:anonymous-request');
        return drawBlob(await requestBinary(src, MAX_BYTES, 'blob', 'Image'));
    }

    function timeout(promise, ms, stage = 'OCR') {
        let timer;
        return Promise.race([promise, new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(stage + ' timed out')), ms);
        })]).finally(() => clearTimeout(timer));
    }

    const MODEL_PATH = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int';
    async function getWorker(status = () => {}) {
        if (worker) { status('engine:reused'); return worker; }
        removeLegacyModel();
        // The pinned @require runs in the userscript environment, not a page
        // script tag. Site script-src must not block loading the library itself.
        const engine=typeof Tesseract==='undefined'?null:Tesseract;
        if(!engine||typeof engine.createWorker!=='function')throw new Error('OCR library unavailable');
        status('engine:initializing');
        let init;
        let rejectWorker;
        const failure = new Promise((_, reject) => { rejectWorker = reject; });
        try {
            init = engine.createWorker('eng', 1, {
                workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
                corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2',
                langPath: MODEL_PATH,
                errorHandler: error => rejectWorker(new Error('OCR engine: ' + (error?.message || String(error))))
            });
            worker = await timeout(Promise.race([init, failure]), 90000, 'OCR engine initialization');
            await timeout(Promise.race([worker.setParameters({ tessedit_pageseg_mode: '11' }), failure]), 10000, 'OCR engine configuration');
            return worker;
        } catch (error) {
            if (worker) release();
            else init?.then(value => value.terminate()).catch(() => {});
            worker = null;
            throw error;
        }
    }
    // Keep an already requested worker warm while the reader is looking at
    // the current article. Never retain an idle worker in a background tab.
    function releaseIdleWorker() {
        if (pending) return;
        clearTimeout(idleTimer);
        idleTimer = null;
        release();
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) releaseIdleWorker();
    });
    function release() {
        const old = worker;
        worker = null;
        if (old) Promise.resolve(old.terminate()).catch(() => {});
    }

    // This helper owns pixel readback, candidate scoring, cropping and PNG
    // encoding. It gets an ImageBitmap, no page DOM/storage, and no network.
    function recoveryWorker() {
        const program=`'use strict';
        ${regionEvidence.toString()}
        ${intersect.toString()}
        let image;
        function choose(width,height,candidates) {
            const scale=Math.min(1,260/width,360/height);
            const sw=Math.max(1,Math.round(width*scale)),sh=Math.max(1,Math.round(height*scale));
            const sample=new OffscreenCanvas(sw,sh);
            const ctx=sample.getContext('2d',{willReadFrequently:true});
            ctx.drawImage(image,0,0,sw,sh);
            const {data:rgba}=ctx.getImageData(0,0,sw,sh);
            const choices=candidates.map(b=>({b,score:regionEvidence(rgba,sw,sh,{
                x:b.x*sw/width,y:b.y*sh/height,w:b.w*sw/width,h:b.h*sh/height
            })})).filter(c=>c.score>0).sort((a,b)=>{
                const rank=c=>c.score*(c.b.w===width?1.22:1);
                return rank(b)-rank(a);
            });
            const selected=[];
            const rect=r=>({x:r.x,right:r.x+r.w,y:r.y,bottom:r.y+r.h});
            for(const {b} of choices){
                if(selected.some(r=>intersect(rect(r),rect(b))>=.55*Math.min(b.w*b.h,r.w*r.h)))continue;
                selected.push(b);
                if(selected.length===2)break;
            }
            return selected;
        }
        self.onmessage=async({data:{id,bitmap,candidates,tile}})=>{
            try{
                if(bitmap){
                    image=bitmap;
                    self.postMessage({id,value:choose(bitmap.width,bitmap.height,candidates)});
                    return;
                }
                const b=tile;
                const cap=Math.min(1.25,1400/b.w,1150/b.h,Math.sqrt(1000000/(b.w*b.h)));
                const width=Math.max(1,Math.round(b.w*cap)),height=Math.max(1,Math.round(b.h*cap));
                const canvas=new OffscreenCanvas(width,height);
                canvas.getContext('2d',{alpha:false}).drawImage(image,b.x,b.y,b.w,b.h,0,0,width,height);
                const blob=await canvas.convertToBlob({type:'image/png'});
                self.postMessage({id,value:{blob,width,height}});
            }catch(error){self.postMessage({id,error:String(error?.message||error)});}
        };`;
        const url=URL.createObjectURL(new Blob([program],{type:'text/javascript'}));
        let helper;
        try{helper=new Worker(url);}finally{URL.revokeObjectURL(url);}
        let id=0,pending=null;
        helper.onmessage=({data})=>{
            if(pending?.id!==data.id)return;
            const task=pending;pending=null;
            if(data.error)task.reject(Error(data.error));else task.resolve(data.value);
        };
        helper.onerror=event=>{
            const task=pending;pending=null;
            task?.reject(Error(event.message||'OCR recovery worker unavailable'));
        };
        function call(payload,transfer=[]){
            return new Promise((resolve,reject)=>{
                pending={id:++id,resolve,reject};
                helper.postMessage({id,...payload},transfer);
            });
        }
        return {call,close:()=>{helper.terminate();pending=null;}};
    }

    // No main-thread crop/readback fallback when OffscreenCanvas or worker
    // creation is blocked. The primary recognition remains fully usable.
    async function recoverText(engine,canvas,width,height,data,stillCurrent,status) {
        if(typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function'||typeof Worker!=='function')return data;
        const base=ocrWords(data);
        if((!base.length&&hasRecognizedText(data))||!stillCurrent())return data;
        const candidates=recoveryCandidates(base.filter(w=>!Number.isFinite(w.confidence)||w.confidence>=40),width,height);
        if(!candidates.length)return data;
        let merged=base,helper,bitmap,done=false;
        try{
            helper=recoveryWorker();
            const making=createImageBitmap(canvas).then(value=>{
                if(done)value.close();
                return value;
            });
            bitmap=await timeout(making,2000,'OCR recovery snapshot');
            if(!stillCurrent())return data;
            const selected=await timeout(helper.call({bitmap,candidates},[bitmap]),1800,'OCR region selection');
            bitmap=null;
            const deadline=performance.now()+8500;
            for(const b of selected){
                if(!stillCurrent())break;
                const time=deadline-performance.now();
                if(time<700)break;
                const tile=await timeout(helper.call({tile:b}),Math.min(time,2000),'OCR region preparation');
                if(!stillCurrent())break;
                status('recognition:checking missed lines');
                try{
                    const {data:regional}=await timeout(engine.recognize(tile.blob,{}, {text:true,blocks:true}),
                        Math.min(Math.max(1,deadline-performance.now()),5500),'OCR region recovery');
                    if(!stillCurrent())break;
                    merged=combineRecoveredWords(merged,regional,b,tile.width,tile.height);
                }catch(_){
                    // A timed-out optional call may still occupy this worker.
                    // Keep the baseline result and recreate the worker later.
                    release();
                    break;
                }
            }
        }catch(_){ /* Optional recovery, including restrictive page policies. */ }
        finally{
            done=true;
            bitmap?.close();
            helper?.close();
        }
        if(merged.length<=base.length)return data;
        return {...data,positionedWords:merged,text:merged.map(w=>w.text).join(' '),
            confidence:Math.max(Number(data.confidence)||0,40)};
    }

    function enqueue(state, localBlob = null) {
        if (state.busy) return state.job;
        const src = state.src;
        state.busy = true;
        label(state, '…');
        pending++;
        clearTimeout(idleTimer);
        state.job = queue = queue.then(async () => {
            if (!state.open || !state.image.isConnected || sourceOf(state.image) !== src) return;
            let imageError = true;
            try {
                const status = value => {
                    // Text/title survive the diagnostic HTML snapshot; no image bytes.
                    if (state.button) state.button.title = 'OCR: ' + value;
                };
                const { canvas, width, height } = await pixels(state.image, src, status, localBlob, state.directAuto === true);
                imageError = false;
                if (!state.open || !state.image.isConnected || sourceOf(state.image) !== src) return;
                const engine = await getWorker(status);
                status('recognition');
                const { data:primary } = await timeout(engine.recognize(canvas, {}, { text: true, blocks: true }), 90000, 'OCR recognition');
                const stillCurrent=()=>state.open&&state.image.isConnected&&sourceOf(state.image)===src;
                const data=state.automatic?primary:await recoverText(engine,canvas,width,height,primary,stillCurrent,status);
                if(!stillCurrent())return;
                status('complete');
                if (sourceOf(state.image) === src) state.result = hasRecognizedText(data) ? { columns: readingColumns(data, width) } : { noText:true, columns:[] };
            } catch (error) {
                release();
                if (sourceOf(state.image) === src) state.result = { imageError, engineError: !imageError, error: 'OCR failed [' + (state.button?.title || 'OCR') + ']: ' + (error?.message || String(error)) };
            }
            if (sourceOf(state.image) === src) render(state);
        }).catch(console.warn).finally(() => {
            state.busy = false;
            pending--;
            label(state, '譯');
            if(state.src!==src&&state.open&&state.image.isConnected)void enqueue(state);
            if (!pending) {
                if (document.hidden) releaseIdleWorker();
                else idleTimer = setTimeout(releaseIdleWorker, IDLE_MS);
            }
            refreshMenu();
        });
        return state.job;
    }

    function setOpen(state, open, automatic=false) {
        stateFor(state.image);
        state.open = open;
        if(open)state.automatic=automatic;
        state.button?.setAttribute('aria-expanded',String(open));
        refreshMenu();
        if (!open) {
            if (state.panel) state.panel.hidden = true;
            refreshMenu();
            return Promise.resolve();
        }
        if (state.result?.error) {
            state.result = null;
            state.panel?.remove();
            state.panel = null;
        }
        if (state.result) { render(state); return Promise.resolve(); }
        if(!automatic||state.screened!==true)state.controls.hidden=false;
        return enqueue(state);
    }
    function toggle(state) {
        state.directAuto=false;
        return setOpen(state, !state.open || (directImageDocument && !!state.result?.error));
    }
    function toggleAll(){
        allOpen=!allOpen;
        if(!allOpen){
            stopScan();
            for(const state of states.values()){
                state.handled=false;
                if(state.open)void setOpen(state,false);
            }
            if(selectionOpen)scanOnRequest();
        }else{
            for(const state of states.values())state.handled=false;
            scanOnRequest();
        }
        refreshMenu();
    }
    function toggleSelection(){
        selectionOpen=!selectionOpen;
        if(selectionOpen)scanOnRequest();
        else if(!allOpen){
            stopScan();
            for(const state of states.values())if(!state.open&&state.controls)state.controls.hidden=state.screened===true;
        }
        refreshMenu();
    }

    refreshMenu();
    activate();
    if(directImageDocument){
        // Direct navigation to a standalone image is the explicit recognition
        // request. Never do this for images embedded in ordinary pages.
        const image=document.querySelector('body > img');
        const startDirect=()=>{
            prepare(image);
            const state=states.get(image);
            if(state?.button&&!state.busy&&!state.result){
                state.directAuto=true;
                void setOpen(state,true);
            }
        };
        if(image?.complete)startDirect();
        else image?.addEventListener('load',startDirect,{once:true});
    }else{
        startPassive();
    }
    }
    // Wait until the parser has finished before adding OCR controls.
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
    else if(document.body)init();
})();

})();
// END TM SCRIPT EXECUTION GATE

        } catch (error) { console.error("SharedMenuAllInOne: ImageTextOCR failed", error); }
    }
    // END BUNDLED ImageTextOCR
    try { if (window.top === window.self && typeof GM_listValues === "function" && typeof GM_deleteValue === "function" && GM_getValue("tm-bundle-last-installed-version", "") !== "2026-12-31_1.0.86" && GM_listValues().includes("tm-ocr-model-eng-best-int-1.0.0-gzip-v1")) GM_deleteValue("tm-ocr-model-eng-best-int-1.0.0-gzip-v1"); } catch (_) {}
    // A single small official-main metadata check on each top-level page load.
    // Never reload the document, and never fetch unmerged PR branches.
    if (window === window.top && typeof GM_xmlhttpRequest === 'function') {
        const installedVersion = "2026-12-31_1.0.86";
        const installUrl = "https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.user.js";
        const metaUrl = "https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.meta.js";
        function isNewer(next, installed) {
            const a = next.split(/[._-]/).map(Number);
            const b = installed.split(/[._-]/).map(Number);
            if (a.some(Number.isNaN) || b.some(Number.isNaN)) return false;
            for (let i = 0; i < Math.max(a.length, b.length); i++) {
                if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
            }
            return false;
        }
        function showUpdate(next) {
            function attach() {
                const root = document.getElementById('tm-shared-floating-menu');
                if (!root) return false;
                if (root.querySelector('#tm-shared-menu-bundle-update')) return true;
                const toggle = root.querySelector('[data-floating-toggle]');
                if (toggle) {
                    toggle.style.setProperty('outline', '2px solid #f3ca49', 'important');
                    toggle.title = '整合腳本有新版：' + next;
                }
                const button = document.createElement('button');
                button.id = 'tm-shared-menu-bundle-update';
                button.type = 'button';
                button.textContent = '↥';
                button.title = '立即更新整合腳本：' + next;
                button.setAttribute('aria-label', '立即更新整合腳本 ' + next);
                button.setAttribute('data-floating-tool', 'bundle-update');
                button.setAttribute('data-floating-available', 'true');
                button.hidden = root.getAttribute('data-floating-expanded') !== 'true';
                button.addEventListener('click', (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    const url = installUrl + '?update=' + encodeURIComponent(next);
                    if (typeof GM_openInTab === 'function') {
                        GM_openInTab(url, { active: true, insert: true });
                    } else {
                        window.open(url, '_blank', 'noopener');
                    }
                }, true);
                root.appendChild(button);
                return true;
            }
            if (!attach()) {
                document.addEventListener('DOMContentLoaded', attach, { once: true });
                setTimeout(attach, 2500);
            }
        }
        function showInstalledStatus() {
            function attach() {
                const root = document.getElementById('tm-shared-floating-menu');
                if (!root || !document.body) return false;
                const status = document.createElement('span');
                status.textContent = '已安裝 ' + installedVersion;
                status.setAttribute('role', 'status');
                status.style.cssText = 'position:absolute;right:42px;top:0;white-space:nowrap;' +
                    'font:12px system-ui,sans-serif;padding:4px 7px;border-radius:5px;' +
                    'background:#333;color:#fff;pointer-events:none;';
                root.appendChild(status);
                setTimeout(() => status.remove(), 3500);
                return true;
            }
            if (!attach()) {
                document.addEventListener('DOMContentLoaded', attach, { once: true });
                setTimeout(attach, 2500);
            }
        }
        try {
            Promise.resolve(GM_getValue('tm-bundle-last-installed-version', '')).then((previous) => {
                if (previous === installedVersion) return;
                GM_setValue('tm-bundle-last-installed-version', installedVersion);
                showInstalledStatus();
            }).catch(() => {});
        } catch (_) { /* No persisted status when storage is unavailable. */ }
        try {
            GM_xmlhttpRequest({
                method: 'GET',
                url: metaUrl + '?check=' + Date.now(),
                timeout: 8000,
                onload: (response) => {
                    if (response.status !== 200) return;
                    const match = String(response.responseText || '').match(/^\/\/ @version\s+(\S+)/m);
                    if (match && isNewer(match[1], installedVersion)) showUpdate(match[1]);
                }
            });
        } catch (_) { /* A failed check must not affect the article. */ }
    }

    }
    (function startWhenSafe(runBundle) {
    const host = location.hostname.toLowerCase();
    if (host === 'challenges.cloudflare.com' || host.endsWith('.challenges.cloudflare.com')) return;

    function challengeTitle() {
        return /^(?:just a moment|請稍候|請稍等|请稍候|请稍等)[.。…\s]*$/i.test(document.title.trim());
    }
    function fullPageChallenge() {
        // A normal site may embed Turnstile; a widget alone is not a full-page challenge.
        return (document.querySelector('.main-wrapper .main-content') &&
            document.querySelector('.footer .ray-id')) ||
            (challengeTitle() && document.querySelector(
                'script[src*="/cdn-cgi/challenge-platform/"], #challenge-form, #challenge-running, #challenge-stage, .ray-id'));
    }
    let observer;
    let finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        observer?.disconnect();
        document.removeEventListener('DOMContentLoaded', finish);
        if (!fullPageChallenge()) runBundle();
    }
    function check() {
        if (fullPageChallenge()) {
            finish();
        } else if (document.readyState !== 'loading' ||
            (document.title.trim() && !challengeTitle())) {
            finish();
        }
    }
    // Usually the title is already available. Otherwise wait only for enough
    // markup to classify the page, not for images or other external assets.
    check();
    if (finished) return;
    document.addEventListener('DOMContentLoaded', finish, { once: true });
    observer = new MutationObserver(check);
    observer.observe(document, { childList: true, subtree: true, characterData: true });
})(runBundle);
})();
})();
// END TM SCRIPT EXECUTION GATE
