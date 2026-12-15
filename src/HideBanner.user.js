// ==UserScript==
// @name         Hide Banner script
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.5.8
// @description  Hide/click/scroll to specified elements on multiple websites
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HideBanner.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HideBanner.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        https://pansci.asia/*
// @match        https://www.infoq.cn/*
// @match        https://www.inside.com.tw/*
// @match        https://www.latimes.com/*
// @match        https://whatisintelligence.antikythera.org/*
// @match        https://tam.gov.taipei/News_Content.aspx*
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
})({"name":"Hide Banner script","version":"2026-12-16_1.5.8","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    // Define domain-selector mapping
    const domainSelectors = {
        'pansci.asia': {
            hide: [
                '#main_navbar',
                '#s-progress-wrap'
            ],
            click: [],
            scrollTo: 'h1'
        },
        'www.infoq.cn': {
            hide: [
                'div.audioPlayer.AudioPlayer_main_HiF3z',
                'div.header',
                'div.sub-nav-wrap',
                '.geo-banner.fixed'
            ],
            click: [],
            scrollTo: '.article-title'
        },
        'www.inside.com.tw': {
            hide: [],
            click: [],
            scrollTo: 'picture'
        },
        'www.latimes.com': {
            hide: [
                'nav',
                '.modality-content'
            ],
            click: [
                // Trigger 403 error
                // 'shadow:modality-custom-element .met-button'
                'shadow:modality-custom-element .met-flyout-close'
            ],
            scrollTo: '.head-line'
        },
        'whatisintelligence.antikythera.org': {
            hide: [
                'shadow:antikythera-menu article',
                '#chapter-header',
                '.toc-btn'
            ],
            click: [],
            scrollTo: null
        },
        'tam.gov.taipei': {
            path: '/News_Content.aspx',
            hide: [
                '.group.base-mobile',
                '.simple-text.major-logo',
                '#CCMS_Content .area-customize.ai-wrapper'
            ],
            click: [],
            scrollTo: [
                '#CCMS_Content .area-essay.page-caption-p strong[id]',
                '#CCMS_Content .simple-text.title h3'
            ]
        }
    };

    function getCurrentConfig() {
        const config = domainSelectors[window.location.hostname];
        if (!config) return { hide: [], click: [], scrollTo: null };
        if (config.path && window.location.pathname !== config.path) {
            return { hide: [], click: [], scrollTo: null };
        }
        return config;
    }

    // Get selectors for current domain and supported path
    const currentConfig = getCurrentConfig();

    // Track clicked elements to avoid repeated clicks
    const clickedElements = new WeakSet();

    // Support selectors inside a single shadow host via the syntax "shadow:<host-selector> <descendant>"
    function queryAll(selector) {
        const shadowMatch = selector.match(/^shadow:([^ ]+)\s+(.+)$/);
        if (shadowMatch) {
            const host = document.querySelector(shadowMatch[1]);
            if (!host || !host.shadowRoot) return [];
            return host.shadowRoot.querySelectorAll(shadowMatch[2]);
        }

        return document.querySelectorAll(selector);
    }

    function hideElements() {
        if (currentConfig.hide.length === 0) return;

        currentConfig.hide.forEach(selector => {
            const elements = queryAll(selector);
            elements.forEach(element => {
                element.style.display = 'none';
            });
        });
    }

    function clickElements() {
        if (currentConfig.click.length === 0) return;

        currentConfig.click.forEach(selector => {
            const elements = queryAll(selector);
            elements.forEach(element => {
                if (!clickedElements.has(element)) {
                    console.log('Clicking element:', element);
                    element.click();
                    clickedElements.add(element);
                }
            });
        });
    }

    function scrollToElement() {
        if (!currentConfig.scrollTo) return;

        const selectors = Array.isArray(currentConfig.scrollTo) ? currentConfig.scrollTo : [currentConfig.scrollTo];
        const element = selectors.flatMap(selector => Array.from(queryAll(selector)))[0];
        if (!element) return;

        const elementRect = element.getBoundingClientRect();

        // Only scroll when the target element is below the current viewport
        if (elementRect.top > 0) {
            console.log('Scrolling to element:', element);
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    // INSIDE can render its read-more control after the article has loaded.
    // Match the actual visible control, not the article container.
    const isInsideArticle = location.hostname === 'www.inside.com.tw' &&
        location.pathname.startsWith('/article/');
    const insideClicked = new WeakSet();
    let insideTimer = null;
    let insideFinished = false;

    function isInsideReadMore(element) {
        const text = (element.value || element.textContent || '').replace(/\s+/g, '');
        return text === '繼續閱讀' || text === '继续阅读';
    }

    function isVisible(element) {
        if (!element.getClientRects().length) return false;
        const style = getComputedStyle(element);
        return style.visibility === 'visible' && style.display !== 'none';
    }

    function findInsideReadMore() {
        const controls = 'button, a, [role="button"], input[type="button"], input[type="submit"], [onclick], [tabindex]';
        const candidates = Array.from(document.querySelectorAll(controls));
        // Some site templates use a styled div/span with a delegated click handler.
        for (const leaf of document.querySelectorAll('div, span')) {
            if (leaf.childElementCount !== 0 || !isInsideReadMore(leaf)) continue;
            const control = leaf.closest(controls);
            if (control) {
                candidates.push(control);
            } else {
                let node = leaf;
                for (let i = 0; node && i < 4; i++, node = node.parentElement) {
                    if (!isInsideReadMore(node)) break;
                    if (getComputedStyle(node).cursor === 'pointer' ||
                        /(?:^|[\s_-])(?:btn|button|readmore|read-more|continue)(?:$|[\s_-])/i.test(node.getAttribute('class') || '')) {
                        candidates.push(node);
                        break;
                    }
                }
            }
        }
        return candidates.find(element => {
            if (!isInsideReadMore(element) || !isVisible(element) ||
                element.matches(':disabled, [aria-disabled="true"]') ||
                insideClicked.has(element)) return false;
            const link = element.closest('a[href]');
            if (link) {
                const href = link.getAttribute('href').trim();
                if (href && !href.startsWith('#') && !/^javascript:\s*(?:void\s*\(\s*0\s*\)|;?)\s*;?$/i.test(href)) return false;
            }
            return !element.closest('nav, header, footer, [role="dialog"]');
        });
    }

    function scheduleInsideReadMore() {
        if (!isInsideArticle || insideFinished || insideTimer !== null) return;
        insideTimer = setTimeout(() => {
            insideTimer = null;
            if (document.readyState !== 'complete') return;
            const control = findInsideReadMore();
            if (!control) return;
            insideClicked.add(control);
            insideFinished = true;
            control.click();
        }, 300);
    }

    function processPage() {
        hideElements();
        clickElements();
        scheduleInsideReadMore();
        scrollToElement();
    }

    // Run on page load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', processPage);
    } else {
        processPage();
    }

    // Watch for dynamic content changes
    const observer = new MutationObserver(processPage);
    observer.observe(document.body, { childList: true, subtree: true });

    if (isInsideArticle) {
        window.addEventListener('load', scheduleInsideReadMore, { once: true });
        // Also catch attribute-only changes or late event-handler initialization.
        const poll = setInterval(() => {
            if (insideFinished) clearInterval(poll);
            else scheduleInsideReadMore();
        }, 500);
        setTimeout(() => clearInterval(poll), 20000);
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
