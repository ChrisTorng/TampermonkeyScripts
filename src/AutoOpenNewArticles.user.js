// ==UserScript==
// @name         Auto Open New Articles
// @namespace    http://tampermonkey.net/
// @version      2026-12-13_1.9.7
// @description  Open newly published articles from Taipei Astronomical Museum, The Neuron Daily and Wiwi Blog.
// @author       ChrisTorng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AutoOpenNewArticles.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AutoOpenNewArticles.user.js
// @icon         https://www.google.com/s2/favicons?sz=64&domain=tam.gov.taipei
// @match        https://tam.gov.taipei/News_Photo.aspx*
// @match        https://tam.gov.taipei/News_Link_pic.aspx*
// @match        https://tam.gov.taipei/news_photo.aspx*
// @match        https://tam.gov.taipei/news_link_pic.aspx*
// @match        https://www.theneurondaily.com/
// @match        https://www.theneurondaily.com/archive*
// @match        https://wiwi.blog/blog/
// @grant        GM_getValue
// @grant        GM_setValue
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
})({"name":"Auto Open New Articles","version":"2026-12-13_1.9.7","namespace":"http://tampermonkey.net/","bundledIn":null});
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    const STORAGE_PREFIX = 'autoOpenNewArticles:lastSeen';
    const STAR_CLASS = 'auto-open-new-articles-star';
    const STYLE_ID = 'auto-open-new-articles-style';
    function ensureStyles() {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = '.auto-open-new-articles-star { color: #f5c842; font-weight: 700; margin-right: 0.35em; text-shadow: 0 0 1px rgba(0,0,0,.25); }';
        document.head.appendChild(style);
    }

    function getSiteConfig() {
        const url = new URL(window.location.href);

        if (url.hostname === 'tam.gov.taipei') {
            const listId = url.searchParams.get('n');
            if (!listId) {
                return null;
            }

            const normalizedPath = url.pathname.toLowerCase();
            const canonicalPath = normalizedPath === '/news_photo.aspx'
                ? '/News_Photo.aspx'
                : normalizedPath === '/news_link_pic.aspx'
                    ? '/News_Link_pic.aspx'
                    : url.pathname;

            return {
                scope: `${canonicalPath}:${listId}`,
                collectArticleLinks: () => {
                    const contentRoot = document.querySelector('#CCMS_Content') || document.body;
                    const candidates = Array.from(contentRoot.querySelectorAll('a[href*="News_Content.aspx"]'));

                    return candidates.filter((link) => link.href.includes(`n=${listId}`));
                },
                getArticleId: (link) => {
                    try {
                        const articleUrl = new URL(link.href, window.location.href);
                        const contentId = articleUrl.searchParams.get('s');
                        if (contentId) {
                            return `${listId}:${contentId}`;
                        }
                        return `${listId}:${articleUrl.pathname}${articleUrl.search}`;
                    } catch (error) {
                        return `${listId}:${link.href}`;
                    }
                }
            };
        }

        if (url.hostname === 'www.theneurondaily.com') {
            const isListingPage = url.pathname === '/' || url.pathname === '/archive';
            if (!isListingPage) {
                return null;
            }

            return {
                scope: 'theneurondaily:listings',
                collectArticleLinks: () => {
                    const candidates = Array.from(document.querySelectorAll('a[href]'));
                    const seen = new Set();

                    return candidates.filter((link) => {
                        try {
                            const articleUrl = new URL(link.href, window.location.href);
                            const isArticle = articleUrl.origin === url.origin && articleUrl.pathname.startsWith('/p/');
                            if (!isArticle) {
                                return false;
                            }

                            const key = articleUrl.pathname;
                            if (seen.has(key)) {
                                return false;
                            }

                            seen.add(key);
                            return true;
                        } catch (error) {
                            return false;
                        }
                    });
                },
                getArticleId: (link) => {
                    try {
                        const articleUrl = new URL(link.href, window.location.href);
                        return `theneurondaily:${articleUrl.pathname}`;
                    } catch (error) {
                        return `theneurondaily:${link.href}`;
                    }
                }
            };
        }

        if (url.hostname === 'wiwi.blog') {
            if (url.pathname !== '/blog/' && url.pathname !== '/blog') {
                return null;
            }

            return {
                scope: 'wiwi:blog:listings',
                collectArticleLinks: () => {
                    const candidates = Array.from(document.querySelectorAll('a[href]'));
                    const seen = new Set();

                    return candidates.filter((link) => {
                        try {
                            const articleUrl = new URL(link.href, window.location.href);
                            const isArticle = articleUrl.origin === url.origin
                                && articleUrl.pathname.startsWith('/blog/')
                                && articleUrl.pathname !== '/blog/'
                                && articleUrl.pathname !== '/blog';
                            if (!isArticle) {
                                return false;
                            }

                            const key = articleUrl.pathname;
                            if (seen.has(key)) {
                                return false;
                            }
                            seen.add(key);
                            return true;
                        } catch (error) {
                            return false;
                        }
                    });
                },
                getArticleId: (link) => {
                    try {
                        const articleUrl = new URL(link.href, window.location.href);
                        return `wiwi:${articleUrl.pathname}`;
                    } catch (error) {
                        return `wiwi:${link.href}`;
                    }
                }
            };
        }

        return null;
    }

    function getTitleElement(link) {
        if (window.location.hostname === 'www.theneurondaily.com') {
            return link;
        }

        if (link.classList.contains('caption')) {
            return link;
        }

        return link.querySelector('.figcaption span') || link.querySelector('.figcaption') || link;
    }

    function markArticle(link) {
        const titleElement = getTitleElement(link);
        if (!titleElement || titleElement.querySelector(`.${STAR_CLASS}`)) {
            return;
        }

        const star = document.createElement('span');
        star.className = STAR_CLASS;
        star.textContent = '★';
        titleElement.insertBefore(star, titleElement.firstChild);
    }

    function openNewArticles(articles, lastSeenId) {
        const lastSeenIndex = articles.findIndex((article) => article.id === lastSeenId);
        if (lastSeenIndex <= 0) {
            return {
                foundLastSeen: lastSeenIndex === 0,
            };
        }

        const newArticles = articles.slice(0, lastSeenIndex);
        newArticles.forEach((article) => {
            markArticle(article.link);
            GM_openInTab(article.link.href, { active: false, insert: true });
        });

        return {
            foundLastSeen: true,
        };
    }

    function handleArticles() {
        const siteConfig = getSiteConfig();
        if (!siteConfig) {
            return;
        }

        ensureStyles();

        const storageKey = `${STORAGE_PREFIX}:${siteConfig.scope}`;
        const lastSeenId = GM_getValue(storageKey, '');
        const links = siteConfig.collectArticleLinks();

        if (links.length === 0) {
            return;
        }

        const articles = links.map((link) => ({
            link,
            id: siteConfig.getArticleId(link),
        })).filter((article) => article.id);

        const latestId = articles[0].id;
        if (!lastSeenId) {
            GM_setValue(storageKey, latestId);
            return;
        }

        const { foundLastSeen } = openNewArticles(articles, lastSeenId);

        if (!foundLastSeen) {
            GM_setValue(storageKey, latestId);
            return;
        }

        GM_setValue(storageKey, latestId);
    }

    function setupActiveTabReload() {
        const siteConfig = getSiteConfig();
        if (!siteConfig) {
            return;
        }

        let lastReloadAt = 0;

        const reloadIfVisible = () => {
            if (document.visibilityState && document.visibilityState !== 'visible') {
                return;
            }

            const now = Date.now();
            if (now - lastReloadAt < 1000) {
                return;
            }
            lastReloadAt = now;

            const nextUrl = new URL(window.location.href);
            nextUrl.searchParams.set('_tmr', String(now));
            window.location.replace(nextUrl.toString());
        };

        document.addEventListener('visibilitychange', reloadIfVisible);
        window.addEventListener('focus', reloadIfVisible);
    }

    setupActiveTabReload();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', handleArticles);
    } else {
        handleArticles();
    }
})();
