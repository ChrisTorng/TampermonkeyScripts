// ==UserScript==
// @name         Medium Auto Reload Once
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_3.2.4
// @description  Reload Medium and Medium-powered domains once per session to avoid hangups.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/Medium.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/Medium.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=medium.com
// @match        *://*.medium.com/*
// @match        *://medium.com/*
// @match        *://*/*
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
})({"name":"Medium Auto Reload Once","version":"2026-12-16_3.2.4","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    const RELOAD_FLAG_PREFIX = 'medium-auto-reload:';

    function isMediumSite() {
        const appLinkChecks = [
            'meta[property="al:ios:app_name"][content="Medium"]',
            'meta[property="al:android:app_name"][content="Medium"]',
            'meta[name="twitter:app:name:iphone"][content="Medium"]',
            'meta[name="twitter:app:name:ipad"][content="Medium"]'
        ];

        for (const selector of appLinkChecks) {
            if (document.querySelector(selector)) {
                return true;
            }
        }

        const appUrlChecks = [
            'meta[property="al:ios:url"]',
            'meta[property="al:android:url"]',
            'meta[name="twitter:app:url:iphone"]'
        ];

        for (const selector of appUrlChecks) {
            const element = document.querySelector(selector);
            const content = element?.getAttribute('content') || '';
            if (content.startsWith('medium://')) {
                return true;
            }
        }

        const twitterAppId = document.querySelector('meta[name="twitter:app:id:iphone"]');
        if (twitterAppId?.getAttribute('content') === '828256236') {
            return true;
        }

        if (document.querySelector('[data-post-id]') && document.querySelector('[data-collection-id]')) {
            return true;
        }

        const scripts = document.querySelectorAll('script[src]');
        for (const script of scripts) {
            const src = script.getAttribute('src') || '';
            if (src.includes('medium.com/_/stat') || src.includes('cdn-client.medium.com')) {
                return true;
            }
        }

        return false;
    }

    function shouldReload() {
        const hostname = window.location.hostname;
        const pathname = window.location.pathname;

        if (hostname.includes('medium.com') && pathname.includes('/m/global-identity-2')) {
            return false;
        }

        if (hostname.includes('medium.com')) {
            return true;
        }

        const referrer = document.referrer;
        if (referrer && referrer.includes('medium.com/m/global-identity-2')) {
            return true;
        }

        if (isMediumSite()) {
            return true;
        }

        return false;
    }

    function reloadOncePerSession() {
        const { origin, pathname } = window.location;
        const reloadFlagKey = `${RELOAD_FLAG_PREFIX}${origin}${pathname}`;

        if (sessionStorage.getItem(reloadFlagKey) === 'true') {
            return;
        }

        sessionStorage.setItem(reloadFlagKey, 'true');
        window.location.reload();
    }

    function init() {
        if (shouldReload()) {
            reloadOncePerSession();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
