// ==UserScript==
// @name         ArchiveToday Redirect
// @namespace    http://tampermonkey.net/
// @version      2026-12-28_1.2.14
// @description  Redirect NYMag and other selected paywall pages to Archive Today, hide prompts, and jump into the content.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArchiveToday.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArchiveToday.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=archive.is
// @match        https://unwall.app/*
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
})({"name":"ArchiveToday Redirect","version":"2026-12-28_1.2.14","namespace":"http://tampermonkey.net/","bundledIn":null});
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
    function useUnwall(u) {
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  if (u.hostname === 'www.404media.co') return /^\/[a-z0-9]+(?:-[a-z0-9]+){4,}\/?$/i.test(u.pathname);
  const prefix = {
    'nymag.com': '/intelligencer/article/',
    'www.economist.com': '/interactive/',
    'www.ft.com': '/content/',
    'www.theatlantic.com': '/magazine/archive/',
    'www.wsj.com': '/world/',
    'www.wired.com': '/story/',
    'www.newscientist.com': '/interactives/'
  }[u.hostname];
  return typeof prefix === 'string' && u.pathname.startsWith(prefix) && u.pathname.length > prefix.length;
}
    const hostname = window.location.hostname;
    if (hostname === 'unwall.app') {
        const mount = () => {
            if (!document.body || document.getElementById('tm-unwall-next')) return;
            const link = document.createElement('a');
            link.id = 'tm-unwall-next';
            link.textContent = '→ Archive.today';
            link.style.cssText = 'position:fixed;right:8px;bottom:18%;z-index:2147483647;background:#163b55;color:white;padding:8px;border-radius:8px;font:14px sans-serif;text-decoration:none';
            const refresh = () => {
                const raw = location.pathname.slice(1) + location.search;
                if (!/^[a-z0-9.-]+\//i.test(raw)) return false;
                const u = new URL('https://' + raw);
                if (!useUnwall(u)) return false;
                link.href = 'https://archive.is/submit/?url=' + encodeURIComponent(u.href);
                return true;
            };
            if (!refresh()) return;
            link.onclick = () => refresh();
            document.body.append(link);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
        else mount();
        return;
    }
    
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
    
    // No article-specific fixed snapshots. Keep the original submit behavior.
    const sourceUrl = new URL(window.location.href);
    sourceUrl.hash = '';
    if (useUnwall(sourceUrl)) {
        window.location.replace('https://unwall.app/' + sourceUrl.href.slice(8));
        return;
    }
    const archiveUrl = `https://archive.is/submit/?url=${encodeURIComponent(sourceUrl.href)}`;
    
    console.log(`重定向至 archive.is: ${archiveUrl}`);
    
    // 重定向到 Archive Today 頁面
    window.location.replace(archiveUrl);
})();

})();
// END TM SCRIPT EXECUTION GATE
