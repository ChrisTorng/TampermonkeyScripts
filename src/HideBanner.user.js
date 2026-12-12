// ==UserScript==
// @name         Hide Banner script
// @namespace    http://tampermonkey.net/
// @version      2026-12-13_1.5.7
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
;(function register(record) {
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
})({"name":"Hide Banner script","version":"2026-12-13_1.5.7","namespace":"http://tampermonkey.net/","bundledIn":null});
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
