// ==UserScript==
// @name         Fullscreen Game View
// @namespace    http://tampermonkey.net/
// @version      2026-12-16_1.3.9
// @description  Show visible fullscreen controls on embedded videos, rotate landscape media, and preserve Nitter poster and Back behavior.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FullscreenGameView.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FullscreenGameView.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=www.tampermonkey.net
// @match        *://*/*
// @grant        none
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
})({"name":"Fullscreen Game View","version":"2026-12-16_1.3.9","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';


    // Controls are absolutely positioned in the corresponding media host.
    // No viewport following, scroll listeners, clipping, or edge clamping:
    // the browser scrolls the glyph and media in the same rendering frame.
    const FULLSCREEN_WIDTH = 38;
    const FULLSCREEN_HEIGHT = 32;
    const isNitter = ['nitter.tiekoetter.com', 'nitter.tiekoetter.is'].includes(window.location.hostname);
    const isYouTubeDocument = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']
        .includes(window.location.hostname);
    if (isYouTubeDocument) return; // Managed exclusively by YouTube Tools.
    // HN serves text, links and decorative images, not players.
    if (window.location.hostname === 'news.ycombinator.com') return;
    const fullscreenControlLayouts = new Set();
    const anchoredHosts = new WeakMap();
    function refreshFullscreenControls() {
        fullscreenControlLayouts.forEach(layout => layout());
    }
    window.addEventListener('resize', refreshFullscreenControls);

    function mediaRectTarget(target) {
        if (!isNitter) {
            // The outer player host can be larger than the actual media, or
            // clipped by the site's layout. Position the entry using the
            // visible video/iframe instead of the wrapper's top-left corner.
            const video = target.matches?.('video') ? target : target.querySelector?.('video');
            if (video) return video;
            const frames = target.matches?.('iframe') ? [target] :
                Array.from(target.querySelectorAll?.('iframe') || []);
            return frames.find(isEmbeddedPlayer) || target;
        }
        // A Nitter video poster is painted inside <video poster="...">, not
        // necessarily inside an <img>. Disabled players instead show a real
        // preview img. Either must anchor the same attachment control.
        return (target.matches?.('video') ? target : target.querySelector?.('video')) ||
            (target.matches?.('img') ? target : target.querySelector?.('img')) || target;
    }
    function unclippedAnchor(target) {
        // Nitter's .attachment/.gallery-video media containers clip overflow.
        // The control is intentionally ABOVE the media, so mounting it within
        // those wrappers makes it completely invisible. Anchor it to the
        // containing tweet instead: still local, and scrolls in CSS lockstep.
        if (isNitter) {
            const tweet = target.closest?.('.status-el') || target.closest?.('.timeline-item');
            if (tweet) return tweet;
            const gallery = target.closest?.('.gallery-video') || target.closest?.('.gallery-gif');
            if (gallery?.parentElement) return gallery.parentElement;
        }
        let host = target.matches?.('img') ? target.parentElement : target;
        // Escape only explicit clipping containers. Non-clipped local hosts
        // preserve the correct position inside nested scrolling areas.
        for (let node = host; node?.parentElement && node !== document.body; node = node.parentElement) {
            let clipped = false;
            try {
                const css = window.getComputedStyle?.(node);
                clipped = /^(?:hidden|clip)$/.test(css?.overflowX || '') ||
                    /^(?:hidden|clip)$/.test(css?.overflowY || '');
            } catch (_error) { /* Ignore missing computed styles. */ }
            if (!clipped) break;
            host = node.parentElement;
        }
        return host || document.body;
    }
    function acquireAnchor(host) {
        const existing = anchoredHosts.get(host);
        if (existing) { existing.refs++; return () => releaseAnchor(host); }
        const state = { refs: 1,
            value: host.style?.getPropertyValue?.('position') || '',
            priority: host.style?.getPropertyPriority?.('position') || '',
            changed: false };
        const position = window.getComputedStyle?.(host)?.position || state.value || 'static';
        if (position === 'static' && host !== document.body && host !== document.documentElement) {
            host.style?.setProperty?.('position', 'relative');
            state.changed = true;
        }
        anchoredHosts.set(host, state);
        return () => releaseAnchor(host);
    }
    function releaseAnchor(host) {
        const state = anchoredHosts.get(host);
        if (!state || --state.refs > 0) return;
        anchoredHosts.delete(host);
        if (!state.changed) return;
        if (state.value) host.style?.setProperty?.('position', state.value, state.priority);
        else host.style?.removeProperty?.('position');
    }
    function makeDockedFullscreenControl(button, target, host) {
        let drag = null, dragged = false, suppressClick = false, observer = null;
        const release = acquireAnchor(host);
        const layout = () => {
            if (!button.isConnected || !target.isConnected || !host.isConnected) {
                fullscreenControlLayouts.delete(layout);
                observer?.disconnect();
                return;
            }
            if (drag || dragged) return;
            const rect = mediaRectTarget(target).getBoundingClientRect();
            const parent = host.getBoundingClientRect();
            const inset = !isNitter && ['VIDEO', 'IFRAME'].includes(mediaRectTarget(target).tagName);
            const x = rect.right - parent.left - (host.clientLeft || 0) +
                (host.scrollLeft || 0) - FULLSCREEN_WIDTH - (inset ? 4 : 0);
            const y = rect.top - parent.top - (host.clientTop || 0) +
                (host.scrollTop || 0) + (inset ? 4 : -FULLSCREEN_HEIGHT - 4);
            button.classList.toggle('tm-fullscreen-game-view-button-inset', inset);
            button.style.setProperty('left', x + 'px', 'important');
            button.style.setProperty('top', y + 'px', 'important');
        };
        button.addEventListener('pointerdown', event => {
            if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
            suppressClick = false;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                left: parseFloat(button.style.left) || 0,
                top: parseFloat(button.style.top) || 0, moved: false };
            button.setPointerCapture?.(event.pointerId);
            event.stopPropagation?.();
        });
        button.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!drag.moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
            drag.moved = true;
            event.preventDefault?.();
            event.stopPropagation?.();
            dragged = true;
            button.style.setProperty('left', (drag.left + dx) + 'px', 'important');
            button.style.setProperty('top', (drag.top + dy) + 'px', 'important');
        });
        const finish = event => {
            if (!drag || drag.id !== event.pointerId) return;
            suppressClick = drag.moved;
            drag = null;
            if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
            layout();
        };
        button.addEventListener('pointerup', finish);
        button.addEventListener('pointercancel', finish);
        button.addEventListener('lostpointercapture', finish);
        button.addEventListener('click', event => {
            if (!suppressClick) return;
            suppressClick = false;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        fullscreenControlLayouts.add(layout);
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(layout);
            observer.observe(target);
            if (host !== target) observer.observe(host);
        }
        layout();
        return () => {
            fullscreenControlLayouts.delete(layout);
            observer?.disconnect();
            release();
        };
    }

    const BUTTON_ID = 'tm-fullscreen-game-view-button';
    const BUTTON_CLASS = 'tm-fullscreen-game-view-button';
    const TARGET_CLASS = 'tm-fullscreen-game-view-target';
    const TARGET_POSITION_CLASS = 'tm-fullscreen-game-view-local-position';
    const FALLBACK_CLASS = 'tm-fullscreen-game-view-fallback';
    const VIDEO_DIALOG_ID = 'tm-fullscreen-video-dialog';
    const VIDEO_PLACEHOLDER_CLASS = 'tm-fullscreen-video-placeholder';
    const STYLE_ID = 'tm-fullscreen-game-view-style';
    const GENERIC_MEDIA_SELECTOR = 'canvas, iframe, video, [role="application"]';

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
html.tm-fullscreen-game-view-active,
html.tm-fullscreen-game-view-active body {
    overflow: hidden !important;
}

.${TARGET_CLASS}.${TARGET_POSITION_CLASS} {
    position: relative !important;
}

.${BUTTON_CLASS} {
    appearance: none !important;
    background: transparent !important;
    border: 0 !important;
    border-radius: 5px !important;
    box-shadow: none !important;
    box-sizing: border-box !important;
    color: rgba(170,180,190,.55) !important;
    cursor: pointer !important;
    display: block !important;
    font: 600 15px/32px system-ui,sans-serif !important;
    height: 32px !important;
    max-width: 38px !important;
    min-width: 38px !important;
    min-height: 32px !important;
    margin: 0 !important;
    padding: 0 !important;
    position: absolute !important;
    text-align: center !important;
    opacity: 1 !important;
    user-select: none !important;
    width: 38px !important;
    z-index: 2147483647 !important;
    touch-action: none !important;
    text-decoration: none !important;
}

.${BUTTON_CLASS}.tm-fullscreen-game-view-button-inset {
    color: rgba(245,248,252,.9) !important;
    background: rgba(15,20,25,.28) !important;
    text-shadow: 0 1px 2px rgba(0,0,0,.9) !important;
}
.${BUTTON_CLASS}[hidden],
.${BUTTON_CLASS}[aria-pressed="true"] {
    display: none !important;
}

.${BUTTON_CLASS}:hover {
    background: transparent !important;
    color: rgba(185,195,205,.82) !important;
}
.${BUTTON_CLASS}:hover, .${BUTTON_CLASS}:focus, .${BUTTON_CLASS}:active {
    text-decoration: none !important;
}

.${BUTTON_CLASS}:focus-visible {
    outline: 3px solid #4da3ff !important;
    outline-offset: 2px !important;
}

.${TARGET_CLASS}:fullscreen,
.${TARGET_CLASS}.${FALLBACK_CLASS} {
    align-items: center !important;
    background: #000 !important;
    box-sizing: border-box !important;
    display: flex !important;
    height: 100dvh !important;
    justify-content: center !important;
    max-height: none !important;
    max-width: none !important;
    overflow: auto !important;
    padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left)) !important;
    width: 100dvw !important;
}

.${TARGET_CLASS}.${FALLBACK_CLASS} {
    inset: 0 !important;
    position: fixed !important;
    z-index: 2147483646 !important;
}

/* CSS fallback must isolate unrelated branches without changing layout.
   Opacity on the branch also suppresses descendants with their own visibility
   or z-index. Never hide the target, its descendants, or its ancestors. */
html.tm-fullscreen-game-view-active:has(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open])) > :not(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open]), :has(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open]))),
html.tm-fullscreen-game-view-active :has(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open])) > :not(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open]), :has(:is(.${FALLBACK_CLASS}, #${VIDEO_DIALOG_ID}[open]))) {
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
}

/* Nitter can disable its native video control and reject the Fullscreen API.
   A modal dialog keeps only the original video above site stacking contexts. */
#${VIDEO_DIALOG_ID}[open] {
    align-items: center !important;
    background: #000 !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-sizing: border-box !important;
    display: flex !important;
    height: 100dvh !important;
    inset: 0 !important;
    justify-content: center !important;
    margin: 0 !important;
    max-height: none !important;
    max-width: none !important;
    overflow: hidden !important;
    padding: max(0px, env(safe-area-inset-top)) max(0px, env(safe-area-inset-right)) max(0px, env(safe-area-inset-bottom)) max(0px, env(safe-area-inset-left)) !important;
    position: fixed !important;
    width: 100dvw !important;
    z-index: 2147483647 !important;
}
#${VIDEO_DIALOG_ID}::backdrop { background: #000 !important; }
#${VIDEO_DIALOG_ID} > video,
#${VIDEO_DIALOG_ID} > img {
    background: #000 !important;
    display: block !important;
    flex: 1 1 auto !important;
    height: 100% !important;
    max-height: 100% !important;
    max-width: 100% !important;
    min-height: 0 !important;
    min-width: 0 !important;
    object-fit: contain !important;
    width: 100% !important;
}
.${VIDEO_PLACEHOLDER_CLASS} { display: none !important; }
video.tm-fullscreen-game-view-media:fullscreen,
img.tm-fullscreen-game-view-media:fullscreen {
    background: #000 !important;
    height: 100dvh !important;
    max-height: none !important;
    max-width: none !important;
    object-fit: contain !important;
    width: 100dvw !important;
}
/* On Android Edge, rotate a landscape video visually if orientation.lock fails.
   Rotating the top-layer dialog, not its ancestor, preserves native controls. */
#${VIDEO_DIALOG_ID}[open].tm-fullscreen-game-view-landscape-rotated {
    inset: auto !important;
    top: 0 !important;
    left: 100dvw !important;
    width: 100dvh !important;
    height: 100dvw !important;
    transform-origin: top left !important;
    transform: rotate(90deg) !important;
}
/* A fullscreen <video> needs swapped dimensions too: the unrotated video rule
   has higher CSS specificity than the generic landscape fallback rule. */
video.tm-fullscreen-game-view-media.tm-fullscreen-game-view-landscape-rotated:fullscreen,
img.tm-fullscreen-game-view-media.tm-fullscreen-game-view-landscape-rotated:fullscreen {
    width: 100dvh !important;
    height: 100dvw !important;
}

/* Rotate a landscape video's fullscreen surface only when the browser refuses
   orientation locking and the physical viewport remains portrait. */
.tm-fullscreen-game-view-landscape-rotated:fullscreen,
.tm-fullscreen-game-view-target.tm-fullscreen-game-view-fallback.tm-fullscreen-game-view-landscape-rotated {
    position: fixed !important;
    inset: auto !important;
    top: 0 !important;
    left: 100dvw !important;
    width: 100dvh !important;
    height: 100dvw !important;
    max-width: none !important;
    max-height: none !important;
    min-width: 0 !important;
    min-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    transform-origin: top left !important;
    transform: rotate(90deg) !important;
    overflow: hidden !important;
}
 .tm-fullscreen-game-view-landscape-rotated iframe,
.tm-fullscreen-game-view-landscape-rotated video,
.tm-fullscreen-game-view-landscape-rotated img {
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    max-height: 100% !important;
    object-fit: contain !important;
}

/* ARC Prize tasks use a content-box handheld shell that can overflow narrow viewports. */
body:has(#task-detail-root) {
    overflow-x: hidden !important;
}

#playground,
#playground .game-page-inner,
#playground .shell-page,
#playground .shell-header,
#playground .shell-header-scale,
#playground .shell-header-content {
    box-sizing: border-box !important;
    max-width: 100% !important;
    width: 100% !important;
}

#playground .shell-root {
    box-sizing: border-box !important;
    max-width: min(540px, 100%) !important;
    overflow: visible !important;
}

/* The site's D-pad grid places its left button one grid column outside the shell. */
@media (max-width: 767px) {
    #playground .d-pad-grid {
        position: relative !important;
        transform: translateX(2rem) !important;
        z-index: 1 !important;
    }
}
`;
    (document.head || document.documentElement).appendChild(style);

    // Plain article pages often contain advertising, analytics, and widget iframes.
    // Treat only identifiable media-player frames as fullscreen candidates.
    function isEmbeddedPlayer(frame) {
        if (!frame?.src) return false;
        if (youtubeFrame(frame)) return true;
        try {
            const host = new URL(frame.src, window.location.href).hostname.toLowerCase();
            return /^(?:player\.vimeo\.com|(?:www\.|geo\.)?dailymotion\.com|fast\.wistia\.(?:net|com)|(?:player\.)?twitch\.tv|players\.brightcove\.net|(?:www\.)?loom\.com|iframe\.mediadelivery\.net)$/.test(host);
        } catch (_error) {
            return false;
        }
    }

    function getTarget() {
        const arcGame = document.querySelector('#playground .game-page-inner');
        if (arcGame) {
            return arcGame;
        }

        const candidates = Array.from(document.querySelectorAll(GENERIC_MEDIA_SELECTOR))
            .filter((element) => element.tagName !== 'IFRAME' || isEmbeddedPlayer(element));
        if (!candidates.length) {
            return null;
        }

        const visibleCandidates = candidates.filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width >= 160 && rect.height >= 120;
        });
        const candidate = (visibleCandidates.length ? visibleCandidates : candidates)
            .sort((left, right) => {
                const leftRect = left.getBoundingClientRect();
                const rightRect = right.getBoundingClientRect();
                return (rightRect.width * rightRect.height) - (leftRect.width * leftRect.height);
            })[0];

        return candidate.parentElement || candidate;
    }

    // The original Full Screen PR used the actual Nitter <video> rather than
    // its tweet wrapper. This remains Nitter-specific to preserve other sites.
    function nitterVideo(target) {
        if (!isNitter || !target) return null;
        return target.matches?.('video') ? target : target.querySelector?.('video') || null;
    }

    function fullscreenImage(target) {
        if (!target) return null;
        if (target.matches?.('img')) return target;
        // A Nitter media attachment may initially be an image-only preview,
        // later swapped for video. Keep the SAME attachment and button.
        return isNitter && target.matches?.('.attachment') && !target.querySelector?.('video')
            ? target.querySelector?.('img') || null : null;
    }

    let videoFallback = null;
    let fallbackHistoryArmed = false;
    function armFallbackHistory() {
        if (fallbackHistoryArmed || typeof window.history?.pushState !== 'function') return;
        try {
            // A same-URL history entry lets Android's real Back affordance close
            // the fallback without navigating to the preceding site.
            window.history.pushState({ tmFullscreenGameViewFallback: true }, '', window.location.href);
            fallbackHistoryArmed = true;
        } catch (_error) { /* History may be disabled by the embedding document. */ }
    }
    function clearFallbackHistory(fromPopstate = false) {
        if (!fallbackHistoryArmed) return;
        fallbackHistoryArmed = false;
        if (!fromPopstate) {
            try { window.history?.back?.(); } catch (_error) { /* Already navigating. */ }
        }
    }

    function isFullscreen(target) {
        return document.fullscreenElement === target ||
            Boolean(nitterVideo(target) && document.fullscreenElement === nitterVideo(target)) ||
            Boolean(fullscreenImage(target) && document.fullscreenElement === fullscreenImage(target)) ||
            Boolean(videoFallback?.target === target) ||
            target.classList.contains(FALLBACK_CLASS);
    }

    // A cross-origin YouTube iframe reports intrinsic video dimensions from its
    // own userscript. Do not assume a 16:9 iframe contains a landscape video.
    const youtubeDimensions = new WeakMap();
    const youtubeNativeFullscreen = new WeakMap();
    const rotatedClass = 'tm-fullscreen-game-view-landscape-rotated';
    const isAndroid = /Android/i.test(window.navigator?.userAgent || '');
    let orientationSession = null;

    function youtubeFrame(frame) {
        if (!frame?.src) return false;
        try {
            const host = new URL(frame.src, window.location.href).hostname;
            return /^(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)$/.test(host);
        } catch (_error) {
            return false;
        }
    }

    function requestFrameDimensions(root) {
        const frames = root?.matches?.('iframe') ? [root] : Array.from(root?.querySelectorAll?.('iframe') || []);
        for (const frame of frames) {
            if (!youtubeFrame(frame)) continue;
            try {
                frame.contentWindow?.postMessage?.({ tmYoutubeOrientationRequest: 1 }, new URL(frame.src, window.location.href).origin);
            } catch (_error) { /* The frame can navigate or disappear. */ }
        }
    }

    function videoShape(root) {
        if (!root) return null;
        const videos = root.matches?.('video') ? [root] : Array.from(root.querySelectorAll?.('video') || []);
        for (const video of videos) {
            if (video.videoWidth > 0 && video.videoHeight > 0) {
                return video.videoWidth > video.videoHeight ? 'landscape' : 'portrait';
            }
        }
        // For photos use intrinsic size, never the thumbnail's CSS dimensions.
        const images = root.matches?.('img') ? [root] : Array.from(root.querySelectorAll?.('img') || []);
        for (const image of images) {
            if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                return image.naturalWidth > image.naturalHeight ? 'landscape' : 'portrait';
            }
        }
        const canvases = root.matches?.('canvas') ? [root] : Array.from(root.querySelectorAll?.('canvas') || []);
        for (const canvas of canvases) {
            if (canvas.width > 0 && canvas.height > 0)
                return canvas.width > canvas.height ? 'landscape' : 'portrait';
        }
        const frames = root.matches?.('iframe') ? [root] : Array.from(root.querySelectorAll?.('iframe') || []);
        const youtubeFrames = frames.filter(youtubeFrame);
        for (const frame of youtubeFrames) {
            const metadata = youtubeDimensions.get(frame);
            if (metadata?.src === frame.src && metadata.width > 0 && metadata.height > 0) {
                return metadata.width > metadata.height ? 'landscape' : 'portrait';
            }
        }
        // An unloaded YouTube iframe might display portrait content even
        // when the frame itself is 16:9. Wait for the true video metadata.
        if (youtubeFrames.length) return null;
        // Games and unknown providers have no intrinsic media size; use their
        // rendered block aspect ratio instead of leaving landscape content upright.
        const rect = root.getBoundingClientRect?.();
        return rect?.width > 0 && rect?.height > 0
            ? (rect.width > rect.height ? 'landscape' : 'portrait') : null;
    }

    function childOwnsFullscreen(root) {
        const frames = root?.matches?.('iframe') ? [root] : Array.from(root?.querySelectorAll?.('iframe') || []);
        return frames.some(frame => youtubeFrame(frame) && youtubeNativeFullscreen.get(frame) === true);
    }

    function releaseOrientation() {
        const session = orientationSession;
        orientationSession = null;
        if (!session) return;
        session.target.classList.remove(rotatedClass);
        if (session.locked) {
            try { window.screen?.orientation?.unlock?.(); } catch (_error) { /* Lock already released. */ }
        }
    }

    function intrinsicMediaShape(media) {
        if (media?.matches?.('video') && media.videoWidth > 0 && media.videoHeight > 0)
            return media.videoWidth > media.videoHeight ? 'landscape' : 'portrait';
        if (media?.matches?.('img') && media.naturalWidth > 0 && media.naturalHeight > 0)
            return media.naturalWidth > media.naturalHeight ? 'landscape' : 'portrait';
        return null;
    }

    function syncMediaOrientation() {
        const nativeTarget = document.fullscreenElement;
        const fallbackTarget = videoFallback?.dialog ||
            (savedPageState?.target?.classList?.contains(FALLBACK_CLASS)
                ? savedPageState.target : null);
        const target = nativeTarget || fallbackTarget;
        // Do not infer a landscape image/video from the portrait-shaped dialog.
        // Snapshot the ORIGINAL media size before moving it into the top layer;
        // video metadata may not exist yet or may be refreshed on reparenting.
        const actualMediaShape = videoFallback
            ? (intrinsicMediaShape(videoFallback.video) || videoFallback.shape)
            : null;
        const shape = actualMediaShape || videoShape(target);
        // The child YouTube document already controls its own native player.
        // Rotating both the iframe and its fullscreen player would rotate twice.
        if (!isAndroid || !target || (nativeTarget && childOwnsFullscreen(target)) ||
            shape !== 'landscape') {
            releaseOrientation();
            return;
        }
        if (!orientationSession || orientationSession.target !== target) {
            releaseOrientation();
            orientationSession = { target, requested: false, locked: false };
            requestFrameDimensions(target);
        }
        const session = orientationSession;
        // CSS is a visual backup. The actual screen is rotated by the browser API
        // when permission is granted; resizing then removes this CSS rotation.
        target.classList.toggle(rotatedClass, window.innerHeight > window.innerWidth);
        if (session.requested) return;
        const orientation = window.screen?.orientation;
        if (typeof orientation?.lock !== 'function') return;
        session.requested = true;
        try {
            Promise.resolve(orientation.lock('landscape')).then(() => {
                if (orientationSession !== session) {
                    if (!orientationSession?.locked) orientation.unlock?.();
                    return;
                }
                session.locked = true;
                syncMediaOrientation();
            }).catch(() => {
                // Unsupported/rejected lock: CSS rotation remains available.
                if (orientationSession === session) syncMediaOrientation();
            });
        } catch (_error) { /* CSS fallback remains active. */ }
    }

    function closeVideoFallback(fromPopstate = false) {
        const session = videoFallback;
        if (!session) return;
        videoFallback = null;
        clearFallbackHistory(fromPopstate === true);
        const { dialog, video, marker, target, button } = session;
        dialog.removeEventListener('close', closeVideoFallback);
        if (dialog.open) dialog.close();
        if (marker.parentNode) {
            // Moving explicitly also keeps the lightweight DOM test harness faithful.
            video.parentNode?.removeChild(video);
            marker.parentNode.insertBefore(video, marker);
            marker.remove();
        }
        dialog.remove();
        syncMediaOrientation();
        document.documentElement.classList.remove('tm-fullscreen-game-view-active');
        updateButton(button, target);
        restorePageState(target);
        mountButtons();
    }

    function openVideoFallback(target, video, button, nativeFailure) {
        if (videoFallback || !video?.parentNode) return;
        const parent = video.parentNode;
        // The media's pre-modal rectangle is authoritative when videoWidth,
        // naturalWidth, etc. are temporarily unavailable inside the dialog.
        const originalRect = video.getBoundingClientRect?.();
        const initialShape = videoShape(video) ||
            (originalRect?.width > 0 && originalRect?.height > 0
                ? (originalRect.width > originalRect.height ? 'landscape' : 'portrait') : null);
        const dialog = document.createElement('dialog');
        dialog.id = VIDEO_DIALOG_ID;
        dialog.setAttribute('aria-label', video.tagName === 'IMG' ? 'Expanded image' : 'Expanded video');
        if (nativeFailure) {
            dialog.setAttribute('data-tm-native-fullscreen-error', nativeFailure.name || 'Rejected');
            console?.info?.('[Fullscreen Game View] Native fullscreen rejected', nativeFailure);
        }
        (document.body || document.documentElement).appendChild(dialog);
        try {
            if (typeof dialog.showModal === 'function') dialog.showModal();
            else dialog.setAttribute('open', '');
        } catch (_error) {
            dialog.remove();
            return;
        }

        const marker = document.createElement('span');
        marker.className = VIDEO_PLACEHOLDER_CLASS;
        parent.insertBefore(marker, video);
        video.parentNode?.removeChild(video);
        dialog.appendChild(video);
        videoFallback = { dialog, video, marker, target, button, shape: initialShape };
        dialog.addEventListener('close', closeVideoFallback);
        dialog.addEventListener('cancel', (event) => {
            event.preventDefault();
            exitFallback();
        });
        document.documentElement.classList.add('tm-fullscreen-game-view-active');
        updateButton(button, target);
        syncMediaOrientation();
    }

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || (data.tmYoutubeVideoOrientation !== 1 && data.tmYoutubeNativeFullscreen !== 1) ||
            !/^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)$/.test(event.origin || '')) return;
        const frames = Array.from(document.querySelectorAll('iframe'));
        const frame = frames.find((candidate) => youtubeFrame(candidate) &&
            candidate.contentWindow === event.source &&
            new URL(candidate.src, window.location.href).origin === event.origin);
        if (!frame) return;
        if (data.tmYoutubeNativeFullscreen === 1) {
            if (typeof data.active !== 'boolean') return;
            youtubeNativeFullscreen.set(frame, data.active);
        } else {
            if (!Number.isFinite(data.width) || !Number.isFinite(data.height) ||
                data.width <= 0 || data.height <= 0) return;
            youtubeDimensions.set(frame, { src: frame.src, width: data.width, height: data.height });
        }
        syncMediaOrientation();
    });
    document.addEventListener('loadedmetadata', syncMediaOrientation, true);
    document.addEventListener('load', (event) => {
        // Lazy photos can acquire their naturalWidth/naturalHeight after mounting.
        if (event.target?.matches?.('img')) syncMediaOrientation();
    }, true);
    document.addEventListener('fullscreenchange', syncMediaOrientation);
    window.addEventListener('resize', syncMediaOrientation);
    window.addEventListener('orientationchange', syncMediaOrientation);
    window.screen?.orientation?.addEventListener?.('change', syncMediaOrientation);

    function updateButton(button, target) {
        const active = isFullscreen(target);
        button.textContent = '⛶';
        button.setAttribute('aria-label', 'Enter fullscreen game view');
        button.title = 'Fullscreen game view';
        button.setAttribute('aria-pressed', String(active));
        button.disabled = active;
    }

    let savedPageState = null;
    let restorationEpoch = 0;

    function rememberPageState(target) {
        restorationEpoch += 1;
        const ancestors = [];
        for (let element = target; element; element = element.parentElement) ancestors.unshift(element);
        const elements = new Set([...ancestors, ...target.querySelectorAll('*')]);
        savedPageState = {
            target,
            x: window.scrollX || 0,
            y: window.scrollY || 0,
            focus: document.activeElement,
            scroll: Array.from(elements).map((element) => ({
                element, left: element.scrollLeft || 0, top: element.scrollTop || 0,
            })),
        };
    }

    function restorePageState(target) {
        if (!savedPageState || savedPageState.target !== target) return;
        const saved = savedPageState;
        savedPageState = null;
        const epoch = restorationEpoch;
        if (saved.focus && saved.focus.isConnected) saved.focus.focus?.({ preventScroll: true });
        const restore = () => {
            if (epoch !== restorationEpoch || document.fullscreenElement || target.classList.contains(FALLBACK_CLASS)) return;
            saved.scroll.forEach(({ element, left, top }) => {
                if (!element.isConnected) return;
                if (typeof element.scrollTo === 'function') element.scrollTo({ left, top, behavior: 'instant' });
                else { element.scrollLeft = left; element.scrollTop = top; }
            });
            if (typeof window.scrollTo === 'function') window.scrollTo({ left: saved.x, top: saved.y, behavior: 'instant' });
            refreshFullscreenControls();
            refreshFullscreenControls();
        };
        // Fullscreen exit and overflow removal can reset scrolling after fullscreenchange.
        // Restore immediately and across two layout frames; a new entry invalidates old callbacks.
        restore();
        window.requestAnimationFrame(() => {
            restore();
            window.requestAnimationFrame(restore);
        });
    }

    async function enterFullscreen(target, button) {
        if (isFullscreen(target)) return;
        const video = nitterVideo(target);
        const image = fullscreenImage(target);
        const media = video || image;
        if (media) media.classList.add('tm-fullscreen-game-view-media');
        const surface = media || target;
        rememberPageState(target);
        // Call native fullscreen on a real click even when a policy hint says no.
        // The actual browser resolve/reject determines whether fallback is needed.
        if (typeof surface.requestFullscreen === 'function') {
            try {
                // Preserve the user-tested native Nitter video fullscreen route.
                await surface.requestFullscreen({ navigationUI: 'hide' });
            } catch (_error) {
                if (media) openVideoFallback(target, media, button, _error);
                else {
                    target.classList.add(FALLBACK_CLASS);
                }
            }
        } else if (media) {
            openVideoFallback(target, media, button);
        } else {
            target.classList.add(FALLBACK_CLASS);
        }

        if (videoFallback || target.classList.contains(FALLBACK_CLASS)) armFallbackHistory();
        if (!isFullscreen(target)) restorePageState(target);
        document.documentElement.classList.toggle('tm-fullscreen-game-view-active', isFullscreen(target));
        syncMediaOrientation();
        updateButton(button, target);
        refreshFullscreenControls();
        refreshFullscreenControls();
    }

    const mountedButtons = new Map();
    const watchedFrameSources = new WeakMap();
    const watchedFrames = new WeakSet();
    let additionalButtonNumber = 0;

    function mountButtonOnTarget(target) {
        if (!target?.isConnected || mountedButtons.has(target)) return;
        // Do not alter media wrapper positioning and shift the article's layout.
        target.classList.add(TARGET_CLASS);
        const button = document.createElement('button');
        button.id = document.getElementById(BUTTON_ID)
            ? `${BUTTON_ID}-${++additionalButtonNumber}` : BUTTON_ID;
        button.className = BUTTON_CLASS;
        button.type = 'button';
        updateButton(button, target);
        // CSS absolute child of the media host: scrolls exactly with the media.
        const host = unclippedAnchor(target);
        host.appendChild(button);
        button._tmFullscreenCleanup = makeDockedFullscreenControl(button, target, host);
        requestFrameDimensions(target);
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation?.();
            void enterFullscreen(target, button);
        });
        mountedButtons.set(target, button);
    }

    function updateFrameRequests() {
        for (const frame of document.querySelectorAll('iframe')) {
            if (!youtubeFrame(frame)) continue;
            if (!watchedFrames.has(frame)) {
                watchedFrames.add(frame);
                // A lazy iframe may not have a loaded child when its src is set.
                frame.addEventListener('load', () => {
                    if (youtubeFrame(frame)) requestFrameDimensions(frame);
                });
            }
            if (watchedFrameSources.get(frame) !== frame.src) {
                watchedFrameSources.set(frame, frame.src);
                requestFrameDimensions(frame);
            }
        }
    }

    function mountButtons() {
        // The original video temporarily lives in a top-layer dialog; do not
        // remount or discard its button during this expected DOM reparenting.
        if (videoFallback) return;
        const targets = new Set();
        // On a Nitter thread, the largest video may be far below the viewport.
        // One selected fullscreen button then stays hidden even when another
        // video is on screen. Give every individual video its own control.
        const primary = isNitter ? null : getTarget();
        if (primary?.isConnected) targets.add(primary);
        if (isNitter) {
            // Key the control to the stable gallery attachment, not to the
            // replaceable IMG/VIDEO. Its CSS-host sits outside clipping wrappers.
            const galleryAttachments = new Set();
            for (const attachment of document.querySelectorAll('.attachment')) {
                if (!attachment.isConnected) continue;
                const gallery = attachment.closest?.('.gallery-video') ||
                    attachment.closest?.('.gallery-gif');
                if (!gallery) continue;
                if (!attachment.querySelector?.('video') &&
                    !attachment.querySelector?.('img')) continue;
                targets.add(attachment);
                galleryAttachments.add(attachment);
            }
            // Support alternate Nitter players lacking the gallery wrapper.
            for (const video of document.querySelectorAll('video')) {
                if (!video.isConnected) continue;
                const attachment = video.closest?.('.attachment');
                if (attachment && galleryAttachments.has(attachment)) continue;
                targets.add(video.parentElement || video);
            }
        }

        // Avoid cluttering generic articles: Nitter still-photo attachments only.
        if (isNitter) for (const image of document.querySelectorAll('img')) {
            const rect = image.getBoundingClientRect();
            if (!image.isConnected || rect.width < 160 || rect.height < 120) continue;
            if (!image.closest?.('a.still-image, .attachment.image')) continue;
            if (image.closest?.('.video-container, .gallery-video')) continue;
            targets.add(image);
        }

        // Keep one entry for EVERY distinct visible game or media block. The
        // primary container already owns its descendants (notably ARC games).
        const inside = (node, root) => {
            for (let current = node; current; current = current.parentElement) {
                if (current === root) return true;
            }
            return false;
        };
        if (!isNitter) {
            for (const media of document.querySelectorAll('canvas, video, [role="application"]')) {
                const rect = media.getBoundingClientRect();
                if (rect.width < 160 || rect.height < 120 || (primary && inside(media, primary))) continue;
                targets.add(media.parentElement || media);
            }
        }

        // Multiple embedded providers, including lazy YouTube players, each
        // deserve an independent button; advertising iframes are never included.
        for (const frame of document.querySelectorAll('iframe')) {
            if (!isEmbeddedPlayer(frame) || !frame.parentElement ||
                (primary && inside(frame, primary))) continue;
            targets.add(frame.parentElement);
        }

        for (const [target, button] of mountedButtons) {
            if (targets.has(target) && target.isConnected && button.isConnected) continue;
            mountedButtons.delete(target);
            button.remove();
            button._tmFullscreenCleanup?.();
            target.classList.remove(TARGET_CLASS, TARGET_POSITION_CLASS);
        }
        for (const target of targets) mountButtonOnTarget(target);
        updateFrameRequests();
        refreshFullscreenControls();
    }

    function exitFallback(fromPopstate = false) {
        if (videoFallback) closeVideoFallback(fromPopstate === true);
        for (const [target, button] of mountedButtons) {
            if (!target.classList.contains(FALLBACK_CLASS)) continue;
            clearFallbackHistory(fromPopstate === true);
            target.classList.remove(FALLBACK_CLASS);
            syncMediaOrientation();
            document.documentElement.classList.remove('tm-fullscreen-game-view-active');
            updateButton(button, target);
            restorePageState(target);
        }
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') exitFallback();
    }, true);
    window.addEventListener('popstate', () => exitFallback(true));
    document.addEventListener('fullscreenchange', () => {
        const active = Array.from(mountedButtons).some(([target]) => isFullscreen(target));
        document.documentElement.classList.toggle('tm-fullscreen-game-view-active', active);
        for (const [target, button] of mountedButtons) {
            updateButton(button, target);
            if (!isFullscreen(target)) restorePageState(target);
            refreshFullscreenControls();
        }
    });

    mountButtons();
    // An ARC game can hydrate after document-idle, without inserting a canvas.
    // Refresh when the page finishes loading as well as after relevant mutations.
    window.addEventListener('load', () => mountButtons());
    // Do not repeatedly write to the document in our own mutation callback.
    // React to lazy iframe src updates and visibility changes as well as DOM swaps.
    let mediaRefreshPending = false;
    function scheduleMediaRefresh() {
        if (mediaRefreshPending) return;
        mediaRefreshPending = true;
        window.requestAnimationFrame(() => {
            mediaRefreshPending = false;
            mountButtons();
        });
    }
    function isRenderedMath(node) {
        return Boolean(node?.closest?.('mjx-container'));
    }
    function isMediaNode(node) {
        if (isRenderedMath(node)) return false;
        return Boolean(['iframe', 'video', 'canvas', 'img', '[role="application"]',
            '#playground', '.game-page-inner'].some(
            (selector) => node?.matches?.(selector)) ||
            node?.querySelector?.(GENERIC_MEDIA_SELECTOR + ', img, #playground, .game-page-inner'));
    }
    new MutationObserver((changes) => {
        const relevant = changes.some((change) => {
            // Renderer-owned glyph changes cannot introduce a media target.
            if (isRenderedMath(change.target)) return false;
            if (change.type === 'childList') {
                return Array.from(change.addedNodes || []).some(isMediaNode) ||
                    Array.from(change.removedNodes || []).some(isMediaNode);
            }
            if (change.type === 'attributes') {
                if (change.target?.classList?.contains(BUTTON_CLASS)) return false;
                return isMediaNode(change.target);
            }
            return false;
        });
        if (relevant) scheduleMediaRefresh();
    }).observe(document.documentElement, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['src', 'data-src', 'class', 'style', 'hidden']
    });
})();

})();
// END TM SCRIPT EXECUTION GATE
