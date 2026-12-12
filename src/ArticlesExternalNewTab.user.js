// ==UserScript==
// @name         Articles External Links New Tab
// @namespace    http://tampermonkey.net/
// @version      2026-12-13_2.1.9
// @description  Open supported article links in background tabs with a ↗︎ indicator on Hacker News, The Neuron Daily, Taipei Astronomical Museum News, Wiwi Blog, and Paul Bourke.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArticlesExternalNewTab.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArticlesExternalNewTab.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=news.ycombinator.com
// @match        https://news.ycombinator.com/*
// @match        https://www.theneurondaily.com/*
// @match        https://tam.gov.taipei/News_Photo.aspx*
// @match        https://tam.gov.taipei/News_Link_pic.aspx*
// @match        https://tam.gov.taipei/news_photo.aspx*
// @match        https://tam.gov.taipei/news_link_pic.aspx*
// @match        https://wiwi.blog/blog/*
// @match        https://paulbourke.net/*
// @match        https://www.paulbourke.net/*
// @grant        GM_openInTab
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
})({"name":"Articles External Links New Tab","version":"2026-12-13_2.1.9","namespace":"http://tampermonkey.net/","bundledIn":null});
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    const INTERNAL_HOSTS = new Set([
        'news.ycombinator.com',
        'hackernews.betacat.io',
    ]);
    const STYLE_ID = 'tampermonkey-articles-new-tab-style';
    const ICON_CLASS_NAME = 'articles-new-tab-icon';
    const PROCESSED_FLAG = 'articlesNewTabProcessed';
    const LISTENER_FLAG = 'articlesNewTabListenerAttached';
    const ICON_TEXT = '↗︎';
    const hnDiscussion = window.location.hostname === 'news.ycombinator.com' && window.location.pathname === '/item';

    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) {
            return;
        }

        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            .${ICON_CLASS_NAME}, a[data-tm-hn-discussion-icon]::after {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                margin-left: 0.35em;
                font-size: 0.8em;
                line-height: 1;
                text-decoration: none;
                color: inherit;
            }
            a[data-tm-hn-discussion-icon]::after { content: '↗︎'; }
        `;
        document.head.appendChild(style);
    }

    function createIconElement() {
        const span = document.createElement('span');
        span.className = ICON_CLASS_NAME;
        span.setAttribute('aria-hidden', 'true');
        span.textContent = ICON_TEXT;
        return span;
    }

    function markAsProcessed(link) {
        link.dataset[PROCESSED_FLAG] = 'true';
    }

    function hasBeenProcessed(link) {
        return link.dataset[PROCESSED_FLAG] === 'true';
    }

    function isLinkEligible(link) {
        if (!link || !link.href) {
            return false;
        }

        let url;
        try {
            url = new URL(link.href, window.location.href);
        } catch (error) {
            return false;
        }

        const pageHost = window.location.hostname;
        const pagePath = window.location.pathname || '';

        if (pageHost === 'news.ycombinator.com') {
            return !INTERNAL_HOSTS.has(url.hostname);
        }

        if (pageHost === 'www.theneurondaily.com') {
            const isArticlePage = pagePath.startsWith('/p/');

            if (isArticlePage) {
                return url.hostname !== 'www.theneurondaily.com';
            }

            return (
                url.hostname === 'www.theneurondaily.com' &&
                url.pathname.startsWith('/p/')
            );
        }

        if (pageHost === 'tam.gov.taipei') {
            const normalizedPagePath = pagePath.toLowerCase();
            const isPhotoPage = normalizedPagePath.startsWith('/news_photo.aspx');
            const isLinkPicPage = normalizedPagePath.startsWith('/news_link_pic.aspx');

            if (isPhotoPage || isLinkPicPage) {
                return (
                    url.hostname === 'tam.gov.taipei' &&
                    url.pathname.toLowerCase().startsWith('/news_content.aspx')
                );
            }
        }

        if (pageHost === 'wiwi.blog') {
            const isBlogPage = pagePath.startsWith('/blog/');

            if (isBlogPage) {
                return url.hostname !== 'wiwi.blog';
            }
        }

        if (pageHost === 'paulbourke.net' || pageHost === 'www.paulbourke.net') {
            return true;
        }

        return false;
    }

    function ensureTargetAttributes(link) {
        link.target = '_blank';

        if (link.relList && typeof link.relList.add === 'function') {
            link.relList.add('noopener', 'noreferrer');
        } else {
            link.rel = 'noopener noreferrer';
        }
    }

    function sanitizeTrackingParameters(link) {
        const pageHost = window.location.hostname;
        const pagePath = window.location.pathname || '';

        if (pageHost !== 'www.theneurondaily.com' || !pagePath.startsWith('/p/')) {
            return;
        }

        let url;
        try {
            url = new URL(link.href, window.location.href);
        } catch (error) {
            return;
        }

        let didModify = false;
        ['utm_source', 'utm_medium', 'utm_campaign'].forEach((key) => {
            if (url.searchParams.has(key)) {
                url.searchParams.delete(key);
                didModify = true;
            }
        });

        if (!didModify) {
            return;
        }

        link.href = url.toString();
    }

    function openInBackgroundTab(url) {
        if (typeof GM_openInTab === 'function') {
            GM_openInTab(url, { active: false, insert: true });
            return;
        }

        window.open(url, '_blank', 'noopener');
    }

    function attachClickListener(link) {
        if (link.dataset[LISTENER_FLAG] === 'true') {
            return;
        }

        link.addEventListener('click', (event) => {
            if (event.defaultPrevented) {
                return;
            }

            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                return;
            }

            event.preventDefault();
            openInBackgroundTab(link.href);
        });

        link.dataset[LISTENER_FLAG] = 'true';
    }

    function appendIcon(link) {
        if (!link.parentElement) {
            return;
        }

        const icon = createIconElement();
        link.insertAdjacentElement('afterend', icon);
    }

    function processLink(link) {
        if (hasBeenProcessed(link) || !isLinkEligible(link)) {
            return;
        }

        sanitizeTrackingParameters(link);
        ensureTargetAttributes(link);
        attachClickListener(link);
        // Avoid a sibling text node that native translation can split.
        if (hnDiscussion) link.setAttribute('data-tm-hn-discussion-icon', 'true');
        else appendIcon(link);
        markAsProcessed(link);
    }

    function processAllLinks(root) {
        const isSupportedRoot =
            root === document ||
            root instanceof Element ||
            root instanceof DocumentFragment;

        if (!isSupportedRoot) {
            return;
        }

        const links = root.querySelectorAll ? root.querySelectorAll('a[href]') : [];
        links.forEach(processLink);
    }

    function observeMutations() {
        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                mutation.addedNodes.forEach((node) => {
                    if (node instanceof Element) {
                        if (node.matches('a[href]')) {
                            processLink(node);
                        }

                        processAllLinks(node);
                        return;
                    }

                    if (node instanceof DocumentFragment) {
                        processAllLinks(node);
                    }
                });
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    function init() {
        ensureStyles();
        processAllLinks(document);
        observeMutations();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
