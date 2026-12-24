// ==UserScript==
// @name         Force Mobile View
// @namespace    http://tampermonkey.net/
// @version      2026-12-25_2.1.39
// @description  Improve tiny mobile text and prose-only pages, auto-enlarge Hacker News discussions (not listings), and retain manual / URL-based ↔ controls.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceMobileView.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceMobileView.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        https://news.ycombinator.com/item?*
// @match        https://archive.is/*
// @match        https://paulbourke.net/*
// @match        https://www.paulbourke.net/*
// @match        *://*/*
// @exclude      *://*.christorng.idv.tw/*
// @exclude      *://hackernews.betacat.io/*
// @exclude      *://*.hackernews.betacat.io/*
// @exclude      *://theneurondaily.com/*
// @exclude      *://*.theneurondaily.com/*
// @exclude      *://tam.gov.taipei/*
// @exclude      *://*.tam.gov.taipei/*
// @exclude      *://wiwi.*/*
// @exclude      *://*.wiwi.*/*
// @exclude      *://*.kagi.com/*
// @exclude      *://kagi.com/*
// @exclude      *://chatgpt.com/*
// @exclude      *://*.chatgpt.com/*
// @exclude      *://github.com/*
// @exclude      *://*.github.com/*
// @exclude      *://discord.com/*
// @exclude      *://*.discord.com/*
// @exclude      *://ebird.org/*
// @exclude      *://*.ebird.org/*
// @exclude      *://newsminimalist.com/*
// @exclude      *://*.newsminimalist.com/*
// @exclude      *://huggingface.co/*
// @exclude      *://*.huggingface.co/*
// @exclude      *://youtube.com/*
// @exclude      *://*.youtube.com/*
// @exclude      *://x.com/*
// @exclude      *://*.x.com/*
// @exclude      *://nitter.net/*
// @exclude      *://*.nitter.net/*
// @exclude      *://bing.com/*
// @exclude      *://*.bing.com/*
// @exclude      *://wikipedia.org/*
// @exclude      *://*.wikipedia.org/*
// @exclude      *://reddit.com/*
// @exclude      *://*.reddit.com/*
// @exclude      *://arxiv.org/*
// @exclude      *://*.arxiv.org/*
// @exclude      *://cht.com.tw/*
// @exclude      *://*.cht.com.tw/*
// @exclude      *://openai.com/*
// @exclude      *://*.openai.com/*
// @exclude      *://anthropic.com/*
// @exclude      *://*.anthropic.com/*
// @exclude      *://claude.ai/*
// @exclude      *://*.claude.ai/*
// @exclude      *://google.com/*
// @exclude      *://*.google.com/*
// @exclude      *://facebook.com/*
// @exclude      *://*.facebook.com/*
// @exclude      *://*.cwa.gov.tw/*
// @exclude      *://cwa.gov.tw/*
// @exclude      *://chrisrtxubuntu:*/*
// @exclude      *://microsoft.com/*
// @exclude      *://*.microsoft.com/*
// @exclude      *://instagram.com/*
// @exclude      *://*.instagram.com/*
// @grant        GM_info
// @grant        GM_openInTab
// @run-at       document-start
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
})({"name":"Force Mobile View","version":"2026-12-25_2.1.39","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // Keep both GitHub Pages hosts and Vercel excluded from layout changes.
    // Only the exact official Pages updater may open userscript tabs.
    const isPagesHost = location.hostname === 'christorng.idv.tw'
        || location.hostname === 'christorng.github.io';
    if (isPagesHost || location.hostname === 'vercel.app' || location.hostname.endsWith('.vercel.app')) {
        const isUpdater = isPagesHost && location.protocol === 'https:'
            && location.pathname === '/TampermonkeyScripts/tests/SharedFloatingMenuUpdates/index.html';
        if (isUpdater && typeof GM_openInTab === 'function') {
            const files = new Set([
                'TranslatePreformattedText.user.js',
                'AllGoInternetArchive.user.js',
                'InternetArchive.user.js',
                'ForceMobileView.user.js',
                'ForceDarkMode.user.js'
            ]);
            document.addEventListener('click', (event) => {
                if (!event.target || !event.target.closest
                    || !event.target.closest('#open-all')) return;
                const links = Array.from(document.querySelectorAll('#links a[href]'));
                const urls = links.map((link) => {
                    try { return new URL(link.href); }
                    catch (_) { return null; }
                });
                const names = urls.map((url) => url && url.pathname.split('/').pop());
                // No arbitrary open-URL bridge: exact repository, ref, and five files.
                const valid = urls.length === files.size
                    && names.every((name) => files.has(name))
                    && new Set(names).size === files.size
                    && urls.every((url) => url && url.origin === 'https://github.com'
                        && url.pathname.startsWith('/ChrisTorng/TampermonkeyScripts/raw/refs/heads/')
                        && url.pathname.endsWith('/src/' + url.pathname.split('/').pop())
                        && !url.search && !url.hash);
                if (!valid) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                for (const url of urls) GM_openInTab(url.href, { active: false, insert: true });
                const status = document.getElementById('status');
                if (status) status.textContent =
                    'Requested five Tampermonkey update tabs. Confirm Update separately in each tab.';
            }, true);
        }
        return;
    }

    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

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
    // END SHARED FLOATING MENU

    if (window !== window.top || floatingMenuDisabled()) return;

    const STYLE_ID = 'tm-force-width-style';
    const DEFAULT_MIN_FONT_SIZE_PX = 12;
    const MAX_MIN_FONT_SIZE_PX = 40;
    const PORTRAIT_MAX_CHARS = 20;
    const LANDSCAPE_MAX_CHARS = 40;
    const MIN_LINE_HEIGHT_RATIO = 1.4;
    const MIN_FONT_FLAG_ATTR = 'data-tm-force-width-min-font';
    const MIN_FONT_VALUE_ATTR = 'data-tm-force-width-font-value';
    const MIN_FONT_PRIORITY_ATTR = 'data-tm-force-width-font-priority';
    const MIN_LINE_HEIGHT_VALUE_ATTR = 'data-tm-force-width-line-height-value';
    const MIN_LINE_HEIGHT_PRIORITY_ATTR = 'data-tm-force-width-line-height-priority';
    const MIN_LINE_HEIGHT_ONLY_FLAG_ATTR = 'data-tm-force-width-min-line-height-only';
    const MIN_LINE_HEIGHT_ONLY_VALUE_ATTR = 'data-tm-force-width-min-line-height-only-value';
    const MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR = 'data-tm-force-width-min-line-height-only-priority';
    const SPACING_FLAG_ATTR = 'data-tm-force-width-spacing-trimmed';
    const SPACING_MARGIN_LEFT_ATTR = 'data-tm-force-width-margin-left';
    const SPACING_MARGIN_LEFT_PRIORITY_ATTR = 'data-tm-force-width-margin-left-priority';
    const SPACING_MARGIN_RIGHT_ATTR = 'data-tm-force-width-margin-right';
    const SPACING_MARGIN_RIGHT_PRIORITY_ATTR = 'data-tm-force-width-margin-right-priority';
    const SPACING_PADDING_LEFT_ATTR = 'data-tm-force-width-padding-left';
    const SPACING_PADDING_LEFT_PRIORITY_ATTR = 'data-tm-force-width-padding-left-priority';
    const SPACING_PADDING_RIGHT_ATTR = 'data-tm-force-width-padding-right';
    const SPACING_PADDING_RIGHT_PRIORITY_ATTR = 'data-tm-force-width-padding-right-priority';
    const SPACING_TARGET_SELECTOR = 'main, article, section, div, aside, header, footer, nav, ul, ol, li, p, blockquote, pre, figure, table';
    const MAX_SIDE_SPACING_PX = 2;
    let isEnabled = false;
    let styleObserver;
    let isObserving = false;
    let currentMinFontSizePx = null;
    let resizeTimer;
    let autoMode = false;
    let autoRestoreError = false;
    let autoTimer = null;
    const AUTO_STYLE_ID = 'tm-force-mobile-auto-style';
    const AUTO_STORAGE = 'tm-force-mobile-auto-v2:' + location.hostname.toLowerCase();
    const AUTO_FAILURE = 'tm-force-mobile-failed:' + location.pathname + location.search;

    const AUTO_FAILURE_V2 = 'tm-force-mobile-failed-v2:' + location.pathname + location.search;
    const isScottBlog = /^(?:www\.)?scottaaronson\.blog$/i.test(location.hostname);
    const isDataExplorer = location.hostname.toLowerCase() === 'data.stackexchange.com';
    // Archive snapshots contain an independent toolbar and captured-site document.
    // Auto-enlarge only their #CONTENT, keeping the archive toolbar unchanged.
    const isArchiveSnapshot = /^archive\.(?:is|ph|today|md|li)$/i.test(location.hostname);
    // Raw .txt documents commonly arrive without a viewport and shrink every
    // 38px floating control to roughly 14 visible pixels on Android.
    const isPlainTextUrl = /\.txt$/i.test(location.pathname);
    const SIMPLE_PRE_STORAGE = 'tm-force-mobile-simple-pre:' + location.pathname + location.search;
    function simplePreReloadRequested() {
        try { return sessionStorage.getItem(SIMPLE_PRE_STORAGE) === 'yes'; }
        catch (_) { return false; }
    }
    let earlyReflow = false;

    // Hacker News listing/profile pages should keep their own compact layout.
    // The explicit auto-enable rule is reserved for numeric story comment IDs.
    function isHackerNewsNonDiscussion() {
        return location.hostname.toLowerCase() === 'news.ycombinator.com'
            && (location.pathname !== '/item'
                || !/^\d+$/.test(new URLSearchParams(location.search).get('id') || ''));
    }

    // HN discussions use a stable table layout, including comments inserted
    // during parsing and native translation. CSS can size them without a
    // per-element computed-style read/write loop.
    const isHackerNewsDiscussion = location.hostname.toLowerCase() === 'news.ycombinator.com'
        && !isHackerNewsNonDiscussion();

    function isAndroidBrowser() {
        return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
    }

    function canStartEarlyReflow() {
        if (!isAndroidBrowser()) return false;
        try {
            if (localStorage.getItem(AUTO_STORAGE) === 'off'
                || sessionStorage.getItem(AUTO_FAILURE_V2) === 'failed') return false;
            return isScottBlog || isDataExplorer || isPlainTextUrl || simplePreReloadRequested();
        } catch (_) {
            return isScottBlog || isDataExplorer || isPlainTextUrl;
        }
    }

    function installEarlyReflow() {
        if (!document.head) return false;
        if (isScottBlog) {
            // The captured legacy theme has a 760px page, a 200px image
            // header and no viewport. Reflow before first layout, only on
            // this verified host; do not enable the generic font multiplier.
            const authored = document.querySelector('meta[name="viewport"]');
            if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return true;
            if (!authored) {
                const meta = document.createElement('meta');
                meta.setAttribute('name', 'viewport');
                meta.setAttribute('content', 'width=device-width, initial-scale=1');
                meta.setAttribute('data-tm-force-mobile-auto', 'true');
                document.head.appendChild(meta);
            }
            if (!document.getElementById(AUTO_STYLE_ID)) {
                const style = document.createElement('style');
                style.id = AUTO_STYLE_ID;
                style.textContent = `
                    html, body { max-width: 100% !important; min-width: 0 !important;
                        -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }
                    body { margin: 0 !important; font-size: 16px !important; line-height: 1.5 !important; }
                    body #page { box-sizing: border-box !important; width: 100% !important;
                        max-width: 100% !important; margin: 0 auto !important;
                        background-image: none !important; background-color: #fff; }
                    body #header, body #headerimg { box-sizing: border-box !important;
                        width: 100% !important; height: auto !important; margin: 0 !important;
                        min-height: 0 !important; background-size: cover !important; }
                    body #headerimg { padding: 16px 8px !important; }
                    body #headerimg h1 { margin: 0 0 6px !important; padding: 0 !important;
                        font-size: 25px !important; line-height: 1.2 !important; overflow-wrap: anywhere !important; }
                    body #headerimg .description { font-size: 12px !important;
                        line-height: 1.4 !important; overflow-wrap: anywhere !important; }
                    body #headerimg .description font { font-size: inherit !important; line-height: inherit !important; }
                    body #content, body .widecolumn, body .narrowcolumn, body #sidebar, body #footer {
                        box-sizing: border-box !important; width: 100% !important; max-width: 100% !important;
                        min-width: 0 !important; margin: 0 !important; padding: 10px 12px !important;
                        float: none !important; clear: both !important; }
                    /* Each column is at most one viewport. Allow the document
                       to scroll horizontally instead of compressing or overlaying columns. */
                    html, body { overflow-x: auto !important; }
                    body #page:has(> #sidebar) {
                        display: grid !important;
                        grid-template-columns: repeat(2, minmax(0, 100vw)) !important;
                        grid-template-rows: auto auto auto auto !important;
                        align-items: start !important;
                        width: 200vw !important; max-width: none !important;
                    }
                    body #page:has(> #sidebar) > #header { grid-column: 1 / -1; grid-row: 1; width: 100vw !important; }
                    body #page:has(> #sidebar) > hr { display: none !important; }
                    body #page:has(> #sidebar) > #content { grid-column: 1; grid-row: 2; }
                    body #page:has(> #sidebar) > #sidebar {
                        grid-column: 2; grid-row: 2; position: static !important;
                        inset: auto !important; width: 100% !important;
                        max-width: 100vw !important; padding: 10px 12px !important;
                        overflow-wrap: anywhere !important; font-size: 16px !important;
                    }
                    body #page:has(> #sidebar) > #footer { grid-column: 1 / -1; grid-row: 3; width: 100vw !important; }
                    body #sidebar img, body #sidebar iframe, body #sidebar input,
                    body #sidebar select { box-sizing: border-box !important; max-width: 100% !important; }
                    body #content { font-size: 16px !important; line-height: 1.5 !important; }
                    body #content h2 { font-size: 23px !important; line-height: 1.3 !important; }
                    body #content .entry p, body #content .commentlist p { font-size: 16px !important;
                        line-height: 1.55 !important; overflow-wrap: anywhere !important; }
                    body #content img, body #content video, body #content iframe { max-width: 100% !important; }
                    body #content img { height: auto !important; }
                    body #content pre, body #content mjx-container[display="true"] {
                        max-width: 100% !important; overflow-x: auto !important; }
                    body #content .navigation { display: flow-root !important; overflow-wrap: anywhere !important; }
                    body #content .alignleft, body #content .alignright { max-width: 48% !important; }
                    body #content .commentlist { padding-left: 16px !important; overflow-wrap: anywhere !important; }
                    body #content .commentlist ul, body #content .commentlist ol { padding-left: 12px !important; }
                    body #content textarea { box-sizing: border-box !important; max-width: 100% !important; }
                `;
                document.head.appendChild(style);
            }
            earlyReflow = true;
            autoMode = true;
            isEnabled = true;
            return true;
        }
        if ((isPlainTextUrl || simplePreReloadRequested()) && !isDataExplorer) {
            // Set the viewport before the browser's first text-inflation pass.
            // Do not rewrite the PRE or body: the translation userscript owns
            // only temporary, reversible text-node substitution.
            const authored = document.querySelector('meta[name="viewport"]');
            if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return false;
            if (!authored) {
                const meta = document.createElement('meta');
                meta.setAttribute('name', 'viewport');
                meta.setAttribute('content', 'width=device-width, initial-scale=1');
                meta.setAttribute('data-tm-force-mobile-auto', 'true');
                document.head.appendChild(meta);
            }
            if (!document.getElementById(AUTO_STYLE_ID)) {
                const style = document.createElement('style');
                style.id = AUTO_STYLE_ID;
                style.textContent = `
                    html, body { -webkit-text-size-adjust: 100% !important;
                        text-size-adjust: 100% !important; }
                    body > pre,
                    body > [data-tm-translatable-pre-wrapper] > pre,
                    body > [data-tm-translatable-pre-wrapper] > [data-tm-translatable-pre-converted] {
                        max-width: 100% !important;
                        white-space: pre-wrap !important; overflow-wrap: anywhere !important;
                        font-size: 15px !important; line-height: 1.45 !important; }
                `;
                document.head.appendChild(style);
            }
            earlyReflow = true;
            autoMode = true;
            isEnabled = true;
            return true;
        }
        // If Data Explorer adopts a genuine mobile layout later, leave that authored viewport alone.
        const authored = document.querySelector('meta[name="viewport"]');
        if (authored && !authored.hasAttribute('data-tm-force-mobile-auto')) return true;
        if (!authored) {
            const meta = document.createElement('meta');
            meta.setAttribute('name', 'viewport');
            meta.setAttribute('content', 'width=device-width, initial-scale=1');
            meta.setAttribute('data-tm-force-mobile-auto', 'true');
            document.head.appendChild(meta);
        }
        const style = document.createElement('style');
        style.id = AUTO_STYLE_ID;
        style.textContent = "\nhtml, body { max-width: 100% !important; min-width: 0 !important;\n  -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }\nbody { font-size: 15px !important; line-height: 1.45 !important; }\nbody p, body li, body blockquote, body article, body section,\nbody h1, body h2, body h3, body h4, body h5, body h6 {\n  line-height: 1.45 !important; height: auto !important; max-height: none !important;\n  overflow-wrap: break-word !important; }\nbody img, body video { max-width: 100% !important; height: auto !important; }\nbody .page, body #topbar .page, body .footerwrap,\nbody #mainbar, body #mainbar-full, body #sidebar,\nbody #query, body #queryText, body #queryText #queryInfo,\nbody #query #aboutSite, body #queryText #aboutSite,\nbody #query-results, body #query-results .subheader .group, body #execution-stats,\nbody #resultsetStats, body #footer-menu, body #metadata .info, body #graph {\n  box-sizing: border-box !important; width: 100% !important;\n  min-width: 0 !important; max-width: 100% !important;\n  margin-left: 0 !important; margin-right: 0 !important; }\nbody .page { padding-left: 6px !important; padding-right: 6px !important; }\nbody #mainbar, body #mainbar-full, body #sidebar,\nbody #queryText #queryInfo, body #query #aboutSite, body #queryText #aboutSite {\n  float: none !important; clear: both !important; }\nbody #header, body #queryText, body #queryText .title,\nbody #query-results .subheader {\n  display: flow-root !important; height: auto !important; min-height: 0 !important; }\nbody #header #logo { max-width: 100% !important; }\nbody #header #menu, body #header .menu,\nbody #header .navigation-links, body #topbar .topbar-links {\n  max-width: 100% !important; height: auto !important; line-height: 1.45 !important;\n  white-space: normal !important; }\nbody #queryText .title h2, body #queryText .title p {\n  float: none !important; clear: both !important; max-width: 100% !important;\n  height: auto !important; line-height: 1.45 !important;\n  white-space: normal !important; overflow-wrap: anywhere !important; }\nbody #query-results .panel, body #query-results .slick-viewport,\nbody .CodeMirror, body .CodeMirror-wrapping, body #sql {\n  box-sizing: border-box !important; max-width: 100% !important; }\nbody pre, body .CodeMirror-scroll, body .slick-viewport {\n  max-width: 100% !important; overflow-x: auto !important; }\nbody .CodeMirror { font-size: 14px !important; line-height: 1.4 !important; }\nbody #graph { overflow-x: auto !important; }\nbody #topbar .page, body #topbar .topbar-links,\nbody #topbar .search-form, body #header #search { max-width: 100% !important; }\nbody #header #search, body #topbar .search-form { float: none !important; clear: both !important; }\nbody #topbar input[type=\"text\"], body #topbar input {\n  box-sizing: border-box !important; max-width: 100% !important; }\nbody #footer, body .footerwrap { overflow-wrap: anywhere !important; }\n/* Header CSS has an independent 710px-wide, floated navigation bar. */\nbody #header #logo {\n  float: none !important; clear: both !important;\n  width: min(230px, 100%) !important; max-width: 100% !important;\n  margin-top: 4px !important; margin-bottom: 4px !important;\n}\nbody nav.primary {\n  box-sizing: border-box !important; float: none !important; clear: both !important;\n  display: block !important; width: 100% !important; min-width: 0 !important;\n  max-width: 100% !important; padding: 0 !important; margin: 0 !important;\n}\nbody nav.primary .nav {\n  float: none !important; width: 100% !important; max-width: 100% !important;\n  font-size: 100% !important;\n}\nbody nav.primary .nav ul {\n  display: flex !important; flex-wrap: wrap !important; gap: 4px !important;\n  margin: 0 !important; padding: 0 !important; width: 100% !important;\n  line-height: normal !important;\n}\nbody nav.primary .nav li {\n  float: none !important; display: inline-block !important;\n  margin: 0 !important; line-height: 1.45 !important;\n  width: auto !important; max-width: 100% !important;\n}\nbody nav.primary .nav a {\n  display: block !important; height: auto !important; min-height: 0 !important;\n  font-size: 15px !important; line-height: 1.45 !important;\n  padding: 5px 8px !important; white-space: normal !important;\n}\nbody .subheader, body .subheader h2 {\n  height: auto !important; min-height: 0 !important; line-height: 1.45 !important;\n}\nbody .subheader h2, body #tabs, body .miniTabs { float: none !important; clear: both !important; }\nbody #tabs a, body .miniTabs a {\n  display: inline-block !important; float: none !important;\n  width: auto !important; height: auto !important; min-height: 0 !important;\n  line-height: 1.4 !important; margin: 3px !important; padding: 4px 6px !important;\n}\n/* Keep very long result table cells inside their own scrolling region. */\nbody #query-results .panel { max-width: 100% !important; overflow-x: auto !important; }\n\nbody #topbar .page { display: flow-root !important; }\n";
        document.head.appendChild(style);
        earlyReflow = true;
        autoMode = true;
        isEnabled = true;
        return true;
    }

    // Set the viewport before the first browser layout to avoid a second text-inflation pass.
    if (canStartEarlyReflow() && !installEarlyReflow()) {
        const earlyObserver = new MutationObserver(() => {
            if (installEarlyReflow()) earlyObserver.disconnect();
        });
        earlyObserver.observe(document, { childList: true, subtree: true });
    }



    // The automatic path deliberately avoids the legacy body * layout overrides.
    // A reversible viewport adjustment is only attempted for a scaled-down desktop layout.
    function mobileAutoEligible() {
        if (isArchiveSnapshot || isHackerNewsNonDiscussion()) return false;
        if (!shouldEnforceMinFontSize() || !document.body || document.hidden) return false;
        const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
        return /Android/i.test(agent) || (!agent && window.innerWidth <= 1100);
    }

    function autoDisabledByUser() {
        try {
            return window.localStorage.getItem(AUTO_STORAGE) === 'off'
                || sessionStorage.getItem(AUTO_FAILURE) === 'failed';
        } catch (_) {
            return false;
        }
    }

    function setAutomaticPreference(disabled) {
        try {
            if (disabled) window.localStorage.setItem(AUTO_STORAGE, 'off');
            else window.localStorage.removeItem(AUTO_STORAGE);
        } catch (_) { /* Ignore unavailable site storage. */ }
    }

    function scaledPageMetrics() {
        const vv = window.visualViewport;
        const scale = vv && Number.isFinite(vv.scale) ? vv.scale : 1;
        const layoutWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
        const physicalWidth = (window.screen && window.screen.width)
            || (vv && vv.width && vv.scale ? vv.width * vv.scale : 0)
            || layoutWidth;
        return { scale, layoutWidth, physicalWidth,
            legacy: scale < 0.85 && layoutWidth > physicalWidth * 1.4 };
    }

    function ownReadableText(element) {
        if (element.childNodes) {
            return Array.from(element.childNodes).filter((child) => child.nodeType === 3)
                .map((child) => child.textContent || '').join('').trim();
        }
        return (element.textContent || '').trim();
    }

    // Graphics and formula renderers own their internal coordinate systems.
    const GRAPHIC_TAGS = ['svg', 'math', 'mjx-container'];
    const GRAPHIC_CLASSES = ['MathJax', 'MathJax_Display', 'MathJax_SVG',
        'MathJax_CHTML', 'MathJax_Preview', 'katex', 'katex-display'];
    const GRAPHIC_ROOTS = [...GRAPHIC_TAGS, ...GRAPHIC_CLASSES.map(name => '.' + name)];
    const GRAPHIC_EXCLUSION = ':not(:where(' +
        GRAPHIC_ROOTS.flatMap(selector => [selector, selector + ' *']).join(', ') + '))';
    const outsideGraphics = selectors => selectors.split(',').map(selector =>
        selector.trim() + GRAPHIC_EXCLUSION).join(', ');
    const pinnedDiagramFonts = new Map();

    // Enlarge standalone article figures, not inline icons, formula SVGs,
    // or multiple side-by-side illustrations. The viewBox/intrinsic aspect
    // ratio scales the entire graphic without changing any internal text.
    function figureFitStyle() {
        const svg = 'figure > svg[viewBox]:only-of-type:not(:where(' +
            GRAPHIC_ROOTS.map(selector => selector + ' *').join(', ') + '))';
        // A mixed-media figure may intentionally arrange several panels.
        const singleMedia = ':not(figure:has(> :is(svg, img, picture, a) ~ :is(svg, img, picture, a)) *)';
        return '@media (max-width: 768px), (pointer: coarse) { ' +
            [svg, ...['figure > img:only-of-type', 'figure > picture:only-of-type > img',
                'figure > a:only-of-type > img:only-of-type'].map(selector => selector + GRAPHIC_EXCLUSION)]
                .map(selector => selector + singleMedia).join(', ') +
            ' { width: 100% !important; max-width: min(100%, 100vw) !important;' +
            ' height: auto !important; max-height: none !important; } }';
    }

    function isGraphicRoot(element) {
        return GRAPHIC_TAGS.includes((element.tagName || '').toLowerCase()) ||
            GRAPHIC_CLASSES.some(name => element.classList?.contains(name));
    }

    function isProtectedGraphic(element) {
        for (let node = element; node; node = node.parentElement) {
            if (isGraphicRoot(node)) return true;
        }
        return false;
    }

    // Preserve inherited typography before enlarging surrounding HTML.
    // Keep all authored child styles and coordinate systems unchanged.
    function preserveDiagramTypography(root) {
        if (!root) return;
        const diagrams = [];
        if ((root.tagName || '').toLowerCase() === 'svg') diagrams.push(root);
        if (root.querySelectorAll) diagrams.push(...root.querySelectorAll('svg'));
        for (const svg of diagrams) {
            if (pinnedDiagramFonts.has(svg) || isProtectedGraphic(svg.parentElement) ||
                !isArchiveReadingElement(svg) || !svg.querySelector('text, foreignObject')) continue;
            const css = window.getComputedStyle(svg);
            const original = ['font-size', 'line-height'].map(name =>
                [name, svg.style.getPropertyValue(name), svg.style.getPropertyPriority(name)]);
            const fontSize = css.fontSize, lineHeight = css.lineHeight;
            pinnedDiagramFonts.set(svg, original);
            if (Number.isFinite(Number.parseFloat(fontSize))) {
                svg.style.setProperty('font-size', fontSize, 'important');
            }
            if (lineHeight) svg.style.setProperty('line-height', lineHeight, 'important');
        }
    }

    function restoreDiagramTypography() {
        for (const [svg, properties] of pinnedDiagramFonts) {
            for (const [name, value, priority] of properties) {
                if (value) svg.style.setProperty(name, value, priority);
                else svg.style.removeProperty(name);
            }
        }
        pinnedDiagramFonts.clear();
    }

    function isReadingElement(element) {
        if (!element || !element.tagName || isProtectedGraphic(element)) return false;
        for (let parent = element; parent && parent !== document.body; parent = parent.parentElement) {
            const tag = parent.tagName;
            if (['NAV', 'FOOTER', 'BUTTON', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS', 'IFRAME', 'INPUT', 'TEXTAREA'].includes(tag)) return false;
            if (parent.id === FLOATING_MENU_ID || parent.id === AUTO_STYLE_ID ||
                (parent.classList && (parent.classList.contains('CodeMirror') || parent.classList.contains('monaco-editor')))) return false;
        }
        const css = window.getComputedStyle(element);
        if (css.display === 'none' || css.visibility === 'hidden') return false;
        if (typeof element.getClientRects === 'function' && element.getClientRects().length === 0) return false;
        return true;
    }

    function sampleReadingText(scale) {
        const candidates = document.body.querySelectorAll('p, li, td, th, blockquote, pre, span, div, a, label, h1, h2, h3');
        let all = 0, tiny = 0, count = 0;
        for (const element of candidates) {
            if (count >= 260 || all >= 10000) break;
            if (!isReadingElement(element)) continue;
            const content = ownReadableText(element).replace(/\s+/g, ' ');
            if (content.length < 8) continue;
            const size = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(size) || size <= 0) continue;
            const weight = Math.min(content.length, 300);
            all += weight;
            if (size * scale < 13.5) tiny += weight;
            count += 1;
        }
        return { all, tiny, count, ratio: all ? tiny / all : 0 };
    }

    function detectUnreadableMobilePage() {
        const geometry = scaledPageMetrics();
        const text = sampleReadingText(geometry.scale);
        // Desktop pages shrunk by the browser need less text to establish confidence.
        const legacy = geometry.legacy && text.all >= 60 && text.count >= 2 && text.ratio >= 0.55;
        // Normal mobile pages require sustained, text-heavy evidence; never trigger on a tiny caption.
        const tinyText = !geometry.legacy && geometry.scale >= 0.95
            && text.all >= 180 && text.count >= 3 && text.ratio >= 0.8;
        return { needed: legacy || tinyText, legacy, geometry, text };
    }

    function setAutomaticButtonState() {
        const button = document.querySelector('[data-floating-tool="mobile"]');
        if (!button) return;
        button.setAttribute('aria-pressed', String(isEnabled));
        button.title = isEnabled ? 'Force Mobile View is ON (click to disable)' : 'Force Mobile View is OFF (click to enable)';
    }

    function clearAutoFontOverrides() {
        clearMinimumFontSize();
    }

    function applyAutoTextSize(root) {
        if (!root) return;
        const elements = root.querySelectorAll('p, li, td, th, blockquote, span, div, a, label');
        const targets = [];
        for (const element of elements) {
            if (targets.length >= 300 || !isReadingElement(element) || ownReadableText(element).length < 8) continue;
            targets.push(element);
        }
        for (const element of targets) {
            if (element.hasAttribute(MIN_FONT_FLAG_ATTR)) continue;
            const current = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(current) || current >= 15) continue;
            const lineHeight = window.getComputedStyle(element).lineHeight;
            element.setAttribute(MIN_FONT_FLAG_ATTR, 'true');
            element.setAttribute(MIN_FONT_VALUE_ATTR, element.style.getPropertyValue('font-size'));
            element.setAttribute(MIN_FONT_PRIORITY_ATTR, element.style.getPropertyPriority('font-size'));
            element.setAttribute(MIN_LINE_HEIGHT_VALUE_ATTR, element.style.getPropertyValue('line-height'));
            element.setAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('line-height'));
            element.style.setProperty('font-size', '15px', 'important');
            element.style.setProperty('line-height', '1.45', 'important');
        }
    }

    function applyAutomaticReadability(detection) {
        // Do not inject a viewport after rendering: browser font boosting can become enormous.
        // Unknown desktop-only layouts are intentionally left unchanged in this safe pilot.
        if (detection.legacy) return;
        autoMode = true;
        isEnabled = true;
        preserveDiagramTypography(document.body);
        const style = document.createElement('style');
        style.id = AUTO_STYLE_ID;
        style.textContent = [
            outsideGraphics('body p, body li, body blockquote, body article, body section, body h1, body h2, body h3, body h4, body h5, body h6') + ' {',
            'line-height: 1.45 !important; height: auto !important; max-height: none !important;',
            'overflow-wrap: break-word !important; }',
            figureFitStyle(),
        ].join(String.fromCharCode(10));
        (document.head || document.documentElement).appendChild(style);
        applyAutoTextSize(document.body);
        setAutomaticButtonState();
        setTimeout(() => validateAutomaticReadability(detection), 700);
    }

    function undoAutomaticReadability(userDisabled = false) {
        if (earlyReflow) {
            // A navigation is required to restore the pre-viewport desktop layout.
            if (userDisabled) setAutomaticPreference(true);
            autoMode = false;
            isEnabled = false;
            window.location.reload();
            return;
        }
        autoMode = false;
        isEnabled = false;
        const style = document.getElementById(AUTO_STYLE_ID);
        if (style) style.remove();
        clearAutoFontOverrides();
        restoreDiagramTypography();
        if (userDisabled) setAutomaticPreference(true);
        setAutomaticButtonState();
    }

    function validateAutomaticReadability(before = { legacy: false, text: { ratio: 0 } }) {
        if (!autoMode) return;
        // This verified theme uses explicit bounded geometry, not text sampling.
        // Never enter an automatic reload loop on long comment threads.
        if (isScottBlog && earlyReflow) return;
        // CodeMirror caches text and line geometry; refresh only when its API is available.
        for (const element of document.querySelectorAll('.CodeMirror')) {
            if (element.CodeMirror && typeof element.CodeMirror.refresh === 'function') {
                try { element.CodeMirror.refresh(); } catch (_) { /* Keep the rest of the page usable. */ }
            }
        }
        const after = scaledPageMetrics();
        const measuredText = sampleReadingText(after.scale);
        const viewport = Math.max(1, window.innerWidth || after.layoutWidth);
        const horizontalOverflow = document.documentElement.scrollWidth || 0;
        const overflowing = horizontalOverflow > viewport + Math.max(24, viewport * 0.05);
        const failedViewport = before.legacy && after.legacy &&
            measuredText.all >= 60 && measuredText.ratio > 0.55;
        const unreadableStill = !before.legacy && measuredText.all >= 180
            && measuredText.ratio > 0.8 && measuredText.ratio > before.text.ratio - 0.1;
        if (overflowing || failedViewport || unreadableStill) {
            if (earlyReflow) {
                try { sessionStorage.setItem(AUTO_FAILURE_V2, 'failed'); } catch (_) { /* Session only. */ }
                window.location.reload();
                return;
            }
            undoAutomaticReadability();
            try { sessionStorage.setItem(AUTO_FAILURE, 'failed'); } catch (_) { /* Session only. */ }
            autoRestoreError = true;
        }
    }

    // A hidden desktop viewport can shrink a 38px menu handle to ~14 CSS
    // display pixels. Do not retroactively replace the viewport on a live
    // document: request one early-render reload only for single-PRE prose.
    function requestSimpleProseReflow() {
        if (!isAndroidBrowser() || isPlainTextUrl || simplePreReloadRequested()
            || isEnabled || autoDisabledByUser() || !document.body
            || isHackerNewsNonDiscussion()) return false;
        const toggle = document.querySelector('#tm-shared-floating-menu [data-floating-toggle]');
        if (!toggle || typeof toggle.getBoundingClientRect !== 'function') return false;
        const rect = toggle.getBoundingClientRect();
        const scale = window.visualViewport?.scale || 1;
        if (!(rect.width > 0 && rect.width <= 70 && rect.width * scale < 28)) return false;
        const topChildren = Array.from(document.body.children || []);
        const directPre = topChildren.find((element) => element.tagName === 'PRE');
        const wrappedPre = topChildren.find((element) =>
            element.hasAttribute?.('data-tm-translatable-pre-wrapper'))?.querySelector('pre');
        const pre = directPre || wrappedPre;
        if (!pre) return false;
        const contentRoot = pre.closest('[data-tm-translatable-pre-wrapper]') || pre;
        const topLevel = Array.from(document.body.children || [])
            .filter((element) => element.tagName !== 'SCRIPT' && element.tagName !== 'STYLE'
                && element.id !== FLOATING_MENU_ID
                && !element.id?.startsWith('tm-'));
        if (topLevel.length !== 1 || topLevel[0] !== contentRoot) return false;
        const prose = pre.textContent || '';
        const words = prose.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
        if (words.length < 60) return false;
        const common = words.filter((word) =>
            /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
        if (common / words.length < 0.12) return false;
        try { sessionStorage.setItem(SIMPLE_PRE_STORAGE, 'yes'); }
        catch (_) { return false; }
        window.location.reload();
        return true;
    }

    function scheduleAutomaticDetection() {
        if (requestSimpleProseReflow()) return;
        if (isEnabled || autoMode || !mobileAutoEligible() || autoDisabledByUser() || autoRestoreError) return;
        if (autoTimer) clearTimeout(autoTimer);
        autoTimer = setTimeout(() => {
            autoTimer = null;
            if (isEnabled || autoDisabledByUser() || !mobileAutoEligible()) return;
            const detection = detectUnreadableMobilePage();
            if (detection.needed) applyAutomaticReadability(detection);
        }, 250);
    }


    function hackerNewsDiscussionStyle() {
        // HN owns a nested table layout. Avoid universal selectors and
        // forcing every table to full width during native translation.
        // The captured Android viewport is 288px, below HN's breakpoint.
        return `
            @media (max-width: 768px), (pointer: coarse) {
                html, body { max-width: 100vw !important; }
                body { margin: 0 !important; -webkit-text-size-adjust: 100% !important; text-size-adjust: 100% !important; }
                #hnmain { width: 100% !important; min-width: 0 !important; --tm-hn-reading-font: clamp(10pt, 5vw, 40px); }
                #hnmain td, #hnmain .title, #hnmain .subtext, #hnmain .comhead,
                #hnmain .comment, #hnmain .pagetop, #hnmain .default {
                    font-size: var(--tm-hn-reading-font) !important; line-height: 1.4 !important;
                }
                #hnmain .comment, #hnmain .toptext, #hnmain .title { overflow-wrap: anywhere; }
                #hnmain .comment { max-width: none !important; }
                #hnmain .commtext p { margin-inline: 0 !important; padding-inline: 0 !important; }
                /* HN's default #828282 stays muted in Chromium auto-dark mode.
                   Use darker authored text on the light page so auto-dark can
                   brighten it; leave links and downvote fading distinguishable.
                   Normal priority lets the explicit Force Dark Mode override it. */
                #hnmain .toptext, #hnmain .titleline > a,
                #hnmain .commtext.c00 { color: #484848; }
                #hnmain .subtext, #hnmain .subtext a,
                #hnmain .comhead, #hnmain .comhead a { color: #606060; }
                #hnmain .commtext.c5a { color: #555555; }
                #hnmain .commtext.c73 { color: #666666; }
                #hnmain .commtext.c82 { color: #737373; }
                #hnmain .ind img { max-width: 18vw; }
                #hnmain pre { white-space: pre-wrap; overflow-wrap: anywhere; }
                #hnmain textarea { max-width: 90vw; }
            }
            @media (orientation: landscape) and (pointer: coarse), (orientation: landscape) and (max-width: 768px) {
                #hnmain { --tm-hn-reading-font: clamp(10pt, 2.5vw, 40px); }
            }
        `;
    }

    function buildStyleContent() {
        if (isArchiveSnapshot) {
            // Static Archive.today snapshots preserve desktop inline coordinates.
            // Their parent/header must NOT receive generic width, table or font rewrites.
            return `
                #CONTENT { overflow-wrap: break-word !important; }
                ${outsideGraphics('#CONTENT p, #CONTENT li, #CONTENT blockquote, #CONTENT article, #CONTENT section, #CONTENT h1, #CONTENT h2, #CONTENT h3, #CONTENT h4, #CONTENT h5, #CONTENT h6')} {
                    line-height: 1.45 !important; max-height: none !important;
                }
                ${outsideGraphics('#CONTENT img, #CONTENT video')} { max-width: 100% !important; height: auto !important; }
            `;
        }
        return `:root, body {\n` +
            `    width: auto !important;\n` +
            `    min-width: 0 !important;\n` +
            `    max-width: 100vw !important;\n` +
            `    overflow-x: auto !important;\n` +
            `}\n` +
        `body {\n` +
            `    margin-left: auto !important;\n` +
            `    margin-right: auto !important;\n` +
            `    padding-left: 0 !important;\n` +
            `    padding-right: 0 !important;\n` +
            `}\n` +
            `body, body *${GRAPHIC_EXCLUSION} {\n` +
            `    box-sizing: border-box !important;\n` +
            `}\n` +
            `@media (max-width: 768px), (pointer: coarse) {\n` +
            `    :root, body {\n` +
            `        font-size: 16px !important;\n` +
            `        -webkit-text-size-adjust: 100% !important;\n` +
            `        text-size-adjust: 100% !important;\n` +
            `    }\n` +
            `    body > *${GRAPHIC_EXCLUSION} {\n` +
            `        margin-left: 0 !important;\n` +
            `        margin-right: 0 !important;\n` +
            `        padding-left: min(0.6vw, 2px) !important;\n` +
            `        padding-right: min(0.6vw, 2px) !important;\n` +
            `    }\n` +
            `}\n` +
            `body *:not(#tm-shared-floating-menu):not(#tm-shared-floating-menu *):not(.tm-fullscreen-game-view-button)${GRAPHIC_EXCLUSION} {\n` +
            `    max-width: 100% !important;\n` +
            `    min-width: 0 !important;\n` +
            `    word-break: break-word !important;\n` +
            `    overflow-wrap: anywhere !important;\n` +
            `}\n` +
            `${outsideGraphics('img, video, canvas, iframe')} {\n` +
            `    max-width: 100% !important;\n` +
            `    height: auto !important;\n` +
            `}\n` +
            `svg[viewBox]:not(svg *):not(:where(math *, mjx-container *, .MathJax *, .MathJax_SVG *, .MathJax_CHTML *, .katex *)) {\n` +
            `    max-width: 100% !important;\n` +
            `    height: auto !important;\n` +
            `}\n` +
            `${outsideGraphics('table')} {\n` +
            `    width: 100% !important;\n` +
            `    max-width: 100vw !important;\n` +
            `    table-layout: auto !important;\n` +
            `    border-collapse: collapse !important;\n` +
            `    border-spacing: 0 !important;\n` +
            `}\n` +
            `${outsideGraphics('td, th')} {\n` +
            `    word-break: break-word !important;\n` +
            `    overflow-wrap: anywhere !important;\n` +
            `}\n` +
            `${outsideGraphics('pre, code, kbd, samp')} {\n` +
            `    white-space: pre-wrap !important;\n` +
            `}\n` +
            `${outsideGraphics('textarea, input, select')} {\n` +
            `    max-width: 100% !important;\n` +
            `    width: 100% !important;\n` +
            `    box-sizing: border-box !important;\n` +
            `}\n` +
            `@media (max-width: 768px), (pointer: coarse) {\n` +
            `  ${outsideGraphics('p, li, article, blockquote, h1, h2, h3, h4, h5, h6')} {\n` +
            `    line-height: 1.45 !important; height: auto !important; max-height: none !important;\n` +
            `  }\n` +
            `}\n` + figureFitStyle();
    }

    function insertStyle() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        style.textContent = isHackerNewsDiscussion ? hackerNewsDiscussionStyle() : buildStyleContent();

        const target = document.head || document.documentElement;
        target.appendChild(style);
    }

    function removeStyle() {
        const style = document.getElementById(STYLE_ID);
        if (style && style.parentNode) {
            style.parentNode.removeChild(style);
        }
    }

    function ensureObserver() {
        if (!styleObserver) {
            styleObserver = new MutationObserver((mutations) => {
                if (isEnabled && !document.getElementById(STYLE_ID)) {
                    insertStyle();
                }
                if (isEnabled && shouldEnforceMinFontSize()) {
                    const minFontSizePx = getActiveMinFontSizePx();
                    mutations.forEach((mutation) => {
                        mutation.addedNodes.forEach((node) => {
                            if (node.nodeType === Node.ELEMENT_NODE) {
                                preserveDiagramTypography(node);
                                applyMinimumFontSize(node, minFontSizePx);
                                applyHorizontalSpacingNormalization(node);
                            }
                        });
                    });
                }
            });
        }
        if (!isObserving) {
            styleObserver.observe(document.documentElement, { childList: true, subtree: true });
            isObserving = true;
        }
    }

    function stopObserver() {
        if (styleObserver && isObserving) {
            styleObserver.disconnect();
            isObserving = false;
        }
    }

    function enableForceWidth() {
        if (isEnabled) {
            return;
        }
        isEnabled = true;
        if (isHackerNewsDiscussion) {
            // Do not attach the legacy DOM observer or force synchronous
            // layout during the streaming parse of a long discussion.
            insertStyle();
            return;
        }
        preserveDiagramTypography(document.body || document.documentElement);
        insertStyle();
        ensureObserver();
        applyMinimumFontSizeIfNeeded();
        applyHorizontalSpacingNormalization(document.body || document.documentElement);
    }

    function disableForceWidth() {
        if (autoMode) {
            undoAutomaticReadability(true);
            return;
        }
        if (!isEnabled) {
            return;
        }
        isEnabled = false;
        removeStyle();
        stopObserver();
        if (isHackerNewsDiscussion) return;
        clearMinimumFontSize();
        clearHorizontalSpacingNormalization();
        restoreDiagramTypography();
        currentMinFontSizePx = null;
    }

    function toggleForceWidth() {
        if (isEnabled) {
            disableForceWidth();
         } else if ((isScottBlog || isDataExplorer || isPlainTextUrl || simplePreReloadRequested()) && isAndroidBrowser()) {
            // Restore the early mobile viewport instead of running the destructive legacy CSS.
            setAutomaticPreference(false);
            try { sessionStorage.removeItem(AUTO_FAILURE_V2); } catch (_) { /* Optional. */ }
            window.location.reload();
        } else {
            setAutomaticPreference(false);
            enableForceWidth();
        }
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    function shouldEnforceMinFontSize() {
        return window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
    }

    function isArchiveReadingElement(element) {
        if (!isArchiveSnapshot) return true;
        const content = document.getElementById('CONTENT');
        for (let node = element; content && node; node = node.parentElement) {
            if (node === content) return true;
        }
        return false;
    }

    function getMaxCharsPerLine() {
        const isPortrait = window.matchMedia('(orientation: portrait)').matches || window.innerHeight >= window.innerWidth;
        return isPortrait ? PORTRAIT_MAX_CHARS : LANDSCAPE_MAX_CHARS;
    }

    function getContentWidthPx() {
        // Read the layout viewport, never a content box or the pinch-dependent
        // visual viewport. A body with min-width:60em grows when we raise its
        // font size; using body.clientWidth feeds that growth back into the font.
        const layout = document.documentElement?.clientWidth;
        if (Number.isFinite(layout) && layout > 0) return layout;
        const inner = window.innerWidth;
        return Number.isFinite(inner) && inner > 0 ? inner : 0;
    }

    function calculateMinimumFontSizePx() {
        if (isArchiveSnapshot) {
            // Use visual scale rather than the 1028px archive wrapper width.
            // Clamp at 40 CSS px to avoid enormous fonts if Edge changes auto-fit.
            const scale = window.visualViewport?.scale;
            const factor = Number.isFinite(scale) && scale > 0 ? scale : 1;
            return Math.min(40, Math.max(15, Math.round(16 / factor)));
        }
        const contentWidth = getContentWidthPx();
        if (!Number.isFinite(contentWidth) || contentWidth <= 0) {
            return DEFAULT_MIN_FONT_SIZE_PX;
        }
        const maxChars = getMaxCharsPerLine();
        return Math.min(MAX_MIN_FONT_SIZE_PX, Math.max(1, Math.floor(contentWidth / maxChars)));
    }

    function getActiveMinFontSizePx() {
        if (currentMinFontSizePx === null) {
            currentMinFontSizePx = calculateMinimumFontSizePx();
        }
        return currentMinFontSizePx;
    }

    function refreshMinimumFontSize() {
        // Automatic reflow has its own bounded styles and font handling.
        // Do not switch to the legacy minimum-font algorithm on resize.
        if (autoMode || isHackerNewsDiscussion) return;
        if (!shouldEnforceMinFontSize()) {
            if (currentMinFontSizePx !== null) {
                clearMinimumFontSize();
                currentMinFontSizePx = null;
            }
            clearHorizontalSpacingNormalization();
            return;
        }
        const nextMinFontSizePx = calculateMinimumFontSizePx();
        if (currentMinFontSizePx === nextMinFontSizePx) {
            return;
        }
        if (currentMinFontSizePx !== null) {
            clearMinimumFontSize();
        }
        currentMinFontSizePx = nextMinFontSizePx;
        if (!document.body) {
            onDocumentReady(() => {
                applyMinimumFontSize(document.body, currentMinFontSizePx);
                applyHorizontalSpacingNormalization(document.body);
            });
            return;
        }
        applyMinimumFontSize(document.body, currentMinFontSizePx);
        applyHorizontalSpacingNormalization(document.body);
    }

    function getSidePixels(value) {
        const parsed = Number.parseFloat(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    function getElementsForSpacingNormalization(root) {
        const targets = [];
        if (!root || root.nodeType !== Node.ELEMENT_NODE) {
            return targets;
        }
        if (root.matches && root.matches(SPACING_TARGET_SELECTOR) && isArchiveReadingElement(root)) {
            targets.push(root);
        }
        targets.push(...Array.from(root.querySelectorAll(SPACING_TARGET_SELECTOR)).filter(isArchiveReadingElement));
        return targets;
    }

    function applyHorizontalSpacingNormalization(root) {
        if (!root || isProtectedGraphic(root) || !shouldEnforceMinFontSize()) {
            return;
        }
        const elements = getElementsForSpacingNormalization(root);
        elements.forEach((element) => {
            if (isProtectedGraphic(element) || element.hasAttribute(SPACING_FLAG_ATTR)) {
                return;
            }
            const computedStyle = window.getComputedStyle(element);
            const marginLeft = getSidePixels(computedStyle.marginLeft);
            const marginRight = getSidePixels(computedStyle.marginRight);
            const paddingLeft = getSidePixels(computedStyle.paddingLeft);
            const paddingRight = getSidePixels(computedStyle.paddingRight);
            const hasExcessiveSpacing = marginLeft > MAX_SIDE_SPACING_PX ||
                marginRight > MAX_SIDE_SPACING_PX ||
                paddingLeft > MAX_SIDE_SPACING_PX ||
                paddingRight > MAX_SIDE_SPACING_PX;
            if (!hasExcessiveSpacing) {
                return;
            }

            element.setAttribute(SPACING_FLAG_ATTR, 'true');
            element.setAttribute(SPACING_MARGIN_LEFT_ATTR, element.style.getPropertyValue('margin-left'));
            element.setAttribute(SPACING_MARGIN_LEFT_PRIORITY_ATTR, element.style.getPropertyPriority('margin-left'));
            element.setAttribute(SPACING_MARGIN_RIGHT_ATTR, element.style.getPropertyValue('margin-right'));
            element.setAttribute(SPACING_MARGIN_RIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('margin-right'));
            element.setAttribute(SPACING_PADDING_LEFT_ATTR, element.style.getPropertyValue('padding-left'));
            element.setAttribute(SPACING_PADDING_LEFT_PRIORITY_ATTR, element.style.getPropertyPriority('padding-left'));
            element.setAttribute(SPACING_PADDING_RIGHT_ATTR, element.style.getPropertyValue('padding-right'));
            element.setAttribute(SPACING_PADDING_RIGHT_PRIORITY_ATTR, element.style.getPropertyPriority('padding-right'));

            element.style.setProperty('margin-left', '0px', 'important');
            element.style.setProperty('margin-right', '0px', 'important');
            element.style.setProperty('padding-left', `${MAX_SIDE_SPACING_PX}px`, 'important');
            element.style.setProperty('padding-right', `${MAX_SIDE_SPACING_PX}px`, 'important');
        });
    }

    function scheduleMinimumFontRefresh() {
        if (!isEnabled || isHackerNewsDiscussion) {
            return;
        }
        if (resizeTimer) {
            clearTimeout(resizeTimer);
        }
        resizeTimer = setTimeout(() => {
            resizeTimer = null;
            refreshMinimumFontSize();
        }, 150);
    }

    function getUserScriptMatches() {
        if (typeof GM_info !== 'undefined' && GM_info && GM_info.script && Array.isArray(GM_info.script.matches)) {
            return GM_info.script.matches;
        }
        return [];
    }

    function isCatchAllMatch(matchPattern) {
        return matchPattern === '*://*/*';
    }

    function matchPatternToRegExp(matchPattern) {
        const escapedPattern = matchPattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
        const regexPattern = escapedPattern.replace(/\*/g, '.*');
        return new RegExp(`^${regexPattern}$`);
    }

    function shouldAutoEnableForUrl() {
        if (isHackerNewsNonDiscussion()) return false;
        if (isArchiveSnapshot) {
            // Enable only capture URLs, not archive submission/search/navigation pages.
            const segment = location.pathname.split('/').filter(Boolean)[0] || '';
            const reserved = ['search', 'submit', 'faq', 'help', 'blog', 'login',
                'settings', 'download', 'robots', 'sitemap', 'favicon'];
            return ((/^[A-Za-z0-9]{4,10}$/.test(segment)
                && !reserved.includes(segment.toLowerCase()))
                || /^\d{4}\.\d{2}\.\d{2}-/.test(segment));
        }
        const matches = getUserScriptMatches().filter((matchPattern) => !isCatchAllMatch(matchPattern));
        if (matches.length === 0) {
            return false;
        }
        const currentUrl = window.location.href;
        return matches.some((matchPattern) => matchPatternToRegExp(matchPattern).test(currentUrl));
    }

    function applyMinimumFontSizeIfNeeded() {
        refreshMinimumFontSize();
    }

    function applyMinimumFontSize(root, minFontSizePx) {
        if (!root || isProtectedGraphic(root) || !Number.isFinite(minFontSizePx)) {
            return;
        }
        const enforcedAncestors = new Set();
        const elements = [];
        if (root.nodeType === Node.ELEMENT_NODE) {
            elements.push(root);
        }
        elements.push(...root.querySelectorAll('*'));
        elements.forEach((element) => {
            if (!isArchiveReadingElement(element) || isProtectedGraphic(element)) return;
            if (element.hasAttribute(MIN_FONT_FLAG_ATTR)) {
                return;
            }
            const computedSize = Number.parseFloat(window.getComputedStyle(element).fontSize);
            if (!Number.isFinite(computedSize) || computedSize >= minFontSizePx) {
                return;
            }
            const inlineValue = element.style.getPropertyValue('font-size');
            const inlinePriority = element.style.getPropertyPriority('font-size');
            const lineHeightValue = element.style.getPropertyValue('line-height');
            const lineHeightPriority = element.style.getPropertyPriority('line-height');
            element.setAttribute(MIN_FONT_FLAG_ATTR, 'true');
            element.setAttribute(MIN_FONT_VALUE_ATTR, inlineValue);
            element.setAttribute(MIN_FONT_PRIORITY_ATTR, inlinePriority);
            element.setAttribute(MIN_LINE_HEIGHT_VALUE_ATTR, lineHeightValue);
            element.setAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR, lineHeightPriority);
            element.style.setProperty('font-size', `${minFontSizePx}px`, 'important');
            const minimumLineHeightPx = minFontSizePx * MIN_LINE_HEIGHT_RATIO;
            element.style.setProperty('line-height', `${minimumLineHeightPx}px`, 'important');
            let parent = element.parentElement;
            while (parent && parent !== document.documentElement) {
                if (!enforcedAncestors.has(parent)) {
                    enforceReadableLineHeight(parent);
                    enforcedAncestors.add(parent);
                }
                parent = parent.parentElement;
            }
        });
    }

    function enforceReadableLineHeight(element) {
        if (!element || isProtectedGraphic(element) || element.hasAttribute(MIN_FONT_FLAG_ATTR) || element.hasAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR)) {
            return;
        }
        const computedStyle = window.getComputedStyle(element);
        const computedFontSize = Number.parseFloat(computedStyle.fontSize);
        const computedLineHeight = Number.parseFloat(computedStyle.lineHeight);
        if (!Number.isFinite(computedFontSize) || !Number.isFinite(computedLineHeight)) {
            return;
        }
        const minimumLineHeightPx = computedFontSize * MIN_LINE_HEIGHT_RATIO;
        if (computedLineHeight >= minimumLineHeightPx) {
            return;
        }
        const lineHeightValue = element.style.getPropertyValue('line-height');
        const lineHeightPriority = element.style.getPropertyPriority('line-height');
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR, 'true');
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR, lineHeightValue);
        element.setAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR, lineHeightPriority);
        element.style.setProperty('line-height', `${minimumLineHeightPx}px`, 'important');
    }

    function clearMinimumFontSize() {
        const elements = document.querySelectorAll(`[${MIN_FONT_FLAG_ATTR}="true"]`);
        elements.forEach((element) => {
            const inlineValue = element.getAttribute(MIN_FONT_VALUE_ATTR) || '';
            const inlinePriority = element.getAttribute(MIN_FONT_PRIORITY_ATTR) || '';
            const lineHeightValue = element.getAttribute(MIN_LINE_HEIGHT_VALUE_ATTR) || '';
            const lineHeightPriority = element.getAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR) || '';
            if (inlineValue) {
                element.style.setProperty('font-size', inlineValue, inlinePriority);
            } else {
                element.style.removeProperty('font-size');
            }
            if (lineHeightValue) {
                element.style.setProperty('line-height', lineHeightValue, lineHeightPriority);
            } else {
                element.style.removeProperty('line-height');
            }
            element.removeAttribute(MIN_FONT_FLAG_ATTR);
            element.removeAttribute(MIN_FONT_VALUE_ATTR);
            element.removeAttribute(MIN_FONT_PRIORITY_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_VALUE_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_PRIORITY_ATTR);
        });
        const lineHeightOnlyElements = document.querySelectorAll(`[${MIN_LINE_HEIGHT_ONLY_FLAG_ATTR}="true"]`);
        lineHeightOnlyElements.forEach((element) => {
            const lineHeightValue = element.getAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR) || '';
            const lineHeightPriority = element.getAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR) || '';
            if (lineHeightValue) {
                element.style.setProperty('line-height', lineHeightValue, lineHeightPriority);
            } else {
                element.style.removeProperty('line-height');
            }
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_FLAG_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_VALUE_ATTR);
            element.removeAttribute(MIN_LINE_HEIGHT_ONLY_PRIORITY_ATTR);
        });
    }

    function restoreInlineProperty(element, propertyName, valueAttr, priorityAttr) {
        const inlineValue = element.getAttribute(valueAttr) || '';
        const inlinePriority = element.getAttribute(priorityAttr) || '';
        if (inlineValue) {
            element.style.setProperty(propertyName, inlineValue, inlinePriority);
        } else {
            element.style.removeProperty(propertyName);
        }
        element.removeAttribute(valueAttr);
        element.removeAttribute(priorityAttr);
    }

    function clearHorizontalSpacingNormalization() {
        const elements = document.querySelectorAll(`[${SPACING_FLAG_ATTR}="true"]`);
        elements.forEach((element) => {
            restoreInlineProperty(element, 'margin-left', SPACING_MARGIN_LEFT_ATTR, SPACING_MARGIN_LEFT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'margin-right', SPACING_MARGIN_RIGHT_ATTR, SPACING_MARGIN_RIGHT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'padding-left', SPACING_PADDING_LEFT_ATTR, SPACING_PADDING_LEFT_PRIORITY_ATTR);
            restoreInlineProperty(element, 'padding-right', SPACING_PADDING_RIGHT_ATTR, SPACING_PADDING_RIGHT_PRIORITY_ATTR);
            element.removeAttribute(SPACING_FLAG_ATTR);
        });
    }

    function createFloatingToggleButton() {
        if (!document.body) return;
        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.textContent = '↔';
        function updateButtonAppearance() {
            toggleButton.setAttribute('aria-pressed', String(isEnabled));
            toggleButton.title = isEnabled ? 'Force Mobile View is ON (click to disable)' : 'Force Mobile View is OFF (click to enable)';
        }
        toggleButton.addEventListener('click', (event) => {
            event.preventDefault();
            toggleForceWidth();
            updateButtonAppearance();
        });
        updateButtonAppearance();
        registerFloatingButton('mobile', toggleButton);
        if (autoMode) setAutomaticButtonState();
    }

    if (!autoMode && shouldAutoEnableForUrl()) {
        enableForceWidth();
    } else if (!autoMode) {
        onDocumentReady(scheduleAutomaticDetection);
        window.addEventListener('load', scheduleAutomaticDetection, { once: true });
    } else {
        onDocumentReady(() => {
            setAutomaticButtonState();
            setTimeout(validateAutomaticReadability, 1600);
        });
    }

    window.addEventListener('resize', scheduleMinimumFontRefresh);
    window.addEventListener('orientationchange', scheduleMinimumFontRefresh);
    if (window.visualViewport) {
        // Archive snapshots intentionally compensate for browser auto-fit.
        // Other pages use layout resize only, not pinch/visual viewport resize.
        if (isArchiveSnapshot) window.visualViewport.addEventListener('resize', scheduleMinimumFontRefresh);
    }

    onDocumentReady(createFloatingToggleButton);
})();

})();
// END TM SCRIPT EXECUTION GATE
