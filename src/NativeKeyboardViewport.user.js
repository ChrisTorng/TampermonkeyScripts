// ==UserScript==
// @name         Native Keyboard Viewport
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-16_1.0.2
// @description  Use Chromium's native content-resizing keyboard layout on Android Edge; enabled for Discord and Clipboard Viewer, opt-in per other site.
// @match        *://*/*
// @run-at       document-start
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @updateURL    https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/NativeKeyboardViewport.user.js
// @downloadURL  https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/NativeKeyboardViewport.user.js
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
})({"name":"Native Keyboard Viewport","version":"2026-12-16_1.0.2","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';
    if (window !== window.top || !/Android/i.test(navigator.userAgent) ||
        !/EdgA?\//i.test(navigator.userAgent)) return;

    const key = 'native-keyboard-viewport:' + location.origin;
    const defaultEnabled =
        (location.hostname === 'discord.com' && location.pathname.startsWith('/channels/')) ||
        (location.hostname === 'christorng.idv.tw' && /^\/InfoProcess\/Clipboard(?:\/|$)/i.test(location.pathname));
    const enabled = GM_getValue(key, defaultEnabled) === true;
    GM_registerMenuCommand(enabled ? '軟鍵盤原生縮放：停用此網站' : '軟鍵盤原生縮放：啟用此網站', () => {
        GM_setValue(key, !enabled);
        location.reload();
    });
    if (!enabled) return;

    function withResizeContent(content) {
        // Preserve width, zoom, safe-area and all unrelated directives verbatim.
        const pattern = /(^|[,;])\s*interactive-widget\s*=\s*[^,;]*/gi;
        let seen = false;
        const next = content.replace(pattern, (all, separator) => {
            if (seen) return '';
            seen = true;
            return separator + ' interactive-widget=resizes-content';
        });
        if (seen) return next.trim();
        return next.trim() + (next.trim() ? ', ' : '') + 'interactive-widget=resizes-content';
    }

    function apply() {
        const head = document.head;
        if (!head) return;
        const metas = Array.from(head.querySelectorAll('meta[name="viewport" i]'));
        // Do not invent a viewport or change default page scaling.
        if (!metas.length) return;
        for (const meta of metas) {
            const old = meta.getAttribute('content') || '';
            const next = withResizeContent(old);
            if (old !== next) meta.setAttribute('content', next);
        }
    }
    // Catch the parser's actual viewport tag and early hydration replacements.
    // Only head changes are watched; no body scan or focus-driven layout changes.
    let headObserver;
    let startupObserver;
    function attach() {
        if (!document.head) return false;
        if (headObserver) return true;
        headObserver = new MutationObserver(apply);
        headObserver.observe(document.head, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['name', 'content']
        });
        apply();
        startupObserver?.disconnect();
        return true;
    }
    if (!attach()) {
        startupObserver = new MutationObserver(attach);
        startupObserver.observe(document, { childList: true, subtree: true });
    }
    function finish() {
        apply();
        headObserver?.disconnect();
        startupObserver?.disconnect();
    }
    // Bounded startup observation; never force ongoing changes to application layout.
    if (document.readyState === 'complete') setTimeout(finish, 2000);
    else window.addEventListener('load', () => setTimeout(finish, 2000), { once: true });
    setTimeout(finish, 15000);
})();

})();
// END TM SCRIPT EXECUTION GATE
