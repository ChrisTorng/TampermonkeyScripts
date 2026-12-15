// ==UserScript==
// @name         Responsive Scroll Position Indicator
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.4.9
// @description  Keep solid-gray scroll markers only for long, truly visible page and nested content.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ResponsiveScrollIndicator.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ResponsiveScrollIndicator.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        *://*/*
// @grant        GM_addStyle
// @run-at       document-idle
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
})({"name":"Responsive Scroll Position Indicator","version":"2026-12-16_1.4.9","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    const STYLE_ID = 'tm-scroll-indicator-style';
    const ROOT_BAR_ID = 'tm-scroll-indicator-root';
    const INDICATOR_CLASS = 'tm-scroll-indicator';
    const TRACK_CLASS = 'tm-track';
    const VIEWPORT_CLASS = 'tm-viewport';
    const BAR_WIDTH = 6;
    const isStaticHn = location.hostname === 'news.ycombinator.com';
    const PAGE_SCROLLER_EDGE_TOLERANCE_PX = 24;
    const MIN_VIEWPORT_HEIGHT_PX = BAR_WIDTH - 2;
    const MIN_VISIBLE_TRACK_PX = 12;
    const PAINT_SAMPLE_COUNT = 9;
    const PAINT_SAMPLE_X_FRACTIONS = [0.75, 0.5, 0.25];
    const UPDATE_INTERVAL_MS = 100;
    const SCAN_INTERVAL_MS = 30000;
    const ROOT_MUTATION_SCAN_INTERVAL_MS = 5000;
    const VISIBILITY_RATIO_THRESHOLD = 0.5;
    const MIN_EXPOSED_WIDTH_RATIO = 0.5;
    const SCROLLABLE_OVERFLOW_VALUES = new Set(['auto', 'scroll', 'overlay']);
    const CLIPPING_OVERFLOW_VALUES = new Set(['auto', 'scroll', 'overlay', 'hidden', 'clip']);

    let styleElement = null;
    let constructedStyleSheet = null;
    let styleReady = false;
    let rootIndicator = null;
    let rafToken = null;
    let scheduled = false;
    let viewportTop = 0;
    let viewportLeft = 0;
    let viewportHeight = 0;
    let viewportWidth = 0;
    let viewportScale = 1;
    let lastScanTime = 0;
    let pendingScan = false;
    let lastRootMutationScanTime = 0;
    const pendingScanRoots = new Set();

    const elementIndicators = new Map();

    function ensureStyle() {
        if (styleReady) {
            return;
        }

        const styleText = `
            .${INDICATOR_CLASS} {
                position: fixed !important;
                top: 0;
                left: 100%;
                right: auto;
                bottom: auto;
                width: auto;
                height: 100%;
                z-index: 2147483647;
                padding: 8px 1px 8px 0;
                box-sizing: border-box;
                pointer-events: none !important;
                mix-blend-mode: normal;
                transform: translateX(-100%);
                will-change: transform, top, left, height;
                backface-visibility: hidden;
            }

            .${INDICATOR_CLASS}.tm-root {
                /* The root track spans the visible viewport, not the page content. */
                margin: 0 !important;
                padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) 0 !important;
            }

            .${INDICATOR_CLASS} .${TRACK_CLASS} {
                position: relative;
                height: 100%;
                width: calc(${BAR_WIDTH}px / var(--tm-scroll-scale, 1));
                border-radius: calc(${BAR_WIDTH / 2}px / var(--tm-scroll-scale, 1));
                overflow: hidden;
            }

            .${INDICATOR_CLASS} .${VIEWPORT_CLASS} {
                position: absolute;
                left: calc(1px / var(--tm-scroll-scale, 1));
                width: calc(${BAR_WIDTH - 2}px / var(--tm-scroll-scale, 1));
                height: calc(${MIN_VIEWPORT_HEIGHT_PX}px / var(--tm-scroll-scale, 1));
                background-color: #c5c9ce !important;
                background-image: none !important;
                border-radius: calc(${(BAR_WIDTH - 2) / 2}px / var(--tm-scroll-scale, 1));
                box-shadow: none !important;
            }
        `;

        if (typeof GM_addStyle === 'function') {
            GM_addStyle(styleText);
            styleReady = true;
            return;
        }

        if (typeof CSSStyleSheet !== 'undefined'
            && 'adoptedStyleSheets' in document
            && 'replaceSync' in CSSStyleSheet.prototype) {
            try {
                constructedStyleSheet = new CSSStyleSheet();
                constructedStyleSheet.replaceSync(styleText);
                document.adoptedStyleSheets = [...document.adoptedStyleSheets, constructedStyleSheet];
                styleReady = true;
                return;
            } catch (error) {
                constructedStyleSheet = null;
            }
        }

        if (styleElement && styleElement.isConnected) {
            styleReady = true;
            return;
        }

        styleElement = document.getElementById(STYLE_ID);
        if (styleElement) {
            styleReady = true;
            return;
        }

        styleElement = document.createElement('style');
        styleElement.id = STYLE_ID;
        styleElement.textContent = styleText;
        document.head.appendChild(styleElement);
        styleReady = true;
    }

    function createIndicatorElement(id, isRoot) {
        if (!document.body) {
            return null;
        }

        const container = document.createElement('div');
        container.className = INDICATOR_CLASS;
        if (isRoot) {
            container.classList.add('tm-root');
        }
        if (id) {
            container.id = id;
        }
        container.dataset.tmScrollIndicator = 'true';
        container.setAttribute('translate', 'no');

        const track = document.createElement('div');
        track.className = TRACK_CLASS;

        const viewport = document.createElement('div');
        viewport.className = VIEWPORT_CLASS;

        track.appendChild(viewport);
        container.appendChild(track);
        // Keep the outer marker outside body margin and body-created fixed
        // containing blocks (for example a transformed article layout).
        (isRoot ? document.documentElement : document.body).appendChild(container);

        return {
            container,
            track,
            viewport
        };
    }

    function ensureRootIndicator() {
        if (rootIndicator && rootIndicator.container.isConnected) {
            return;
        }

        rootIndicator = createIndicatorElement(ROOT_BAR_ID, true);
    }

    function removeIndicator(indicator) {
        if (!indicator || !indicator.container) {
            return;
        }
        if (indicator.container.isConnected) {
            indicator.container.remove();
        }
    }

    function refreshViewportMetrics() {
        const visualViewport = window.visualViewport;
        const offsetTop = visualViewport ? Math.max(0, Math.round(visualViewport.offsetTop)) : 0;
        const offsetLeft = visualViewport ? Math.round(visualViewport.offsetLeft) : 0;
        const height = visualViewport
            ? Math.max(1, Math.round(visualViewport.height))
            : Math.max(1, Math.round(window.innerHeight || document.documentElement.clientHeight || 0));
        const width = visualViewport
            ? Math.max(1, Math.round(visualViewport.width))
            : Math.max(1, Math.round(window.innerWidth || document.documentElement.clientWidth || 0));
        const scale = visualViewport ? visualViewport.scale : 1;

        if (offsetTop === viewportTop
            && offsetLeft === viewportLeft
            && height === viewportHeight
            && width === viewportWidth
            && scale === viewportScale) {
            return;
        }

        viewportTop = offsetTop;
        viewportLeft = offsetLeft;
        viewportHeight = height;
        viewportWidth = width;
        viewportScale = scale;
    }

    function scheduleUpdate(forceImmediate = false) {
        // Event listeners pass an Event, not a force flag. Coalesce their work.
        if (scheduled && forceImmediate !== true) {
            return;
        }

        scheduled = true;
        if (rafToken) {
            cancelAnimationFrame(rafToken);
        }

        rafToken = requestAnimationFrame(() => {
            scheduled = false;
            updateAllIndicators();
        });
    }

    function shouldScanScrollers() {
        const now = Date.now();
        // A site can mutate thousands of gallery cards per second. Never
        // rescan every element in response to each individual mutation.
        if (now - lastScanTime >= SCAN_INTERVAL_MS
            || (pendingScan && (!lastRootMutationScanTime
                || now - lastRootMutationScanTime >= ROOT_MUTATION_SCAN_INTERVAL_MS))) {
            if (pendingScan) lastRootMutationScanTime = now;
            pendingScan = false;
            lastScanTime = now;
            return true;
        }
        return false;
    }

    // MathJax owns its rendered glyph tree, which cannot contain page scrollports.
    function isRenderedMath(element) {
        return Boolean(element?.closest?.('mjx-container'));
    }

    function scrollportWalker(root) {
        return document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
            acceptNode(element) {
                return isRenderedMath(element) ? 2 /* FILTER_REJECT */ : 1 /* FILTER_ACCEPT */;
            }
        });
    }

    function queueScanRoot(element) {
        if (!element || element.nodeType !== Node.ELEMENT_NODE || isRenderedMath(element)) return;
        if (element === document.documentElement || element === document.body) {
            // A root class change can affect selectors anywhere on the page.
            // Scan the first root-class change immediately (app-mode toggles
            // need the marker at once), then throttle repeated root changes.
            pendingScan = true;
            return;
        }
        pendingScanRoots.add(element);
    }

    function isScrollableCandidate(element) {
        if (!(element instanceof HTMLElement)) {
            return false;
        }
        if (!element.isConnected) {
            return false;
        }
        if (element === document.body || element === document.documentElement) {
            return false;
        }
        if (isRenderedMath(element)) return false;
        if (element.dataset.tmScrollIndicator || element.tagName === 'IMG') {
            // Replaced images never own scrollable text or child content.
            return false;
        }
        if (element.closest && element.closest('[data-tm-scroll-indicator]')) {
            return false;
        }

        const style = getComputedStyle(element);
        if (!SCROLLABLE_OVERFLOW_VALUES.has(style.overflowY)) {
            return false;
        }

        const clientHeight = element.clientHeight;
        const scrollHeight = element.scrollHeight;
        if (clientHeight <= 0) {
            return false;
        }
        if (scrollHeight - clientHeight < 2) {
            return false;
        }

        return true;
    }

    function scanForScrollableElements() {
        if (!document.body) {
            return;
        }

        const found = new Set();
        // HN is a static document of tables, not nested app scrollports.
        const walker = isStaticHn ? null : scrollportWalker(document.body);
        const preBlocks = isStaticHn ? Array.from(document.querySelectorAll('pre')) : [];
        let preIndex = 0;
        let currentNode = walker ? walker.currentNode : preBlocks[preIndex++];

        while (currentNode) {
            if (isScrollableCandidate(currentNode)) {
                found.add(currentNode);
                if (!elementIndicators.has(currentNode)) {
                    const indicator = createIndicatorElement(null, false);
                    if (indicator) {
                        elementIndicators.set(currentNode, indicator);
                    }
                }
            }
            currentNode = walker ? walker.nextNode() : preBlocks[preIndex++];
        }

        for (const [element, indicator] of elementIndicators.entries()) {
            if (!element.isConnected || !found.has(element)) {
                removeIndicator(indicator);
                elementIndicators.delete(element);
            }
        }
    }

    function scanChangedScrollableElements() {
        // Inspect only inserted subtrees and style/class-changed containers.
        // Gallery image hydration must not trigger another complete DOM walk.
        const roots = Array.from(pendingScanRoots);
        pendingScanRoots.clear();
        const rootSet = new Set(roots);
        for (const root of roots) {
            if (!root.isConnected) continue;
            // Translation can insert both a container and its descendants in
            // one batch. A single ancestor walk already covers those nodes.
            let covered = false;
            for (let parent = root.parentElement; parent; parent = parent.parentElement) {
                if (rootSet.has(parent)) { covered = true; break; }
            }
            if (covered) continue;
            const walker = scrollportWalker(root);
            let element = walker.currentNode;
            while (element) {
                const existing = elementIndicators.get(element);
                if (isScrollableCandidate(element)) {
                    if (!existing) {
                        const indicator = createIndicatorElement(null, false);
                        if (indicator) elementIndicators.set(element, indicator);
                    }
                } else if (existing) {
                    removeIndicator(existing);
                    elementIndicators.delete(element);
                }
                element = walker.nextNode();
            }
        }

        // Detached scrollports must not linger just because a full scan was
        // deferred. Usually only a handful of true scrollports are tracked.
        for (const [element, indicator] of elementIndicators.entries()) {
            if (!element.isConnected) {
                removeIndicator(indicator);
                elementIndicators.delete(element);
            }
        }
    }

    function hideIndicator(indicator) {
        if (!indicator || !indicator.container) {
            return;
        }
        indicator.container.style.display = 'none';
    }

    function showIndicator(indicator) {
        if (!indicator || !indicator.container) {
            return;
        }
        indicator.container.style.display = '';
    }

    function isElementHidden(element) {
        if (element.hidden) {
            return true;
        }

        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
            return true;
        }

        return element.getClientRects().length === 0;
    }

    // Indicators live in document.body, outside the scrollport's CSS clipping.
    // Calculate the painted viewport instead of trusting the target's own rectangle.
    function getVisibleScrollableRect(element) {
        if (isElementHidden(element)) {
            return null;
        }

        const rect = element.getBoundingClientRect();
        let left = Math.max(rect.left, viewportLeft);
        let right = Math.min(rect.right, viewportLeft + viewportWidth);
        let top = Math.max(rect.top, viewportTop);
        let bottom = Math.min(rect.bottom, viewportTop + viewportHeight);

        if (right <= left || bottom <= top) {
            return null;
        }

        for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
            const style = getComputedStyle(ancestor);
            if (ancestor.hidden || ancestor.inert
                || ancestor.getAttribute('aria-hidden') === 'true'
                || ancestor.getAttribute('data-state') === 'closed'
                || style.display === 'none'
                || style.visibility === 'hidden' || style.visibility === 'collapse'
                || style.contentVisibility === 'hidden'
                || (typeof style.opacity === 'string' && parseFloat(style.opacity) === 0)) {
                return null;
            }

            if (ancestor === element) {
                continue;
            }

            const paintContained = /(?:^|\s)(?:paint|content|strict)(?:\s|$)/.test(style.contain || '')
                || style.contentVisibility === 'auto';
            const clipX = paintContained || CLIPPING_OVERFLOW_VALUES.has(style.overflowX);
            const clipY = paintContained || CLIPPING_OVERFLOW_VALUES.has(style.overflowY);
            if (!clipX && !clipY) {
                continue;
            }

            const ancestorRect = ancestor.getBoundingClientRect();
            const scaleX = ancestor.offsetWidth > 0 ? ancestorRect.width / ancestor.offsetWidth : 1;
            const scaleY = ancestor.offsetHeight > 0 ? ancestorRect.height / ancestor.offsetHeight : 1;
            const clientLeft = ancestorRect.left + (ancestor.clientLeft || 0) * scaleX;
            const clientTop = ancestorRect.top + (ancestor.clientTop || 0) * scaleY;

            if (clipX) {
                left = Math.max(left, clientLeft);
                right = Math.min(right, clientLeft + ancestor.clientWidth * scaleX);
            }
            if (clipY) {
                top = Math.max(top, clientTop);
                bottom = Math.min(bottom, clientTop + ancestor.clientHeight * scaleY);
            }

            if (right <= left || bottom <= top) {
                return null;
            }
        }

        // A closed off-canvas drawer may leave a thin, hit-testable slice
        // in the viewport even while its long menu keeps scrolling enabled.
        // Do not show a marker for that slice. On pinch zoom, relax this
        // proportion so an otherwise visible scrollport is not suppressed.
        const viewportRight = viewportLeft + viewportWidth;
        const outsideViewport = rect.left < viewportLeft - 2 || rect.right > viewportRight + 2;
        const exposedRatio = (right - left) / Math.max(1, rect.width);
        if (outsideViewport && exposedRatio < MIN_EXPOSED_WIDTH_RATIO / Math.max(1, viewportScale)) {
            return null;
        }

        return bottom - top >= MIN_VISIBLE_TRACK_PX && right - left >= BAR_WIDTH
            ? { top, left, right, bottom }
            : null;
    }

    // The marker is in document.body rather than inside the scrollport.
    // A collapsed menu can preserve its scroll dimensions and even intercept
    // pointer hits while its actual list entries are no longer painted.
    function isVisibleContentHit(element, hit) {
        for (let node = hit; node; node = node.parentNode || node.host) {
            if (node === element) {
                // A blank scrollport is not evidence that its contents are visible.
                // Text-only controls have no child elements and need this fallback.
                return hit !== element
                    || (element.childElementCount === 0
                        && (element.textContent?.trim()
                            || element.tagName === 'TEXTAREA'
                            || element.isContentEditable));
            }
        }
        return false;
    }

    // getBoundingClientRect uses layout viewport coordinates; mobile hit testing
    // can use either layout or visual viewport coordinates. Probe both instead
    // of skipping paint verification whenever the user pinches/pans.
    function getPaintedHit(element, x, y) {
        const points = [[x, y]];
        if (viewportLeft !== 0 || viewportTop !== 0) {
            points.push([x - viewportLeft, y - viewportTop]);
        }
        for (const [cx, cy] of points) {
            if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) {
                continue;
            }
            const hit = document.elementFromPoint(cx, cy);
            if (isVisibleContentHit(element, hit)) {
                return true;
            }
        }
        return false;
    }

    function restrictToPaintedArea(element, rect) {
        if (typeof document.elementFromPoint !== 'function') {
            return rect;
        }

        const height = rect.bottom - rect.top;
        const width = rect.right - rect.left;
        let firstHit = -1;
        let lastHit = -1;

        for (let i = 0; i < PAINT_SAMPLE_COUNT; i++) {
            const y = rect.top + height * (i + 0.5) / PAINT_SAMPLE_COUNT;
            let painted = false;
            for (const fraction of PAINT_SAMPLE_X_FRACTIONS) {
                const x = rect.left + width * fraction;
                if (getPaintedHit(element, x, y)) {
                    painted = true;
                    break;
                }
            }

            if (painted) {
                if (firstHit < 0) {
                    firstHit = i;
                }
                lastHit = i;
            }
        }

        if (firstHit < 0) {
            return null;
        }

        // An exposed menu header is not enough to show a tall content marker.
        if (firstHit === lastHit && height > 2 * MIN_VISIBLE_TRACK_PX) {
            return null;
        }

        const top = rect.top + height * firstHit / PAINT_SAMPLE_COUNT;
        const bottom = rect.top + height * (lastHit + 1) / PAINT_SAMPLE_COUNT;
        return bottom - top >= MIN_VISIBLE_TRACK_PX ? { ...rect, top, bottom } : null;
    }

    function updateViewportMarker(indicator, scrollRatio, viewportRatio) {
        const trackHeight = indicator.track.clientHeight;
        if (!trackHeight) {
            return;
        }

        const scale = viewportScale;
        const rawHeight = Math.min(trackHeight, Math.round(viewportRatio * trackHeight));
        const viewportHeightPx = Math.max(MIN_VIEWPORT_HEIGHT_PX / scale, rawHeight);
        const availableSpace = Math.max(0, trackHeight - viewportHeightPx);
        const viewportTopPx = Math.min(availableSpace, Math.round(scrollRatio * availableSpace));

        indicator.viewport.style.height = `${viewportHeightPx}px`;
        indicator.viewport.style.transform = `translateY(${viewportTopPx}px)`;
    }

    // Some mobile layouts scroll a full-viewport app container, while other
    // documents expose different scrollHeight values on body and html.
    // Only adopt a nested element as the page scroller when its visible
    // scrollport occupies the page edge and most of the viewport.
    function findPageScrollport() {
        let best = null;
        let bestScore = -Infinity;
        const rightEdge = viewportLeft + viewportWidth;

        for (const element of elementIndicators.keys()) {
            if (!element.isConnected || !isScrollableCandidate(element)) {
                continue;
            }

            const clipped = getVisibleScrollableRect(element);
            if (!clipped) {
                continue;
            }
            const width = clipped.right - clipped.left;
            const height = clipped.bottom - clipped.top;
            const edgeGap = rightEdge - clipped.right;

            if (width < viewportWidth * 0.85
                || height < viewportHeight * 0.55
                || clipped.left > viewportLeft + viewportWidth * 0.08
                || edgeGap < -2 || edgeGap > PAGE_SCROLLER_EDGE_TOLERANCE_PX) {
                continue;
            }

            const painted = restrictToPaintedArea(element, clipped);
            if (!painted || painted.bottom - painted.top < viewportHeight * 0.5) {
                continue;
            }

            const score = width / viewportWidth + height / viewportHeight
                - edgeGap / Math.max(1, viewportWidth);
            if (score > bestScore) {
                best = element;
                bestScore = score;
            }
        }

        return best;
    }

    function getPageScrollState() {
        const html = document.documentElement;
        const body = document.body;
        const scroller = document.scrollingElement || html || body;
        if (!scroller) {
            return null;
        }

        // Do not assume scrollingElement.scrollHeight is the entire page.
        // In standards and quirks layouts, body and html may disagree.
        const fullHeight = Math.max(
            scroller.scrollHeight || 0,
            html?.scrollHeight || 0,
            body?.scrollHeight || 0,
            viewportHeight, 1
        );
        const scrollTop = Math.max(
            0, window.scrollY || window.pageYOffset || 0,
            scroller.scrollTop || 0,
            html?.scrollTop || 0,
            body?.scrollTop || 0
        );

        const htmlOverflow = html && getComputedStyle(html).overflowY;
        const bodyOverflow = body && getComputedStyle(body).overflowY;
        const rootClipped = ['hidden', 'clip'].includes(htmlOverflow)
            || ['hidden', 'clip'].includes(bodyOverflow);
        const hasDocumentRange = fullHeight - viewportHeight >= 2;
        // Ordinary document scrolling needs no nested-page paint probing.
        const fallback = (!hasDocumentRange || rootClipped) ? findPageScrollport() : null;
        if (fallback && (!hasDocumentRange || rootClipped)) {
            return {
                scrollTop: fallback.scrollTop,
                fullHeight: Math.max(fallback.scrollHeight, fallback.clientHeight),
                clientHeight: fallback.clientHeight,
                pageScrollport: fallback
            };
        }

        return {
            scrollTop,
            fullHeight,
            clientHeight: viewportHeight,
            pageScrollport: null
        };
    }

    function updateRootIndicator(pageScrollState) {
        if (!rootIndicator || !rootIndicator.container || !rootIndicator.track) {
            return;
        }

        const state = pageScrollState || getPageScrollState();
        if (!state) {
            hideIndicator(rootIndicator);
            return;
        }

        const fullHeight = state.fullHeight;
        const viewHeight = state.clientHeight;
        const maxScrollTop = Math.max(0, fullHeight - viewHeight);
        const viewportRatio = fullHeight > 0 ? viewHeight / fullHeight : 1;

        if (maxScrollTop <= 0 || viewportRatio >= VISIBILITY_RATIO_THRESHOLD) {
            hideIndicator(rootIndicator);
            return;
        }

        // Keep the persistent marker flush with the viewport's right edge.
        // Native scrollbars fade out; never reserve a permanent reading gutter.
        const rightEdge = viewportLeft + viewportWidth;
        rootIndicator.container.style.top = `${viewportTop}px`;
        rootIndicator.container.style.left = `${rightEdge}px`;
        rootIndicator.container.style.height = `${viewportHeight}px`;
        rootIndicator.container.style.setProperty('--tm-scroll-scale', `${viewportScale}`);
        showIndicator(rootIndicator);

        const scrollRatio = maxScrollTop > 0
            ? Math.min(1, Math.max(0, state.scrollTop / maxScrollTop))
            : 0;
        updateViewportMarker(rootIndicator, scrollRatio, viewportRatio);
    }

    function updateElementIndicator(element, indicator) {
        if (!indicator || !indicator.container || !indicator.track) {
            return;
        }

        if (!element.isConnected) {
            hideIndicator(indicator);
            return;
        }

        const clippedRect = getVisibleScrollableRect(element);
        const visibleRect = clippedRect && restrictToPaintedArea(element, clippedRect);
        if (!visibleRect) {
            hideIndicator(indicator);
            return;
        }

        const scrollHeight = element.scrollHeight;
        const clientHeight = element.clientHeight;
        const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
        const viewportRatio = scrollHeight > 0 ? clientHeight / scrollHeight : 1;

        if (maxScrollTop <= 0 || viewportRatio >= VISIBILITY_RATIO_THRESHOLD) {
            hideIndicator(indicator);
            return;
        }

        indicator.container.style.top = `${Math.round(visibleRect.top)}px`;
        indicator.container.style.left = `${Math.round(visibleRect.right)}px`;
        indicator.container.style.height = `${Math.max(0, Math.round(visibleRect.bottom - visibleRect.top))}px`;
        indicator.container.style.setProperty('--tm-scroll-scale', `${viewportScale}`);
        showIndicator(indicator);

        const scrollRatio = maxScrollTop > 0 ? element.scrollTop / maxScrollTop : 0;
        updateViewportMarker(indicator, scrollRatio, viewportRatio);
    }

    function updateElementIndicators(pageScrollport) {
        for (const [element, indicator] of elementIndicators.entries()) {
            if (element === pageScrollport) {
                hideIndicator(indicator);
            } else {
                updateElementIndicator(element, indicator);
            }
        }
    }

    function updateAllIndicators() {
        refreshViewportMetrics();
        ensureRootIndicator();

        if (shouldScanScrollers()) {
            pendingScanRoots.clear();
            scanForScrollableElements();
        } else {
            scanChangedScrollableElements();
        }

        const pageScrollState = getPageScrollState();
        updateRootIndicator(pageScrollState);
        updateElementIndicators(pageScrollState?.pageScrollport);
    }

    function handleVisualViewportChange() {
        refreshViewportMetrics();
        scheduleUpdate();
    }

    function addListeners() {
        window.addEventListener('resize', scheduleUpdate, { passive: true });
        window.addEventListener('orientationchange', scheduleUpdate, { passive: true });
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        document.addEventListener('scroll', scheduleUpdate, { passive: true, capture: true });

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleVisualViewportChange, { passive: true });
            window.visualViewport.addEventListener('scroll', handleVisualViewportChange, { passive: true });
        }

        // Native translation FONT insertions cannot create HN scrollports.
        // Scroll/resize and periodic PRE scans remain active.
        if (isStaticHn) return;
        const observer = new MutationObserver((records) => {
            let changed = false;
            for (const record of records) {
                const target = record.target;
                if (target?.closest?.('[data-tm-scroll-indicator]') || isRenderedMath(target)) continue;
                changed = true;
                if (record.type === 'attributes') {
                    queueScanRoot(target);
                } else {
                    for (const node of record.addedNodes || []) {
                        queueScanRoot(node);
                    }
                    // Removed scrollports are pruned during the next update.
                }
            }
            if (changed) scheduleUpdate();
        });

        if (document.documentElement || document.body) {
            // Responsive layouts often toggle classes on <html>, not <body>.
            observer.observe(document.documentElement || document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style', 'hidden', 'open', 'inert', 'aria-hidden', 'data-state']
            });
        }
    }

    function initWhenReady() {
        ensureStyle();
        ensureRootIndicator();
        scanForScrollableElements();
        lastScanTime = Date.now();
        scheduleUpdate(true);
        addListeners();

        setInterval(() => scheduleUpdate(), UPDATE_INTERVAL_MS);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initWhenReady, { once: true });
    } else {
        initWhenReady();
    }
})();

})();
// END TM SCRIPT EXECUTION GATE
