// ==UserScript==
// @name         Force Dark Mode
// @namespace    http://tampermonkey.net/
// @version      2026-12-29_2.0.32
// @description  Force dark colors with a shared-menu ☽ toggle and URL-based auto-enable.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceDarkMode.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceDarkMode.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        https://www.lesswrong.com/*
// @match        *://*/*
// @exclude      *://christorng.idv.tw/*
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
// @exclude      *://christorng.github.io/*
// @exclude      *://github.com/*
// @exclude      *://*.github.com/*
// @exclude      *://discord.com/*
// @exclude      *://*.discord.com/*
// @exclude      *://ebird.org/*
// @exclude      *://*.ebird.org/*
// @exclude      *://newsminimalist.com/*
// @exclude      *://*.newsminimalist.com/*
// @exclude      *://*ycombinator.com/*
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
// @exclude      *://*.vercel.app/*
// @exclude      *://vercel.app/*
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
})({"name":"Force Dark Mode","version":"2026-12-29_2.0.32","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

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

    const STYLE_ID = 'tm-force-dark-mode-style';
    const isScottBlog = /^(?:www\.)?scottaaronson\.blog$/i.test(location.hostname);
    let isEnabled = false;
    let styleObserver;
    let isObserving = false;

    function buildStyleContent() {
        return `:root {\n` +
            `    color-scheme: dark !important;\n` +
            `}\n` +
            // A light page texture can cover the dark root color completely.
            // Scope removal to the page canvas; keep content backgrounds/images.
            `html, html body {\n` +
            `    background-color: #121212 !important;\n` +
            `    background-image: none !important;\n` +
            `    color: #e6e6e6 !important;\n` +
            `}\n` +
            `body, body * {\n` +
            `    color: #e6e6e6 !important;\n` +
            `    background-color: transparent !important;\n` +
            `    border-color: #3a3a3a !important;\n` +
            `}\n` +
            `a {\n` +
            `    color: #8ab4f8 !important;\n` +
            `}\n` +
            `a:visited {\n` +
            `    color: #c58af9 !important;\n` +
            `}\n` +
            `button, input, select, textarea {\n` +
            `    background-color: #1e1e1e !important;\n` +
            `    color: #e6e6e6 !important;\n` +
            `    border-color: #4a4a4a !important;\n` +
            `}\n` +
            `pre, code, kbd, samp {\n` +
            `    background-color: #1a1a1a !important;\n` +
            `    color: #f1f1f1 !important;\n` +
            `}\n` +
            `table {\n` +
            `    background-color: #161616 !important;\n` +
            `}\n` +
            `th, td {\n` +
            `    background-color: #1a1a1a !important;\n` +
            `}\n` +
            `hr {\n` +
            `    border-color: #333333 !important;\n` +
            `}\n` +
            `::selection {\n` +
            `    background-color: #2b4f81 !important;\n` +
            `    color: #ffffff !important;\n` +
            `}`;
    }

    function insertStyle() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.type = 'text/css';
        style.textContent = buildStyleContent() + (isScottBlog ? `
            /* The captured Kubrick theme paints the white article using a
               repeated JPEG; preserve the separate decorative header image. */
            html body, html body #page { background-color: #121212 !important; }
            html body #page { background-image: none !important; }
            html body #headerimg, html body #headerimg h1,
            html body #headerimg h1 a, html body #headerimg .description {
                color: #fff !important;
            }
            html body #headerimg .description font { color: inherit !important; }
        ` : '');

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
            styleObserver = new MutationObserver(() => {
                if (isEnabled && !document.getElementById(STYLE_ID)) {
                    insertStyle();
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

    function enableForceDarkMode() {
        if (isEnabled) {
            return;
        }
        isEnabled = true;
        // At document-start, even the root can be absent. Do not leave the
        // toggle enabled after a failed insertion; install once the DOM exists.
        if (!document.documentElement) {
            document.addEventListener('DOMContentLoaded', () => {
                if (isEnabled) {
                    insertStyle();
                    ensureObserver();
                }
            }, { once: true });
            return;
        }
        insertStyle();
        ensureObserver();
    }

    function disableForceDarkMode() {
        if (!isEnabled) {
            return;
        }
        isEnabled = false;
        removeStyle();
        stopObserver();
    }

    function toggleForceDarkMode() {
        if (isEnabled) {
            disableForceDarkMode();
        } else {
            enableForceDarkMode();
        }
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
        // Android Edge's native dark theme leaves these documented sites light.
        // Keep desktop Dark Reader (and normal desktop appearance) independent.
        if (/^(?:www\.)?(?:smithsonianmag\.com|echo\.ls)$/i.test(location.hostname) &&
            typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) return true;
        const matches = getUserScriptMatches().filter((matchPattern) => !isCatchAllMatch(matchPattern));
        if (matches.length === 0) {
            return false;
        }
        const currentUrl = window.location.href;
        return matches.some((matchPattern) => matchPatternToRegExp(matchPattern).test(currentUrl));
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    function createFloatingToggleButton() {
        if (!document.body) return;
        const toggleButton = document.createElement('button');
        toggleButton.type = 'button';
        toggleButton.textContent = '☽';
        function updateButtonAppearance() {
            toggleButton.setAttribute('aria-pressed', String(isEnabled));
            toggleButton.title = isEnabled ? 'Force Dark Mode is ON (click to disable)' : 'Force Dark Mode is OFF (click to enable)';
        }
        toggleButton.addEventListener('click', (event) => {
            event.preventDefault();
            toggleForceDarkMode();
            updateButtonAppearance();
        });
        updateButtonAppearance();
        registerFloatingButton('dark', toggleButton);
    }

    onDocumentReady(createFloatingToggleButton);

    if (shouldAutoEnableForUrl() || (isScottBlog && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        enableForceDarkMode();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
