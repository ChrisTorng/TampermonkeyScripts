// ==UserScript==
// @name         Unwall Translation Reader
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-28_1.0.0
// @description  Experimental text view for English Unwall articles in the top document for browser translation. Toggle back to the original layout.
// @match        https://unwall.app/*
// @noframes
// @run-at       document-start
// @grant        none
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/UnwallTranslation.user.js
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/UnwallTranslation.user.js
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
})({"name":"Unwall Translation Reader","version":"2026-12-28_1.0.0","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(() => {
    'use strict';
    if (window !== window.top || location.hostname !== 'unwall.app') return;
    const selector = 'iframe[title="Article content"]:not([src]):not([srcdoc])';
    const ignored = 'script,style,template,noscript,svg,canvas,iframe,form,input,textarea,select,button,nav,aside,footer,[contenteditable],[hidden],[aria-hidden="true"],[translate="no"],.notranslate';
    const blocks = /^(ADDRESS|ARTICLE|BLOCKQUOTE|BR|DIV|FIGCAPTION|FIGURE|H[1-6]|HEADER|LI|MAIN|P|SECTION|TR)$/;
    function read(root) {
        const parts = [];
        let line = '', heading = '', size = 0, count = 0;
        function flush() {
            const text = line.replace(/\s+/g, ' ').trim();
            if (text) parts.push([heading || 'p', text]);
            line = '';
        }
        function visit(node, depth) {
            if (++count > 40000 || size > 400000 || depth > 100) throw new RangeError();
            if (node.nodeType === 3) {
                size += node.length;
                line += node.data;
                return;
            }
            if (node.nodeType !== 1 || node.matches(ignored)) return;
            const block = blocks.test(node.tagName);
            if (block) flush();
            const previous = heading;
            if (/^H[1-6]$/.test(node.tagName)) heading = node.localName;
            for (const child of node.childNodes) visit(child, depth + 1);
            if (block) flush();
            heading = previous;
        }
        visit(root, 0);
        flush();
        return parts;
    }

    let frame, source, view, toggle, timer, deadline, path;
    function reset() {
        clearTimeout(timer);
        view?.remove();
        toggle?.remove();
        view = toggle = source = null;
    }
    function show(parts) {
        view = document.createElement('article');
        view.id = 'tm-unwall-reader';
        view.lang = 'en';
        view.translate = true;
        view.style.cssText = 'position:fixed;inset:0;z-index:1500;overflow:auto;overscroll-behavior:contain;background:Canvas;color:CanvasText;color-scheme:light dark;padding:48px 6vw 90px;overflow-wrap:anywhere;text-align:left;font:18px/1.75 system-ui';
        for (const [tag, text] of parts) {
            const item = document.createElement(tag);
            item.textContent = text;
            item.style.cssText = 'max-width:42rem;margin:0 auto 1em;color:inherit;font:inherit';
            if (tag !== 'p') item.style.font = 'bold 1.35em/1.35 system-ui';
            view.append(item);
        }
        toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.id = 'tm-unwall-toggle';
        toggle.translate = false;
        toggle.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:1501;background:#233951;color:white;border:1px solid #8093a6;border-radius:16px;padding:6px 14px;font:14px system-ui;white-space:nowrap';
        function switchMode(reader) {
            view.style.display = reader ? 'block' : 'none';
            view.inert = !reader;
            toggle.textContent = reader ? '看原版' : '翻譯閱讀版';
            toggle.dataset.mode = reader ? 'reader' : 'original';
        }
        switchMode(true);
        toggle.onclick = () => switchMode(toggle.dataset.mode !== 'reader');
        document.body.append(view, toggle);
    }
    function check() {
        clearTimeout(timer);
        if (!frame?.isConnected || path !== location.pathname) return sync();
        const body = frame.contentDocument?.body;
        if (view && source === body) return;
        if (view) reset();
        if (body && !body.querySelector('input[type=password]')) {
            const root = body.querySelector('main,article,[role=main]') || body;
            const lang = body.ownerDocument.documentElement.lang;
            if (lang && !/^en(-|$)/i.test(lang)) return;
            if (root.textContent.length > 500) {
                let parts;
                try { parts = read(root); } catch { return; }
                const sample = parts.map(p => p[1]).join(' ').slice(0, 5000);
                if ((sample.match(/[A-Za-z]/g) || []).length > 350 && !/[\u3400-\u9fff]{4}/.test(sample)
                    && parts.filter(p => p[1].length > 100).length >= 2) {
                    source = body;
                    show(parts);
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
        if (path === location.pathname) {
            if (frame?.isConnected && frame.matches(selector)) return;
            if (!frame && !records.some(record => record.type === 'attributes'
                ? record.target.matches(selector)
                : Array.from(record.addedNodes).some(node => node.nodeType === 1 &&
                    (node.matches(selector) || node.querySelector(selector))))) return;
        }
        sync();
    }).observe(document, {childList:true, subtree:true, attributeFilter:['title','src','srcdoc']});
    window.addEventListener('popstate', sync);
    sync();
})();

})();
// END TM SCRIPT EXECUTION GATE
