// ==UserScript==
// @name         All Go InternetArchive Redirect
// @namespace    http://tampermonkey.net/
// @version      2026-12-28_1.3.31
// @description  Add a quick Internet Archive action in the shared floating menu and mark Archive Today links.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AllGoInternetArchive.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AllGoInternetArchive.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=web.archive.org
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
})({"name":"All Go InternetArchive Redirect","version":"2026-12-28_1.3.31","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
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

    // Ensure execution only in the top-level window
    if (window.self !== window.top) {
        return;
    }
    if (floatingMenuForbiddenHost()) return;

    const hostname = window.location.hostname.toLowerCase();
    // Keep publisher hosts in sync with ArchiveToday.user.js.
    const archiveTodayHosts = new Set([
        'archive.is',
        'archive.ph',
        'nymag.com',
        'www.404media.co',
        'www.bloomberg.com',
        'www.economist.com',
        'www.ft.com',
        'www.nature.com',
        'www.newscientist.com',
        'www.newyorker.com',
        'www.nytimes.com',
        'www.theatlantic.com',
        'www.wired.com',
        'www.wsj.com',
    ]);
    // Generated from the public UnWall directory by scripts/update-unwall.py.
    const unwallDomains = new Set('11freunde.de 20minutes.fr 20minutos.es 21news.be 24heures.ch 360dx.com 4029tv.com 404media.co 60millions-mag.com 9to5google.com 9to5mac.com 9to5toys.com aachener-zeitung.de aamulehti.fi aargauerzeitung.ch abajournal.com abc.es abc.net.au abcmais.com abendblatt.de abendzeitung-muenchen.de abovethelaw.com abqjournal.com abril.com.br acadienouvelle.com actu-environnement.com actu.fr ad.nl adage.com addisonindependent.com adelaidenow.com.au adformatie.nl adn.com adweek.com aefinfo.fr aerokurier.de aerztezeitung.de afr.com africaintelligence.com africaintelligence.fr aftenposten.no aftermath.site aftonbladet.se aip.org airmail.news aisnenouvelle.fr ajc.com al-monitor.com al.com algonquinbeyond.com aljazeera.com allafrica.com allgaeuer-zeitung.de allgemeine-zeitung.de alternatives-economiques.fr amarillo.com ambito.com americanaffairsjournal.org americanbanker.com americanpurpose.com americastestkitchen.com anandabazar.com aoc.media apnews.com apollo-magazine.com app.com ara.cat arabalears.cat arabianbusiness.com architecturaldigest.com arcinfo.ch argaam.com argusleader.com arkansasonline.com arstechnica.com artforum.com artnet.com artsprofessional.co.uk as.com as.es asahi.com asia.nikkei.com atavist.com athensreviewofbooks.com atlantico.fr augsburger-allgemeine.de augustachronicle.com australianjewishnews.com auto-motor-und-sport.de auto-swiat.pl autocar.co.uk autofinancenews.net autohebdo.de autohebdo.fr autohebdo.it autohebdo.jp autohebdo.nl autohebdo.pl autohebdof1.com automobilwoche.de autonews.com autoplus.fr autosport.com axios.com azcentral.com backpacker.com balkaninsight.com baltimoresun.com bangkokpost.com barandbench.com barrons.com baseballamerica.com battlecreekenquirer.com bauernzeitung.ch bazonline.ch bbc.co.uk bbc.com bd.nl beauxarts.com beleggersbelangen.nl belfasttelegraph.co.uk bendigoadvertiser.com.au benzinga.com beobachter.ch berliner-zeitung.de berlingske.dk bernerzeitung.ch betamtb.com betternutrition.com betterprogramming.pub bhaskar.com bicycling.com bienpublic.com bilan.ch bild.de billboard.com bisnow.com bizjournals.com bizwest.com blick.ch bloomberg.com bm-online.de bnd.com bndestem.nl boersen-zeitung.de bonappetit.com bonasavoir.ch bookriot.com booksandpublishing.com.au bordermail.com.au boredpanda.com boston.com bostonglobe.com bostonherald.com bostonmagazine.com bote.ch brainly.com brandonsun.com braunschweiger-zeitung.de bremgarterbezirksanzeiger.ch brisbanetimes.com.au britannica.com brusselstimes.com bt.no btc-echo.de buffalonews.com bulletinquotidien.fr burlingtonfreepress.com business-standard.com businessam.be businessdailyafrica.com businessday.co.za businessdesk.co.nz businessgreen.com businessinsider.com businessinsider.com.pl businessinsider.de businessinsider.jp businessinsider.nl businesslive.co.za businessoffashion.com businesspost.ie businesstimes.com.sg businesstoday.in buzzfeed.com buzzfeednews.com cadenaser.com cafe.com cairnspost.com.au calgaryherald.com cambiocolombia.com canarias7.es canberratimes.com.au cannabiz.com.au cantonrep.com capecodtimes.com capital.bg capital.de capital.fr capitalaberto.com.br capitalgazette.com caravanmagazine.in cardiologie-pratique.com cargofacts.com cartacapital.com.br catholicherald.co.uk causeur.fr cbsnews.com cdt.ch cen.acs.org centralwesterndaily.com.au centrepresseaveyron.fr cerveauetpsycho.fr challenges.fr charentelibre.fr charliehebdo.fr charlotteobserver.com chicago.suntimes.com chicagobusiness.com chicagotribune.com chieftain.com chillicothegazette.com christianitytoday.com chronicle.com chunichi.co.jp churchtimes.co.uk cicero.de cincinnati.com citywire.com clareecho.ie clarin.com clarionledger.com cleaneatingmag.com cleveland.com climatechangenews.com climbing.com cmjornal.pt cnbc.com cnn.com cntraveler.com cnv-medien.de codesports.com.au coloradoan.com coloradopolitics.com columbian.com columbiatribune.com commentary.org commercialappeal.com commercialobserver.com commercialtyrebusiness.com computerweekly.com connaissancedesarts.com connexionfrance.com cope.es cornwallreports.co.uk correiodopovo.com.br corren.se correofarmaceutico.com corriere.it corriereadriatico.it corrieredellosport.it cosmopolitan.com cosmopolitan.fr countryliving.com courant.com courier-journal.com couriermail.com.au courrier-picard.fr courrierinternational.com craftscouncil.org.uk crainscleveland.com crainsdetroit.com crainsgrandrapids.com crainsnewyork.com crikey.com.au cronista.com crusoe.com.br csmonitor.com cspdailynews.com ctinsider.com ctpost.com curbed.com cw.com.tw cyclingnews.com dagen.no dagensmedicin.se dagsavisen.no dailyadvertiser.com.au dailycaller.com dailyherald.com dailyliberal.com.au dailymail.co.uk dailymail.com dailymaverick.co.za dailypress.com dailyrecord.co.uk dailysabah.com dailysceptic.org dailystar.co.uk dailytelegraph.com.au dallasnews.com dasinvestment.com dawn.com daytondailynews.com deadline.com decanter.com defector.com deia.eus delawareonline.com delish.com democratandchronicle.com demorgen.be denhaagcentraal.net denik.cz denikn.cz dennikn.sk denvergazette.com denverpost.com derbund.ch derfreiaemter.ch derpatriot.de derstandard.at desertsun.com desmoinesregister.com destentor.nl detroitnews.com df.cl dhnet.be di.se diabeteshealth.co.in diariocordoba.com diariocorreo.pe diariodemallorca.es diariodenavarra.es diariodesevilla.es diariodonordeste.verdesmares.com.br diariomedico.com diariosur.es diariovasco.com die-tagespost.de diegruene.ch diepresse.com digiday.com digiday.jp diplomatique.org.br discovermagazine.com dispatch.com dk-online.de dn.no dn.pt dn.se dna.fr dnevnik.bg document.no doorbraak.be drapersonline.com dronedj.com dvhn.nl dwell.com e24.no eadt.co.uk eastbaytimes.com eastwest.eu eater.com echo-online.de echoancenis.fr echoduberry.fr economictimes.com economictimes.indiatimes.com economist.com ecran-total.fr ed.nl editorialedomani.it edmontonjournal.com edweek.org ekuriren.se elcomercio.es elcomercio.pe elconfidencial.com elcorreo.com eldeber.com.bo eldia.es eldiario.es eldiarioar.com eldiariomontanes.es eleconomista.com.ar eleconomista.es electrek.co elespanol.com elespectador.com elfinancierocr.com elindependiente.com elle.com elle.fr elledecor.com elmercurio.com elmundo.es elnacional.com elnortedecastilla.es elnuevoherald.com elobservador.com.uy elpais.com elpais.com.uy elpais.es elperiodico.com elpuntavui.cat eltiempo.com eltribuno.com eluniversal.com.mx eluniverso.com em.com.br emma.de endpoints.news energeia.nl energyvoice.com engadget.com engineersireland.ie english.hani.co.kr enotes.com enterprisenews.com entrepreneur.com epaper.indiatimes.com epe.es epicurious.com epoch.org.il escapecollective.com espn.com esprit.presse.fr esquire.com estadao.com.br estrepublicain.fr eurogamer.net euroinvestor.dk euromoney.com euronews.com european-rubber-journal.com eurotransport.de eveningsun.com eviemagazine.com exame.com examiner.com.au expansion.com express.co.uk expressen.se expressnews.com expresso.pt falter.at farmersjournal.ie farodevigo.es fastcompany.com faz.net femmesdaujourdhui.be fieldandstream.com filmcomment.com finainews.com finance.si financialexpress.com financialpost.com firstthings.com flair.be flair.nl flamman.se floridatoday.com flugrevue.de flz.de fmrmagazine.com fnarena.com fnlondon.com focusplus.de fokus.se football-italia.net forbes.com forbes.pl forbes.sk forbes.ua foreignaffairs.com foreignpolicy.com fortune.com foxbusiness.com foxnews.com fr.de fraenkischertag.de franc-tireur.fr freep.com freiepresse.de freitag.de fresnobee.com frieze.com ft.com ftm.eu ftm.nl fuw.ch ga.de gainesville.com gauchazh.clicrbs.com.br gaytimes.com gazetadopovo.com.br gazette.com gazzetta.it gbnews.com gea.de geelongadvertiser.com.au gelderlander.nl gelocal.it genomeweb.com geo.de gestion.pe glassdoor.com glitz.paris globes.co.il globo.com glossy.co gocomics.com goerie.com goettinger-tageblatt.de goldcoastbulletin.com.au golem.de golf.com goodhousekeeping.com gothamcity.ch gothamcity.fr gothamist.com goupstate.com gplanet.co.il gq.com gramophone.co.uk grandprix.info granta.com grassrootsmotorsports.com greenbaypressgazette.com greenvilleonline.com groene.nl ground.news grubstreet.com gruporeforma.com gulfcoastnewsnow.com gulfnews.com gutepillen-schlechtepillen.de gva.be haaretz.co.il haaretz.com haarlemsdagblad.nl halifaxherald.com haller-kreisblatt.de handelsblatt.com handelszeitung.ch harpers.org harpersbazaar.com hartenergy.com hartfordbusiness.com harzkurier.de hautanjou.fr hawaiitribune-herald.com haz.de hbook.com hbr.org hbrtaiwan.com hbvl.be hcn.org hd.se heatmap.news heidi.news heise.de henleystandard.co.uk heraldnews.com heraldo.es heraldsun.com.au heraldtribune.com hillsdale.net hilltimes.com himalmag.com hindustantimes.com historischnieuwsblad.nl historyextra.com historytoday.com hln.be hochparterre.ch hola.com honest-broker.com hotnews.ro housebeautiful.com houstonchronicle.com hoy.es hpdetijd.nl hs.fi hsfo.dk hsj.co.uk huffingtonpost.co.uk huffingtonpost.com huffingtonpost.it huffpost.com huisartsvandaag.nl humanite.fr humo.be hurriyetdailynews.com iai.tv ibj.com ideal.es idnes.cz idowa.de if.com.au iflr.com iflscience.com igen.fr ign.com ikz-online.de ilfattoquotidiano.it ilfoglio.it ilgazzettino.it ilgiorno.it ilglobo.com illawarramercury.com.au ilmanifesto.it ilmattino.it ilmessaggero.it ilrestodelcarlino.it ilsecoloxix.it ilsole24ore.com iltelegrafolivorno.it iltirreno.it impactalpha.com impactloop.com impactloop.se inc.com inc42.com independent.co.uk independent.ie indianexpress.com indiatoday.in indystar.com inews.co.uk infolibre.es informacion.es infzm.com inquirer.com inscript.me insidehighered.com insideindianabusiness.com insidermonkey.com insiderwire.com insights.citeline.com intelligenceonline.com intelligenceonline.fr intelligentinvestor.com.au interestingengineering.com internationalepolitik.de internationalinvestment.net internationaltaxreview.com internazionale.it investing.com investmentnews.com investmentweek.co.uk investors.com investorschronicle.co.uk ipe.com ipolitics.ca iraqoilreport.com irishexaminer.com irishmirror.ie irishnews.com irishtimes.com is.fi italian.tech italiaoggi.it jacksonville.com jacobin.com jacobin.de japantimes.co.jp jazzwise.com jerseyeveningpost.com jewishinsider.com jgnt.co joc.com jornaldocomercio.com journaldemillau.fr journaldemontreal.com journaldequebec.com journaldunet.com journalnow.com journalstar.com jpost.com jsonline.com kalkinemedia.com kansas.com kansascity.com kathimerini.gr kcci.com kcra.com kentucky.com ketv.com key.aero keymilitary.com keymodelworld.com kinotico.es kitsapsun.com kleinezeitung.at kmbc.com kn-online.de knack.be knoxnews.com koat.com koco.com kommersant.ru komputerswiat.pl koreaherald.com koreatimes.co.kr krautreporter.de kristeligt-dagblad.dk ksbw.com ksta.de ktipp.ch kurier.at kw.be kyivpost.com la-croix.com labusinessjournal.com lacote.ch ladepeche.fr ladiaria.com.uy lagaceta.com.ar lagazettedemontpellier.fr lagazettedenimes.fr lalettre.fr lalibre.be lalsace.fr lamanchelibre.fr lamontagne.fr lanacion.com.ar lanazione.it lance.com.br lanouvellerepublique.fr lansingstatejournal.com lanuovasardegna.it lapost.com lapresse.ca laprovincia.es larazon.es lardennais.fr larenaissancehebdo.fr larep.fr larepublica.co larepubliquedespyrenees.fr largus.fr larioja.com lasegunda.com lasemainedespyrenees.fr lasprovincias.es lastampa.it lasvegasadvisor.com lasvegassun.com lataco.com latercera.com latimes.com lavanguardia.com lavenir.net laverdad.es lavialibera.it lavoixdelain.fr lavoixdunord.fr lavoz.com.ar lavozdegalicia.es lavozdigital.es law.com lc.nl le-pays.fr le1hebdo.fr lebanonlocalnews.com leberry.fr lecho.be lechorepublicain.fr lecourriercauchois.fr lecourrierdelamayenne.fr lecourrierdesstrateges.fr ledauphine.com ledevoir.com lefigaro.fr legalbites.in legrandcontinent.eu lehighvalleylive.com leidschdagblad.nl lejdc.fr lejdd.fr lejsl.com lemagit.fr lemessager.fr lemonde.fr lenordvaudois.ch lenouveleconomiste.fr lenouvelliste.ch leparisien.fr lepoint.fr lepopulaire.fr leprogres.fr lequipe.fr lequotidiendumedecin.fr lequotidiendupharmacien.fr lerevenu.com lesaffaires.com lescienze.it lesechos.fr lesinrocks.com lesoir.be lesoleil.com lesportiudecatalunya.cat lessor.org lest-eclair.fr letelegramme.fr letemps.ch levante-emv.com leveil.fr levernews.com levif.be lexpress.fr libelle.be libelle.nl liberation-champagne.fr liberation.fr libertaddigital.com libertiesjournal.com libraryjournal.com liga.net limburger.nl limelight-arts.com.au limesonline.com lindependant.fr literaryreview.co.uk livelaw.in livemint.com livescience.com lkz.de ln-online.de lne.es lobservateur.fr loebclassics.com loeildelaphotographie.com lohud.com loksatta.com lopinion.fr losandes.com.ar lrb.co.uk luatkhoa.net lubbockonline.com lunion.fr luxurydaily.com luzernerzeitung.ch lvz.de lydogbilde.no lydogbillede.dk lyonne.fr lz.de macg.co macrobusiness.com.au madison.com madraspaper.com main-echo.de mainpost.de makorrishon.co.il mallorcazeitung.es mamamia.com.au manager-magazin.de managingip.com manilatimes.net manoramaonline.com mansfieldnewsjournal.com marca.com margriet.nl marketnews.com marketscreener.com marketwatch.com masslive.com maz-online.de mcall.com mcclatchydc.com mediabask.eus mediapart.fr medieninsider.com mediterraneodigital.com medium.com medonet.pl medpagetoday.com medscape.com menorca.info menshealth.com mensjournal.com mercurynews.com meretmarine.com merkur.de metro.co.uk mexiconewsdaily.com mg.co.za miamiherald.com mid-day.com middleeasteye.net midilibre.fr milanofinanza.it milenio.com military.com mims.com mining-journal.com mirror.co.uk mittelbayerische.de mlive.com modernhealthcare.com modernrailways.com modernretail.co monacomatin.mc monocle.com montgomeryadvertiser.com montrealgazette.com morgenbladet.no morgenpost.de motherjones.com motorradonline.de motorsportmagazine.com moustique.be mt.de mundodeportivo.com muse.jhu.edu museumsassociation.org musicomh.com mv-voice.com myanmar-now.org mynbc5.com mz.de nachrichten.at nacion.com naiz.eus narcity.com natgeomedia.com nation.africa nationalgeographic.com nationalgeographic.com.es nationalgeographic.it nationalgeographic.nl nationalobserver.com nationalpost.com nationalreview.com naturalgasworld.com nature.com nautil.us nbcnews.com ndtvprofit.com neuepresse.de newcastleherald.com.au newcriterion.com newleftreview.org newoxfordreview.org newportri.com newrepublic.com news-press.com news.com.au newsblues.com newscientist.com newsday.com newslaundry.com newsobserver.com newspicks.com newsroom.co.nz newstatesman.com newsweek.com newsweek.pl newyorker.com nextcity.org nhregister.com niagarafallsreview.ca nicematin.com nieuwsblad.be nj.com nn.de nola.com noordhollandsdagblad.nl nordjyske.dk nordlittoral.fr nordsee-zeitung.de northerndailyleader.com.au northjersey.com norwichbulletin.com notebookcheck.biz noticiasdealava.eus noticiasdegipuzkoa.eus noticiasdenavarra.com nouvelobs.com novethic.fr noz.de npr.org nrc.nl nrpyrenees.fr nrz.de nsctotal.com.br ntnews.com.au ntz.de nu.nl nv.ua nw.de nwaonline.com nwitimes.com nwzonline.de nybooks.com nydailynews.com nymag.com nypost.com nypost.djservices.io nysun.com nyteknik.se nytimes.com nzgeo.com nzherald.co.nz nzz.ch oakridger.com observador.pt observer.co.uk observer.com ocala.com ocbj.com ocregister.com odt.co.nz ogj.com oklahoman.com oko.press ole.com.ar omaha.com onet.pl onlineathens.com opopular.com.br opovo.com.br oprahdaily.com orangebloods.com oregonlive.com orlandosentinel.com ostdeutscheallgemeine.com ostsee-zeitung.de ottawacitizen.com otz.de ouest-france.fr outdoorlife.com outlookbusiness.com outlookindia.com outsideonline.com ovb-online.de overwaar.de oxygenmag.com palermotoday.it palmbeachpost.com paloaltoonline.com parade.com paris-normandie.fr parismatch.be parismatch.com parkiet.com parool.nl pastemagazine.com patriotledger.com pb.pl pbn.com pcgamer.com pebmed.com.br pennlive.com perspectivemedia.com petitbleu.fr pharmaceutical-journal.com philanthropy.com phillymag.com philomag.com philomag.de philonomist.com philosophynow.org physicsworld.com pilotonline.com pionline.com pitchfork.com pjstar.com plasticsnews.com ploetzblog.de pmg.be pnj.com pnp.de pokerindustrypro.com policinginsight.com politicaexterior.com politico.com politico.eu politiken.dk polityka.pl polygon.com popsci.com popularmechanics.com post-gazette.com postandcourier.com postcrescent.com pourlascience.fr pourleco.com precisionmedicineonline.com prensa.com prephoops.com pressandjournal.co.uk pressconnects.com pressenterprise.com pressgazette.co.uk prevention.com professionaladviser.com professionalpensions.com profi.de profil.at project-syndicate.org propublica.org prospectmagazine.co.uk provecho.co providencejournal.com proxcskiing.com psychologie-heute.de publico.es publico.pt publishersweekly.com puck.news punters.com.au pv-digest.de pzc.nl qcintel.com qpbriefing.com quadrant.org.au quechoisir.org quest.nl quickmath.com quora.com quotidiano.net quotidianodipuglia.it qz.com racenet.com.au racketmn.com racquetmag.com radiotimes.com rampart.news rapporteur.com rawstory.com rd.nl recordonline.com redding.com reforma.com reforme.net registerguard.com reporter.lu reporternews.com repubblica.it republicain-lorrain.fr researchprofessionalnews.com restaurantbusinessonline.com retreadingbusiness.com reuters.com reviewjournal.com revistaoeste.com revue21.fr revueconflits.com rheinpfalz.de richmond.com riotimesonline.com rnd.de roadandtrack.com rockdelux.com rojadirectamas.com rollingstone.com romania-insider.com rotowire.com rp-online.de rp.pl rte.ie rtoinsider.com rubbernews.com rugbypass.com rugbyrama.fr ruhrnachrichten.de rundschau-online.de runnersworld.com saarbruecker-zeitung.de sabado.pt sacbee.com saechsische.de sandiegouniontribune.com santa.lv savannahnow.com sbnation.com scholastic.com schweizermonat.ch science-et-vie.com science.org sciencenews.org sciencesetavenir.fr scientific.net scientificamerican.com scmp.com scotsman.com screendaily.com scroll.in sctimes.com sdbj.com seacoastonline.com seafoodsource.com seattletimes.com seekingalpha.com semafor.com semana.com serenitymarkets.com sfchronicle.com sfstandard.com sfvbj.com shreveportbossieradvocate.com shrm.org shz.de si.com siliconrepublic.com silive.com sinarharian.com.my skepticalinquirer.org skimag.com sky.it slate.com slideshare.net slj.com sloanreview.mit.edu smartcompany.com.au smh.com.au sn.at sobrief.com sofrep.com solarserver.de solicitorsjournal.com sourcingjournal.com southbendtribune.com southcoasttoday.com southernstar.ie southwarknews.co.uk spaceexplored.com speakup.it spectator.com spectator.com.au spectator.org spectrejournal.com spektrum.de speld.nl spglobal.com spiegel.de spiked-online.com splainer.in splinter.com spokesman.com sportico.com sportsbusinessjournal.com springermedizin.de stabmag.com standaard.be standard.co.uk standard.net.au standardmedia.co.ke standcolumbia.org star-telegram.com staradvertiser.com startribune.com statesman.com statesmanjournal.com statnews.com status.news stcatharinesstandard.ca stereogum.com stern.de stimme.de stltoday.com stocknews.com straitstimes.com strategies.fr stratford-herald.com stripes.com study.com stuff.co.nz stylist.co.uk subscriptioninsider.com sudinfo.be sudouest.fr sueddeutsche.de suedkurier.de sun-sentinel.com sundaypost.com suomensotilas.fi supchina.com superdeporte.es sustainableviews.com svd.se swarajyamag.com sydsvenskan.se syracuse.com t-nation.com ta.no table.media tagblatt.ch tagesanzeiger.ch tagesschau.de tagesspiegel.de talkingpointsmemo.com tallahassee.com tampabay.com tarnkappe.info taxscan.in tcpalm.com tdg.ch teachingprofessor.com teachingtimes.com techinasia.com technologyreview.com techtarget.com telecompaper.com telegraaf.nl telegram.com telegram.hr telegraph.co.uk telerama.fr telva.com tennessean.com tes.com tetu.com texasmonthly.com the-american-interest.com the-decoder.com the-fence.com the-independent.com the-londoner.co.uk the-past.com the-scientist.com the-star.co.ke the-tls.com the42.ie theadvocate.com theadvocate.com.au theage.com.au theamericanconservative.com theamericanscholar.org theankler.com theartnewspaper.com theathletic.com theatlantic.com theaustralian.com.au thebaffler.com thebanker.com thebanner.com thebell.io theblaze.com thebookseller.com thebulletin.org thebulwark.com thecapitalistmag.com thecaterer.com thechronicle.com.au thecitizen.co.tz theconversation.com thecore.in thecourier.co.uk thecourier.com.au thecritic.co.uk thecut.com thedailybeast.com theday.com thediplomat.com thedispatch.com thedriftmag.com theepochtimes.com thefashionlaw.com thefederal.com theferret.scot thefp.com thefranklinnewspost.com thegardenisland.com thegardnernews.com theglobeandmail.com theguardian.com theheadline.jp thehill.com thehindu.com thehindubusinessline.com thehub.ca theijf.org theindianalawyer.com theinformation.com theintercept.com theirishfield.ie thejakartapost.com thejc.com thejuggernaut.com thekitchn.com thelampmagazine.com thelawyer.com theleaflet.in theledger.com theloadstar.com thelogic.co themandarin.com.au themarker.com themarket.ch themercury.com.au themonthly.com.au themoscowtimes.com thenation.com thenational.scot thenationalnews.com thenationalpulse.com thenewatlantis.com thenewslens.com thenewsminute.com thenewworld.co.uk thepeterboroughexaminer.com thepointmag.com thepost.co.nz thepress.co.nz theprovince.com theqt.online thequint.com therealdeal.com therecord.com thesaturdaypaper.com.au theschooloflife.com thescottishsun.co.uk thespec.com thestage.co.uk thestar.com thestate.com thesun.co.uk thesun.ie thetablet.co.uk thetablet.org thetimes.co.uk thetimes.com thetimesherald.com theurbandeveloper.com theverge.com theweek.com thewest.com.au thewrap.com thisismoney.co.uk thueringer-allgemeine.de tidningenridsport.se tijd.be tijorifinance.com time.com timesfreepress.com timeshighereducation.com timeslive.co.za timesofindia.indiatimes.com timesunion.com tirebusiness.com tlz.de tokyo-np.co.jp toledoblade.com tomshardware.com toolshero.com topagrar.com torontosun.com totalfootballanalysis.com towardsdatascience.com townandcountrymag.com townsvillebulletin.com.au trailrunnermag.com tri-cityherald.com triathlete.com tribune.com.pk tribunedelyon.fr tribuneindia.com trouw.nl truckandbusnews.net tubantia.nl tucson.com tulsaworld.com tuttosport.com tvnewscheck.com twincities.com tygodnikpowszechny.pl tyremanmagazine.com ultimahora.es undercurrentnews.com unherd.com united.no uol.com.br usatoday.com usinenouvelle.com usmagazine.com utech-polyurethane.com utilityweek.co.uk valeursactuelles.com valueresearchonline.com vancouversun.com vanityfair.com vanityfair.it variety.com varmatin.com vccircle.com vcstar.com vegetariantimes.com velikeprice.com vg.no vibilagare.se vice.com vikatan.com ville-rail-transports.com visegradinsight.eu vl.no vn.at vn.nl vogue.co.uk vogue.com vol.at volksfreund.de volkskrant.nl volksstimme.de vosgesmatin.fr vox.com vsin.com vulture.com waikatotimes.co.nz wapt.com warontherocks.com washingtonexaminer.com washingtonpost.com washingtonsun.com washingtontimes.com watchgeneration.fr watoday.com.au watson.ch waz.de wbaltv.com wbez.org wbjournal.com wcvb.com wdsu.com weekendavisen.dk weeklytimesnow.com.au wellandtribune.ca welt.de weltkunst.de weser-kurier.de wesh.com westcoastpreps.com westernadvocate.com.au westernjournal.com westernstandard.news westhawaiitoday.com wgal.com wickedlocal.com wiesbadener-kurier.de winnipegfreepress.com wired.com wisn.com wissenschaft.de wiwo.de wjcl.com wlky.com wlwt.com wmtw.com wmur.com wohleranzeiger.ch womenshealth.de womenshealthmag.com womensrunning.com wonderzine.com worldeconomics.com worldview.ranenetwork.com wp.de wpbf.com wr.de wsj.com wtae.com wvtm13.com wwd.com wxii12.com wyborcza.biz wyborcza.pl wyff4.com wysokieobcasy.pl wz-net.de xakep.ru xiaohu.ai yahoo.com ydr.com ynet.co.il yogajournal.com yorkshirepost.co.uk zeit.de zeitzeichen.net zerohedge.com'.split(' '));
    function useUnwall(u) {
        return u.protocol === 'https:' && !u.port && !u.username && !u.password &&
            (unwallDomains.has(u.hostname) || unwallDomains.has(u.hostname.replace(/^www\./,''))) &&
            u.pathname !== '/' && !/^\/(?:login|signin|sign-in|account|auth|oauth|checkout|subscribe|settings|logout|password)(?:\/|$)/i.test(u.pathname) &&
            !/[?&](?:token|access_token|code|password|session|signature|key)=/i.test(u.search);
    }
    function redirectOnce(target) {
        const source = window.location.href;
        const history = window.history;
        if (window.self !== window.top || history.state?.tmArticleSource === source ||
            window.performance?.getEntriesByType?.('navigation')[0]?.type === 'back_forward') return;
        // Assign only after load, otherwise Chromium can replace the publisher entry.
        try { history.replaceState({...history.state, tmArticleSource:source}, '', source); } catch {}
        let left = false;
        window.addEventListener('pagehide', () => { left = true; }, {once:true});
        const go = () => {
            if (!left && window.location.href === source) window.location.assign(target);
        };
        if (document.readyState === 'complete') go();
        else window.addEventListener('load', () => window.setTimeout(go, 0), {once:true});
    }

    const current = new URL(window.location.href);
    // Existing two scripts own their original publisher domains.
    const waybackHosts = new Set('fortune.com nautil.us www.australiangeographic.com.au www.bbc.com www.cnbc.com www.lrb.co.uk www.scientificamerican.com www.rawstory.com www.scmp.com www.smh.com.au www.thetimes.com www.theverge.com www.washingtonpost.com'.split(' '));
    if (!archiveTodayHosts.has(hostname) && !waybackHosts.has(hostname) && useUnwall(current)) {
        redirectOnce('https://unwall.app/' + current.href.slice(8).split('#')[0]);
    }
    function nextReader(href) {
        let u = new URL(href);
        const reader = u.hostname === 'unwall.app';
        for (let i=0; i<6; i++) {
            if (u.hostname === 'unwall.app') {
                const raw = u.pathname.slice(1).replace(/^https?:\/\//i,'') + u.search;
                if (!/^[a-z0-9.-]+\.[a-z]+\//i.test(raw)) return null;
                u = new URL('https://' + raw);
            } else if (u.hostname === 'web.archive.org') {
                const m = u.pathname.match(/^\/(?:web\/[^/]+\/)?(https?:\/\/.+)$/);
                if (!m) return null;
                u = new URL(m[1] + u.search);
            } else if (/^archive\.(is|today|ph|fo|li|md|vn)$/.test(u.hostname)) {
                const raw = u.searchParams.get('url') || u.searchParams.get('q');
                if (!/^https?:\/\//i.test(raw)) return null;
                u = new URL(raw);
            } else {
                if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
                u.hash = '';
                if (!reader && useUnwall(u)) return 'https://unwall.app/' + u.href.slice(8);
                return archiveTodayHosts.has(u.hostname)
                    ? 'https://archive.is/submit/?url=' + encodeURIComponent(u.href)
                    : 'https://web.archive.org/' + u.href;
            }
        }
        return null;
    }

    const excludedHosts = new Set(['web.archive.org', 'archive.is', 'archive.ph']);

    if (excludedHosts.has(hostname)) {
        return;
    }

    const archiveTodayIconUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAABTVBMVEX///8AAADz8/Pr6+vj4+Pw8PD29vaB//94eHheXl5vb2++vr6lpaUvLy9HR0d6///Y2NhlZWWfn58RERGIiIh+fn5YWFgjIyNMTExRUVGWlpbHx8ewsLAcHBySfI4wKy8iRSwtSDlgS1TVztGgkKAFDQVKuFx9/6QZQCN4+a8xck1WvY1n7b0cSjk4Jip0aXQmbyV//4qF/5ssYzVawXiF/8gTLx6B/+Ne2bljzmJw5310/6Fs66skUjyN//Yra1wQOhA5gTkgSSASLBNMl1tp4YZn3o9p1aUPJBkva1Nj08Bh4M46Kzps9mx8/3xTtWM4fkhAk2RKn3tBkHIZQj1y/95d39tvV1lCmkKK/51Gn1KB/9MKMREaPzaVgZBd2HsmOztSpnR0/8BMODho375AkYI4jo4QJyFStKpWtJEpcnIYCg4jVFACGhhImJUNUiOiAAAB30lEQVQ4jW2T+1+aUBjGX0Q5igReV97KrQhwUaOGp8202sxLhVlJuzDdshmtWf//j6MUGpfnBz7nvOd7nsP7wAGwlCACBY6i4RDpVQSSznoqHexge1CxDNDgVSqcTcyr8Xg0Grz/lQ3QVNbnwFAsLMzHi6GlXNgjMr9QyNpAJMMGncDEk2Hbbsl3AkDR6qE0H9uRLK+UCeL1m9V5NeIQM2CNXxdEqfJ2Q96cVUPO0vNz652yvfNeUKsq3k1TNvDisMV/UD7uCDVpr97A+4QPWD1QDj99bh61Wu1OVz4+2fQCp5rWU8Szfr9/fnHZwGiQcAPkQU/T1g+3BUkaj+tYx1df3MDa157Wa54ptZog6dWGjrlFN7CsKcq370fWftVodJGlgRvI/xBFsVMVxXK5LPPD4WCQdgOjn4IgNVtjVTUwqj85/HIDBSuB2vX10ysaWEaY4248bfKS1UB33G7v/j6eoAZ3m/IAo3Njr0JUJpPbiWnecVzaF3Wp3t34c2ElgIbocWrGfQDwho47WOfu7zh0T/s/FsBfK2IZnUzR1UMGggAYlfan5sOjeUNBMABAFpliwal6AIqh2ViSpmNsLp/wAVSMTTKUPS9kc2zx+Z90APKFtiH473YHXv/8DPgHzf5GQr2yBUMAAAAASUVORK5CYII=';
    const archiveTodayIconSymbol = Symbol('archiveTodayIconElement');

    function createArchiveTodayIconWrapper() {
        const wrapper = document.createElement('span');
        wrapper.className = 'agi-archive-today-icon';
        wrapper.style.display = 'inline-block';
        wrapper.style.verticalAlign = 'middle';
        wrapper.style.lineHeight = '1';
        wrapper.style.margin = '0 4px';
        
        const icon = document.createElement('img');
        icon.src = archiveTodayIconUrl;
        icon.alt = 'Archive Today';
        icon.style.width = '16px';
        icon.style.height = '16px';
        icon.style.borderRadius = '2px';
        icon.style.display = 'block';
        icon.style.margin = '0';

        wrapper.appendChild(icon);
        return wrapper;
    }

    function removeArchiveTodayIcon(link) {
        const existing = link[archiveTodayIconSymbol];
        if (existing) {
            if (typeof existing.remove === 'function') {
                existing.remove();
            } else if (existing.parentNode) {
                existing.parentNode.removeChild(existing);
            }
            delete link[archiveTodayIconSymbol];
        }
    }

    function addArchiveTodayIcon(link) {
        if (link[archiveTodayIconSymbol]) {
            return;
        }

        const wrapper = createArchiveTodayIconWrapper();
        link.insertBefore(wrapper, link.firstChild);
        link[archiveTodayIconSymbol] = wrapper;
    }

    function updateArchiveTodayIcon(link) {
        if (!(link instanceof HTMLAnchorElement)) {
            return;
        }

        const href = link.getAttribute('href');
        if (!href) {
            removeArchiveTodayIcon(link);
            return;
        }

        let url;
        try {
            url = new URL(href, document.baseURI);
        } catch (error) {
            removeArchiveTodayIcon(link);
            return;
        }

        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            removeArchiveTodayIcon(link);
            return;
        }

        const linkHost = url.hostname.toLowerCase();
        if (archiveTodayHosts.has(linkHost)) {
            addArchiveTodayIcon(link);
        } else {
            removeArchiveTodayIcon(link);
        }
    }

    function updateArchiveTodayIconsInRoot(root) {
        if (!root || typeof root.querySelectorAll !== 'function') {
            return;
        }

        const links = root.querySelectorAll('a[href]');
        for (let i = 0; i < links.length; i += 1) {
            updateArchiveTodayIcon(links[i]);
        }
    }

    function processAddedNode(node) {
        if (!node || node.nodeType !== Node.ELEMENT_NODE || node.closest?.('mjx-container')) {
            return;
        }

        const element = node;
        const tagName = element.tagName ? element.tagName.toUpperCase() : '';
        if (tagName === 'A' && element.hasAttribute('href')) {
            updateArchiveTodayIcon(element);
        }

        updateArchiveTodayIconsInRoot(element);
    }

    function initializeArchiveTodayLinkIcons() {
        if (!document.body) {
            return;
        }

        updateArchiveTodayIconsInRoot(document);

        const observer = new MutationObserver((mutationsList) => {
            for (let i = 0; i < mutationsList.length; i += 1) {
                const mutation = mutationsList[i];
                // MathJax renderer mutations do not add outbound article links.
                if (mutation.target?.closest?.('mjx-container')) continue;
                if (mutation.type === 'childList') {
                    const addedNodes = mutation.addedNodes;
                    for (let j = 0; j < addedNodes.length; j += 1) {
                        processAddedNode(addedNodes[j]);
                    }
                } else if (mutation.type === 'attributes' &&
                           mutation.attributeName === 'href' &&
                           mutation.target &&
                           mutation.target.tagName &&
                           mutation.target.tagName.toUpperCase() === 'A') {
                    updateArchiveTodayIcon(mutation.target);
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['href'],
        });
    }

    function onDocumentReady(callback) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', callback, { once: true });
        } else {
            callback();
        }
    }

    onDocumentReady(initializeArchiveTodayLinkIcons);

    if (floatingMenuDisabled()) return;

    function createFloatingGoButton() {
        if (!document.body) {
            return;
        }

        const goButton = document.createElement('button');
        goButton.type = 'button';
        goButton.textContent = '→';
        const destination = nextReader(window.location.href);
        if (!destination) return;
        goButton.title = new URL(destination).hostname;
        goButton.addEventListener('click', () => {
            const target = nextReader(window.location.href);
            if (target) window.location.assign(target);
        });
        registerFloatingButton('archive', goButton);
    }

    onDocumentReady(createFloatingGoButton);
})();

})();
// END TM SCRIPT EXECUTION GATE
