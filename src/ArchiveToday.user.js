// ==UserScript==
// @name         ArchiveToday Redirect
// @namespace    http://tampermonkey.net/
// @version      2026-12-31_1.2.18
// @description  Open listed articles in UnWall with Archive.today as the original fallback.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArchiveToday.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArchiveToday.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=archive.is
// @match        https://archive.is/*
// @match        https://archive.ph/*
// @match        https://nymag.com/*
// @match        https://www.404media.co/*
// @match        https://www.bloomberg.com/*
// @match        https://www.economist.com/*
// @match        https://www.ft.com/*
// @match        https://www.nature.com/*
// @match        https://www.newscientist.com/*
// @match        https://www.newyorker.com/*
// @match        https://www.nytimes.com/*
// @match        https://www.theatlantic.com/*
// @match        https://www.wired.com/*
// @match        https://www.wsj.com/*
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
})({"name":"ArchiveToday Redirect","version":"2026-12-31_1.2.18","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

// Keep the publisher matches and Archive.today URL format in sync with:
// - AllGoInternetArchive.user.js (manual action and link icons).
// - ChrisTorng/blog-bookmarks: tampermonkey/BlogBookmarks.user.js and src/redirect.js.
// - ChrisTorng/christorng.github.io: public/bookmarks/redirect-options.mjs on main and integration.
//   Update the integration branch's blog-bookmarks pin in apps/astro-staging/scripts/prepare-admin.sh.

(function() {
    'use strict';
    
    if (window.self !== window.top) return;
    // Generated from the public UnWall directory by scripts/update-unwall.py.
    const unwallDomains = new Set('404media.co bloomberg.com economist.com ft.com nature.com newscientist.com newyorker.com nymag.com nytimes.com theatlantic.com wired.com wsj.com'.split(' '));
    function useUnwall(u) {
        return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
            (unwallDomains.has(u.hostname) || unwallDomains.has(u.hostname.replace(/^www\./,''))) &&
            u.pathname !== '/' && !/^\/(?:login|signin|sign-in|account|auth|oauth|checkout|subscribe|settings|logout|password)(?:\/|$)/i.test(u.pathname) &&
            !/[?&](?:token|access_token|code|password|session|signature|key)=/i.test(u.search);
    }
    function redirectOnce() {
        const history = window.history;
        if (window.self !== window.top || history.state?.tmArticleRedirect === window.location.href ||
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
                : 'https://archive.is/submit/?url=' + encodeURIComponent(u.href);
            const source = window.location.href;
            const state = {...history.state, tmArticleRedirect:source};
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
    const hostname = window.location.hostname;
    if (hostname === 'archive.is' ||
        hostname === 'archive.ph') {
        // 當前網址為 Archive Today，執行相關操作
        window.addEventListener('load', () => {
            // 檢查並隱藏 DIVALREADY 元素
            const divAlready = document.getElementById('DIVALREADY');
            if (divAlready && divAlready.style.display !== 'none') {
                divAlready.style.display = 'none';
                console.log('DIVALREADY 已被隱藏。');
            }

            // 查找 SOLID 元素並自動捲動到該位置
            const solidDiv = document.getElementById('SOLID');
            if (solidDiv) {
                // 將 SOLID 元素的上端捲動到顯示內容的最上端，不使用平滑捲動
                solidDiv.scrollIntoView();
                console.log('已捲動到 SOLID 元素。');
            } else {
                console.log('未找到 ID 為 SOLID 的元素。');
            }
        });
        
        return; // 結束腳本執行，避免繼續執行下方的重定向邏輯
    }
    
    const u = new URL(window.location.href);
    u.hash = '';
    if (unwallDomains.has(u.hostname.replace(/^www\./,'')) && !useUnwall(u)) return;
    redirectOnce();
})();

})();
// END TM SCRIPT EXECUTION GATE
