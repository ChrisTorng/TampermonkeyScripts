// ==UserScript==
// @name         Hacker News Comments
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.5.7
// @description  Add an article button for Hacker News comments, including pages reached through redirects.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HackerNewsComments.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HackerNewsComments.user.js
// @icon         https://news.ycombinator.com/favicon.ico
// @match        http://*/*
// @match        https://*/*
// @run-at       document-start
// @connect      hn.algolia.com
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        GM_xmlhttpRequest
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
})({"name":"Hacker News Comments","version":"2026-12-16_1.5.7","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    const BUTTON_ID = 'tm-hacker-news-comments';
    const SEARCH_API = 'https://hn.algolia.com/api/v1/search';
    const HISTORY_LIMIT = 20;
    const REDIRECT_WINDOW_MS = 15000;
    const SEARCH_ENGINE_HOST_PATTERNS = [
        /(^|\.)google\.[a-z.]+$/,
        /(^|\.)bing\.(com|cn)$/,
        /(^|\.)search\.yahoo\.[a-z.]+$/,
        /(^|\.)duckduckgo\.com$/,
        /(^|\.)search\.brave\.com$/,
        /(^|\.)baidu\.com$/,
        /(^|\.)yandex\.[a-z.]+$/,
        /(^|\.)ecosia\.org$/,
        /(^|\.)kagi\.com$/,
        /(^|\.)startpage\.com$/,
        /(^|\.)qwant\.com$/,
        /(^|\.)search\.naver\.com$/,
        /(^|\.)sogou\.com$/
    ];

    function normalizeUrl(value) {
        try {
            const url = new URL(value);
            url.hash = '';
            url.pathname = url.pathname.replace(/\/$/, '') || '/';
            return url.href;
        } catch {
            return '';
        }
    }

    function isSearchEngineUrl(value) {
        try {
            const hostname = new URL(value).hostname.toLowerCase();
            return SEARCH_ENGINE_HOST_PATTERNS.some((pattern) => pattern.test(hostname));
        } catch {
            return false;
        }
    }

    function getTabState() {
        return new Promise((resolve) => {
            if (typeof GM_getTab !== 'function') {
                resolve({});
                return;
            }
            GM_getTab((tab) => resolve(tab || {}));
        });
    }

    async function captureNavigation() {
        const currentUrl = window.location.href;
        const referrer = document.referrer;
        const tab = await getTabState();
        const previousHistory = Array.isArray(tab.hackerNewsCommentsHistory)
            ? tab.hackerNewsCommentsHistory
            : [];
        const previousUrl = previousHistory.at(-1);
        const followsPreviousPage = normalizeUrl(referrer) === normalizeUrl(previousUrl);
        const followsRecentNavigation = Date.now() - (tab.hackerNewsCommentsRecordedAt || 0) < REDIRECT_WINDOW_MS;
        const history = followsPreviousPage || followsRecentNavigation
            ? previousHistory.slice()
            : [];

        if (referrer && normalizeUrl(referrer) !== normalizeUrl(history.at(-1))) {
            history.push(referrer);
        }
        if (normalizeUrl(currentUrl) !== normalizeUrl(history.at(-1))) {
            history.push(currentUrl);
        }

        tab.hackerNewsCommentsHistory = history.slice(-HISTORY_LIMIT);
        tab.hackerNewsCommentsRecordedAt = Date.now();
        if (typeof GM_saveTab === 'function') {
            GM_saveTab(tab);
        }
        return tab.hackerNewsCommentsHistory;
    }

    function getPageUrls(history) {
        const canonical = document.querySelector('link[rel="canonical"]')?.href;
        const previousUrls = history.slice(0, -1).reverse();
        return [...new Set(
            [canonical, window.location.href, document.referrer, ...previousUrls]
                .filter((url) => url && !isSearchEngineUrl(url))
        )];
    }

    function requestJson(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: 10000,
                onload(response) {
                    if (response.status < 200 || response.status >= 300) {
                        reject(new Error(`Hacker News search returned HTTP ${response.status}.`));
                        return;
                    }
                    try {
                        resolve(JSON.parse(response.responseText));
                    } catch (error) {
                        reject(error);
                    }
                },
                onerror: () => reject(new Error('Hacker News search request failed.')),
                ontimeout: () => reject(new Error('Hacker News search request timed out.'))
            });
        });
    }

    async function findStory(pageUrls) {
        for (const pageUrl of pageUrls) {
            const parameters = new URLSearchParams({
                tags: 'story',
                restrictSearchableAttributes: 'url',
                query: pageUrl
            });
            const { hits = [] } = await requestJson(`${SEARCH_API}?${parameters}`);
            const normalizedPageUrl = normalizeUrl(pageUrl);
            const exactMatches = hits.filter((hit) => normalizeUrl(hit.url) === normalizedPageUrl);
            if (exactMatches.length > 0) {
                return exactMatches.sort((a, b) => (b.num_comments || 0) - (a.num_comments || 0))[0];
            }
        }

        return null;
    }

    function createCommentsButton(story) {
        const wrapper = document.createElement('div');
        wrapper.id = BUTTON_ID;

        const link = document.createElement('a');
        link.href = `https://news.ycombinator.com/item?id=${encodeURIComponent(story.objectID)}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const commentCount = story.num_comments || 0;
        const score = Number.isFinite(story.points) ? story.points : null;
        link.textContent = `Y${score === null ? '' : ` ${score}`} · 💬 ${commentCount}`;
        link.title = [
            story.title || 'Hacker News discussion',
            `${commentCount} comments`,
            score === null ? null : `${score} points`,
            story.author ? `submitted by ${story.author}` : null
        ].filter(Boolean).join(' · ');
        link.setAttribute('aria-label', `Open Hacker News discussion with ${commentCount} comments${score === null ? '' : ` and ${score} points`}`);
        link.style.cssText = [
            'display: inline-block',
            'box-sizing: border-box',
            'padding: 0.3rem 0.5rem',
            'border: 0',
            'border-radius: 999px',
            'background: #ff6600',
            'color: #ffffff',
            'font: 600 12px/1.2 system-ui, sans-serif',
            'text-decoration: none'
        ].join(';');
        wrapper.appendChild(link);
        return wrapper;
    }

    function placeCommentsButton(wrapper) {
        const article = document.querySelector('article');
        const footer = document.querySelector('footer');
        if (article) {
            wrapper.style.cssText = 'display: flex; justify-content: flex-end; clear: both; margin: 1rem 0;';
            article.appendChild(wrapper);
        } else if (footer?.parentNode) {
            wrapper.style.cssText = 'display: flex; justify-content: flex-end; clear: both; margin: 1rem 0;';
            footer.parentNode.insertBefore(wrapper, footer);
        } else {
            wrapper.style.cssText = 'display: flex; position: fixed; right: 1rem; bottom: 1rem; z-index: 2147483647;';
            document.body.appendChild(wrapper);
        }
    }

    function keepCommentsButtonMounted(story) {
        const wrapper = createCommentsButton(story);
        placeCommentsButton(wrapper);

        const observer = new MutationObserver(() => {
            if (!document.getElementById(BUTTON_ID)) {
                placeCommentsButton(wrapper);
                return;
            }
            const article = document.querySelector('article');
            if (article && wrapper.parentNode !== article) {
                placeCommentsButton(wrapper);
            }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    async function initialize(historyPromise) {
        try {
            const history = await historyPromise;
            const story = await findStory(getPageUrls(history));
            if (story) {
                keepCommentsButtonMounted(story);
            }
        } catch (error) {
            console.debug('Hacker News comment lookup failed.', error);
        }
    }

    const historyPromise = captureNavigation();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => initialize(historyPromise), { once: true });
    } else {
        initialize(historyPromise);
    }
})();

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

})();
// END TM SCRIPT EXECUTION GATE
