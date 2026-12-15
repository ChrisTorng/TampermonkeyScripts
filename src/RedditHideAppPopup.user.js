// ==UserScript==
// @name         Reddit Hide App Popup
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.0.2
// @description  Hide Reddit mobile-app blocking prompts and restore scrolling without redirecting.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedditHideAppPopup.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedditHideAppPopup.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=reddit.com
// @match        https://www.reddit.com/*
// @match        https://reddit.com/*
// @match        https://new.reddit.com/*
// @match        https://sh.reddit.com/*
// @run-at       document-start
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
})({"name":"Reddit Hide App Popup","version":"2026-12-16_1.0.2","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(() => {
    'use strict';

    // Known Reddit app-only upsells. Avoid hiding unrelated dialogs.
    const popupSelectors = [
        '#app-upsell-blocking-bottom-sheet-direct',
        '#app-upsell-blocking-bottom-sheet-seo',
        '#desktop-dynamic-upsell-dialog',
        '#xpromo-bottom-sheet',
        '.XPromoPopupRpl',
        '.DualPartInterstitial',
        '.configured-xpromo'
    ];
    const popupSelector = popupSelectors.join(', ');
    const appPromptText = /get\s+(?:the\s+)?(?:reddit\s+)?app|continue\s+using\s+reddit|取得\s*(?:reddit\s*)?應用程式|獲取\s*(?:reddit\s*)?應用程式|下載\s*(?:reddit\s*)?應用程式|获取\s*(?:reddit\s*)?应用程序/i;
    const unlockedClass = 'tm-reddit-app-popup-unlocked';
    let unlocked = false;
    let scheduled = false;
    let installed = false;

    function unlockScrolling() {
        const root = document.documentElement;
        if (!root) return;

        if (!unlocked) {
            unlocked = true;
            root.classList.add(unlockedClass);
        }

        // Reddit may reapply these classes after a client-side navigation.
        for (const element of [root, document.body]) {
            if (!element) continue;
            element.classList.remove('rpl-scroll-lock', 'scroll-is-blocked');
        }
    }

    function scan() {
        if (!document.documentElement) return;

        let found = Boolean(document.querySelector(popupSelector));

        // Handle experiments that reuse a generic bottom-sheet component.
        for (const sheet of document.querySelectorAll('.rpl-bottom-sheet:not([data-tm-reddit-app-popup])')) {
            if (appPromptText.test((sheet.textContent || '').slice(0, 1600))) {
                sheet.setAttribute('data-tm-reddit-app-popup', '1');
                found = true;
            }
        }

        if (found || unlocked) unlockScrolling();
    }

    function scheduleScan() {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            scan();
        });
    }

    function install() {
        if (installed || !document.documentElement) return false;
        installed = true;

        const style = document.createElement('style');
        style.id = 'tm-reddit-hide-app-popup';
        style.textContent = [
            popupSelector + ', .rpl-bottom-sheet[data-tm-reddit-app-popup="1"] {',
            '  display: none !important;',
            '  visibility: hidden !important;',
            '  pointer-events: none !important;',
            '}',
            'html.' + unlockedClass + ',',
            'html.' + unlockedClass + ' body {',
            '  overflow: auto !important;',
            '  touch-action: auto !important;',
            '  pointer-events: auto !important;',
            '}',
            'html.' + unlockedClass + ' body {',
            '  position: static !important;',
            '  top: auto !important;',
            '}'
        ].join('\n');
        (document.head || document.documentElement).appendChild(style);

        new MutationObserver(scheduleScan).observe(document, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['class', 'style']
        });
        scan();
        return true;
    }

    // Once an app blocker has been found, prevent Reddit's page-level
    // scroll-cancellation handlers from receiving subsequent gestures.
    // Browser-native scrolling remains available.
    for (const eventType of ['touchmove', 'wheel']) {
        window.addEventListener(eventType, (event) => {
            if (unlocked) event.stopImmediatePropagation();
        }, { capture: true, passive: true });
    }

    if (!install()) {
        const startupObserver = new MutationObserver((observer) => {
            if (install()) observer.disconnect();
        });
        startupObserver.observe(document, { childList: true });
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
