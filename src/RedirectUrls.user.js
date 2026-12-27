// ==UserScript==
// @name         RedirectUrls
// @namespace    http://tampermonkey.net/
// @version      2026-12-28_1.6.7
// @description  Redirect X posts to Lightbrd, then use the shared menu arrow for TwStalker and the original post. Preserve browsing history and retry raw userscript installation once.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedirectUrls.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedirectUrls.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=lightbrd.com
// @match        https://x.com/*/status/*
// @match        https://twitter.com/*/status/*
// @match        https://lightbrd.com/*
// @match        https://www.lightbrd.com/*
// @match        https://twstalker.com/*
// @match        https://www.twstalker.com/*
// @match        https://old.reddit.com/*
// @match        https://www.reddit.com/login*
// @match        https://github.com/*
// @match        https://raw.githubusercontent.com/*.user.js*
// @match        https://arxiv.org/abs/*
// @match        https://arxiv.org/pdf/*
// @run-at       document-start
// @noframes
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        GM_registerMenuCommand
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
})({"name":"RedirectUrls","version":"2026-12-28_1.6.7","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    function retryRawUserscript(window, document) {
        const navigation = window.performance?.getEntriesByType?.('navigation')[0];
        // Only fresh navigations: never retry reloads, Back/Forward, or unknown navigation types.
        if (navigation?.type !== 'navigate') return;
        if (window.history.state?.redirectUrlsRawRetried === window.location.href) return;
    
        const retry = () => {
            if (!/^(?:text\/plain|(?:text|application)\/(?:x-)?javascript)$/i.test(document.contentType)) return;
            const source = (document.querySelector('body > pre') || document.body)?.textContent || '';
            const header = source.slice(0, 32768).match(/^\s*\/\/\s*==UserScript==[ \t]*\r?\n([\s\S]*?)^\/\/\s*==\/UserScript==/m);
            if (!header || header.index !== 0 || !/^\s*\/\/\s*@name[ \t]+\S/m.test(header[1])) return;
            // Mark this history entry before reloading. If storage is unavailable, fail closed.
            try {
                window.history.replaceState({ ...window.history.state, redirectUrlsRawRetried: window.location.href }, '', window.location.href);
            } catch {
                return;
            }
            window.location.reload();
        };
    
        // Allow Tampermonkey's native installation interception to finish first.
        const schedule = () => window.setTimeout(retry, 800);
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', schedule, { once: true });
        } else {
            schedule();
        }
    }

    if (window.location.hostname === 'raw.githubusercontent.com') {
        if (window.location.pathname.endsWith('.user.js')) retryRawUserscript(window, document);
        return;
    }

    if (window.self !== window.top) return;
    const currentUrl = window.location.href;
    const currentHostname = window.location.hostname;
    const readmeTabRegex = new RegExp('(\\?|&)tab=readme-ov-file(&)?', 'i');

    const xHosts = ['x.com', 'twitter.com'];
    const xViewers = ['lightbrd.com', 'twstalker.com'];
    const viewerHosts = [...xViewers, 'www.lightbrd.com', 'www.twstalker.com'];

    function getPost(urlString, hosts) {
        try {
            const url = new URL(urlString);
            const match = url.pathname.match(/^\/([^/]+)\/status\/(\d+)(?:\/|$)/);
            if (!hosts.includes(url.hostname) || !match) return null;
            return { id: match[2], path: `/${match[1]}/status/${match[2]}` };
        } catch {
            return null;
        }
    }

    function visitPage(targetUrl) {
        const navigate = () => window.location.assign(targetUrl);
        // Before load completes, Location.assign may replace the current history entry.
        if (document.readyState === 'complete') navigate();
        else window.addEventListener('load', () => window.setTimeout(navigate, 0), { once: true });
    }

    function markOriginalPage() {
        try {
            history.replaceState({ ...history.state, redirectUrlsXOriginal: currentUrl }, '', currentUrl);
        } catch (error) {
            console.warn('[RedirectUrls] Unable to mark original page', error);
        }
    }

    // Delegate so the shared menu can load later or recreate its buttons.
    function bindReaderArrow(navigate, label) {
        const selector = '#tm-shared-floating-menu [data-floating-tool="archive"]';
        function updateLabel(event) {
            const arrow = event.target.closest?.(selector);
            if (arrow) {
                arrow.title = label;
                arrow.setAttribute('aria-label', label);
            }
        }
        document.addEventListener('pointerover', updateLabel, true);
        document.addEventListener('focusin', updateLabel, true);
        document.addEventListener('click', event => {
            if (!event.isTrusted || !event.target.closest?.(selector)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            navigate();
        }, true);
    }

    function handleXSource() {
        const post = getPost(currentUrl, xHosts);
        if (!post) return false;
        GM_getTab((tab) => {
            const saved = tab.redirectUrlsX;
            const pending = saved?.returnOnce;
            if (pending) delete saved.returnOnce;
            const age = pending ? Date.now() - pending.createdAt : -1;
            const returning = pending?.url === currentUrl && age >= 0 && age < 30000;
            const navigation = window.performance?.getEntriesByType?.('navigation')[0];
            // Only the existing history entry is exempt; fresh visits to the same URL redirect again.
            if (history.state?.redirectUrlsXOriginal === currentUrl ||
                navigation?.type === 'back_forward' || returning) {
                markOriginalPage();
                if (pending) GM_saveTab(tab);
                bindReaderArrow(() => {
                    const active = getPost(window.location.href, xHosts);
                    if (active) visitPage(`https://${xViewers[0]}${active.path}`);
                }, xViewers[0]);
                console.log('[RedirectUrls] Skip redirect (X history entry)');
                return;
            }
            // Tab-scoped extension storage keeps the exact source across viewer origins.
            tab.redirectUrlsX = { originalUrl: currentUrl, postId: post.id };
            GM_saveTab(tab, () => {
                markOriginalPage();
                visitPage(`https://${xViewers[0]}${post.path}`);
            });
        });
        return true;
    }

    function handleXViewer() {
        if (!viewerHosts.includes(currentHostname)) return false;
        GM_getTab((tab) => {
            const post = getPost(currentUrl, viewerHosts);
            const savedUrl = history.state?.redirectUrlsXSource || tab.redirectUrlsX?.originalUrl;
            const originalPost = savedUrl && getPost(savedUrl, xHosts);
            const useSaved = originalPost && (!post || originalPost.id === post.id);
            const originalUrl = useSaved ? savedUrl :
                (post ? `https://x.com${post.path}` : null);
            const targetPost = post || (useSaved ? originalPost : null);
            if (!originalUrl || !targetPost) return;
            // Preserve source context with this viewer entry even after visiting other posts.
            history.replaceState({ ...history.state, redirectUrlsXSource: originalUrl }, '', currentUrl);

            const index = xViewers.indexOf(currentHostname.replace(/^www[.]/, ''));
            const nextHost = xViewers[index + 1];
            // Every arrow click adds a normal history entry, including the final return to X.
            const goOriginal = () => {
                const target = new URL(originalUrl);
                const state = { originalUrl, postId: targetPost.id,
                    returnOnce: { url: target.href, createdAt: Date.now() } };
                tab.redirectUrlsX = state;
                GM_saveTab(tab, () => visitPage(target.href));
            };
            const goNext = () => {
                if (nextHost) {
                    visitPage(`https://${nextHost}${targetPost.path}`);
                } else {
                    goOriginal();
                }
            };
            const nextLabel = nextHost ? 'Next viewer' : 'Return to original';
            GM_registerMenuCommand(nextLabel, goNext);
            if (nextHost) GM_registerMenuCommand('Return to original', goOriginal);

            bindReaderArrow(goNext, nextHost || new URL(originalUrl).hostname);
        });
        return true;
    }

    if (handleXViewer()) return;

    if (handleXSource()) return;

    function normalizeUrlString(urlString) {
        const url = new URL(urlString);
        const params = new URLSearchParams(url.search);
        url.search = params.toString() ? `?${params.toString()}` : '';
        return url.toString();
    }

    function stripReadmeTab(urlString) {
        if (!readmeTabRegex.test(urlString)) {
            return null;
        }

        const replaced = urlString.replace(readmeTabRegex, (match, leading, trailing) => {
            if (leading === '?' && trailing) {
                return '?';
            }
            if (leading === '?') {
                return '';
            }
            if (leading === '&' && trailing) {
                return '&';
            }
            return '';
        });

        const normalized = normalizeUrlString(replaced);
        return normalized === urlString ? null : normalized;
    }

    function getArxivHtmlTarget(urlString) {
        const url = new URL(urlString);
        if (url.hostname !== 'arxiv.org') {
            return null;
        }

        const absPrefix = '/abs/';
        const pdfPrefix = '/pdf/';
        let identifier = null;

        if (url.pathname.startsWith(absPrefix)) {
            identifier = url.pathname.slice(absPrefix.length);
        } else if (url.pathname.startsWith(pdfPrefix)) {
            identifier = url.pathname.slice(pdfPrefix.length);
            if (identifier.endsWith('.pdf')) {
                identifier = identifier.slice(0, -4);
            }
        }

        if (!identifier) {
            return null;
        }

        return `https://arxiv.org/html/${identifier}`;
    }

    function getOldRedditLoginTarget(urlString) {
        const loginUrl = new URL(urlString);
        if (loginUrl.hostname !== 'www.reddit.com' ||
            !/^\/login\/?$/.test(loginUrl.pathname) ||
            loginUrl.searchParams.get('reason') !== 'lor2') {
            return null;
        }

        const destination = loginUrl.searchParams.get('dest');
        if (!destination) {
            return null;
        }

        try {
            const target = new URL(destination);
            // Only recover Reddit's old-site login redirect, never general login flows.
            if (!['http:', 'https:'].includes(target.protocol) ||
                target.hostname !== 'old.reddit.com' ||
                target.username || target.password || target.port) {
                return null;
            }
            target.protocol = 'https:';
            target.hostname = 'www.reddit.com';
            return target.href;
        } catch {
            return null;
        }
    }

    function getMatch(rule, urlString) {
        if (rule.match instanceof RegExp) {
            return urlString.match(rule.match);
        }
        if (typeof rule.match === 'function') {
            return rule.match(urlString);
        }
        return null;
    }

    const redirectRules = [
        {
            name: 'reddit old-site login recovery',
            match: getOldRedditLoginTarget,
            buildTarget: (target) => target,
        },
        {
            name: 'old.reddit.com',
            match: /^https?:\/\/old\.reddit\.com(?:\/|[?#]|$)/,
            buildTarget: (_match, url) => {
                const target = new URL(url);
                target.hostname = 'www.reddit.com';
                return target.toString();
            },
        },
        {
            name: 'github readme tab',
            match: () => currentHostname === 'github.com' ? stripReadmeTab(currentUrl) : null,
            buildTarget: (match) => match,
        },
        {
            name: 'arxiv abs/pdf',
            match: getArxivHtmlTarget,
            buildTarget: (match) => match,
        }
    ];

    for (const rule of redirectRules) {
        const match = getMatch(rule, currentUrl);
        if (!match) {
            continue;
        }

        if (history.state?.redirectUrlsSource === currentUrl ||
            window.performance?.getEntriesByType?.('navigation')[0]?.type === 'back_forward') {
            console.log('[RedirectUrls] Skip redirect (existing entry)');
            return;
        }
        const targetUrl = rule.buildTarget(match, currentUrl);
        if (!targetUrl || targetUrl === currentUrl) return;
        try {
            history.replaceState({...history.state, redirectUrlsSource:currentUrl}, '', currentUrl);
        } catch {}
        visitPage(targetUrl);
        return;
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
