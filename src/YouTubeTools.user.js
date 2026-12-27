// ==UserScript==
// @name         YouTube Tools
// @namespace    http://tampermonkey.net/
// @version      2026-12-27_1.8.11
// @description  Control YouTube playback speed and Android Edge fullscreen; rotate landscape embedded videos automatically.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/YouTubeTools.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/YouTubeTools.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=youtube.com
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @match        https://www.youtube-nocookie.com/*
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
})({"name":"YouTube Tools","version":"2026-12-27_1.8.11","namespace":"http://tampermonkey.net/","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function() {
    'use strict';

    const overlayId = 'tm-yt-speed-overlay';
    const styleId = 'tm-yt-speed-overlay-style';
    const minRate = 0.25;
    const maxRate = 2;
    const rateStep = 0.25;
    const isAndroidEdge = /Android/i.test(window.navigator?.userAgent || '') &&
        /EdgA\//i.test(window.navigator?.userAgent || '');
    const fullscreenButtonId = 'tm-yt-alternative-fullscreen-button';
    const fullscreenRootId = 'tm-yt-alternative-fullscreen-root';
    const fullscreenTargetClass = 'tm-yt-alternative-fullscreen-target';
    const fullscreenStageClass = 'tm-yt-alternative-fullscreen-stage';
    const fullscreenActiveClass = 'tm-yt-alternative-fullscreen-active';
    let fullscreenButton = null;
    let fullscreenTarget = null;
    let fullscreenSession = null;
    let blockedGameButton = null;

    let overlay = null;
    let speedValue = null;
    let currentVideo = null;
    let videoObserver = null;
    let videoCheckPending = false;

    function isWatchPage() {
        return window.location.pathname === '/watch';
    }

    function formatRate(rate) {
        const rounded = Math.round(rate * 100) / 100;
        return `${rounded.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}x`;
    }

    function clampRate(rate) {
        return Math.min(maxRate, Math.max(minRate, rate));
    }

    function getNearestStep(rate) {
        return Math.round(rate / rateStep) * rateStep;
    }

    function updateSpeedDisplay() {
        if (!speedValue) {
            return;
        }
        const rate = currentVideo ? currentVideo.playbackRate : null;
        speedValue.textContent = rate ? formatRate(rate) : '--';
        // Native YouTube rate changes and script-driven changes share this update.
        overlay?.querySelectorAll('.tm-yt-speed-overlay__preset').forEach((button) => {
            const presetRate = Number(button.getAttribute('data-rate'));
            const selected = rate !== null && Math.abs(rate - presetRate) < 0.001;
            button.disabled = selected;
            button.setAttribute('aria-pressed', String(selected));
            button.classList.toggle('tm-yt-speed-overlay__preset--selected', selected);
        });
    }

    function setPlaybackRate(direction) {
        const video = currentVideo || document.querySelector('video');
        if (!video) {
            return;
        }
        const baseRate = getNearestStep(video.playbackRate || 1);
        const nextRate = clampRate(baseRate + direction * rateStep);
        video.playbackRate = Number(nextRate.toFixed(2));
        updateSpeedDisplay();
    }

    function onRateChange() {
        updateSpeedDisplay();
    }

    function setAbsoluteRate(rate) {
        const video = currentVideo || document.querySelector('video');
        if (!video) {
            return;
        }
        const nextRate = clampRate(rate);
        if (Math.abs(video.playbackRate - nextRate) < 0.001) {
            return;
        }
        video.playbackRate = nextRate;
        updateSpeedDisplay();
    }

    function attachVideo(video) {
        if (currentVideo === video) {
            return;
        }
        if (currentVideo) {
            currentVideo.removeEventListener('ratechange', onRateChange);
        }
        currentVideo = video;
        if (currentVideo) {
            currentVideo.addEventListener('ratechange', onRateChange);
        }
        updateSpeedDisplay();
    }

    function scheduleVideoCheck() {
        if (videoCheckPending) {
            return;
        }
        videoCheckPending = true;
        window.requestAnimationFrame(() => {
            videoCheckPending = false;
            if (!overlay) {
                return;
            }
            const video = document.querySelector('video');
            if (video) {
                attachVideo(video);
            }
            mountInlineToolbar();
            hideGenericFullscreenButton();
        });
    }

    function startVideoObserver() {
        if (videoObserver) {
            return;
        }
        videoObserver = new MutationObserver(() => {
            scheduleVideoCheck();
        });
        videoObserver.observe(document.documentElement, {
            childList: true,
            subtree: true,
        });
        scheduleVideoCheck();
    }

    function stopVideoObserver() {
        if (!videoObserver) {
            return;
        }
        videoObserver.disconnect();
        videoObserver = null;
    }

    function updateFullscreenState() {
        if (!overlay) return;
        const otherFullscreen = Boolean(document.fullscreenElement && !fullscreenSession);
        overlay.classList.toggle('tm-yt-speed-overlay--fullscreen', otherFullscreen);
        overlay.classList.toggle('tm-yt-toolbar--custom-fullscreen', Boolean(fullscreenSession));
        if (!fullscreenSession) overlay.classList.remove('tm-yt-toolbar--revealed');
        if (fullscreenButton) {
            const active = Boolean(document.fullscreenElement || fullscreenSession);
            fullscreenButton.hidden = active;
            fullscreenButton.setAttribute('aria-pressed', String(active));
        }
    }

    function getPlayerAnchor(video) {
        if (!video) return null;
        // Prefer the metadata element as the insertion point. Moving the
        // toolbar before the video changes its offset while the mobile native
        // control layer retains the old coordinates, so the gear overlaps.
        // Here the original video position stays untouched.
        const metadata = document.querySelector(
            'ytm-slim-video-metadata-section-renderer, ytm-watch-metadata, ' +
            'ytm-slim-video-information-renderer, ytd-watch-metadata'
        );
        if (metadata?.parentElement && !video.contains?.(metadata)) {
            return { element: metadata, before: true };
        }
        // If metadata is unavailable, place the row directly after the
        // outermost player-only host, never ahead of the video.
        const candidates = ['ytm-player', '#player-container-outer',
            '.player-container', '#player-container', '.html5-video-player'];
        for (const selector of candidates) {
            const node = video.closest?.(selector);
            if (node?.parentElement && node !== document.body) {
                return { element: node, before: false };
            }
        }
        const fallback = getYouTubePlayer();
        return fallback?.parentElement ? { element: fallback, before: false } : null;
    }

    function mountInlineToolbar() {
        if (!overlay || fullscreenSession || !isWatchPage()) return;
        const anchor = getPlayerAnchor(document.querySelector('video'));
        if (!anchor?.element?.parentElement) return;
        const host = anchor.element.parentElement;
        const following = anchor.before ? anchor.element : anchor.element.nextElementSibling;
        if (overlay.parentElement === host && overlay.nextElementSibling === following) return;
        host.insertBefore(overlay, following || null);
    }

    // Tampermonkey can inject at document_start, before <head> exists. Fall
    // back to <html> or defer until DOMContentLoaded instead of throwing.
    function appendStyleSafely(style) {
        const host = document.head || document.documentElement;
        if (host) {
            host.appendChild(style);
            return;
        }
        document.addEventListener('DOMContentLoaded', () => {
            (document.head || document.documentElement)?.appendChild(style);
        }, { once: true });
    }

    function injectStyles() {
        if (document.getElementById(styleId)) {
            return;
        }
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
#${overlayId} {
    position: fixed;
    top: 6px;
    right: 12px;
    width: 132px;
    max-width: calc(100vw - 70px);
    height: 62px;
    z-index: 2147483647;
    color: rgba(255, 255, 255, 0.6);
    font-family: "Roboto", "Arial", sans-serif;
    pointer-events: none;
    user-select: none;
    opacity: 1;
    transition: color 160ms ease, opacity 0s;
}

#${overlayId}.tm-yt-speed-overlay--android-edge {
    right: calc(50px + max(4px, env(safe-area-inset-right)));
}

#${overlayId}.tm-yt-speed-overlay--fullscreen {
    position: absolute;
    opacity: 0;
}

#${overlayId}.tm-yt-speed-overlay--fullscreen:hover {
    opacity: 1;
}

#${overlayId} .tm-yt-speed-overlay__click {
    position: absolute;
    top: 0;
    bottom: auto;
    width: 30px;
    height: 30px;
    padding: 0;
    border: none;
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
    transition: background-color 160ms ease;
}

#${overlayId} .tm-yt-speed-overlay__click--left {
    left: 0;
}

#${overlayId} .tm-yt-speed-overlay__click--right {
    right: 0;
}

#${overlayId} .tm-yt-speed-overlay__label {
    position: absolute;
    inset: 0 0 auto;
    height: 30px;
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr) 30px;
    align-items: center;
    pointer-events: none;
    text-shadow: 0 2px 5px rgba(0, 0, 0, 0.45);
    transition: text-shadow 160ms ease;
}

#${overlayId} .tm-yt-speed-overlay__icon {
    font-size: 17px;
    font-weight: 500;
    opacity: 0.55;
    padding: 0 5px;
    transition: opacity 160ms ease;
}

#${overlayId} .tm-yt-speed-overlay__icon--left {
    justify-self: start;
}

#${overlayId} .tm-yt-speed-overlay__icon--right {
    justify-self: end;
}

#${overlayId} .tm-yt-speed-overlay__value {
    justify-self: center;
    background: rgba(0, 0, 0, 0.35);
    padding: 3px 5px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.2px;
    color: rgba(255, 255, 255, 0.7);
    transition: background-color 160ms ease, color 160ms ease;
}

#${overlayId}:hover {
    color: rgba(255, 255, 255, 0.9);
}

#${overlayId}:hover .tm-yt-speed-overlay__label {
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
}

#${overlayId}:hover .tm-yt-speed-overlay__icon {
    opacity: 0.85;
}

#${overlayId}:hover .tm-yt-speed-overlay__value {
    background: rgba(0, 0, 0, 0.5);
    color: rgba(255, 255, 255, 0.95);
}

#${overlayId} .tm-yt-speed-overlay__click--left:hover,
#${overlayId} .tm-yt-speed-overlay__click--right:hover {
    background: rgba(255, 255, 255, 0.65);
}

#${overlayId} .tm-yt-speed-overlay__click--left:active,
#${overlayId} .tm-yt-speed-overlay__click--right:active {
    background: rgba(229, 9, 20, 0.38);
}

#${overlayId} .tm-yt-speed-overlay__presets {
    position: absolute;
    left: 0;
    right: 0;
    top: 33px;
    display: flex;
    justify-content: center;
    gap: 3px;
}

#${overlayId} .tm-yt-speed-overlay__preset {
    border: none;
    border-radius: 999px;
    padding: 4px 6px;
    min-height: 25px;
    font-size: 11px;
    pointer-events: auto;
    touch-action: manipulation;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.88);
    background: rgba(0, 0, 0, 0.48);
    cursor: pointer;
}

#${overlayId} .tm-yt-speed-overlay__preset:hover {
    background: rgba(255, 255, 255, 0.26);
}

#${overlayId} .tm-yt-speed-overlay__preset:active {
    background: rgba(229, 9, 20, 0.46);
}

html.tm-yt-alternative-fullscreen-active,
html.tm-yt-alternative-fullscreen-active body {
    overflow: hidden !important;
}
#tm-yt-alternative-fullscreen-button {
    align-items: center !important;
    background: rgba(0,0,0,.55) !important;
    border: 0 !important;
    border-radius: 5px !important;
    box-shadow: 0 2px 6px rgba(0,0,0,.25) !important;
    box-sizing: border-box !important;
    color: #f0f0f0 !important;
    cursor: pointer !important;
    display: flex !important;
    font: 600 15px/32px system-ui, sans-serif !important;
    height: 32px !important;
    justify-content: center !important;
    margin: 0 !important;
    padding: 0 !important;
    position: absolute !important;
    right: max(4px, env(safe-area-inset-right)) !important;
    top: max(4px, env(safe-area-inset-top)) !important;
    width: 38px !important;
    z-index: 2147483647 !important;
    touch-action: none !important;
    text-decoration: none !important;
}
#tm-yt-alternative-fullscreen-button[hidden],
#tm-yt-alternative-fullscreen-button[aria-pressed="true"] {
    display: none !important;
}
#tm-yt-alternative-fullscreen-button:hover {
    background: rgba(0,0,0,.75) !important;
}
#tm-yt-alternative-fullscreen-button:hover,
#tm-yt-alternative-fullscreen-button:focus,
#tm-yt-alternative-fullscreen-button:active {
    text-decoration: none !important;
}
#tm-yt-alternative-fullscreen-button:focus-visible {
    outline: 3px solid #4da3ff !important;
    outline-offset: 2px !important;
}
#tm-yt-alternative-fullscreen-root {
    position: fixed !important;
    inset: 0 !important;
    z-index: 2147483646 !important;
    width: 100vw !important;
    height: 100dvh !important;
    max-width: none !important;
    max-height: none !important;
    box-sizing: border-box !important;
    overflow: hidden !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #000 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
}
#tm-yt-alternative-fullscreen-root:fullscreen {
    width: 100% !important;
    height: 100% !important;
}

/* Portrait viewport with a landscape source and no browser orientation lock. */
#tm-yt-alternative-fullscreen-root.tm-yt-alternative-fullscreen-rotated > .tm-yt-alternative-fullscreen-target {
    position: absolute !important;
    left: 100dvw !important;
    top: 0 !important;
    right: auto !important;
    bottom: auto !important;
    width: 100dvh !important;
    height: 100dvw !important;
    transform-origin: 0 0 !important;
    transform: rotate(90deg) !important;
}
#tm-yt-alternative-fullscreen-root > .tm-yt-alternative-fullscreen-target {
    position: relative !important;
    inset: auto !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    transform: none !important;
    background: #000 !important;
    overflow: hidden !important;
}
#tm-yt-alternative-fullscreen-root .html5-video-container,
#tm-yt-alternative-fullscreen-root .html5-video-container video,
#tm-yt-alternative-fullscreen-root video {
    width: 100% !important;
    height: 100% !important;
    max-width: 100% !important;
    max-height: 100% !important;
}
#tm-yt-alternative-fullscreen-root video {
    object-fit: contain !important;
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    transform: none !important;
}

/* In-flow controls: one row between the YouTube header and the player. */
#tm-yt-speed-overlay {
    all: revert;
    position: relative !important;
    display: flex !important;
    flex-direction: row !important;
    align-items: center !important;
    gap: 4px !important;
    box-sizing: border-box !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: 52px !important;
    margin: 0 !important;
    padding: 4px 6px !important;
    border: 0 !important;
    border-radius: 0 !important;
    inset: auto !important;
    transform: none !important;
    opacity: 1 !important;
    background: #202020 !important;
    color: #f5f5f5 !important;
    z-index: 1 !important;
    font: 500 14px/1 Roboto, Arial, sans-serif !important;
    pointer-events: auto !important;
    user-select: none !important;
}

#tm-yt-speed-overlay.tm-yt-speed-overlay--fullscreen {
    display: none !important;
}

#tm-yt-speed-overlay .tm-yt-toolbar__controls {
    display: flex !important;
    flex: 1 1 auto !important;
    align-items: center !important;
    min-width: 0 !important;
    gap: 4px !important;
    overflow-x: auto !important;
    overflow-y: hidden !important;
    scrollbar-width: none !important;
    touch-action: pan-x !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__controls::-webkit-scrollbar {
    display: none !important;
}

#tm-yt-speed-overlay button,
#tm-yt-speed-overlay .tm-yt-speed-overlay__preset {
    position: static !important;
    box-sizing: border-box !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    justify-content: center !important;
    min-width: 43px !important;
    width: auto !important;
    height: 44px !important;
    min-height: 44px !important;
    margin: 0 !important;
    padding: 0 7px !important;
    border: none !important;
    border-radius: 7px !important;
    background: #3b3b3b !important;
    color: #f6f6f6 !important;
    font: 500 14px/1 Roboto, Arial, sans-serif !important;
    cursor: pointer !important;
    pointer-events: auto !important;
    touch-action: manipulation !important;
    text-decoration: none !important;
}
#tm-yt-speed-overlay button:active {
    background: #656565 !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__value {
    position: static !important;
    display: flex !important;
    flex: 0 0 47px !important;
    align-items: center !important;
    justify-content: center !important;
    min-height: 44px !important;
    padding: 0 !important;
    margin: 0 !important;
    color: #fff !important;
    background: transparent !important;
    font: 600 14px/1 Roboto, Arial, sans-serif !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__presets {
    position: static !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    gap: 4px !important;
    inset: auto !important;
    margin: 0 !important;
    padding: 0 !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen {
    position: static !important;
    flex: 0 0 44px !important;
    min-width: 44px !important;
    width: 44px !important;
    height: 44px !important;
    margin-left: auto !important;
    background: #505050 !important;
    font-size: 22px !important;
    z-index: auto !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen[hidden],
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen[aria-pressed="true"] {
    display: none !important;
}

/* The fullscreen stage stacks the same toolbar above the unchanged player. */
#tm-yt-alternative-fullscreen-root > .tm-yt-alternative-fullscreen-stage {
    position: relative !important;
    display: flex !important;
    flex: 1 1 auto !important;
    flex-direction: column !important;
    box-sizing: border-box !important;
    width: 100% !important;
    height: 100% !important;
    min-width: 0 !important;
    min-height: 0 !important;
    background: #000 !important;
}

#tm-yt-alternative-fullscreen-root.tm-yt-alternative-fullscreen-rotated > .tm-yt-alternative-fullscreen-stage {
    position: absolute !important;
    left: 100dvw !important;
    top: 0 !important;
    right: auto !important;
    bottom: auto !important;
    width: 100dvh !important;
    height: 100dvw !important;
    transform-origin: 0 0 !important;
    transform: rotate(90deg) !important;
}

#tm-yt-alternative-fullscreen-root .tm-yt-alternative-fullscreen-target {
    position: relative !important;
    flex: 1 1 auto !important;
    inset: auto !important;
    width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-width: none !important;
    max-height: none !important;
    margin: 0 !important;
    padding: 0 !important;
    transform: none !important;
    background: #000 !important;
    overflow: hidden !important;
}


/* V1.5 normal layout: one compact speed stepper; no independent label cell. */
#tm-yt-speed-overlay {
    position: relative !important;
    display: flex !important;
    flex-flow: row nowrap !important;
    align-items: center !important;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    height: auto !important;
    min-height: 50px !important;
    margin: 0 !important;
    padding: 3px 5px !important;
    gap: 3px !important;
    inset: auto !important;
    transform: none !important;
    opacity: 1 !important;
    z-index: 1 !important;
    background: #202020 !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__controls {
    display: flex !important;
    align-items: center !important;
    flex: 1 1 auto !important;
    min-width: 0 !important;
    overflow: visible !important;
    gap: 3px !important;
}
#tm-yt-speed-overlay button {
    position: static !important;
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    justify-content: center !important;
    box-sizing: border-box !important;
    height: 44px !important;
    min-height: 44px !important;
    min-width: 0 !important;
    width: auto !important;
    margin: 0 !important;
    padding: 0 3px !important;
    border: 0 !important;
    border-radius: 7px !important;
    font: 500 13px/1 Roboto, Arial, sans-serif !important;
    color: #fff !important;
    background: #3b3b3b !important;
    pointer-events: auto !important;
    touch-action: manipulation !important;
}
#tm-yt-speed-overlay button:active { background: #606060 !important; }
#tm-yt-speed-overlay .tm-yt-speed-overlay__stepper {
    position: relative !important;
    display: flex !important;
    flex: 0 0 88px !important;
    align-items: center !important;
    width: 88px !important;
    height: 44px !important;
    min-width: 0 !important;
    overflow: hidden !important;
    background: #343434 !important;
    border-radius: 7px !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__stepper button {
    flex: 0 0 50% !important;
    width: 50% !important;
    background: transparent !important;
    border-radius: 0 !important;
    font: 700 22px/1 Roboto, Arial, sans-serif !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__click--left {
    justify-content: flex-start !important;
    padding-left: 5px !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__click--right {
    justify-content: flex-end !important;
    padding-right: 5px !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__stepper button:active {
    background: rgba(255,255,255,.25) !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__value {
    position: absolute !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    left: 50% !important;
    top: 50% !important;
    width: 44px !important;
    height: 28px !important;
    margin: 0 !important;
    padding: 0 !important;
    transform: translate(-50%, -50%) !important;
    border-radius: 5px !important;
    color: #fff !important;
    background: rgba(28,28,28,.93) !important;
    font: 600 12px/1 Roboto, Arial, sans-serif !important;
    white-space: nowrap !important;
    pointer-events: none !important;
    z-index: 2 !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__presets {
    position: static !important;
    display: flex !important;
    flex: 1 1 auto !important;
    min-width: 0 !important;
    align-items: center !important;
    gap: 3px !important;
    inset: auto !important;
    padding: 0 !important;
    margin: 0 !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__preset {
    flex: 1 1 0 !important;
    min-width: 0 !important;
    padding: 0 2px !important;
    font-size: 12px !important;
    white-space: nowrap !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen {
    flex: 0 0 44px !important;
    width: 44px !important;
    min-width: 44px !important;
    height: 44px !important;
    margin-left: auto !important;
    background: #505050 !important;
    font-size: 22px !important;
}
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen[hidden],
#tm-yt-speed-overlay .tm-yt-toolbar__fullscreen[aria-pressed="true"] {
    display: none !important;
}
/* Fullscreen: player occupies 100%, speed buttons hover over the picture. */
#tm-yt-alternative-fullscreen-root .tm-yt-alternative-fullscreen-stage > .tm-yt-alternative-fullscreen-target {
    flex: 1 1 auto !important;
    height: 100% !important;
    min-height: 0 !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen {
    position: absolute !important;
    display: flex !important;
    left: 12px !important;
    top: 56% !important;
    right: auto !important;
    bottom: auto !important;
    transform: translateY(-50%) !important;
    width: min(300px, calc(100% - 24px)) !important;
    max-width: calc(100% - 24px) !important;
    min-height: 0 !important;
    padding: 3px !important;
    border-radius: 8px !important;
    background: rgba(0,0,0,.24) !important;
    z-index: 2147483647 !important;
    opacity: .35 !important;
    transition: opacity .18s ease !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen:hover,
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen:focus-within,
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen:active {
    opacity: .98 !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-toolbar__fullscreen {
    display: none !important;
}

/* The row follows the mobile player; its 50px height does not shift video. */
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) {
    position: relative !important;
    margin: 0 !important;
    background: rgba(24,24,24,.78) !important;
    min-height: 50px !important;
    z-index: 1 !important;
}
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-toolbar__controls {
    overflow: visible !important;
}
/* Fullscreen uses the whole player host including YouTube native controls. */
#tm-yt-alternative-fullscreen-root .tm-yt-alternative-fullscreen-target .html5-video-player,
#tm-yt-alternative-fullscreen-root .tm-yt-alternative-fullscreen-target ytm-player,
#tm-yt-alternative-fullscreen-root .tm-yt-alternative-fullscreen-target .player-container {
    position: relative !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
}
#tm-yt-alternative-fullscreen-root .ytp-chrome-bottom,
#tm-yt-alternative-fullscreen-root ytm-custom-control,
#tm-yt-alternative-fullscreen-root #player-controls {
    z-index: 10 !important;
}
/* Default: no visible speed buttons and no invisible tap blockers. */
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen {
    top: 12px !important;
    left: 12px !important;
    bottom: auto !important;
    transform: none !important;
    opacity: 0 !important;
    visibility: hidden !important;
    pointer-events: none !important;
    transition: opacity .15s ease, visibility .15s ease !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen * {
    pointer-events: none !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen.tm-yt-toolbar--revealed {
    opacity: .95 !important;
    visibility: visible !important;
    pointer-events: auto !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen.tm-yt-toolbar--revealed button {
    pointer-events: auto !important;
}
html.tm-yt-alternative-fullscreen-active #tm-fullscreen-game-view-button,
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-toolbar__fullscreen {
    display: none !important;
}

/* Non-fullscreen watch page: the row is in normal flow and is opaque. */
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) {
    background: #202020 !important;
}

/* The alternative fullscreen player uses real, separately sized step controls.
   Speed text is a normal center cell here, never laid over the arrow targets. */
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen {
    /* Center the entire expanded speed toolbar, clear of left-side mute. */
    left: 50% !important;
    right: auto !important;
    transform: translateX(-50%) !important;
    width: min(410px, calc(100% - 24px)) !important;
    background: rgba(0,0,0,.6) !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-toolbar__controls {
    gap: 5px !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__stepper {
    display: flex !important;
    flex: 0 0 136px !important;
    width: 136px !important;
    height: 44px !important;
    gap: 0 !important;
    background: rgba(50,50,50,.9) !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click {
    flex: 0 0 44px !important;
    width: 44px !important;
    height: 44px !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--left {
    order: 0 !important;
    justify-content: center !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--right {
    order: 2 !important;
    justify-content: center !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__value {
    position: static !important;
    order: 1 !important;
    transform: none !important;
    flex: 0 0 48px !important;
    width: 48px !important;
    height: 44px !important;
    border-radius: 0 !important;
    pointer-events: none !important;
}
#tm-yt-speed-overlay.tm-yt-toolbar--custom-fullscreen .tm-yt-speed-overlay__presets .tm-yt-speed-overlay__preset {
    min-width: 0 !important;
}

/* Keep YouTube's native play, volume, CC, gear and seek controls. Only hide
   its competing fullscreen/restore controls on Android Edge watch pages. */
html.tm-yt-edge-alt-fullscreen .ytp-fullscreen-button,
html.tm-yt-edge-alt-fullscreen ytm-player .fullscreen-button,
html.tm-yt-edge-alt-fullscreen ytm-player [class*="fullscreen-button"],
html.tm-yt-edge-alt-fullscreen ytm-player button[aria-label*="full screen" i],
html.tm-yt-edge-alt-fullscreen ytm-player button[aria-label*="fullscreen" i],
html.tm-yt-edge-alt-fullscreen ytm-player button[aria-label*="全螢幕"],
html.tm-yt-edge-alt-fullscreen ytm-player button[aria-label*="全屏"],
html.tm-yt-edge-alt-fullscreen ytm-player button:has(.fullscreen-icon),
html.tm-yt-edge-alt-fullscreen ytm-player button:has([class*="fullscreen-icon"]),
html.tm-yt-edge-alt-fullscreen ytm-player-controls button[aria-label*="full screen" i],
html.tm-yt-edge-alt-fullscreen ytm-custom-control button[aria-label*="full screen" i],
html.tm-yt-edge-alt-fullscreen ytm-custom-control button[aria-label*="fullscreen" i],
html.tm-yt-edge-alt-fullscreen ytm-custom-control [class*="fullscreen-button"],
html.tm-yt-edge-alt-fullscreen ytm-custom-control button:has(.fullscreen-icon),
html.tm-yt-edge-alt-fullscreen ytm-player [data-control="fullscreen"],
html.tm-yt-edge-alt-fullscreen ytm-player button[title*="full screen" i] {
    display: none !important;
}

/* Wide by default (desktop or landscape): keep arrows and rate separate.
   Only a narrow portrait touch viewport uses the compact rate overlay. */
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper {
    flex: 0 0 144px !important;
    width: 144px !important;
}
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click {
    flex: 0 0 44px !important;
    width: 44px !important;
    justify-content: center !important;
    padding: 0 !important;
}
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--left {
    order: 0 !important;
}
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--right {
    order: 2 !important;
}
#tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__value {
    position: static !important;
    order: 1 !important;
    flex: 0 0 56px !important;
    width: 56px !important;
    height: 44px !important;
    transform: none !important;
    border-radius: 0 !important;
}
@media (max-width: 600px) and (orientation: portrait) and (pointer: coarse) {
    #tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper {
        flex: 0 0 88px !important;
        width: 88px !important;
    }
    #tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click {
        flex: 0 0 50% !important;
        width: 50% !important;
    }
    #tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--left {
        order: 0 !important;
        justify-content: flex-start !important;
        padding-left: 5px !important;
    }
    #tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__click--right {
        order: 1 !important;
        justify-content: flex-end !important;
        padding-right: 5px !important;
    }
    #tm-yt-speed-overlay:not(.tm-yt-toolbar--custom-fullscreen) .tm-yt-speed-overlay__stepper .tm-yt-speed-overlay__value {
        position: absolute !important;
        order: 2 !important;
        left: 50% !important;
        top: 50% !important;
        flex: 0 0 44px !important;
        width: 44px !important;
        height: 28px !important;
        transform: translate(-50%, -50%) !important;
        border-radius: 5px !important;
        pointer-events: none !important;
    }
}

/* Hover feedback for every actionable control; don't imply a disabled
   currently selected speed is clickable. */
#tm-yt-speed-overlay button:not(:disabled):hover {
    background: #676767 !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__stepper button:not(:disabled):hover {
    background: rgba(255,255,255,.24) !important;
}
#tm-yt-speed-overlay .tm-yt-speed-overlay__preset:disabled,
#tm-yt-speed-overlay .tm-yt-speed-overlay__preset--selected {
    background: #a82032 !important;
    color: #fff !important;
    cursor: default !important;
    opacity: 1 !important;
}

`;
        appendStyleSafely(style);
    }

    function createOverlay() {
        if (overlay) return;
        injectStyles();
        overlay = document.createElement('div');
        overlay.id = overlayId;
        overlay.classList.add('tm-yt-inline-toolbar');
        overlay.setAttribute('role', 'group');
        overlay.setAttribute('aria-label', 'Playback speed controls');
        const controls = document.createElement('div');
        controls.className = 'tm-yt-toolbar__controls';
        const stepper = document.createElement('div');
        stepper.className = 'tm-yt-speed-overlay__stepper';

        function makeButton(text, label, className, action) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = className;
            button.textContent = text;
            button.setAttribute('aria-label', label);
            button.addEventListener('click', action);
            return button;
        }
        stepper.appendChild(makeButton('«', 'Decrease playback speed',
            'tm-yt-speed-overlay__click tm-yt-speed-overlay__click--left',
            () => setPlaybackRate(-1)));
        stepper.appendChild(makeButton('»', 'Increase playback speed',
            'tm-yt-speed-overlay__click tm-yt-speed-overlay__click--right',
            () => setPlaybackRate(1)));
        speedValue = document.createElement('span');
        speedValue.className = 'tm-yt-speed-overlay__value';
        speedValue.setAttribute('aria-label', 'Current playback speed');
        speedValue.setAttribute('aria-live', 'polite');
        stepper.appendChild(speedValue);
        controls.appendChild(stepper);
        const presets = document.createElement('div');
        presets.className = 'tm-yt-speed-overlay__presets';
        [0.5, 1, 1.5, 2].forEach((rate) => {
            const button = makeButton(formatRate(rate),
                'Set playback speed to ' + formatRate(rate),
                'tm-yt-speed-overlay__preset', () => setAbsoluteRate(rate));
            button.setAttribute('data-rate', String(rate));
            button.setAttribute('aria-pressed', 'false');
            presets.appendChild(button);
        });
        controls.appendChild(presets);
        overlay.appendChild(controls);
        if (isAndroidEdge) {
            fullscreenButton = makeButton('⛶', 'Enter alternative fullscreen YouTube view',
                'tm-yt-toolbar__fullscreen', enterAlternativeFullscreen);
            fullscreenButton.id = fullscreenButtonId;
            fullscreenButton.title = 'Alternative fullscreen view';
            fullscreenButton.setAttribute('aria-pressed', 'false');
            overlay.appendChild(fullscreenButton);
        }
        mountInlineToolbar();
        updateSpeedDisplay();
        updateFullscreenState();
        startVideoObserver();
    }

    function removeOverlay() {
        if (overlay) {
            overlay.remove();
        }
        overlay = null;
        speedValue = null;
        fullscreenButton = null;
        if (currentVideo) {
            currentVideo.removeEventListener('ratechange', onRateChange);
        }
        currentVideo = null;
        stopVideoObserver();
    }


    function hideGenericFullscreenButton() {
        if (!isAndroidEdge || !isWatchPage()) return;
        const gameButton = document.getElementById('tm-fullscreen-game-view-button');
        if (!gameButton) return;
        if (gameButton !== blockedGameButton) {
            restoreGenericFullscreenButton();
            blockedGameButton = gameButton;
            blockedGameButtonWasHidden = gameButton.hidden;
        }
        gameButton.hidden = true;
    }

    let blockedGameButtonWasHidden = false;

    function restoreGenericFullscreenButton() {
        if (blockedGameButton) {
            blockedGameButton.hidden = blockedGameButtonWasHidden;
            blockedGameButton = null;
        }
    }

    function getYouTubePlayer() {
        const video = document.querySelector('video');
        if (!video) return null;

        // The mobile YouTube play/pause, CC, progress and settings elements can
        // live outside .html5-video-player. Moving just that element into our
        // fullscreen root loses the siblings. Find the smallest player-only
        // ancestor containing the native controls instead.
        const mobileHost = video.closest?.('ytm-player') ||
            video.closest?.('#player-container-outer') ||
            video.closest?.('.player-container') ||
            video.closest?.('#player-container');
        if (mobileHost?.parentElement && !mobileHost.querySelector?.(
            'ytm-slim-video-metadata-section-renderer, ytm-watch-metadata')) {
            return mobileHost;
        }
        const nativeControls = 'ytm-custom-control, #player-controls, ' +
            '.player-controls, .ytp-chrome-bottom, ytm-player-controls';
        const metadata = 'ytm-slim-video-metadata-section-renderer, ' +
            'ytm-watch-metadata, ytd-watch-metadata';
        let node = video.closest?.('.html5-video-player') || video.parentElement;
        let candidate = node;
        for (let depth = 0; node?.parentElement && depth < 7; depth++, node = node.parentElement) {
            if (node === document.body || node === document.documentElement ||
                node.matches?.('ytm-watch, ytm-watch-flexy, ytd-watch-flexy') ||
                node.querySelector?.(metadata)) break;
            if (node.matches?.('ytm-player, #player-container-outer, #player-container, .player-container')) {
                candidate = node;
            }
            if (node.querySelector?.(nativeControls)) {
                candidate = node;
                break;
            }
        }
        return candidate === document.body ? null : candidate;
    }

    function removeAlternativeFullscreenButton() {
        // The fullscreen button is a child of the in-flow toolbar.
        restoreGenericFullscreenButton();
        fullscreenButton = null;
        fullscreenTarget = null;
    }

    function restorePageScroll(snapshot) {
        const restore = () => {
            if (fullscreenSession || !snapshot) return;
            for (const entry of snapshot.scroll) {
                if (!entry.element.isConnected) continue;
                if (typeof entry.element.scrollTo === 'function') {
                    entry.element.scrollTo({left: entry.left, top: entry.top, behavior: 'instant'});
                } else {
                    entry.element.scrollLeft = entry.left;
                    entry.element.scrollTop = entry.top;
                }
            }
            window.scrollTo?.({ left: snapshot.x, top: snapshot.y, behavior: 'instant' });
        };
        restore();
        window.requestAnimationFrame(() => {
            restore();
            window.requestAnimationFrame(restore);
        });
        if (snapshot.focus?.isConnected) snapshot.focus.focus?.({ preventScroll: true });
    }

    function exitAlternativeFullscreen(fromBack = false) {
        const session = fullscreenSession;
        if (!session) return;
        fullscreenSession = null;
        if (document.fullscreenElement === session.root) {
            try { document.exitFullscreen?.(); } catch (_error) { /* Already exiting. */ }
        }
        session.video?.removeEventListener('loadedmetadata', onAlternativeVideoMetadata);
        if (session.revealTimer != null) window.clearTimeout(session.revealTimer);
        overlay?.classList.remove('tm-yt-toolbar--revealed');
        if (session.orientationLocked) {
            try { window.screen?.orientation?.unlock?.(); } catch (_error) { /* Already unlocked. */ }
        }
        session.target.classList.remove(fullscreenActiveClass);
        document.documentElement.classList.remove(fullscreenActiveClass);
        session.target.remove();
        if (session.anchor.parentElement) {
            session.anchor.parentElement.insertBefore(session.target, session.anchor);
        } else if (session.parent.isConnected) {
            session.parent.appendChild(session.target);
        }
        session.anchor.remove();
        if (overlay) {
            overlay.remove();
            if (session.barMarker.parentElement) {
                session.barMarker.parentElement.insertBefore(overlay, session.barMarker);
            } else if (session.barParent.isConnected) {
                session.barParent.appendChild(overlay);
            }
        }
        session.barMarker.remove();
        session.root.remove();
        if (fullscreenButton) {
            fullscreenButton.hidden = false;
            fullscreenButton.setAttribute('aria-pressed', 'false');
        }
        updateFullscreenState();
        restorePageScroll(session.scroll);
        if (session.historyAdded && !fromBack) window.history?.back?.();
    }

    function isLandscapeVideo(video) {
        return Boolean(video && video.videoWidth > 0 && video.videoHeight > 0 &&
            video.videoWidth > video.videoHeight);
    }

    function syncAlternativeOrientation() {
        const session = fullscreenSession;
        if (!session) return;
        const video = session.target.querySelector('video');
        // A portrait video retains the normal portrait display. Landscape
        // content rotates only while the actual viewport remains portrait.
        const rotate = isLandscapeVideo(video) && window.innerHeight > window.innerWidth;
        session.root.classList.toggle('tm-yt-alternative-fullscreen-rotated', rotate);
    }

    function tryLockLandscape(session) {
        if (fullscreenSession !== session || session.orientationRequested ||
            document.fullscreenElement !== session.root ||
            !isLandscapeVideo(session.video)) return;
        const orientation = window.screen?.orientation;
        if (typeof orientation?.lock !== 'function') return;
        session.orientationRequested = true;
        try {
            Promise.resolve(orientation.lock('landscape')).then(() => {
                if (fullscreenSession !== session) {
                    orientation.unlock?.();
                    return;
                }
                session.orientationLocked = true;
                syncAlternativeOrientation();
            }).catch(() => {
                // Browser denied the lock; keep CSS rotation as the fallback.
                if (fullscreenSession === session) syncAlternativeOrientation();
            });
        } catch (_error) {
            syncAlternativeOrientation();
        }
    }

    function onAlternativeVideoMetadata() {
        const session = fullscreenSession;
        if (!session) return;
        syncAlternativeOrientation();
        tryLockLandscape(session);
    }

    function onAlternativeViewportChange() {
        syncAlternativeOrientation();
    }

    function revealFullscreenSpeedControls() {
        const session = fullscreenSession;
        if (!session || !overlay) return;
        overlay.classList.add('tm-yt-toolbar--revealed');
        if (session.revealTimer != null) window.clearTimeout(session.revealTimer);
        session.revealTimer = window.setTimeout(() => {
            if (fullscreenSession === session) {
                overlay?.classList.remove('tm-yt-toolbar--revealed');
            }
            session.revealTimer = null;
        }, 1000);
    }

    function onFullscreenSurfacePress(event) {
        if (!fullscreenSession || !event) return;
        // Let YouTube receive exactly the same original gesture. This listener
        // only reveals our speed controls; it does not pause, seek or cancel it.
        if (overlay?.contains?.(event.target)) {
            revealFullscreenSpeedControls();
            return;
        }
        revealFullscreenSpeedControls();
    }

    function enterAlternativeFullscreen() {
        if (!isAndroidEdge || fullscreenSession || document.fullscreenElement || !overlay) return;
        const target = getYouTubePlayer();
        if (!target?.parentElement || !target.querySelector('video') || !overlay.parentElement) return;
        const parent = target.parentElement;
        const anchor = document.createElement('span');
        anchor.hidden = true;
        anchor.setAttribute('aria-hidden', 'true');
        parent.insertBefore(anchor, target);

        const barParent = overlay.parentElement;
        const barMarker = document.createElement('span');
        barMarker.hidden = true;
        barMarker.setAttribute('aria-hidden', 'true');
        barParent.insertBefore(barMarker, overlay);

        const elements = [target, ...target.querySelectorAll('*')];
        const scroll = {
            x: window.scrollX || 0,
            y: window.scrollY || 0,
            focus: document.activeElement,
            scroll: elements.map((element) => ({
                element, left: element.scrollLeft || 0, top: element.scrollTop || 0
            }))
        };
        const root = document.createElement('div');
        root.id = fullscreenRootId;
        root.setAttribute('role', 'region');
        root.setAttribute('aria-label', 'Alternative fullscreen YouTube player');

        const stage = document.createElement('div');
        stage.className = fullscreenStageClass;
        overlay.remove();
        target.remove();
        stage.appendChild(overlay);
        stage.appendChild(target);
        root.appendChild(stage);
        document.body.appendChild(root);
        target.classList.add(fullscreenActiveClass);
        document.documentElement.classList.add(fullscreenActiveClass);
        root.addEventListener('pointerdown', onFullscreenSurfacePress, true);
        root.addEventListener('click', onFullscreenSurfacePress, true);
        const video = target.querySelector('video');
        fullscreenSession = { root, stage, target, parent, anchor, barParent, barMarker, scroll, video,
            historyAdded: false, nativeEntered: false, revealTimer: null,
            orientationRequested: false, orientationLocked: false };
        video.addEventListener('loadedmetadata', onAlternativeVideoMetadata);
        syncAlternativeOrientation();
        fullscreenButton.hidden = true;
        fullscreenButton.setAttribute('aria-pressed', 'true');
        updateFullscreenState();
        overlay.classList.remove('tm-yt-toolbar--revealed');
        try {
            window.history?.pushState?.({ tmYouTubeFullscreen: true }, '', window.location.href);
            fullscreenSession.historyAdded = Boolean(window.history?.pushState);
        } catch (_error) { /* The browser can still send popstate. */ }

        if (typeof root.requestFullscreen === 'function') {
            try {
                const session = fullscreenSession;
                const result = root.requestFullscreen({ navigationUI: 'hide' });
                result?.then?.(() => {
                    if (fullscreenSession !== session) return;
                    tryLockLandscape(session);
                    syncAlternativeOrientation();
                }).catch?.(() => {
                    if (fullscreenSession === session) syncAlternativeOrientation();
                });
                if (!result?.then && document.fullscreenElement === root) tryLockLandscape(session);
            } catch (_error) { /* CSS viewport-fill fallback is already active. */ }
        }
    }

    function handleAlternativeFullscreenEvent() {
        if (fullscreenSession) {
            if (document.fullscreenElement === fullscreenSession.root) {
                fullscreenSession.nativeEntered = true;
                tryLockLandscape(fullscreenSession);
                syncAlternativeOrientation();
            } else if (fullscreenSession.nativeEntered) {
                exitAlternativeFullscreen();
            }
        }
        updateFullscreenState();
    }

    function handleAlternativeFullscreenKeydown(event) {
        if (event.key !== 'Escape' || !fullscreenSession) return;
        exitAlternativeFullscreen();
    }

    function handleAlternativeFullscreenNavigation() {
        if (fullscreenSession) exitAlternativeFullscreen(true);
    }

    function handleRouteChange() {
        if (fullscreenSession) exitAlternativeFullscreen(true);
        if (isWatchPage()) {
            if (isAndroidEdge) document.documentElement.classList.add('tm-yt-edge-alt-fullscreen');
            createOverlay();
            mountInlineToolbar();
            hideGenericFullscreenButton();
        } else {
            document.documentElement.classList.remove('tm-yt-edge-alt-fullscreen');
            removeAlternativeFullscreenButton();
            removeOverlay();
        }
    }

    function initializeEmbeddedOrientation() {
        if (!/^\/embed\//.test(window.location.pathname)) return;
        const android = /Android/i.test(window.navigator?.userAgent || '');
        // Embedded rotation/orientation handling is an Android Edge feature.
        // On other platforms it only mutated the embed frame (style tag,
        // subtree observer, listeners) while the player was still loading,
        // which perturbed the embedded surface and could leave inline video
        // black on lazy-load embeds such as unispace-art.com.tw. Skip the
        // whole initialization off Android so desktop embeds stay untouched.
        if (!android) return;
        const rotationClass = 'tm-yt-embedded-landscape-rotated';
        let observedVideo = null;
        let nativeSession = null;

        // Embedded YouTube is cross-origin to the article. Only this frame can
        // read HTMLVideoElement.videoWidth/videoHeight. Send dimensions, not
        // assumptions based on the player's 16:9 frame.
        function reportVideoSize() {
            const video = observedVideo || document.querySelector('video');
            if (!(video?.videoWidth > 0 && video?.videoHeight > 0) ||
                !window.parent || window.parent === window) return;
            try {
                window.parent.postMessage({
                    tmYoutubeVideoOrientation: 1,
                    width: video.videoWidth,
                    height: video.videoHeight
                }, '*');
            } catch (_error) { /* The embedding page may have closed. */ }
        }

        function reportNativeFullscreen() {
            if (!window.parent || window.parent === window) return;
            try {
                window.parent.postMessage({
                    tmYoutubeNativeFullscreen: 1,
                    active: Boolean(document.fullscreenElement)
                }, '*');
            } catch (_error) { /* The embedding page may have closed. */ }
        }

        function releaseNativeOrientation() {
            const session = nativeSession;
            nativeSession = null;
            if (!session) return;
            session.root.classList.remove(rotationClass);
            if (session.locked) {
                try { window.screen?.orientation?.unlock?.(); } catch (_error) { /* Already released. */ }
            }
        }

        function syncNativeOrientation() {
            const root = document.fullscreenElement;
            const video = observedVideo || document.querySelector('video');
            if (!android || !root || !isLandscapeVideo(video) ||
                !(root === video || root.querySelector?.('video') === video || root.contains?.(video))) {
                releaseNativeOrientation();
                return;
            }
            if (!nativeSession || nativeSession.root !== root) {
                releaseNativeOrientation();
                nativeSession = { root, requested: false, locked: false };
            }
            const session = nativeSession;
            root.classList.toggle(rotationClass, window.innerHeight > window.innerWidth);
            if (session.requested) return;
            const orientation = window.screen?.orientation;
            if (typeof orientation?.lock !== 'function') return;
            session.requested = true;
            try {
                Promise.resolve(orientation.lock('landscape')).then(() => {
                    if (nativeSession !== session) {
                        if (!nativeSession?.locked) orientation.unlock?.();
                        return;
                    }
                    session.locked = true;
                    syncNativeOrientation();
                }).catch(() => {
                    if (nativeSession === session) syncNativeOrientation();
                });
            } catch (_error) { /* Keep the visual rotation fallback. */ }
        }

        const style = document.createElement('style');
        style.textContent = [
            '.tm-yt-embedded-landscape-rotated:fullscreen {',
            'position: fixed !important; inset: auto !important;',
            'top: 0 !important; left: 100dvw !important;',
            'width: 100dvh !important; height: 100dvw !important;',
            'max-width: none !important; max-height: none !important;',
            'margin: 0 !important; padding: 0 !important;',
            'transform-origin: top left !important; transform: rotate(90deg) !important;',
            'overflow: hidden !important; background: #000 !important;',
            '}',
            '.tm-yt-embedded-landscape-rotated:fullscreen video {',
            'width: 100% !important; height: 100% !important;',
            'object-fit: contain !important;',
            '}'
        ].join('\n');
        appendStyleSafely(style);

        function onVideoMetadata() {
            reportVideoSize();
            syncNativeOrientation();
        }

        function observeVideo() {
            const video = document.querySelector('video');
            if (video === observedVideo) return;
            if (observedVideo) {
                observedVideo.removeEventListener('loadedmetadata', onVideoMetadata);
                observedVideo.removeEventListener('resize', onVideoMetadata);
            }
            observedVideo = video;
            if (video) {
                video.addEventListener('loadedmetadata', onVideoMetadata);
                video.addEventListener('resize', onVideoMetadata);
                onVideoMetadata();
            }
        }

        window.addEventListener('message', (event) => {
            if (event.source !== window.parent ||
                event.data?.tmYoutubeOrientationRequest !== 1) return;
            observeVideo();
            reportVideoSize();
        });
        document.addEventListener('fullscreenchange', () => {
            reportNativeFullscreen();
            syncNativeOrientation();
        });
        window.addEventListener('resize', syncNativeOrientation);
        window.addEventListener('orientationchange', syncNativeOrientation);
        window.screen?.orientation?.addEventListener?.('change', syncNativeOrientation);
        new MutationObserver(observeVideo).observe(document.documentElement, {
            childList: true, subtree: true
        });
        observeVideo();
    }

    initializeEmbeddedOrientation();
    window.addEventListener('yt-navigate-finish', handleRouteChange);
    window.addEventListener('fullscreenchange', handleAlternativeFullscreenEvent);
    document.addEventListener('fullscreenchange', handleAlternativeFullscreenEvent);
    document.addEventListener('keydown', handleAlternativeFullscreenKeydown, true);
    window.addEventListener('popstate', handleAlternativeFullscreenNavigation);
    window.addEventListener('resize', onAlternativeViewportChange);
    window.addEventListener('orientationchange', onAlternativeViewportChange);
    window.screen?.orientation?.addEventListener?.('change', onAlternativeViewportChange);
    new MutationObserver(() => {
        if (overlay && !fullscreenSession) scheduleVideoCheck();
        hideGenericFullscreenButton();
    }).observe(document.documentElement, { childList: true, subtree: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', handleRouteChange, { once: true });
    } else {
        handleRouteChange();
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
