// ==UserScript==
// @name         Google Translate Page Toggle
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.0.8
// @description  Toggle the current page between original and Google Translate with Ctrl+Alt+S.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/GoogleTranslate.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/GoogleTranslate.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=translate.google.com
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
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
})({"name":"Google Translate Page Toggle","version":"2026-12-16_1.0.8","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    if (window !== window.top) {
        return;
    }

    const sourceLanguage = 'auto';
    const targetLanguage = 'zh-TW';
    const uiLanguage = 'en';
    const translateHostSuffix = 'translate.goog';
    const historyIndexKey = 'gt-toggle-history-index';
    const historyMapKey = 'gt-toggle-history-map';
    const translateMapKey = 'gt-toggle-translate-original-map';

    function isTranslatePage() {
        return window.location.hostname.endsWith(translateHostSuffix) &&
            window.location.search.includes('_x_tr_sl=');
    }

    function buildTranslateUrl(currentUrl) {
        const url = new URL(currentUrl);
        const translatedHost = `${url.hostname.replace(/\./g, '-')}.${translateHostSuffix}`;
        const translatedUrl = new URL(url.toString());
        translatedUrl.hostname = translatedHost;
        translatedUrl.searchParams.set('_x_tr_sl', sourceLanguage);
        translatedUrl.searchParams.set('_x_tr_tl', targetLanguage);
        translatedUrl.searchParams.set('_x_tr_hl', uiLanguage);
        translatedUrl.searchParams.set('_x_tr_pto', 'wapp');
        return translatedUrl.toString();
    }

    function buildOriginalUrl(currentUrl) {
        const url = new URL(currentUrl);
        const suffix = `.${translateHostSuffix}`;
        if (url.hostname.endsWith(suffix)) {
            url.hostname = url.hostname.slice(0, -suffix.length).replace(/-/g, '.');
        }
        url.searchParams.delete('_x_tr_sl');
        url.searchParams.delete('_x_tr_tl');
        url.searchParams.delete('_x_tr_hl');
        url.searchParams.delete('_x_tr_pto');
        return url.toString();
    }

    function loadJson(key, fallbackValue) {
        const raw = GM_getValue(key, null);
        if (!raw) {
            return fallbackValue;
        }
        try {
            return JSON.parse(raw);
        } catch (error) {
            return fallbackValue;
        }
    }

    function saveJson(key, value) {
        GM_setValue(key, JSON.stringify(value));
    }

    function getNavigationType() {
        const entries = performance.getEntriesByType('navigation');
        if (entries && entries.length) {
            return entries[0].type;
        }
        return 'navigate';
    }

    function findNearestIndexForUrl(map, url, baseIndex) {
        const indices = Object.keys(map)
            .map((key) => Number(key))
            .filter((key) => Number.isFinite(key) && map[key] === url);

        if (!indices.length) {
            return null;
        }

        if (baseIndex == null) {
            return Math.max(...indices);
        }

        let bestIndex = indices[0];
        let bestDistance = Math.abs(indices[0] - baseIndex);
        for (let i = 1; i < indices.length; i += 1) {
            const index = indices[i];
            const distance = Math.abs(index - baseIndex);
            if (distance < bestDistance) {
                bestIndex = index;
                bestDistance = distance;
            }
        }
        return bestIndex;
    }

    function updateHistoryTracking() {
        const map = loadJson(historyMapKey, {});
        const lastIndexRaw = GM_getValue(historyIndexKey, null);
        const lastIndex = Number.isFinite(Number(lastIndexRaw)) ? Number(lastIndexRaw) : null;
        const navigationType = getNavigationType();
        let index = null;

        if (navigationType === 'back_forward' || navigationType === 'reload') {
            index = findNearestIndexForUrl(map, window.location.href, lastIndex);
            if (index === null && lastIndex !== null) {
                index = lastIndex;
            }
        } else {
            index = (lastIndex || 0) + 1;
        }

        if (index === null) {
            index = 1;
        }

        map[index] = window.location.href;
        saveJson(historyMapKey, map);
        GM_setValue(historyIndexKey, index);
        return { index, map };
    }

    function rememberTranslateMapping(translateUrl, originalUrl) {
        const map = loadJson(translateMapKey, {});
        map[translateUrl] = originalUrl;
        saveJson(translateMapKey, map);
    }

    function getOriginalUrlForTranslate(translateUrl) {
        const map = loadJson(translateMapKey, {});
        return map[translateUrl] || buildOriginalUrl(translateUrl);
    }

    const historyState = updateHistoryTracking();

    function getAdjacentUrls() {
        if (!historyState || !historyState.index) {
            return { previousUrl: null, nextUrl: null };
        }
        return {
            previousUrl: historyState.map[historyState.index - 1] || null,
            nextUrl: historyState.map[historyState.index + 1] || null,
        };
    }

    function navigateToExpectedUrl(expectedUrl) {
        const { previousUrl, nextUrl } = getAdjacentUrls();
        if (previousUrl === expectedUrl) {
            window.history.back();
            return;
        }
        if (nextUrl === expectedUrl) {
            window.history.forward();
            return;
        }
        window.location.assign(expectedUrl);
    }

    function handleToggle() {
        if (isTranslatePage()) {
            const originalUrl = getOriginalUrlForTranslate(window.location.href);
            navigateToExpectedUrl(originalUrl);
            return;
        }

        const translatedUrl = buildTranslateUrl(window.location.href);
        rememberTranslateMapping(translatedUrl, window.location.href);
        navigateToExpectedUrl(translatedUrl);
    }

    function hideTranslateBannerFrame() {
        const bannerFrame = document.getElementById('gt-nvframe');
        if (!bannerFrame) {
            return false;
        }
        bannerFrame.style.setProperty('display', 'none', 'important');
        if (document.body) {
            document.body.style.setProperty('margin-top', '0', 'important');
        }
        return true;
    }

    function observeTranslateBannerFrame() {
        if (!document.documentElement) {
            return;
        }

        if (hideTranslateBannerFrame()) {
            return;
        }

        const observer = new MutationObserver(() => {
            if (hideTranslateBannerFrame()) {
                observer.disconnect();
            }
        });
        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
        });
    }

    function onKeyDown(event) {
        if (!event.altKey || !event.ctrlKey) {
            return;
        }

        const key = event.key ? event.key.toLowerCase() : '';
        if (key !== 's') {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        handleToggle();
    }

    window.addEventListener('keydown', onKeyDown, true);

    if (isTranslatePage()) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', observeTranslateBannerFrame, { once: true });
        } else {
            observeTranslateBannerFrame();
        }
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
