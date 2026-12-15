// ==UserScript==
// @name         Fix Floating Elements
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.0.5
// @description  Turn floating toolbars and sticky overlays into scrollable elements on supported pages.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FixFloating.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FixFloating.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=antikythera.org
// @match        https://whatisintelligence.antikythera.org/*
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
})({"name":"Fix Floating Elements","version":"2026-12-16_1.0.5","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    if (window.self !== window.top) {
        return;
    }

    const domainRules = [
        {
            test: hostname => hostname === 'whatisintelligence.antikythera.org',
            ignoreSelectors: ['html', 'body', 'head', 'script', 'style', 'link', 'meta'],
            treatAbsoluteAsFloating: true
        }
    ];

    const fallbackRule = {
        test: () => false,
        ignoreSelectors: []
    };

    const currentRule = domainRules.find(rule => {
        try {
            return rule.test(window.location.hostname);
        } catch (error) {
            console.warn('[FixFloating] Failed to evaluate rule.test()', error);
            return false;
        }
    }) || fallbackRule;

    if (!currentRule.test(window.location.hostname)) {
        return;
    }

    const IGNORE_MATCHERS = currentRule.ignoreSelectors || [];
    const treatAbsoluteAsFloating = currentRule.treatAbsoluteAsFloating === true;
    const PROCESSED_FLAG = 'data-fix-floating-processed';
    const observedTargets = new WeakSet();
    let observer = null;

    const STYLE_OVERRIDES = [
        ['position', 'static'],
        ['top', 'auto'],
        ['bottom', 'auto'],
        ['left', 'auto'],
        ['right', 'auto'],
        ['inset', 'auto'],
        ['z-index', 'auto'],
        ['transform', 'none']
    ];

    function isHTMLElement(node) {
        return node instanceof HTMLElement;
    }

    function shouldIgnore(element) {
        return IGNORE_MATCHERS.some(selector => {
            try {
                return element.matches(selector);
            } catch (error) {
                console.warn('[FixFloating] Invalid selector in ignore list:', selector, error);
                return false;
            }
        });
    }

    function neutralizeFloating(element) {
        if (!isHTMLElement(element)) {
            return;
        }

        if (shouldIgnore(element)) {
            return;
        }

        const computedPosition = window.getComputedStyle(element).position;
        const isFloatingPosition = computedPosition === 'fixed' || computedPosition === 'sticky';
        const isAbsoluteFloating = treatAbsoluteAsFloating && computedPosition === 'absolute';

        if (!isFloatingPosition && !isAbsoluteFloating) {
            return;
        }

        element.setAttribute(PROCESSED_FLAG, 'true');

        STYLE_OVERRIDES.forEach(([property, value]) => {
            element.style.setProperty(property, value, 'important');
        });
    }

    function observeTarget(target) {
        if (!observer || !target || observedTargets.has(target)) {
            return;
        }

        observer.observe(target, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class']
        });

        observedTargets.add(target);
    }

    function processRoot(root) {
        if (!root) {
            return;
        }

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);

        if (isHTMLElement(root)) {
            neutralizeFloating(root);
        }

        if (root instanceof ShadowRoot) {
            observeTarget(root);
        }

        let node = walker.nextNode();
        while (node) {
            const element = node;

            neutralizeFloating(element);

            if (element.shadowRoot) {
                processRoot(element.shadowRoot);
            }

            node = walker.nextNode();
        }
    }

    function handleMutations(mutationList) {
        mutationList.forEach(mutation => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach(processRoot);
            }

            if (mutation.type === 'attributes' && isHTMLElement(mutation.target)) {
                neutralizeFloating(mutation.target);

                if (mutation.target.shadowRoot) {
                    processRoot(mutation.target.shadowRoot);
                }
            }
        });
    }

    function init() {
        observer = new MutationObserver(handleMutations);

        const rootNode = document.documentElement || document.body;

        observeTarget(rootNode);
        processRoot(rootNode);

        observeTarget(document.documentElement);

        window.addEventListener('resize', () => {
            document.querySelectorAll(`[${PROCESSED_FLAG}]`).forEach(neutralizeFloating);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
