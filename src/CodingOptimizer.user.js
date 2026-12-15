// ==UserScript==
// @name         Coding Diff Optimizer
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.0.9
// @description  Stretch Git diffs edge-to-edge and slim line numbers on ChatGPT Codex tasks and GitHub.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/CodingOptimizer.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/CodingOptimizer.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        https://chatgpt.com/codex/*
// @match        https://github.com/*
// @grant        none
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
})({"name":"Coding Diff Optimizer","version":"2026-12-16_1.0.9","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    const STYLE_ID = 'tm-git-diff-optimizer-style';
    const ROOT_CLASS = 'tm-git-diff-optimizer';
    const DIFF_SELECTORS = [
        // GitHub selectors
        '.js-diff-table',
        '.diff-view',
        '.diff-table',
        '.diff-line-row',
        '.js-diff-progressive-container',
        '[data-testid="diff-viewer"]',
        '[data-hpc="diff-viewer"]',
        '[class*="DiffLines"]',
        // ChatGPT Codex selectors
        '.diff-tailwindcss-wrapper',
        '.unified-diff-view',
        '.diff-style-root',
        '.diff-view-wrapper'
    ];

    let styleElement = null;
    let rafToken = null;

    function hasDiffContent() {
        return DIFF_SELECTORS.some((selector) => document.querySelector(selector));
    }

    function ensureStyleElement() {
        if (styleElement && styleElement.isConnected) {
            return styleElement;
        }

        styleElement = document.createElement('style');
        styleElement.id = STYLE_ID;
        styleElement.textContent = `
            .${ROOT_CLASS},
            .${ROOT_CLASS} body {
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                max-width: none !important;
            }

            .${ROOT_CLASS} body {
                padding-left: max(0px, env(safe-area-inset-left, 0px));
                padding-right: max(0px, env(safe-area-inset-right, 0px));
            }

            .${ROOT_CLASS} .application-main,
            .${ROOT_CLASS} .application-main > .container-xl,
            .${ROOT_CLASS} .container-xl,
            .${ROOT_CLASS} .container-lg,
            .${ROOT_CLASS} .container-md,
            .${ROOT_CLASS} .container,
            .${ROOT_CLASS} .Layout,
            .${ROOT_CLASS} .Layout-main,
            .${ROOT_CLASS} .Layout-main .container-xl,
            .${ROOT_CLASS} main[role="main"],
            .${ROOT_CLASS} main[data-testid="diff-view"],
            .${ROOT_CLASS} main[data-hpc="diff-view"],
            .${ROOT_CLASS} #diff-view,
            .${ROOT_CLASS} .diff-view,
            .${ROOT_CLASS} .diff-viewer-component,
            .${ROOT_CLASS} .diff-viewer,
            .${ROOT_CLASS} .diff-container,
            .${ROOT_CLASS} .js-diff-progressive-container,
            .${ROOT_CLASS} .react-diff-viewer {
                max-width: none !important;
                width: 100% !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
                padding-left: max(4px, env(safe-area-inset-left, 0px)) !important;
                padding-right: max(4px, env(safe-area-inset-right, 0px)) !important;
                box-sizing: border-box !important;
            }

            .${ROOT_CLASS} .file,
            .${ROOT_CLASS} .file[data-file-type],
            .${ROOT_CLASS} .diff-table-container,
            .${ROOT_CLASS} .file .js-file-content,
            .${ROOT_CLASS} .diff-view .diff-file,
            .${ROOT_CLASS} .diff-viewer-component .diff-file,
            .${ROOT_CLASS} [data-testid="diff-viewer"] .diff-file,
            .${ROOT_CLASS} [data-testid="diff-viewer"] [data-testid="diff-container"],
            .${ROOT_CLASS} .diff-grid,
            .${ROOT_CLASS} .diff-file,
            .${ROOT_CLASS} .diff-content {
                margin-left: 0 !important;
                margin-right: 0 !important;
                width: 100% !important;
                border-radius: 0 !important;
                box-shadow: none !important;
            }

            .${ROOT_CLASS} .blob-wrapper,
            .${ROOT_CLASS} .file .data,
            .${ROOT_CLASS} .file .js-file-content,
            .${ROOT_CLASS} .diff-view .diff-table,
            .${ROOT_CLASS} .diff-table,
            .${ROOT_CLASS} .diff-grid,
            .${ROOT_CLASS} [data-testid="diff-viewer"] table {
                width: 100% !important;
                table-layout: auto !important;
            }

            .${ROOT_CLASS} table.diff-table,
            .${ROOT_CLASS} .diff-table,
            .${ROOT_CLASS} .js-file-line-container,
            .${ROOT_CLASS} [data-testid="diff-viewer"] table,
            .${ROOT_CLASS} table[class*="DiffLines"],
            .${ROOT_CLASS} table.tab-size {
                table-layout: auto !important;
            }

            .${ROOT_CLASS} td.blob-num,
            .${ROOT_CLASS} td.blob-num-addition,
            .${ROOT_CLASS} td.blob-num-deletion,
            .${ROOT_CLASS} td.blob-num-context,
            .${ROOT_CLASS} td.blob-num-hunk,
            .${ROOT_CLASS} .diff-line-number,
            .${ROOT_CLASS} [class*="line-number"],
            .${ROOT_CLASS} [data-testid="diff-line-number"],
            .${ROOT_CLASS} [data-testid="diff-gutter"] {
                width: 1% !important;
                min-width: 0 !important;
                padding-left: 2px !important;
                padding-right: 2px !important;
                box-sizing: border-box !important;
                text-align: right !important;
                white-space: nowrap !important;
            }

            .${ROOT_CLASS} td.blob-code,
            .${ROOT_CLASS} .diff-line-content,
            .${ROOT_CLASS} [class*="line-content"],
            .${ROOT_CLASS} [data-testid="diff-line"] pre,
            .${ROOT_CLASS} pre code,
            .${ROOT_CLASS} [data-testid="diff-line-content"] {
                padding-left: 8px !important;
                padding-right: 8px !important;
                box-sizing: border-box !important;
            }

            .${ROOT_CLASS} .diff-table tr,
            .${ROOT_CLASS} table.diff-table tr {
                display: table-row;
            }

            .${ROOT_CLASS} .file-header,
            .${ROOT_CLASS} .file-actions,
            .${ROOT_CLASS} .file-info {
                padding-left: max(4px, env(safe-area-inset-left, 0px)) !important;
                padding-right: max(4px, env(safe-area-inset-right, 0px)) !important;
            }

            /* ChatGPT Codex diff view optimization */
            .${ROOT_CLASS} .diff-tailwindcss-wrapper .diff-table-scroll-container {
                --diff-aside-width--: 10px !important;
            }

            .${ROOT_CLASS} .diff-tailwindcss-wrapper td.diff-line-num,
            .${ROOT_CLASS} .diff-tailwindcss-wrapper .unified-diff-table td.diff-line-num {
                width: 1% !important;
                min-width: 0 !important;
                max-width: none !important;
                padding-left: 2px !important;
                padding-right: 2px !important;
            }

            .${ROOT_CLASS} .diff-tailwindcss-wrapper .unified-diff-table {
                table-layout: auto !important;
            }

            .${ROOT_CLASS} .diff-tailwindcss-wrapper .unified-diff-table-num-col {
                width: 1% !important;
            }

            .${ROOT_CLASS} .diff-tailwindcss-wrapper td.diff-line-content {
                width: auto !important;
            }
        `;

        document.head.append(styleElement);
        return styleElement;
    }

    function updateState() {
        rafToken = null;

        const shouldEnable = hasDiffContent();
        const root = document.documentElement;

        if (shouldEnable) {
            ensureStyleElement().disabled = false;
            root.classList.add(ROOT_CLASS);
        } else {
            if (styleElement) {
                styleElement.disabled = true;
            }
            root.classList.remove(ROOT_CLASS);
        }
    }

    function scheduleUpdate() {
        if (rafToken !== null) {
            return;
        }

        rafToken = window.requestAnimationFrame(updateState);
    }

    function observeDiffChanges() {
        const target = document.body || document.documentElement;
        if (!target) {
            return;
        }

        const observer = new MutationObserver(scheduleUpdate);
        observer.observe(target, { childList: true, subtree: true });
    }

    function init() {
        scheduleUpdate();
        observeDiffChanges();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
