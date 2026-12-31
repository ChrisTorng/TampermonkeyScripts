// ==UserScript==
// @name         Translate Preformatted Text
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-31_1.5.77
// @description  Translate formatted prose without losing layout, unblock readable articles with root or meta translation opt-outs, and correct misleading English language labels. Mirror browser translations into Unwall articles.
// @author       Chris Torng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslatePreformattedText.user.js
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslatePreformattedText.user.js
// @match        *://*/*
// @exclude      *://*.christorng.idv.tw/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_openInTab
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        GM_getTabs
// @grant        window.focus
// @sandbox      raw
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
})({"name":"Translate Preformatted Text","version":"2026-12-31_1.5.77","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';



    // BEGIN EARLY MISSING LANGUAGE
    function englishEvidence(text) {
        const words = (text.match(/\b(?:the|and|of|to|in|is|for|that|with|on|as|are|by|from|this|which|have|will|can|their|you|your|our|a|an|it|its)\b/gi) || [])
            .map(word => word.toLowerCase());
        const latin = (text.match(/[A-Za-z]/g) || []).length;
        return { words: words.length, unique: new Set(words).size, latin,
            other: (text.match(/\p{L}/gu) || []).length - latin };
    }

    const atPostPath = pathname => pathname.replace(/\/$/, '');
    const normalizePostText = text => text.trim().replace(/\s+/g, ' ');
    let atPostLanguageRepair;

    function englishAtPostDescription(head, url) {
        const path = atPostPath(url.pathname);
        const post = path.match(/^\/profile\/[^/]+\/post\/([a-z2-7]{13})$/);
        if (!post || !head) return '';
        const record = head.querySelector('meta[name="at:canonical"]')?.getAttribute('content') || '';
        const recordKey = record.match(/^at:\/\/did:[^/]+\/app\.bsky\.feed\.post\/([a-z2-7]{13})$/)?.[1];
        if (recordKey !== post[1]) return '';
        const canonical = head.querySelector('link[rel="canonical"]')?.getAttribute('href');
        if (!canonical) return '';
        const permalink = new URL(canonical, url.href);
        if (permalink.origin !== url.origin || atPostPath(permalink.pathname) !== path) return '';

        const description = normalizePostText(head.querySelector('meta[name="description"]')?.getAttribute('content') || '');
        const prose = description.replace(/https?:\/\/\S+|[@#]\S+/g, '');
        const { latin, other, words, unique } = englishEvidence(prose);
        return latin >= 60 && other * 20 < latin && words >= 5 && unique >= 4 ? description : '';
    }

    function repairAtPostLanguage(doc) {
        const view = doc.defaultView;
        const html = doc.documentElement;
        if (!view?.location || !html) return false;
        const path = atPostPath(view.location.pathname);
        const language = html.getAttribute('lang');
        const previous = atPostLanguageRepair;
        if (previous && previous.path !== path) {
            previous.stop?.();
            view.navigation?.removeEventListener('currententrychange', previous.refresh);
            atPostLanguageRepair = undefined;
            if (language === 'en') {
                if (previous.originalLanguage === null) html.removeAttribute('lang');
                else html.setAttribute('lang', previous.originalLanguage);
            }
            return false;
        }
        if (previous?.finished || /^en(?:-|$)/i.test(language || '')) return Boolean(previous);

        let description;
        try { description = englishAtPostDescription(doc.head, view.location); }
        catch (_) { return false; }
        if (!description) return false;
        // The web app sets the interface language at hydration. Before correcting
        // that write, confirm the rendered post still contains its original text.
        const shellLanguage = Boolean(language?.trim());
        if (shellLanguage && !normalizePostText(doc.querySelector('main')?.textContent || '')
            .includes(description.slice(0, 80))) return false;

        if (previous) {
            previous.originalLanguage = language;
            previous.stop();
        } else {
            const refresh = () => repairAtPostLanguage(doc);
            const repair = { path, originalLanguage: language, finished: shellLanguage, refresh };
            atPostLanguageRepair = repair;
            view.navigation?.addEventListener('currententrychange', refresh);
            if (!shellLanguage) {
                const observer = new MutationObserver(refresh);
                repair.stop = () => {
                    observer.disconnect();
                    clearTimeout(timeout);
                    repair.finished = true;
                };
                const timeout = setTimeout(repair.stop, 15000);
                observer.observe(html, { attributes: true, attributeFilter: ['lang'] });
            }
        }
        html.setAttribute('lang', 'en');
        return true;
    }

    // Dynamic pages can discard their initial HTML before native language
    // detection. Use independent, strongly English head metadata only when
    // the author has not declared a language. Never rewrite translated DOM.
    function inferEarlyEnglishLanguage(doc) {
        const html = doc.documentElement;
        if (!html || (html.getAttribute('lang') || '').trim()) return false;
        const head = doc.head;
        if (!head) return false;
        const locale = head.querySelector('meta[property="og:locale"]');
        const contentLanguage = head.querySelector('meta[http-equiv="content-language" i]');
        if ([locale, contentLanguage].some(meta => {
            const value = (meta?.getAttribute('content') || '').trim();
            return value && !/^en(?:[-_]|$)/i.test(value);
        })) return false;
        const title = (head.querySelector('title')?.textContent || '').trim().slice(0, 250);
        const description = (head.querySelector('meta[name="description" i]')?.getAttribute('content') || '').trim().slice(0, 1000);
        const t = englishEvidence(title), d = englishEvidence(description);
        if (t.latin < 18 || t.words < 2 || d.latin < 70 || d.words < 7 || d.unique < 5
            || t.other * 10 > t.latin || d.other * 10 > d.latin) return false;
        html.setAttribute('lang', 'en');
        return true;
    }

    function watchEarlyMissingLanguage() {
        if (window !== window.top) return;
        let observer, timeout, watched;
        const stop = () => {
            observer?.disconnect();
            clearTimeout(timeout);
            document.removeEventListener('DOMContentLoaded', finish);
        };
        const check = () => {
            if (repairAtPostLanguage(document) || (document.documentElement?.getAttribute('lang') || '').trim()
                || inferEarlyEnglishLanguage(document)) {
                stop();
                return;
            }
            // Observe only the head once it exists, never dynamic app content.
            const target = document.head || document;
            if (watched !== target && observer) {
                observer.disconnect();
                observer.observe(target, { childList: true, subtree: true,
                    characterData: true, attributes: true, attributeFilter: ['content'] });
                watched = target;
            }
        };
        const finish = () => {
            check();
            stop();
        };
        if (document.readyState !== 'loading') {
            if (!repairAtPostLanguage(document)) inferEarlyEnglishLanguage(document);
            return;
        }
        observer = new MutationObserver(check);
        timeout = setTimeout(stop, 3000);
        document.addEventListener('DOMContentLoaded', finish, { once: true });
        check();
    }
    watchEarlyMissingLanguage();
    // END EARLY MISSING LANGUAGE

    // BEGIN EMBEDDED READER BRIDGE
    // Runs in both top-level pages and their accessible iframes. A frame must
    // actively report readable content before any control is displayed.
    // Never reuse the iframe URL as the standalone reading URL.
    const readerBridgeChannel = 'tm-embedded-reader-v1';
    const readerBridgeUrl = 'https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html';
    const readerBridgeKey = 'tm-embedded-reader:';
    const readerHandoffLifetime = 10 * 60 * 1000; // GM storage is only a short handoff.
    const readerReplayKey = 'tm-embedded-replay:';
    const readerReplayRawLimit = 12 * 1024 * 1024;
    const readerReplayPackedLimit = 8 * 1024 * 1024;
    const readerReplayChunkSize = 192 * 1024;
    const readerReplayVersion = '2026-11-27_1.5.52';

    // Cross-frame GM updates can arrive after a window message on mobile.
    async function readerWaitValue(key, accept, attempts = 8) {
        let value;
        for (let i = 0; i < attempts; i++) {
            value = await Promise.resolve(GM_getValue(key, null));
            if (accept(value)) return value;
            if (i + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 100));
        }
        return value;
    }

    function readerValidManifest(value) {
        return !!value && ['plain', 'gzip-base64'].includes(value.encoding) &&
            ['response', 'dom'].includes(value.method) &&
            Number.isInteger(value.bytes) && value.bytes > 0 && value.bytes <= readerReplayRawLimit &&
            Number.isInteger(value.length) && value.length > 0 && value.length <= readerReplayPackedLimit &&
            value.chunks === Math.ceil(value.length / readerReplayChunkSize);
    }

    async function readerSaveChunks(key, replay) {
        const manifest = { encoding: replay.encoding, method: replay.method, bytes: replay.bytes,
            length: replay.data.length, chunks: Math.ceil(replay.data.length / readerReplayChunkSize) };
        const expires = Date.now() + readerHandoffLifetime;
        try {
            for (let i = 0; i < manifest.chunks; i++) {
                await Promise.resolve(GM_setValue(key + ':' + i, { expires,
                    data: replay.data.slice(i * readerReplayChunkSize, (i + 1) * readerReplayChunkSize) }));
            }
            return manifest;
        } catch (error) {
            await readerDeleteChunks(key, manifest);
            throw error;
        }
    }

    async function readerDeleteChunks(key, manifest) {
        if (!readerValidManifest(manifest)) return;
        for (let i = 0; i < manifest.chunks; i++) {
            try { await Promise.resolve(GM_deleteValue(key + ':' + i)); } catch (_) {}
        }
    }

    async function readerLoadChunks(key, manifest) {
        if (!readerValidManifest(manifest)) return null;
        const parts = [];
        for (let i = 0; i < manifest.chunks; i++) {
            const part = await readerWaitValue(key + ':' + i, v => typeof v?.data === 'string', 4);
            const expected = Math.min(readerReplayChunkSize, manifest.length - i * readerReplayChunkSize);
            if (typeof part?.data !== 'string' || part.data.length !== expected ||
                !Number.isFinite(part.expires) || part.expires < Date.now()) return null;
            parts.push(part.data);
        }
        const replay = { encoding: manifest.encoding, method: manifest.method,
            bytes: manifest.bytes, data: parts.join('') };
        return readerValidReplay(replay) ? replay : null;
    }
    const readerReplayChannel = 'tm-embedded-replay-v1';
    const readerReturnKey = 'tm-embedded-return:';
    const readerReturnSelector = 'svg,canvas,video,audio,button,input,select,textarea,[role="button"],[role="slider"]';
    function readerValidTarget(value) {
        return typeof value === 'string' && /^(?:[0-9]{1,5})$/.test(value);
    }
    function readerTargetIndex(nodes, node) {
        const index = nodes.indexOf(node);
        return index >= 0 ? String(index) : null;
    }
    function readerTabCall(fn) {
        return new Promise(resolve => {
            let done = false;
            const finish = value => { if (!done) { done = true; clearTimeout(timer); resolve(value); } };
            const timer = setTimeout(() => finish(null), 1200);
            try { fn(finish); } catch (_) { finish(null); }
        });
    }
    function readerFrameAddress(value) {
        try { const u = new URL(value, location.href); return u.origin + u.pathname; }
        catch (_) { return ''; }
    }
    function readerScrollTarget(value, savedNodes) {
        if (!readerValidTarget(value)) return false;
        const saved = savedNodes?.[Number(value)];
        const element = saved?.isConnected ? saved : document.querySelectorAll(readerReturnSelector)[Number(value)];
        if (!element?.isConnected) return false;
        element.scrollIntoView({ block: 'center', inline: 'nearest' });
        return true;
    }

    // The source tab listens only for its own private handoff ID. A real
    // browser tab focus is requested through Tampermonkey's window.focus grant,
    // not by navigating a new tab or transferring the source document.
    const readerReturnRegistrations = new Map();
    function readerRegisterReturn(id, frame, frameOrigin) {
        if (typeof GM_addValueChangeListener !== 'function' || readerReturnRegistrations.has(id)) return;
        const sourceUrl = location.href;
        const frameAddress = readerFrameAddress(frame.getAttribute('src'));
        const key = readerReturnKey + id;
        const listener = GM_addValueChangeListener(key, (_key, _old, request, remote) => {
            if (!remote || !request || request.sourceUrl !== sourceUrl ||
                request.state !== 'request' || Date.now() > request.expires ||
                location.href !== sourceUrl || !frame.isConnected ||
                readerFrameAddress(frame.getAttribute('src')) !== frameAddress) return;
            if (readerValidTarget(request.target)) {
                frame.scrollIntoView({ block: 'center', inline: 'nearest' });
                frame.contentWindow?.postMessage({ channel: readerBridgeChannel,
                    type: 'return-target', id, target: request.target, reopened: true }, frameOrigin);
            }
            try { window.focus(); } catch (_) {}
            GM_setValue(key, { state: 'ack', nonce: request.nonce, expires: request.expires });
        });
        readerReturnRegistrations.set(id, listener);
        if (typeof GM_getTab === 'function' && typeof GM_saveTab === 'function') {
            GM_getTab(tab => {
                tab = tab || {};
                const entries = (tab.tmIframeReturn || []).filter(x => x.id !== id).slice(-15);
                entries.push({ id, sourceUrl, frameAddress });
                tab.tmIframeReturn = entries;
                GM_saveTab(tab);
            });
        }
        window.addEventListener('pagehide', event => {
            if (!event.persisted && typeof GM_removeValueChangeListener === 'function')
                GM_removeValueChangeListener(listener);
        }, { once: true });
    }
    function readerAttachReturn(link, target, originalUrl, id, record) {
        if (!link || !originalUrl) return;
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        let busy = false;
        async function go(value) {
            if (busy) return;
            busy = true;
            const key = readerReturnKey + id;
            const nonce = Date.now().toString(36) + Math.random().toString(36).slice(2);
            const request = { state: 'request', nonce, sourceUrl: originalUrl,
                target: readerValidTarget(value) ? value : null, expires: Date.now() + 4000 };
            try {
                await Promise.resolve(GM_setValue(key, request));
                const result = await readerWaitValue(key, v => v?.state === 'ack' && v.nonce === nonce, 24);
                if (result?.state === 'ack' && result.nonce === nonce) return;
                const tabs = typeof GM_getTabs === 'function' ?
                    await readerTabCall(done => GM_getTabs(done)) : null;
                const known = tabs && Object.values(tabs).some(tab =>
                    tab?.tmIframeReturn?.some(entry => entry.id === id && entry.sourceUrl === originalUrl));
                if (known || tabs === null) {
                    const status = document.getElementById('iframe-viewer-mode');
                    if (status) status.textContent = known ?
                        '來源頁仍開啟，請切回該頁籤' : '無法確認來源頁，長按標題可另開';
                    return;
                }
                // The original tab has gone away. Open the source once and
                // pass a private, short-lived target request to the new tab.
                if (record.live?.url) {
                    await Promise.resolve(GM_setValue(readerReturnKey + 'reopen:' + originalUrl, {
                        ...request, id, frameAddress: readerFrameAddress(record.live.url),
                        expires: Date.now() + 60000
                    }));
                }
                GM_openInTab(originalUrl, { active: true });
            } finally {
                try { await Promise.resolve(GM_deleteValue(key)); } catch (_) {}
                busy = false;
            }
        }
        link.addEventListener('click', event => {
            if (event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            void go(null);
        });
        for (const element of target.querySelectorAll('[data-tm-reader-target]')) {
            const value = element.getAttribute('data-tm-reader-target');
            if (!readerValidTarget(value)) continue;
            element.setAttribute('role', 'link');
            element.setAttribute('tabindex', '0');
            element.setAttribute('title', '靜態快照，點選返回原始互動項目');
            element.addEventListener('click', event => {
                event.preventDefault();
                event.stopPropagation();
                void go(value);
            });
            element.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    void go(value);
                }
            });
        }
    }

    // Capture self-contained documents only. No server upload, cookies, GM grants,
    // privileged requests or external dependencies are transferred into the replay.
    function readerReplayCandidate(doc) {
        if (!doc?.documentElement || !doc.body ||
            doc.querySelector('input[type="password"],iframe,object,embed')) return false;
        const scripts = Array.from(doc.querySelectorAll('script'));
        return scripts.some(node => {
            const type = (node.getAttribute('type') || '').trim().toLowerCase();
            return !node.hasAttribute('src') && (!type || type === 'module' ||
                /^(?:text|application)\/(?:java|ecma)script$/.test(type)) &&
                (node.textContent || '').trim();
        }) && !scripts.some(node => node.hasAttribute('src'));
    }

    async function readerReadBounded(stream, limit) {
        const reader = stream.getReader();
        const parts = [];
        let length = 0;
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                length += value.byteLength;
                if (length > limit) throw new Error('Replay size limit');
                parts.push(value);
            }
        } catch (error) {
            try { await reader.cancel(); } catch (_) {}
            throw error;
        } finally { reader.releaseLock(); }
        return new Blob(parts);
    }

    async function readerPackReplay(html, method) {
        if (typeof html !== 'string' || html.length > readerReplayRawLimit) return null;
        const raw = new Blob([html], { type: 'text/html;charset=utf-8' });
        if (raw.size > readerReplayRawLimit) return null;
        if (typeof CompressionStream !== 'function') {
            return raw.size <= readerReplayPackedLimit ?
                { encoding: 'plain', data: html, bytes: raw.size, method } : null;
        }
        const packed = await readerReadBounded(raw.stream().pipeThrough(new CompressionStream('gzip')),
            Math.floor(readerReplayPackedLimit * .75));
        const bytes = new Uint8Array(await packed.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x4000) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 0x4000));
        }
        return { encoding: 'gzip-base64', data: btoa(binary), bytes: raw.size, method };
    }

    function readerValidReplay(value) {
        return !!value && ['plain', 'gzip-base64'].includes(value.encoding) &&
            ['response', 'dom'].includes(value.method) && typeof value.data === 'string' &&
            value.data.length > 0 && value.data.length <= readerReplayPackedLimit &&
            Number.isInteger(value.bytes) && value.bytes > 0 && value.bytes <= readerReplayRawLimit;
    }

    async function readerUnpackReplay(value) {
        if (!readerValidReplay(value)) throw new Error('Invalid replay record');
        let blob;
        if (value.encoding === 'plain') blob = new Blob([value.data]);
        else {
            const binary = atob(value.data);
            const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
            blob = await readerReadBounded(new Blob([bytes]).stream()
                .pipeThrough(new DecompressionStream('gzip')), readerReplayRawLimit);
        }
        if (blob.size !== value.bytes) throw new Error('Incomplete replay record');
        return blob.text();
    }

    async function readerCaptureReplay(trace = {}) {
        if (!readerReplayCandidate(document)) { trace.capture = 'not-self-contained'; return null; }
        trace.capture = 'fetching';
        // Prefer the original response instead of replaying scripts over an
        // already-rendered tree. Only re-read this document, with no redirects.
        let html, method;
        const url = new URL(location.href);
        url.hash = '';
        if (/^https?:$/.test(url.protocol)) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 4200);
            try {
                const response = await fetch(url.href, {
                    credentials: 'same-origin', redirect: 'error', signal: controller.signal,
                    cache: 'default'
                });
                if (response.ok && /^text\/html\b/i.test(response.headers.get('content-type') || '') &&
                    response.body) {
                    const raw = await readerReadBounded(response.body, readerReplayRawLimit);
                    const text = await raw.text();
                    // Parse in the source document's context; never execute this copy here.
                    const parsed = new DOMParser().parseFromString(text, 'text/html');
                    if (readerReplayCandidate(parsed)) { html = text; method = 'response'; }
                    else trace.fetch = 'not-self-contained';
                }
            } catch (error) { trace.fetch = error?.name === 'AbortError' ? 'timeout' : 'failed'; }
            finally { clearTimeout(timeout); }
        }
        if (!html) {
            const clone = document.documentElement.cloneNode(true);
            // Exclude this project's injected UI/styles and current editable values.
            for (const node of clone.querySelectorAll('[id^="tm-"],.tm-iframe-translate-open')) node.remove();
            for (const node of clone.querySelectorAll('input,textarea,select,[contenteditable]')) {
                node.removeAttribute('value');
                node.removeAttribute('checked');
                node.removeAttribute('selected');
                if (node.tagName === 'TEXTAREA' || node.hasAttribute('contenteditable')) node.textContent = '';
            }
            html = '<!doctype html>\n' + clone.outerHTML;
            method = 'dom';
        }
        trace.method = method;
        trace.sourceCharacters = html.length;
        trace.capture = 'packing';
        const replay = await readerPackReplay(html, method);
        trace.capture = replay ? 'packed' : 'size-limit';
        if (replay) { trace.bytes = replay.bytes; trace.packedCharacters = replay.data.length; }
        return replay;
    }

    // Executed only in an opaque-origin sandbox. Report rendered content and
    // resize; no privileged bridge, code evaluation request or application data.
    // Compare rendered charts/media rather than decorative SVG icons. The
    // original and replay can have different icon counts or responsive layouts.
    function readerMeaningfulGraphics(root) {
        let count = 0;
        for (const element of root.querySelectorAll('svg,canvas,video')) {
            const bounds = element.getBoundingClientRect();
            if (bounds.width >= 32 && bounds.height >= 32) count++;
        }
        return count;
    }

    function readerGraphicsReady(expected, actual) {
        if (Number.isInteger(expected.meaningfulGraphics) && expected.meaningfulGraphics >= 0 &&
            Number.isInteger(actual.meaningfulGraphics) && actual.meaningfulGraphics >= 0) {
            return actual.meaningfulGraphics >= Math.ceil(expected.meaningfulGraphics * .6);
        }
        // Compatibility for older captures/acknowledgements.
        return !expected.graphics || (Number.isFinite(actual.graphics) &&
            actual.graphics >= Math.max(1, expected.graphics * .6));
    }

    function readerReplayMonitor(token, channel, measureGraphics) {
        const errors = Object.create(null);
        const note = key => { errors[key] = Math.min(999, (errors[key] || 0) + 1); };
        addEventListener('error', event => note(event.error?.name || 'error'));
        addEventListener('unhandledrejection', event => note(event.reason?.name || 'rejection'));
        addEventListener('securitypolicyviolation', event => note('csp:' + event.effectiveDirective));
        parent.postMessage({ channel, token, type: 'replay-boot' }, '*');
        function report() {
            if (!document.body || document.readyState === 'loading') return;
            const body = document.body;
            const bounds = body.getBoundingClientRect();
            parent.postMessage({
                channel, token, type: 'replay-ready', errors,
                textLength: (body.innerText || '').trim().length,
                graphics: body.querySelectorAll('svg,canvas,video').length,
                meaningfulGraphics: measureGraphics(body),
                controls: body.querySelectorAll('button,input,select,textarea,[role="button"],[role="slider"]').length,
                height: Math.max(body.scrollHeight, Math.ceil(bounds.height + Math.max(0, bounds.top)))
            }, '*');
        }
        addEventListener('DOMContentLoaded', report);
        addEventListener('load', report);
        addEventListener('hashchange', () => setTimeout(report, 0));
        setInterval(report, 900);
    }

    function readerReplayDocument(html, token) {
        // Insert the policy BEFORE any source script. Keep source meta policies
        // too; they may further restrict execution. No same-origin permission.
        const doc = new DOMParser().parseFromString(html, 'text/html');
        if (!readerReplayCandidate(doc)) throw new Error('Not a self-contained document');
        for (const element of doc.querySelectorAll('base,meta[http-equiv="refresh" i]')) element.remove();
        // Host-injected runtime is not the artifact application. Remove only
        // explicitly delimited wrapper blocks, never arbitrary application code.
        const walker = doc.createTreeWalker(doc, 128 /* SHOW_COMMENT */);
        const starts = [];
        let comment;
        while ((comment = walker.nextNode())) {
            if (comment.nodeValue.trim() === 'frame-runtime') starts.push(comment);
        }
        for (const first of starts) {
            let last = first.nextSibling;
            const nodes = [];
            while (last && !(last.nodeType === 8 && last.nodeValue.trim() === '/frame-runtime')) {
                if (last.nodeType === 1 && last.localName !== 'script') break;
                nodes.push(last);
                last = last.nextSibling;
            }
            if (last?.nodeType === 8 && last.nodeValue.trim() === '/frame-runtime') {
                for (const node of [first, ...nodes, last]) node.remove();
            }
        }
        const policy = doc.createElement('meta');
        policy.httpEquiv = 'Content-Security-Policy';
        policy.content = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
            "img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; " +
            "form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";
        const monitor = doc.createElement('script');
        monitor.textContent = '(' + readerReplayMonitor.toString() + ')(' +
            JSON.stringify(token) + ',' + JSON.stringify(readerReplayChannel) + ',(' +
            readerMeaningfulGraphics.toString() + '));';
        doc.head.prepend(monitor);
        doc.head.prepend(policy);
        return '<!doctype html>\n' + doc.documentElement.outerHTML;
    }
    const isReaderDocument = location.origin === 'https://christorng.idv.tw'
        && location.pathname === '/TampermonkeyScripts/IframeViewer.html';
    const isOwnerSite = /(^|\.)christorng\.idv\.tw$/i.test(location.hostname);
    const readerForbiddenTags = new Set([
        'SCRIPT', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT',
        'BUTTON', 'SELECT', 'TEXTAREA', 'META', 'BASE', 'LINK', 'STYLE',
        'TEMPLATE', 'SVG', 'CANVAS', 'VIDEO', 'AUDIO'
    ]);
    const readerStyleProperties = [
        'display', 'font-family', 'font-size', 'font-weight', 'font-style',
        'line-height', 'letter-spacing', 'color', 'background-color',
        'text-align', 'text-decoration', 'white-space', 'word-break',
        'list-style-type', 'list-style-position', 'margin', 'padding',
        'border', 'border-radius', 'vertical-align'
    ];

    const readerImageLimit = 600000;
    const readerGraphicStyles = [
        'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity',
        'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset',
        'opacity', 'color', 'font-family', 'font-size', 'font-weight', 'font-style',
        'text-anchor', 'dominant-baseline', 'visibility', 'display',
        'stop-color', 'stop-opacity', 'clip-path', 'mask', 'filter',
        'vector-effect', 'paint-order'
    ];
    const readerGraphicLayout = ['width', 'max-width', 'height', 'aspect-ratio'];
    function readerIsImageData(value) {
        return value.length <= readerImageLimit && (
            /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(value) ||
            /^data:image\/svg\+xml;charset=utf-8,/i.test(value));
    }

    // The SVG is an image resource, never inserted as active SVG markup.
    // Preserve drawing geometry, local definitions and computed presentation.
    function readerGraphicSnapshot(source, computed) {
        const kind = String(source.localName || source.tagName).toLowerCase();
        const bounds = source.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return null;
        let uri;
        if (kind === 'svg') {
            const clone = source.cloneNode(true);
            const originals = [source, ...source.querySelectorAll('*')];
            const copies = [clone, ...clone.querySelectorAll('*')];
            for (let index = 0; index < originals.length; index++) {
                const node = copies[index];
                const tag = String(node.localName || node.tagName).toLowerCase();
                if (['script', 'foreignobject', 'iframe', 'object', 'embed', 'style',
                    'animate', 'animatemotion', 'animatetransform', 'set'].includes(tag)) {
                    node.remove();
                    continue;
                }
                for (const attr of Array.from(node.attributes)) {
                    const key = attr.name.toLowerCase();
                    if (key.startsWith('on') || key === 'style' ||
                        ((key === 'href' || key === 'xlink:href') && !/^#[\w:.-]+$/.test(attr.value))) {
                        node.removeAttribute(attr.name);
                    } else if (/url\s*\(/i.test(attr.value) &&
                        !/^url\(\s*['"]?#[\w:.-]+['"]?\s*\)$/.test(attr.value)) {
                        node.removeAttribute(attr.name);
                    }
                }
                const css = getComputedStyle(originals[index]);
                for (const property of readerGraphicStyles) {
                    let value = css.getPropertyValue(property);
                    // Computed local paint references may be resolved to absolute document URLs.
                    if (/url\s*\(/i.test(value)) {
                        const ref = value.match(/^url\(\s*['"]?(.*?)#([\w:.-]+)['"]?\s*\)$/);
                        if (!ref || (ref[1] && ref[1] !== location.href.split('#')[0])) continue;
                        value = 'url(#' + ref[2] + ')';
                    }
                    if (value && value.length <= 300) node.style.setProperty(property, value);
                }
            }
            // XMLSerializer emits the SVG namespace from the DOM namespace.
            clone.setAttribute('width', String(Math.max(1, Math.round(bounds.width))));
            clone.setAttribute('height', String(Math.max(1, Math.round(bounds.height))));
            // The original viewBox is essential; do not replace it with CSS dimensions.
            uri = 'data:image/svg+xml;charset=utf-8,' +
                encodeURIComponent(new XMLSerializer().serializeToString(clone));
        } else {
            // Bound large bitmap transfers; a tainted canvas throws and uses the placeholder.
            let bitmap = source;
            if (Math.max(source.width, source.height) > 1200) {
                bitmap = document.createElement('canvas');
                const scale = 1200 / Math.max(source.width, source.height);
                bitmap.width = Math.max(1, Math.round(source.width * scale));
                bitmap.height = Math.max(1, Math.round(source.height * scale));
                bitmap.getContext('2d').drawImage(source, 0, 0, bitmap.width, bitmap.height);
            }
            uri = bitmap.toDataURL('image/png');
        }
        if (!readerIsImageData(uri)) return null;
        const image = document.createElement('img');
        image.setAttribute('src', uri);
        image.setAttribute('alt', source.getAttribute('aria-label') || source.getAttribute('title') ||
            (kind === 'svg' ? 'SVG graphic' : 'Canvas graphic'));
        image.setAttribute('style', 'display:' + (computed.display === 'block' ? 'block' : 'inline-block') +
            ';width:' + Math.round(bounds.width) + 'px;max-width:100%;height:auto;aspect-ratio:' +
            Math.max(1, Math.round(bounds.width)) + '/' + Math.max(1, Math.round(bounds.height)) +
            ';vertical-align:middle');
        return image;
    }

    function readerFrameMetrics() {
        const body = document.body;
        if (!body) return { textLength: 0, graphics: 0, meaningfulGraphics: 0, controls: 0, height: 0 };
        return {
            textLength: readerText().length,
            graphics: body.querySelectorAll('svg,canvas,video').length,
            meaningfulGraphics: readerMeaningfulGraphics(body),
            controls: body.querySelectorAll('button,input,select,textarea,[role="button"],[role="slider"]').length,
            height: Math.max(body.scrollHeight || 0, document.documentElement.scrollHeight || 0)
        };
    }

    function readerLiveUrl(value) {
        try {
            const url = new URL(value);
            if (url.protocol !== 'https:' || url.username || url.password ||
                /(^|\.)christorng\.idv\.tw$/i.test(url.hostname)) return null;
            return url;
        } catch (_) { return null; }
    }

    function readerCleanAttributes(element, baseUrl, allowStyle = false) {
        for (const attr of Array.from(element.attributes || [])) {
            const name = attr.name.toLowerCase();
            if (!['href', 'src', 'alt', 'title', 'colspan', 'rowspan'].includes(name)
                && !(allowStyle && name === 'data-tm-reader-target' && readerValidTarget(attr.value))
                && !(allowStyle && name === 'style')) {
                element.removeAttribute(attr.name);
                continue;
            }
            if (name !== 'href' && name !== 'src') continue;
            try {
                const value = new URL(attr.value, baseUrl);
                const isImageData = name === 'src' && element.tagName === 'IMG'
                    && readerIsImageData(attr.value);
                if (!['https:', 'http:'].includes(value.protocol) && !isImageData) {
                    element.removeAttribute(attr.name);
                } else {
                    element.setAttribute(attr.name, isImageData ? attr.value : value.href);
                }
            } catch (_) {
                element.removeAttribute(attr.name);
            }
        }
        if (element.tagName === 'A') element.setAttribute('rel', 'noopener noreferrer');
    }

    function readerText() {
        return (document.body && (document.body.innerText || document.body.textContent) || '').trim();
    }

    function readerCapture(targetNodes = Array.from(document.querySelectorAll(readerReturnSelector))) {
        const text = readerText();
        if (text.length < 100 || !document.body) throw new Error('No readable article content');
        if (document.body.querySelector('input[type="password"]')) throw new Error('Login form excluded');
        const sourceNodes = [document.body, ...document.body.querySelectorAll('*')];
        if (sourceNodes.length > 3000) throw new Error('Article exceeds element limit');
        const copy = document.body.cloneNode(true);
        const copyNodes = [copy, ...copy.querySelectorAll('*')];
        for (let index = 0; index < sourceNodes.length; index++) {
            const source = sourceNodes[index];
            const target = copyNodes[index];
            if (!target) continue;
            const tag = String(source.localName || source.tagName).toUpperCase();
            // The graphic root is handled atomically; never strip attributes from its descendants.
            if (source.parentElement?.closest?.('svg,canvas')) continue;
            const computed = getComputedStyle(source);
            if (computed.display === 'none' || computed.visibility === 'hidden') {
                target.remove();
                continue;
            }
            if (tag === 'SVG' || tag === 'CANVAS') {
                let image = null;
                try { image = readerGraphicSnapshot(source, computed); } catch (_) { /* Fallback below. */ }
                const bounds = source.getBoundingClientRect();
                const position = readerTargetIndex(targetNodes, source);
                const replacement = image || document.createElement('span');
                if (!image) replacement.textContent = '圖形快照不可用';
                if (position !== null && (bounds.width >= 32 || bounds.height >= 32 || tag === 'CANVAS')) {
                    replacement.setAttribute('data-tm-reader-target', position);
                }
                target.replaceWith(replacement);
                continue;
            }
            if (readerForbiddenTags.has(tag)) {
                const position = readerTargetIndex(targetNodes, source);
                if (position !== null && ['BUTTON','INPUT','SELECT','TEXTAREA','VIDEO','AUDIO'].includes(tag)) {
                    const note = document.createElement('span');
                    // Never copy input values or current editable contents.
                    note.textContent = (tag === 'BUTTON' ? source.textContent.trim().slice(0, 120) : '') ||
                        source.getAttribute('aria-label') || source.getAttribute('title') || '互動元件';
                    note.setAttribute('data-tm-reader-target', position);
                    target.replaceWith(note);
                } else target.remove();
                continue;
            }
            readerCleanAttributes(target, location.href);
            if (source.getAttribute('role') === 'button' || source.getAttribute('role') === 'slider') {
                const position = readerTargetIndex(targetNodes, source);
                if (position !== null) target.setAttribute('data-tm-reader-target', position);
            }
            const declarations = [];
            for (const property of readerStyleProperties) {
                const value = computed.getPropertyValue(property);
                if (value && value.length <= 160 && !/url\s*\(/i.test(value)) {
                    declarations.push(property + ':' + value);
                }
            }
            if (declarations.length) target.setAttribute('style', declarations.join(';'));
        }
        const wrapper = document.createElement('div');
        wrapper.setAttribute('lang', document.documentElement.lang || 'en');
        if (copy.hasAttribute('style')) wrapper.setAttribute('style', copy.getAttribute('style'));
        wrapper.innerHTML = copy.innerHTML;
        const html = wrapper.outerHTML;
        if (html.length > 1800000) throw new Error('Article exceeds capture limit');
        return { html, title: document.title.slice(0, 160), metrics: readerFrameMetrics() };
    }

    function startReaderInFrame() {
        if (window === window.parent) return;
        const capturedTargets = new Map();
        function announce() {
            if (!document.body || document.body.querySelector('input[type="password"]')) return;
            const text = readerText();
            if (text.length >= 100) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'ready', textLength: text.length
                }, '*');
            }
        }
        window.addEventListener('message', async (event) => {
            if (event.source !== window.parent) return;
            const data = event.data;
            if (!data || data.channel !== readerBridgeChannel) return;
            if (data.type === 'probe') announce();
            if (data.type === 'return-target' && readerValidTarget(data.target)) {
                const saved = capturedTargets.get(data.id);
                if (saved || data.reopened === true) readerScrollTarget(data.target, saved);
                return;
            }
            if (data.type === 'live-probe' && event.origin === 'https://christorng.idv.tw' &&
                /^[a-z0-9-]{8,80}$/i.test(data.id || '') && document.readyState === 'complete' &&
                document.body && !document.body.querySelector('input[type="password"]')) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'live-ready', id: data.id,
                    ...readerFrameMetrics()
                }, event.origin);
                return;
            }
            if (data.type !== 'capture' || !/^[a-z0-9-]{8,80}$/i.test(data.id || '')) return;
            try {
                const targets = Array.from(document.querySelectorAll(readerReturnSelector));
                const result = readerCapture(targets);
                capturedTargets.set(data.id, targets);
                if (capturedTargets.size > 16) capturedTargets.delete(capturedTargets.keys().next().value);
                const key = readerReplayKey + data.id;
                const trace = { version: readerReplayVersion, capture: 'no-authorization' };
                // Keep source bytes in private GM storage; only status crosses postMessage.
                const request = await readerWaitValue(key, v => v?.state === 'request');
                if (request?.state === 'request' && request.parentOrigin === event.origin &&
                    request.frameOrigin === location.origin && Date.now() <= request.expires &&
                    request.expires - Date.now() <= 30000 &&
                    (result.metrics.graphics || result.metrics.controls)) {
                    let replay = null, manifest = null;
                    try {
                        replay = await readerCaptureReplay(trace);
                        if (readerValidReplay(replay)) {
                            trace.capture = 'writing-chunks';
                            manifest = await readerSaveChunks(key, replay);
                            trace.capture = 'chunks-written';
                        }
                    } catch (error) {
                        trace.capture = trace.capture === 'packing' ? 'pack-failed' :
                            trace.capture === 'writing-chunks' ? 'storage-write-failed' : 'capture-failed';
                    }
                    const pending = await Promise.resolve(GM_getValue(key, null));
                    if (pending?.state === 'request' && pending.expires === request.expires &&
                        Date.now() <= pending.expires) {
                        try {
                            await Promise.resolve(GM_setValue(key, { state: 'response',
                                expires: Date.now() + readerHandoffLifetime, manifest, trace }));
                        } catch (_) { trace.capture = 'manifest-write-failed'; }
                    } else {
                        trace.capture = 'authorization-expired';
                        await readerDeleteChunks(key, manifest);
                    }
                } else if (request?.state === 'request') trace.capture = 'authorization-mismatch';
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'captured', id: data.id,
                    html: result.html, title: result.title, metrics: result.metrics, replayTrace: trace
                }, '*');
            } catch (error) {
                window.parent.postMessage({
                    channel: readerBridgeChannel, type: 'failed', id: data.id,
                    message: String(error && error.message || error)
                }, '*');
            }
        });
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', announce, { once: true });
        } else announce();
        window.addEventListener('load', announce);
        [500, 1500, 4000].forEach((delay) => setTimeout(announce, delay));
    }

    function startReaderInParent() {
        if (window !== window.top) return;
        const known = new WeakMap();
        let sequence = 0;
        function eligible(frame) {
            if (!frame || !frame.isConnected || !frame.contentWindow) return false;
            const raw = frame.getAttribute('src');
            if (!raw) return false;
            try {
                const address = new URL(raw, document.baseURI || location.href);
                if (!['http:', 'https:'].includes(address.protocol)) return false;
                if (/^(?:www\.)?(?:youtube\.com|youtube-nocookie\.com|vimeo\.com|google\.com|recaptcha\.net|doubleclick\.net)$/.test(address.hostname)) return false;
            } catch (_) { return false; }
            const bounds = frame.getBoundingClientRect();
            return bounds.width >= 180 && bounds.height >= 85;
        }
        function sourceFrame(source) {
            return Array.from(document.querySelectorAll('iframe[src]'))
                .find((frame) => frame.contentWindow === source && eligible(frame));
        }
        function probe() {
            for (const frame of document.querySelectorAll('iframe[src]')) {
                if (eligible(frame)) frame.contentWindow.postMessage({
                    channel: readerBridgeChannel, type: 'probe'
                }, '*');
            }
        }
        function addButton(frame) {
            if (known.has(frame) || !document.body) return known.get(frame);
            const bounds = frame.getBoundingClientRect();
            const button = document.createElement('button');
            const width = 44;
            button.type = 'button';
            button.className = 'tm-iframe-translate-open';
            button.textContent = '譯↗';
            button.title = '擷取 iframe 內容，另開獨立檢視頁';
            // Document coordinates, not fixed/sticky; scrolling never follows the button.
            const left = Math.max(0, Math.round((window.scrollX || 0)
                + Math.min(bounds.right, document.documentElement.clientWidth) - width - 6));
            const top = Math.max(0, Math.round((window.scrollY || 0) + bounds.top + 6));
            button.style.cssText = 'position:absolute !important;left:' + left
                + 'px !important;top:' + top + 'px !important;right:auto !important;'
                + 'bottom:auto !important;width:44px !important;'
                + 'height:32px !important;padding:0 3px !important;'
                + 'background:rgba(0,0,0,.35) !important;color:rgba(255,255,255,.75) !important;'
                + 'opacity:.5 !important;border:0 !important;box-shadow:none !important;'
                + 'border-radius:4px !important;font:600 15px/22px system-ui,sans-serif !important;'
                + 'z-index:2147483646 !important;cursor:pointer !important;touch-action:none !important;';
            button.addEventListener('pointerenter', () => { button.style.opacity = '.9'; });
            button.addEventListener('pointerleave', () => { button.style.opacity = '.5'; });
            let drag = null;
            let ignoreClick = false;
            let currentLeft = left, currentTop = top;
            button.addEventListener('pointerdown', (event) => {
                if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
                drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                    left: currentLeft, top: currentTop, moved: false };
                ignoreClick = false;
                button.setPointerCapture?.(event.pointerId);
                event.stopPropagation?.();
            });
            button.addEventListener('pointermove', (event) => {
                if (!drag || event.pointerId !== drag.id) return;
                const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
                if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
                drag.moved = true;
                event.preventDefault?.();
                const pageWidth = document.documentElement.scrollWidth
                    || document.documentElement.clientWidth || window.innerWidth;
                const pageHeight = document.documentElement.scrollHeight
                    || document.documentElement.clientHeight || window.innerHeight;
                const maxX = Math.max(0, pageWidth - width);
                const maxY = Math.max(0, pageHeight - 32);
                currentLeft = Math.min(maxX, Math.max(0, drag.left + dx));
                currentTop = Math.min(maxY, Math.max(0, drag.top + dy));
                button.style.setProperty('left', currentLeft + 'px', 'important');
                button.style.setProperty('top', currentTop + 'px', 'important');
            });
            const finish = (event) => {
                if (!drag || event.pointerId !== drag.id) return;
                ignoreClick = drag.moved;
                drag = null;
                if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
            };
            button.addEventListener('pointerup', finish);
            button.addEventListener('pointercancel', finish);
            button.addEventListener('click', (event) => {
                if (ignoreClick) {
                    ignoreClick = false;
                    event.preventDefault?.();
                    event.stopImmediatePropagation?.();
                }
            }, true);
            button.addEventListener('click', async () => {
                const info = known.get(frame);
                if (!info || info.pending) return;
                const id = Date.now().toString(36) + '-' + (++sequence).toString(36)
                    + '-' + Math.random().toString(36).slice(2, 9);
                info.pending = id;
                button.disabled = true;
                button.textContent = '擷取中';
                const frameUrl = new URL(frame.getAttribute('src'), document.baseURI || location.href);
                try {
                    await Promise.resolve(GM_setValue(readerReplayKey + id, { state: 'request', parentOrigin: location.origin,
                        frameOrigin: frameUrl.origin, expires: Date.now() + 28000 }));
                } catch (_) {}
                frame.contentWindow.postMessage({
                    channel: readerBridgeChannel, type: 'capture', id
                }, '*');
                setTimeout(() => {
                    if (info.pending !== id) return;
                    try { GM_deleteValue(readerReplayKey + id); } catch (_) {}
                    info.pending = null;
                    button.disabled = false;
                    button.textContent = '重試↗';
                }, 30000);
            });
            document.body.appendChild(button);
            const info = { button, pending: null };
            known.set(frame, info);
            return info;
        }
        window.addEventListener('message', async (event) => {
            const frame = sourceFrame(event.source);
            if (!frame) return;
            const data = event.data;
            if (!data || data.channel !== readerBridgeChannel) return;
            if (data.type === 'ready' && Number(data.textLength) >= 100) {
                addButton(frame);
                const address = readerFrameAddress(frame.getAttribute('src'));
                if (typeof GM_getTab === 'function') {
                    GM_getTab(tab => {
                        for (const entry of tab?.tmIframeReturn || []) {
                            if (entry.sourceUrl === location.href && entry.frameAddress === address &&
                                typeof entry.id === 'string') readerRegisterReturn(entry.id, frame, event.origin);
                        }
                    });
                }
                const reopenKey = readerReturnKey + 'reopen:' + location.href;
                const pending = GM_getValue(reopenKey, null);
                if (pending?.sourceUrl === location.href && pending.frameAddress === address &&
                    (pending.target === null || readerValidTarget(pending.target)) && Date.now() <= pending.expires) {
                    GM_deleteValue(reopenKey);
                    if (readerValidTarget(pending.target)) {
                        frame.scrollIntoView({ block: 'center', inline: 'nearest' });
                        frame.contentWindow.postMessage({ channel: readerBridgeChannel, type: 'return-target',
                            id: 'reopened', target: pending.target, reopened: true }, event.origin);
                    }
                    if (typeof pending.id === 'string') readerRegisterReturn(pending.id, frame, event.origin);
                }
                return;
            }
            const info = known.get(frame);
            if (!info || !info.pending || info.pending !== data.id) return;
            if (data.type === 'failed') {
                try { GM_deleteValue(readerReplayKey + data.id); } catch (_) {}
                info.pending = null;
                info.button.disabled = false;
                info.button.textContent = '重試↗';
                return;
            }
            if (data.type !== 'captured' || typeof data.html !== 'string'
                || data.html.length > 1800000) return;
            const id = info.pending;
            info.pending = null;
            try {
                const rawFrameUrl = new URL(frame.getAttribute('src'), document.baseURI || location.href);
                const liveUrl = readerLiveUrl(rawFrameUrl.href);
                const metrics = data.metrics || {};
                const count = n => Number.isInteger(n) && n >= 0 && n <= 1000000 ? n : 0;
                const live = liveUrl && event.origin === liveUrl.origin &&
                    count(metrics.textLength) >= 100 &&
                    (count(metrics.graphics) || count(metrics.controls)) ? {
                        url: liveUrl.href, textLength: count(metrics.textLength),
                        graphics: count(metrics.graphics),
                        ...(Number.isInteger(metrics.meaningfulGraphics) && metrics.meaningfulGraphics >= 0 ?
                            { meaningfulGraphics: count(metrics.meaningfulGraphics) } : {}),
                        controls: count(metrics.controls),
                        height: count(metrics.height)
                    } : null;
                let replay = null, manifest = null;
                const replayKey = readerReplayKey + id;
                const trace = { parentVersion: readerReplayVersion,
                    childVersion: data.replayTrace?.version === readerReplayVersion ? readerReplayVersion : 'unknown',
                    childCapture: ['no-authorization','authorization-mismatch','authorization-expired','not-self-contained',
                        'fetching','packing','size-limit','pack-failed','capture-failed','storage-write-failed',
                        'manifest-write-failed','chunks-written'].includes(data.replayTrace?.capture)
                        ? data.replayTrace.capture : 'unknown' };
                for (const key of ['sourceCharacters','bytes','packedCharacters']) {
                    const n = data.replayTrace?.[key];
                    if (Number.isInteger(n) && n >= 0 && n <= readerReplayRawLimit) trace[key] = n;
                }
                try {
                    const saved = data.replayTrace?.capture === 'chunks-written' ?
                        await readerWaitValue(replayKey, v => v?.state === 'response') :
                        GM_getValue(replayKey, null);
                    if (live && saved?.state === 'response' && Date.now() <= saved.expires) {
                        if (readerValidManifest(saved.manifest)) manifest = saved.manifest;
                        else if (readerValidReplay(saved.replay)) replay = saved.replay;
                    }
                    trace.handoff = manifest ? 'manifest-received' : replay ? 'legacy-received' :
                        (saved?.state === 'response' ? 'no-replay' : 'no-response');
                    await Promise.resolve(GM_deleteValue(replayKey));
                } catch (_) { trace.handoff = 'storage-read-failed'; }
                const record = { html: data.html, createdAt: Date.now(), ...(live ? { live } : {}),
                    replayTrace: trace, ...(manifest ? { replayManifest: manifest } : {}) };
                try {
                    await Promise.resolve(GM_setValue(readerBridgeKey + id,
                        replay ? { ...record, replay } : record));
                } catch (error) {
                    if (!replay) throw error;
                    await Promise.resolve(GM_setValue(readerBridgeKey + id, record));
                }
                // Every opener receives a distinct ID; source metadata stays in
                // the URL even if the HTML session cache is later unavailable.
                const query = new URLSearchParams({
                    id,
                    title: document.title || String(data.title || ''),
                    url: location.href
                });
                readerRegisterReturn(id, frame, event.origin);
                GM_openInTab(readerBridgeUrl + '?' + query.toString(), { active: true });
                void readerPruneHandoffs();
                info.button.textContent = '譯↗';
            } catch (_) {
                info.button.textContent = '重試↗';
            }
            info.button.disabled = false;
        });
        function whenReady() {
            probe();
            let times = 0;
            const timer = setInterval(() => {
                probe();
                if (++times >= 12) clearInterval(timer);
            }, 1000);
            new MutationObserver((mutations) => {
                if (mutations.some((mutation) => !isRenderedMathNode(mutation.target)
                    && Array.from(mutation.addedNodes || [])
                        .some((node) => node.nodeType === 1 && !isRenderedMathNode(node)
                            && (node.tagName === 'IFRAME' || node.querySelector?.('iframe'))))) {
                    probe();
                }
            }).observe(document.documentElement, { childList: true, subtree: true });
        }
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', whenReady, { once: true });
        } else whenReady();
    }

    // The persistent GM slot is only a temporary cross-origin handoff. Once
    // a reader tab imports the HTML, it keeps its own copy in sessionStorage.
    // That copy survives refresh and expires when the tab is closed.
    async function readerPruneHandoffs() {
        try {
            const allKeys = await Promise.resolve(GM_listValues());
            for (const key of allKeys.filter(key => key.startsWith(readerReplayKey))) {
                const value = await Promise.resolve(GM_getValue(key, null));
                if (!value || !Number.isFinite(value.expires) || Date.now() > value.expires)
                    await Promise.resolve(GM_deleteValue(key));
            }
            const keys = allKeys.filter((key) => key.startsWith(readerBridgeKey));
            const valid = [];
            for (const key of keys) {
                const entry = await Promise.resolve(GM_getValue(key, null));
                if (!entry || typeof entry.html !== 'string'
                    || !Number.isFinite(entry.createdAt)
                    || Date.now() - entry.createdAt > readerHandoffLifetime) {
                    await Promise.resolve(GM_deleteValue(key));
                } else valid.push({ key, createdAt: entry.createdAt });
            }
            valid.sort((a, b) => b.createdAt - a.createdAt);
            for (const stale of valid.slice(6)) await Promise.resolve(GM_deleteValue(stale.key));
        } catch (_) { /* Optional cleanup must not block the reader. */ }
    }

    function readerOriginalUrl(value) {
        if (!value) return null;
        try {
            const url = new URL(value);
            if (!['http:', 'https:'].includes(url.protocol)
                || url.href === location.href
                || url.href.startsWith(readerBridgeUrl + '?')) return null;
            return url.href;
        } catch (_) { return null; }
    }

    // Re-embed the actual remote document, not copied application scripts.
    // A browser load event alone also fires for blocked frames; require the
    // child userscript's origin-checked content acknowledgement.
    function readerStartLive(target, record, id) {
        const info = record.live;
        const url = info && readerLiveUrl(info.url);
        if (!url || !Number.isFinite(info.textLength) || info.textLength < 100) return;
        const host = document.getElementById('iframe-viewer-live');
        const status = document.getElementById('iframe-viewer-mode');
        const toggle = document.getElementById('iframe-viewer-mode-toggle');
        if (!host || !status || !toggle) return;
        let frame, probeTimer, deadline, ready = false, visible = false;
        let lastAck = 0, stopped = false, replaying = false, replayToken = '', generation = 0;
        const diagnostic = document.getElementById('iframe-viewer-replay-diagnostic');
        function replayNote(values) {
            if (!diagnostic) return;
            try { diagnostic.textContent = JSON.stringify({ ...JSON.parse(diagnostic.textContent), ...values }); }
            catch (_) {}
        }
        function mode(show) {
            visible = show;
            host.classList.toggle('is-active', show);
            target.hidden = show;
            toggle.textContent = show ? '翻譯閱讀' : '互動模式';
            status.textContent = show ? (replaying ? '本機互動重播（' +
                (record.replay.method === 'response' ? '原始 HTML' : 'DOM') + '）' : '原始互動內容') : '靜態翻譯閱讀';
        }
        function stop(message) {
            const tryReplay = !replaying && readerValidReplay(record.replay);
            stopped = true;
            ++generation;
            clearInterval(probeTimer);
            clearTimeout(deadline);
            window.removeEventListener('message', onMessage);
            frame?.remove();
            ready = false;
            mode(false);
            status.textContent = message;
            toggle.hidden = false;
            toggle.textContent = '重試互動';
            if (tryReplay) void startReplay();
        }
        function probe() {
            if (stopped || replaying) return;
            if (ready && Date.now() - lastAck > 12000) {
                stop('互動內容已中斷，顯示靜態快照');
                return;
            }
            frame?.contentWindow?.postMessage({
                channel: readerBridgeChannel, type: 'live-probe', id
            }, url.origin);
        }
        function onMessage(event) {
            const data = event.data;
            if (event.source !== frame?.contentWindow) return;
            if (replaying) {
                if (event.origin !== 'null' || data?.channel !== readerReplayChannel ||
                    data.token !== replayToken) return;
                if (data.type === 'replay-boot') { replayNote({ replayBoot: true }); return; }
                if (data.type !== 'replay-ready') return;
                const safeErrors = {};
                for (const [key, value] of Object.entries(data.errors || {}).slice(0, 12)) {
                    if (/^(?:[A-Za-z]+Error|error|rejection|csp:[a-z-]+)$/.test(key) && Number.isInteger(value))
                        safeErrors[key] = Math.min(999, Math.max(0, value));
                }
                replayNote({ replayBoot: true, replayText: Number(data.textLength) || 0,
                    replayGraphics: Number(data.graphics) || 0, replayControls: Number(data.controls) || 0,
                    sourceMeaningfulGraphics: info.meaningfulGraphics,
                    replayMeaningfulGraphics: data.meaningfulGraphics,
                    replayErrors: safeErrors });
            } else if (event.origin !== url.origin || data?.channel !== readerBridgeChannel ||
                data.type !== 'live-ready' || data.id !== id) return;
            const textOK = Number.isFinite(data.textLength) &&
                data.textLength >= Math.max(100, info.textLength * .25);
            const graphicsOK = readerGraphicsReady(info, data);
            const controlsOK = !info.controls || (Number.isFinite(data.controls) && data.controls >= 1);
            if (!ready && (!textOK || !graphicsOK || !controlsOK)) return;
            if (ready && !replaying && (!Number.isFinite(data.textLength) || data.textLength < 100)) return;
            lastAck = Date.now();
            if (Number.isFinite(data.height) && data.height > 0) {
                frame.style.height = Math.min(100000, Math.max(320, Math.ceil(data.height))) + 'px';
            }
            if (!ready) {
                ready = true;
                clearTimeout(deadline);
                toggle.hidden = false;
                mode(true);
            }
        }
        async function startReplay() {
            const run = ++generation;
            replaying = true;
            stopped = false;
            ready = false;
            mode(false);
            toggle.hidden = true;
            status.textContent = '正在載入本機互動重播…';
            try {
                const html = await readerUnpackReplay(record.replay);
                if (run !== generation) return;
                replayToken = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID() : String(Date.now()) + Math.random();
                const srcdoc = readerReplayDocument(html, replayToken);
                replayNote({ replayStage: 'srcdoc-created', replayBoot: false });
                frame = document.createElement('iframe');
                frame.title = 'Independent interactive replay';
                frame.setAttribute('sandbox', 'allow-scripts');
                frame.setAttribute('referrerpolicy', 'no-referrer');
                frame.style.height = Math.min(100000, Math.max(420, Number(info.height) || 600)) + 'px';
                frame.addEventListener('error', () => {
                    if (run === generation) stop('本機重播失敗，顯示靜態快照');
                });
                window.addEventListener('message', onMessage);
                frame.addEventListener('load', () => {
                    if (run === generation) replayNote({ replayFrameLoaded: true });
                });
                frame.srcdoc = srcdoc;
                host.appendChild(frame);
                deadline = setTimeout(() => {
                    if (run === generation && !ready) stop('本機重播未完成，顯示靜態快照');
                }, 20000);
            } catch (_) {
                if (run === generation) stop('本機重播失敗，顯示靜態快照');
            }
        }
        function start() {
            const run = ++generation;
            replaying = false;
            stopped = false;
            ready = false;
            lastAck = 0;
            mode(false);
            toggle.hidden = true;
            status.textContent = '正在載入原始互動內容…';
            frame = document.createElement('iframe');
            frame.title = 'Original interactive content';
            // External HTTPS origin only; no top navigation or popup privileges.
            frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
            frame.setAttribute('referrerpolicy', 'no-referrer');
            frame.style.height = Math.min(100000, Math.max(420, Number(info.height) || 600)) + 'px';
            frame.addEventListener('load', probe);
            frame.addEventListener('error', () => {
                if (run === generation) stop('互動載入失敗，顯示靜態快照');
            });
            window.addEventListener('message', onMessage);
            frame.src = url.href;
            host.appendChild(frame);
            probeTimer = setInterval(probe, 1000);
            deadline = setTimeout(() => {
                if (run === generation && !ready) stop('未能確認互動內容載入，顯示靜態快照');
            }, readerValidReplay(record.replay) ? 5000 : 15000);
        }
        toggle.addEventListener('click', () => {
            if (ready) mode(!visible);
            else if (stopped) start();
        });
        start();
    }

    function startStandaloneReader() {
        const query = new URL(location.href).searchParams;
        const id = query.get('id');
        if (!/^[a-z0-9-]{8,80}$/i.test(id || '')) return;
        const originalUrl = readerOriginalUrl(query.get('url'));
        const originalTitle = query.get('title') || originalUrl || '原始網頁';
        // @run-at document-start: these elements are not necessarily parsed
        // yet, so render the permanent source link only after the body exists.
        function renderSourceHeader() {
            const link = document.getElementById('iframe-viewer-source-link');
            const sourceAddress = document.getElementById('iframe-viewer-source-url');
            if (link) {
                link.textContent = originalTitle;
                if (originalUrl) link.href = originalUrl;
                else link.removeAttribute('href');
            }
            if (sourceAddress) { sourceAddress.textContent = ''; sourceAddress.hidden = true; }
            document.title = originalTitle;
            document.documentElement.lang = 'en';
        }

        const sessionKey = 'tm-iframe-viewer:' + id;
        const handoffKey = readerBridgeKey + id;
        let attempts = 0, completed = false, loading = false;
        async function load() {
            if (completed || loading) return;
            const target = document.getElementById('iframe-viewer-content');
            if (!target) return;
            renderSourceHeader();
            loading = true;
            try {
                let record = null;
                try {
                    const cached = sessionStorage.getItem(sessionKey);
                    if (cached) record = JSON.parse(cached);
                } catch (_) { /* Cache may be disabled. */ }
                let transferred = false;
                if (!record || typeof record.html !== 'string') {
                    record = await Promise.resolve(GM_getValue(handoffKey, null));
                    transferred = true;
                }
                if (record && typeof record.html === 'string'
                    && (!transferred || Date.now() - record.createdAt <= readerHandoffLifetime)) {
                    const template = document.createElement('template');
                    template.innerHTML = record.html;
                    for (const item of Array.from(template.content.querySelectorAll('*'))) {
                        if (readerForbiddenTags.has(String(item.localName || item.tagName).toUpperCase())) {
                            item.remove();
                            continue;
                        }
                        readerCleanAttributes(item, readerBridgeUrl, true);
                        if (item.hasAttribute('style')) {
                            for (const property of Array.from(item.style)) {
                                if ((!readerStyleProperties.includes(property) &&
                                    !(item.tagName === 'IMG' && readerGraphicLayout.includes(property)))
                                    || /url\s*\(/i.test(item.style.getPropertyValue(property))) {
                                    item.style.removeProperty(property);
                                }
                            }
                        }
                    }
                    target.replaceChildren(template.content);
                    readerAttachReturn(document.getElementById('iframe-viewer-source-link'), target, originalUrl, id, record);
                    if (readerValidManifest(record.replayManifest) && !readerValidReplay(record.replay)) {
                        try { record.replay = await readerLoadChunks(readerReplayKey + id, record.replayManifest); }
                        catch (_) { record.replay = null; }
                    }
                    const diagnostic = document.createElement('div');
                    diagnostic.id = 'iframe-viewer-replay-diagnostic';
                    diagnostic.hidden = true;
                    diagnostic.textContent = JSON.stringify({
                        viewerVersion: readerReplayVersion,
                        ...record.replayTrace,
                        manifest: readerValidManifest(record.replayManifest),
                        viewerReplay: readerValidReplay(record.replay) ? 'available' : 'missing',
                        ...(readerValidReplay(record.replay) ? { method: record.replay.method,
                            packedCharacters: record.replay.data.length } : {})
                    });
                    target.parentElement?.appendChild(diagnostic);
                    readerStartLive(target, record, id);
                    if (transferred) {
                        let saved = false;
                        try {
                            sessionStorage.setItem(sessionKey, JSON.stringify(record));
                            saved = true;
                        } catch (_) { /* Retain GM copy if session cache is not available. */ }
                        if (saved) {
                            await Promise.resolve(GM_deleteValue(handoffKey));
                            if (readerValidReplay(record.replay))
                                await readerDeleteChunks(readerReplayKey + id, record.replayManifest);
                        }
                    }
                    completed = true;
                    clearInterval(interval);
                    return;
                }
                if (++attempts >= 32) {
                    completed = true;
                    clearInterval(interval);
                    if (originalUrl) location.replace(originalUrl);
                    else target.textContent = '找不到暫存內容，且沒有有效的原始網址。';
                }
            } finally {
                loading = false;
            }
        }
        const interval = setInterval(() => { void load(); }, 250);
        void load();
        void readerPruneHandoffs();
    }

    if (isReaderDocument) { startStandaloneReader(); return; }
    // The main site was excluded by @exclude before introducing the reader.
    if (isOwnerSite) return;
    if (window === window.top) startReaderInParent();
    else startReaderInFrame();
    // END EMBEDDED READER BRIDGE

    // Keep the real frame on screen. A rendered top-document copy supplies
    // text to native page translation without importing any frame markup.
    function startUnwallTranslation() {
        if (location.hostname !== 'unwall.app' || window !== window.top) return;
        const selector = 'iframe[title="Article content"]:not([src]):not([srcdoc])';
        const ignored = 'script,style,template,noscript,svg,canvas,iframe,form,input,textarea,select,button,nav,footer,[contenteditable],[hidden],[aria-hidden="true"],[translate="no"],.notranslate';
        const blocks = /^(ADDRESS|ARTICLE|BLOCKQUOTE|BR|DIV|FIGCAPTION|FIGURE|H[1-6]|HEADER|LI|MAIN|P|SECTION|TR)$/;
        let frame, path, timer, deadline, source, view, observer, sourceObserver, sourceTimer, rebind, scrollWindow, raf, backing;
        let compact = false;
        const mirrorStyle = 'position:fixed;inset:0;z-index:-1;pointer-events:none;user-select:none;overflow:hidden;font:18px/1.6 system-ui';
        function retireOverlay() {
            const toggle = document.getElementById('tm-unwall-toggle');
            if (!toggle) return;
            toggle.remove();
            document.querySelector('article#tm-unwall-reader:not([data-unwall-mirror])')?.remove();
        }
        function read(root) {
            const groups = [];
            let group = [], count = 0, size = 0;
            function flush() {
                if (group.length) groups.push(group);
                group = [];
            }
            function visit(node, depth) {
                if (++count > 40000 || depth > 100) throw new RangeError();
                if (node.nodeType === 3) {
                    size += node.length;
                    if (size > 400000) throw new RangeError();
                    if (node.data.trim() || group.length) group.push(node);
                    return;
                }
                if (node.nodeType !== 1 || node.matches(ignored)) return;
                const block = blocks.test(node.tagName);
                if (block) flush();
                for (const child of node.childNodes) visit(child, depth + 1);
                if (block) flush();
            }
            visit(root, 0);
            flush();
            return groups;
        }

        // The original includes figures and a different font. Its scroll
        // percentage drifts from the copy as translated paragraphs shrink.
        let visibility, anchors;
        const nearby = new Set();
        function followScroll() {
            if (raf || !view || compact) return;
            raf = requestAnimationFrame(() => {
                raf = 0;
                if (!view || !source || compact) return;
                const focus = scrollWindow.innerHeight * 0.32;
                let best = Infinity, top;
                for (const element of nearby) {
                    const line = anchors.get(element);
                    if (!line?.isConnected || !element.isConnected) continue;
                    const box = element.getBoundingClientRect();
                    if (!box.height) continue;
                    const distance = Math.max(box.top - focus, focus - box.bottom, 0);
                    if (distance >= best) continue;
                    best = distance;
                    const fraction = Math.max(0, Math.min(1, (focus - box.top) / box.height));
                    top = line.offsetTop + fraction * line.offsetHeight - view.clientHeight * 0.32;
                }
                if (top !== undefined && Math.abs(top - view.scrollTop) > 1) view.scrollTop = top;
            });
        }
        // Mobile translation can process only the viewport of a clipped,
        // independently scrolling mirror. Keep short articles fully within
        // that viewport without changing the visible publisher frame.
        // Larger documents retain the existing paragraph-aligned scroll mode.
        function fitMirror() {
            if (!view) return;
            const width = window.innerWidth, height = window.innerHeight;
            compact = false;
            if (view.children.length <= 500 && width > 0 && height > 0) {
                for (const line of view.children) line.style.margin = '0';
                for (const scale of [1, 0.8, 0.6, 0.5, 0.4, 0.3, 0.25]) {
                    view.style.cssText = mirrorStyle + ';inset:0 auto auto 0;overflow:visible;' +
                        'width:' + Math.floor(width / scale) + 'px;height:auto;max-height:none;' +
                        'transform-origin:top left;transform:scale(' + scale + ')';
                    if (view.getBoundingClientRect().bottom <= height * 0.95) {
                        compact = true;
                        view.dataset.unwallLayout = 'compact';
                        view.scrollTop = 0;
                        return;
                    }
                }
            }
            for (const line of view.children) line.style.removeProperty('margin');
            view.style.cssText = mirrorStyle;
            view.dataset.unwallLayout = 'scroll';
            followScroll();
        }
        function reset() {
            clearTimeout(timer);
            cancelAnimationFrame(raf);
            raf = 0;
            observer?.disconnect();
            sourceObserver?.disconnect();
            clearTimeout(sourceTimer);
            sourceTimer = sourceObserver = rebind = null;
            visibility?.disconnect();
            nearby.clear();
            visibility = anchors = null;
            try { scrollWindow?.removeEventListener('scroll', followScroll); } catch (_) {}
            window.removeEventListener('resize', fitMirror);
            view?.remove();
            backing?.remove();
            view = source = observer = scrollWindow = null;
            compact = false;
        }
        function mount(groups) {
            view = document.createElement('article');
            view.id = 'tm-unwall-reader';
            view.dataset.unwallMirror = 'true';
            view.lang = 'en';
            view.translate = true;
            view.setAttribute('aria-hidden', 'true');
            view.style.cssText = mirrorStyle;
            const links = new Map();
            let records = [], nextKey = 0;
            function bindAnchors(currentGroups) {
                visibility?.disconnect();
                nearby.clear();
                anchors = new WeakMap();
                visibility = new IntersectionObserver(entries => {
                    for (const entry of entries) {
                        if (entry.isIntersecting) nearby.add(entry.target);
                        else nearby.delete(entry.target);
                    }
                    followScroll();
                }, {root:source.ownerDocument, rootMargin:'100% 0px'});
                currentGroups.forEach((group, index) => {
                    const parent = group[0].parentElement;
                    const anchor = parent.closest('p,h1,h2,h3,h4,h5,h6,li,figcaption,blockquote,div') || parent;
                    if (!anchors.has(anchor)) {
                        anchors.set(anchor, view.children[index]);
                        visibility.observe(anchor);
                    }
                });
            }
            function makeRecord(group) {
                const line = document.createElement('p');
                const items = [];
                for (const node of group) {
                    if (!node.data.trim()) {
                        line.append(node.data);
                        continue;
                    }
                    const slot = group.length === 1 ? line : document.createElement('span');
                    slot.textContent = node.data;
                    const key = String(nextKey++);
                    slot.dataset.unwallSlot = key;
                    const link = {key, node, original:node.data, last:node.data, wanted:node.data};
                    links.set(key, link);
                    items.push(link);
                    if (slot !== line) line.append(slot);
                }
                return {line, items};
            }
            records = groups.map(makeRecord);
            for (const record of records) view.append(record.line);
            bindAnchors(groups);
            function apply(link) {
                // Respect independent frame translations and new publisher text.
                // A reset to the exact original is safe to replay, even if a
                // native translator already translated the top-level mirror.
                if (!source.contains(link.node) || link.node.data === link.wanted ||
                    (link.node.data !== link.last && link.node.data !== link.original)) return;
                link.node.data = link.last = link.wanted;
            }
            function reconnect(body = source) {
                // A reader can mount before its publisher inserts the long
                // article paragraphs. Reconcile the live text groups, not
                // just detached nodes or an identical old group signature.
                if (!body || body.querySelector('input[type=password]')) return false;
                let next;
                try { next = read(body.querySelector('main,article,[role=main]') || body); }
                catch (_) { return false; }
                if (!next.length) return false;
                const byNode = new Map(), byText = new Map();
                for (const record of records) {
                    const first = record.items[0];
                    if (!first) continue;
                    byNode.set(first.node, record);
                    for (const value of new Set([first.original, first.last, first.wanted])) {
                        if (!byText.has(value)) byText.set(value, []);
                        byText.get(value).push(record);
                    }
                }
                const used = new Set(), chosen = [];
                for (const group of next) {
                    const nodes = group.filter(node => node.data.trim());
                    const matches = record => record && !used.has(record) &&
                        record.items.length === nodes.length &&
                        record.items.every((link,i) => nodes[i] === link.node ||
                            nodes[i].data === link.original || nodes[i].data === link.last ||
                            nodes[i].data === link.wanted);
                    let record = byNode.get(nodes[0]);
                    if (!matches(record)) {
                        const candidates = (byText.get(nodes[0]?.data) || []).filter(matches);
                        record = candidates.length === 1 ? candidates[0] : null;
                    }
                    if (record) used.add(record);
                    chosen.push({group, nodes, record});
                }
                // A temporary blank/replaced document must not erase the
                // mirror. The normal frame loader can retry once content exists.
                if (!used.size && body !== source) return false;
                // A native translator can wrap or clone slots. Locate each
                // retained line by its stable slot ID before moving anything.
                const slotLines = new Map();
                for (const slot of view.querySelectorAll('[data-unwall-slot]')) {
                    let top = slot;
                    while (top.parentElement && top.parentElement !== view) top = top.parentElement;
                    if (top.parentElement === view) slotLines.set(slot.dataset.unwallSlot, top);
                }
                const retained = new Set();
                for (const item of chosen) if (item.record) {
                    const line = slotLines.get(item.record.items[0]?.key) ||
                        (item.record.line.parentElement === view ? item.record.line : null);
                    if (!line || retained.has(line)) return false;
                    retained.add(line);
                    item.record.line = line;
                }
                const changedDocument = source.ownerDocument !== body.ownerDocument;
                const structureChanged = chosen.length !== records.length ||
                    chosen.some((item,i) => item.record !== records[i]);
                source = body;
                for (const record of records) if (!used.has(record)) {
                    for (const link of record.items) links.delete(link.key);
                }
                records = chosen.map(item => {
                    const record = item.record || makeRecord(item.group);
                    record.items.forEach((link,i) => { link.node = item.nodes[i]; apply(link); });
                    return record;
                });
                if (structureChanged) {
                    const keep = new Set(records.map(record => record.line));
                    for (const line of [...view.children]) if (!keep.has(line)) line.remove();
                    records.forEach((record,i) => {
                        const current = view.children[i];
                        if (current !== record.line) view.insertBefore(record.line, current || null);
                    });
                    fitMirror();
                }
                bindAnchors(next);
                if (changedDocument) {
                    try { scrollWindow?.removeEventListener('scroll', followScroll); } catch (_) {}
                    scrollWindow = source.ownerDocument.defaultView;
                    scrollWindow.addEventListener('scroll', followScroll, {passive:true});
                    watchSource();
                }
                return true;
            }
            rebind = reconnect;
            function watchSource() {
                sourceObserver?.disconnect();
                let structureChanged = false;
                sourceObserver = new MutationObserver(mutations => {
                    const root = source?.querySelector('main,article,[role=main]') || source;
                    if (mutations.some(record => record.type === 'childList' &&
                        (root?.contains(record.target) || record.target.contains?.(root))))
                        structureChanged = true;
                    if (sourceTimer) return;
                    // Yield between publisher and mirror observers. A page that
                    // continually resets its text must not trap the browser in
                    // an unbounded MutationObserver microtask loop.
                    sourceTimer = setTimeout(() => {
                        sourceTimer = null;
                        if (!view || !source) return;
                        const body = frame?.contentDocument?.body;
                        if (body !== source) { check(); return; }
                        const needsReconcile = structureChanged ||
                            [...links.values()].some(link => !source.contains(link.node));
                        structureChanged = false;
                        if (needsReconcile) reconnect();
                        for (const link of links.values()) apply(link);
                    }, 100);
                });
                sourceObserver.observe(source.ownerDocument, {subtree:true, childList:true, characterData:true});
            }
            watchSource();
            // Only text writes, only to verified matching nodes. Never replay
            // HTML, replace inline links or overwrite independent translations.
            observer = new MutationObserver(records => {
                const changed = new Set();
                function collect(node, descendants) {
                    const el = node.nodeType === 1 ? node : node.parentElement;
                    if (!el || !view.contains(el)) return;
                    const slot = el.closest('[data-unwall-slot]');
                    if (slot && view.contains(slot)) changed.add(slot.dataset.unwallSlot);
                    if (descendants) for (const child of el.querySelectorAll('[data-unwall-slot]')) {
                        changed.add(child.dataset.unwallSlot);
                    }
                }
                for (const record of records) {
                    collect(record.target, false);
                    // Native translators may clone a span or wrap a whole
                    // paragraph in a new FONT. Resolve preserved slot IDs
                    // rather than relying on the original element identity.
                    for (const node of record.addedNodes || []) collect(node, true);
                }
                if (!changed.size) return;
                const present = new Map();
                for (const el of view.querySelectorAll('[data-unwall-slot]')) {
                    const key = el.dataset.unwallSlot;
                    if (changed.has(key)) present.set(key, present.has(key) ? null : el);
                }
                for (const key of changed) {
                    const link = links.get(key);
                    const el = present.get(key);
                    if (!link || !el) continue;
                    const text = el.textContent;
                    if (!el.isConnected || !text.trim()) continue;
                    if (text === link.original || /[\u3400-\u9fff]/.test(text)) {
                        link.wanted = text;
                        apply(link);
                    }
                }
                if (compact && view.getBoundingClientRect().bottom > window.innerHeight) fitMirror();
                else followScroll();
            });
            observer.observe(view, {subtree:true, childList:true, characterData:true});
            // The frame can be transparent. Paint a blank backing above the
            // copy and below the real page so no English text bleeds through.
            backing = document.createElement('div');
            backing.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background:Canvas;color-scheme:light dark';
            document.body.append(view, backing);
            fitMirror();
            window.addEventListener('resize', fitMirror, {passive:true});
            scrollWindow = source.ownerDocument.defaultView;
            scrollWindow.addEventListener('scroll', followScroll, {passive:true});
            followScroll();
        }
        function check() {
            clearTimeout(timer);
            if (!frame?.isConnected || path !== location.pathname) return sync();
            const body = frame.contentDocument?.body;
            if (view && source === body) return;
            if (view && rebind?.(body)) return;
            if (view) reset();
            if (body && !body.querySelector('input[type=password]')) {
                const root = body.querySelector('main,article,[role=main]') || body;
                const lang = body.ownerDocument.documentElement.lang;
                if (lang && !/^en(-|$)/i.test(lang)) return;
                if (root.textContent.length > 500) {
                    let groups;
                    try { groups = read(root); } catch (_) { return; }
                    const lines = groups.map(group => group.map(n => n.data).join(''));
                    const sample = lines.join(' ').slice(0, 5000);
                    if ((sample.match(/[A-Za-z]/g) || []).length > 350 &&
                        (sample.match(/[\u3400-\u9fff]/g) || []).length < 300 &&
                        lines.filter(line => line.length > 100).length >= 2) {
                        source = body;
                        mount(groups);
                        return;
                    }
                }
            }
            if (performance.now() < deadline) timer = setTimeout(check, 300);
        }
        function start() {
            deadline = performance.now() + 20000;
            check();
        }
        function sync() {
            const next = document.querySelector(selector);
            if (frame === next && path === location.pathname) return;
            reset();
            frame?.removeEventListener('load', start);
            path = location.pathname;
            frame = next;
            if (frame) {
                frame.addEventListener('load', start);
                start();
            }
        }
        new MutationObserver(records => {
            // The retired 1.0.0 reader may still be installed during migration.
            for (const record of records) {
                if (record.target !== document.body) continue;
                for (const el of record.addedNodes) {
                    if (el.id === 'tm-unwall-toggle') retireOverlay();
                }
            }
            if (frame?.isConnected && frame.matches(selector) && path === location.pathname) return;
            sync();
        }).observe(document, {childList:true, subtree:true, attributeFilter:['title','src','srcdoc']});
        retireOverlay();
        window.addEventListener('popstate', sync);
        sync();
    }
    startUnwallTranslation();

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

    if (floatingMenuForbiddenHost()) return;

    // BEGIN SHARED TRANSIENT CONTROL
    // Shared source for draggable in-content controls. Run scripts/sync-transient-controls.js after editing.
    const transientControlLayouts = new Set();
    let transientControlFrame = null;
    function refreshTransientControls() {
        if (transientControlFrame !== null) return;
        transientControlFrame = window.requestAnimationFrame(() => {
            transientControlFrame = null;
            transientControlLayouts.forEach((layout) => layout());
        });
    }
    window.addEventListener('scroll', refreshTransientControls, { capture: true, passive: true });
    window.addEventListener('resize', refreshTransientControls);
    document.addEventListener('fullscreenchange', refreshTransientControls);
    if (window.visualViewport) {
        window.visualViewport.addEventListener('scroll', refreshTransientControls);
        window.visualViewport.addEventListener('resize', refreshTransientControls);
    }

    function makeTransientControlDraggable(button, container, { bottom = false, size = 24, height = size, inset = 6,
        stationaryOnPinchZoom = false, avoidFloatingMenu = false } = {}) {
        let placement = null;
        let drag = null;
        let suppressClick = false;
        let observer;
        let positioned = false;
        let normalScale = Math.min(1, window.visualViewport?.scale || 1);
        const isPinchZoomed = () => {
            if (!window.visualViewport) return false;
            normalScale = Math.min(normalScale, window.visualViewport.scale);
            return window.visualViewport.scale > normalScale * 1.01;
        };
        const geometry = () => {
            const rect = container.getBoundingClientRect();
            const viewport = stationaryOnPinchZoom ? null : window.visualViewport;
            let left = viewport ? viewport.offsetLeft : 0;
            let top = viewport ? viewport.offsetTop : 0;
            let right = left + (viewport ? viewport.width : window.innerWidth);
            let lower = top + (viewport ? viewport.height : window.innerHeight);
            // A block may be wider than an ancestor's scrollport even when it fits the screen.
            // Intersect every clipping ancestor, excluding borders and scrollbar gutters.
            for (let ancestor = container; ancestor && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
                const css = window.getComputedStyle(ancestor);
                const clips = (axis) => /^(auto|scroll|hidden|clip|overlay)$/.test(
                    css[`overflow${axis}`] || css.getPropertyValue?.(`overflow-${axis.toLowerCase()}`) || css.overflow || '');
                if (!clips('X') && !clips('Y')) {
                    if (ancestor === document.fullscreenElement) break;
                    continue;
                }
                const bounds = ancestor.getBoundingClientRect();
                const innerLeft = bounds.left + (ancestor.clientLeft || 0);
                const innerTop = bounds.top + (ancestor.clientTop || 0);
                if (clips('X')) {
                    left = Math.max(left, innerLeft);
                    right = Math.min(right, innerLeft + ancestor.clientWidth);
                }
                // In quirks mode BODY can report the viewport's clientHeight
                // while its bounding rectangle spans the entire scrolled document.
                // That is not a nested clipping scrollport. The viewport was
                // already intersected above; do not offset it by BODY's page scroll.
                const quirksBodyViewportHeight = ancestor === document.body
                    && document.compatMode === 'BackCompat'
                    && Math.abs(ancestor.clientHeight - window.innerHeight) <= 2
                    && bounds.height > ancestor.clientHeight + 32;
                if (clips('Y') && !quirksBodyViewportHeight) {
                    top = Math.max(top, innerTop);
                    lower = Math.min(lower, innerTop + ancestor.clientHeight);
                }
                // Native fullscreen content escapes clipping by ancestors outside the top layer.
                if (ancestor === document.fullscreenElement) break;
            }
            // Absolute child coordinates start at the container's inner border edge.
            const originX = rect.left + (container.clientLeft || 0) - (container.scrollLeft || 0);
            const originY = rect.top + (container.clientTop || 0) - (container.scrollTop || 0);
            const minX = Math.max(rect.left, left) - originX;
            const minY = Math.max(rect.top, top) - originY;
            const maxX = Math.min(rect.right, right) - originX - size;
            const maxY = Math.min(rect.bottom, lower) - originY - height;
            return { originX, originY, minX, minY, maxX, maxY };
        };
        const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
        const place = (x, y) => {
            button.style.setProperty('left', `${x}px`, 'important');
            button.style.setProperty('top', `${y}px`, 'important');
            button.style.setProperty('right', 'auto', 'important');
            button.style.setProperty('bottom', 'auto', 'important');
        };
        const avoidMenuOverlap = (x, y, area) => {
            if (!avoidFloatingMenu) return { x, y };
            const menu = document.getElementById('tm-shared-floating-menu');
            if (!menu || menu.hidden) return { x, y };
            const elements = [menu, menu.querySelector('[data-floating-close]'),
                menu.querySelector('[data-floating-dialog]')];
            const obstacles = elements.filter((element) => element && !element.hidden)
                .map((element) => element.getBoundingClientRect())
                .filter((rect) => rect.width > 0 && rect.height > 0);
            const gap = 4;
            const overlaps = (px, py) => obstacles.some((rect) =>
                area.originX + px < rect.right + gap && area.originX + px + size > rect.left - gap &&
                area.originY + py < rect.bottom + gap && area.originY + py + height > rect.top - gap);
            if (!overlaps(x, y)) return { x, y };
            const candidates = obstacles.flatMap((rect) => [
                { x: rect.left - area.originX - size - gap, y },
                { x: rect.right - area.originX + gap, y },
                { x, y: rect.top - area.originY - height - gap },
                { x, y: rect.bottom - area.originY + gap },
            ]);
            // Prefer placing the independent button beside the menu, never on top of it.
            candidates.sort((a, b) => (Number(a.x === x) - Number(b.x === x)) ||
                (Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)));
            return candidates.find((candidate) =>
                candidate.x >= area.minX && candidate.x <= area.maxX &&
                candidate.y >= area.minY && candidate.y <= area.maxY &&
                !overlaps(candidate.x, candidate.y)) || { x, y };
        };
        const layout = () => {
            if (!button.isConnected) {
                transientControlLayouts.delete(layout);
                if (observer) observer.disconnect();
                return;
            }
            // Pinch zoom must neither reposition the button nor enlarge its screen footprint.
            const zoomed = stationaryOnPinchZoom && isPinchZoomed();
            if (zoomed) {
                button.style.setProperty('transform', `scale(${normalScale / window.visualViewport.scale})`, 'important');
                button.style.setProperty('transform-origin', 'top left', 'important');
                if (positioned) return;
            } else if (stationaryOnPinchZoom) {
                button.style.removeProperty('transform');
            }
            const area = geometry();
            const hidden = area.maxX < area.minX || area.maxY < area.minY;
            if (button.hidden !== hidden) button.hidden = hidden;
            if (hidden || drag) return;
            const x = clamp(placement ? placement.x : area.maxX - inset, area.minX, area.maxX);
            const y = clamp(placement ? placement.y : bottom ? area.maxY - inset : area.minY + inset, area.minY, area.maxY);
            const clear = avoidMenuOverlap(x, y, area);
            place(clear.x, clear.y);
            positioned = true;
        };
        button.style.setProperty('touch-action', 'none', 'important');
        button.style.setProperty('text-decoration', 'none', 'important');
        button.addEventListener('pointerdown', (event) => {
            if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
            suppressClick = false;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                left: parseFloat(button.style.left), top: parseFloat(button.style.top), moved: false };
            button.setPointerCapture?.(event.pointerId);
            event.stopPropagation?.();
        });
        button.addEventListener('pointermove', (event) => {
            if (!drag || event.pointerId !== drag.id) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (!drag.moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
            drag.moved = true;
            event.preventDefault();
            event.stopPropagation?.();
            const area = geometry();
            placement = { x: clamp(drag.left + dx, area.minX, area.maxX), y: clamp(drag.top + dy, area.minY, area.maxY) };
            place(placement.x, placement.y);
        });
        const finish = (event) => {
            if (!drag || event.pointerId !== drag.id) return;
            suppressClick = drag.moved;
            drag = null;
            if (button.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
            layout();
        };
        button.addEventListener('pointerup', finish);
        button.addEventListener('pointercancel', finish);
        button.addEventListener('lostpointercapture', finish);
        // Register before the action handler so a drag never activates translation or fullscreen.
        button.addEventListener('click', (event) => {
            if (!suppressClick) return;
            suppressClick = false;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        transientControlLayouts.add(layout);
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(refreshTransientControls);
            observer.observe(container);
        }
        layout();
        return layout;
    }
    // END SHARED TRANSIENT CONTROL

    const wrapperAttribute = 'data-tm-translatable-pre-wrapper';
    const convertedAttribute = 'data-tm-translatable-pre-converted';
    const inlineCodeAttribute = 'data-tm-translatable-inline-code';
    const inlineCodeOriginalAttribute = 'data-tm-translatable-inline-code-original';
    const originalBlocks = new WeakMap();
    const originalTranslateAttributes = new WeakMap();
    const autoTranslateStorageKey = 'tm-pre-auto-off:' + location.pathname + location.search;
    let autoTranslateTimer = null;
    let autoTranslationDecided = false;
    let manualTranslationChoice = false;
    let autoTranslationReady = document.readyState !== 'loading';
    const isWikipedia = /(^|\.)wikipedia\.org$/i.test(location.hostname);
    const isOpenSSHReleaseNotes = /(^|\.)openssh\.org$/i.test(location.hostname)
        && location.pathname === '/releasenotes.html';
    let astroNavigationEnabled = false;

    // Shared opt-out handling for code replacements, Mastodon and article roots.
    // Explicit "yes" is needed inside apps that may inherit an ancestor's "no".
    function makeContentTranslatable(element, overrideAncestor = false) {
        if (overrideAncestor) element.setAttribute('translate', 'yes');
        else element.removeAttribute('translate');
        element.classList.remove('notranslate');
    }

    // A translated-looking document language may hide a genuinely English
    // article from native browser translation. Use strong evidence from the
    // readable article, not the domain, navigation language or URL.
    // Remember the corrected article so a browser's later translation to
    // Chinese is not mistaken for a new language mismatch.
    let lastArticleLanguageRepair = null;
    let lastMastodonMetadataRepairPath = null;

    // Mastodon's status show template emits og:locale from @status.language
    // before the React web app loads. Require the matching ActivityPub status
    // link and canonical post URL so ordinary sites' og:locale, or stale SPA
    // metadata from another post, cannot change the document language.
    function repairMastodonHeadLanguage(html) {
        const status = location.pathname.match(/^\/@[^/]+\/(\d+)\/?$/);
        if (!status || lastMastodonMetadataRepairPath === location.pathname) return false;
        const activity = document.querySelector('link[type="application/activity+json"]');
        const locale = document.querySelector('meta[property="og:locale"]');
        const type = document.querySelector('meta[property="og:type"]');
        const canonical = document.querySelector('meta[property="og:url"]');
        if (!activity || !locale || !canonical || type?.getAttribute('content') !== 'article'
            || !/^en(?:[-_]|$)/i.test((locale.getAttribute('content') || '').trim())) return false;
        try {
            const ap = new URL(activity.getAttribute('href'), location.href);
            const url = new URL(canonical.getAttribute('content'), location.href);
            if (ap.origin !== location.origin || url.origin !== location.origin
                || !ap.pathname.endsWith('/statuses/' + status[1])
                || url.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '')) return false;
        } catch (_) { return false; }
        lastMastodonMetadataRepairPath = location.pathname;
        html.setAttribute('lang', 'en');
        return true;
    }

    function restoreReadableArticleLanguage() {
        if (window !== window.top) return;
        if (repairAtPostLanguage(document)) return;
        const html = document.documentElement;
        const declaredLanguage = (html?.getAttribute('lang') || '').trim();
        // An absent language marker lets the browser perform its own detection.
        // Keep English variants as-is; avoid changes to normal English pages.
        if (!declaredLanguage || /^en(?:-|$)/i.test(declaredLanguage)) return;

        if (lastMastodonMetadataRepairPath === location.pathname) return;
        if (repairMastodonHeadLanguage(html)) return;

        const pageKey = location.pathname + location.search;
        // Mastodon localizes its application shell independently of the
        // primary post. The device capture shows a headingless English
        // detailed status under a zh-TW document after asynchronous hydration.
        const mastodon = document.getElementById('mastodon');
        if (mastodon?.classList.contains('app-holder')) {
            const detail = mastodon.querySelector('.detailed-status');
            const post = detail?.querySelector('.status__content__text');
            if (post && /^en(?:-|$)/i.test(post.getAttribute('lang') || '')
                && !(lastArticleLanguageRepair?.article === detail
                    && lastArticleLanguageRepair.pageKey === pageKey)) {
                const prose = (post.textContent || '').trim();
                const latin = (prose.match(/[A-Za-z]/g) || []).length;
                const han = (prose.match(/[\u3400-\u9fff]/g) || []).length;
                const common = (prose.match(/\b(?:the|and|of|to|in|is|for|that|with|on|are|by|from|this|they|their|will|can|also|not)\b/gi) || []).length;
                if (latin >= 60 && han * 20 < latin && common >= 4) {
                    lastArticleLanguageRepair = { article: detail, pageKey };
                    html.setAttribute('lang', 'en');
                    return;
                }
            }
        }
        for (const article of document.querySelectorAll('article, main')) {
            if (lastArticleLanguageRepair?.article === article
                && lastArticleLanguageRepair.pageKey === pageKey) continue;
            if (article.querySelector('input[type="password"], [contenteditable="true"]')) continue;
            const heading = article.querySelector('h1, h2');
            const title = (heading?.textContent || '').trim();
            if ((title.match(/[A-Za-z]/g) || []).length < 8
                || /[\u3400-\u9fff]/.test(title)) continue;

            let longParagraphs = 0;
            let latin = 0, han = 0, commonEnglishWords = 0, distinctiveEnglishWords = 0;
            for (const paragraph of article.querySelectorAll('p')) {
                const prose = (paragraph.textContent || '').trim();
                if (prose.length < 70) continue;
                longParagraphs++;
                const excerpt = prose.slice(0, 1800);
                latin += (excerpt.match(/[A-Za-z]/g) || []).length;
                han += (excerpt.match(/[\u3400-\u9fff]/g) || []).length;
                commonEnglishWords += (excerpt.match(/\b(?:the|and|of|to|in|is|for|that|with|on|as|are|by|from|this|which|have|will|can|their|you|our)\b/gi) || []).length;
                // These function words help separate English prose from a
                // German or other European-language article with Latin text.
                distinctiveEnglishWords += (excerpt.match(/\b(?:the|and|of|that|which|with|from|their|this|these|they|would|could)\b/gi) || []).length;
                if (longParagraphs >= 8) break;
            }
            if (longParagraphs < 4 || latin < 700 || han * 20 >= latin
                || commonEnglishWords < 35 || distinctiveEnglishWords < 14) continue;

            lastArticleLanguageRepair = { article, pageKey };
            // This changes only the language hint; Edge remains responsible
            // for deciding if/when to offer or start native translation.
            html.setAttribute('lang', 'en');
            return;
        }
    }

    // Document-level translation opt-outs suppress native browser prompts,
    // even if the article itself is readable. A Google "notranslate" meta tag
    // can have the same effect as an inherited root translate=no. Leave both
    // untouched on short applications until a substantial article is present.
    function allowTranslationForReadableArticle() {
        if (window !== window.top) return;
        const html = document.documentElement;
        if (!html) return;
        const rootBlocked = (html.getAttribute('translate') || '').toLowerCase() === 'no'
            || html.classList.contains('notranslate');
        const blockingMetas = Array.from(document.querySelectorAll('meta[name]'))
            .filter(meta => /^google$/i.test(meta.getAttribute('name') || '')
                && /(^|[\s,;])notranslate(?=$|[\s,;])/i.test(meta.getAttribute('content') || ''));
        if (!rootBlocked && !blockingMetas.length) return;

        const candidates = document.querySelectorAll('article, main');
        for (const candidate of candidates) {
            if (candidate.querySelector('input[type="password"], [contenteditable="true"]')) continue;
            const heading = candidate.querySelector('h1, h2');
            if (!heading || (heading.textContent || '').trim().length < 8) continue;

            let paragraphCount = 0;
            let substantialLength = 0;
            for (const paragraph of candidate.querySelectorAll('p')) {
                const length = (paragraph.textContent || '').trim().length;
                if (length < 70) continue;
                paragraphCount += 1;
                substantialLength += length;
                if (paragraphCount >= 2 && substantialLength >= 300) break;
            }
            if (paragraphCount < 2 || substantialLength < 300) continue;

            // Preserve the real article DOM, inherited child opt-outs, and
            // unrelated meta directives. The browser still decides whether
            // and when to start translation.
            if (rootBlocked) makeContentTranslatable(html);
            for (const meta of blockingMetas) {
                const remaining = (meta.getAttribute('content') || '')
                    .split(/[\s,;]+/).filter(token => token && token.toLowerCase() !== 'notranslate');
                if (remaining.length) meta.setAttribute('content', remaining.join(', '));
                else meta.remove();
            }
            break;
        }
    }

    const style = document.createElement('style');
    style.textContent = `
        [${wrapperAttribute}] {
            position: relative !important;
        }
        .tm-translate-pre-button {
            appearance: none !important;
            align-items: center !important;
            background: rgba(0, 0, 0, .35) !important;
            border: 0 !important;
            border-radius: 4px !important;
            box-shadow: none !important;
            color: rgba(255, 255, 255, .75) !important;
            cursor: pointer !important;
            display: inline-flex !important;
            font: 600 12px/1 system-ui, sans-serif !important;
            height: 24px !important;
            justify-content: center !important;
            min-height: 0 !important;
            min-width: 24px !important;
            opacity: .5 !important;
            padding: 0 5px !important;
            text-transform: none !important;
            transition: opacity .15s ease !important;
            user-select: none !important;
            width: auto !important;
            z-index: 2147483646 !important;
        }
        .tm-translate-pre-button:hover,
        .tm-translate-pre-button:focus-visible {
            opacity: .9 !important;
        }
        .tm-translate-pre-button[aria-pressed="true"] {
            background-color: rgba(34, 139, 34, .85) !important;
            color: #fff !important;
        }
        .tm-translate-pre-one {
            position: absolute !important;
            right: 6px !important;
            bottom: 6px !important;
            top: auto !important;
            box-sizing: border-box !important;
            width: 24px !important;
            padding: 0 !important;
            touch-action: none !important;
            text-decoration: none !important;
        }
        .tm-translate-pre-one[hidden] {
            display: none !important;
        }
        [data-tm-pre-indent] {
            all: unset !important;
        }
        /* GitHub renders line numbers in a separate sibling column. An actual
           wrapper would break its flex layout; display: contents preserves it. */
        [${wrapperAttribute}][data-tm-github-line-wrapper] {
            display: contents !important;
        }
        [${convertedAttribute}][data-tm-github-code-lines],
        [${convertedAttribute}][data-tm-github-code-lines] .react-code-line-contents,
        [${convertedAttribute}][data-tm-github-code-lines] [data-testid="code-cell"] {
            white-space: pre !important;
            overflow-wrap: normal !important;
            word-break: normal !important;
            hyphens: none !important;
        }
        [${convertedAttribute}][data-tm-github-code-lines] [data-testid="code-cell"] {
            display: block !important;
            text-wrap: nowrap !important;
        }
        [${inlineCodeAttribute}] {
            display: inline;
            font-family: monospace;
            white-space: break-spaces;
        }
    `;
    const styleRoot = document.head || document.documentElement;
    if (styleRoot) styleRoot.appendChild(style);
    else document.addEventListener('DOMContentLoaded', () => document.head.appendChild(style), { once: true });

    const allButton = document.createElement('button');
    allButton.id = 'tm-translate-all-pre';
    allButton.className = 'tm-translate-pre-button';
    allButton.type = 'button';
    allButton.textContent = '譯';
    allButton.setAttribute('aria-label', 'Translate all preformatted blocks');
    allButton.title = 'Turn every preformatted block into translatable content';
    allButton.hidden = true;

    function copyAttributes(source, target) {
        Array.from(source.attributes || []).forEach((attribute) => {
            if (Array.isArray(attribute)) {
                target.setAttribute(attribute[0], attribute[1]);
            } else {
                target.setAttribute(attribute.name, attribute.value);
            }
        });
        if (typeof source.className === 'string' && source.className && !target.className) {
            target.className = source.className;
        }
        if (source.id && !target.id) target.id = source.id;
    }

    const inlineCodeStyleProperties = [
        'background-color', 'background-image', 'border', 'border-radius', 'box-shadow',
        'color', 'display', 'font-family', 'font-size', 'font-style', 'font-weight',
        'letter-spacing', 'line-height', 'margin', 'padding', 'text-decoration',
        'text-transform', 'vertical-align', 'white-space', 'word-break',
    ];

    function preserveComputedStyle(source, target) {
        if (typeof window.getComputedStyle !== 'function') {
            return;
        }
        const computedStyle = window.getComputedStyle(source);
        if (!computedStyle || typeof computedStyle.getPropertyValue !== 'function') {
            return;
        }
        inlineCodeStyleProperties.forEach((property) => {
            const value = computedStyle.getPropertyValue(property);
            if (value) {
                target.style.setProperty(property, value);
            }
        });
    }

    function getProtectedInlineCode(target) {
        if (!target) {
            return null;
        }
        if (target.nodeType === 1) {
            if (target.hasAttribute(inlineCodeAttribute)) {
                return target;
            }
            return typeof target.closest === 'function' ? target.closest(`[${inlineCodeAttribute}]`) : null;
        }
        const parent = target.parentElement || target.parentNode;
        if (!parent) {
            return null;
        }
        if (parent.hasAttribute && parent.hasAttribute(inlineCodeAttribute)) {
            return parent;
        }
        return typeof parent.closest === 'function' ? parent.closest(`[${inlineCodeAttribute}]`) : null;
    }

    function restoreInlineCode(target) {
        const inlineCode = getProtectedInlineCode(target);
        if (!inlineCode) {
            return false;
        }
        const originalText = inlineCode.getAttribute(inlineCodeOriginalAttribute);
        if (originalText === null || inlineCode.textContent === originalText) {
            return false;
        }
        inlineCode.textContent = originalText;
        return true;
    }

    function prepareInlineCodeReplacement(code) {
        if (!code || !code.parentNode || code.closest('pre') || code.closest(`[${wrapperAttribute}]`) || code.hasAttribute(inlineCodeAttribute)) {
            return;
        }

        const replacement = document.createElement('span');
        const originalText = code.textContent;
        copyAttributes(code, replacement);
        replacement.setAttribute(inlineCodeAttribute, 'true');
        replacement.setAttribute(inlineCodeOriginalAttribute, originalText);
        replacement.setAttribute('translate', 'no');
        preserveComputedStyle(code, replacement);
        return { code, replacement, originalText };
    }

    function replaceInlineCodes(codes) {
        // Snapshot all live computed styles before changing the document.
        // A long changelog can contain hundreds of inline code elements;
        // alternating reads and writes forces a layout for every one.
        const prepared = Array.from(new Set(codes), prepareInlineCodeReplacement).filter(Boolean);
        for (const { code, replacement, originalText } of prepared) {
            if (!code.parentNode) continue;
            replaceInlineCode(code, replacement, originalText);
        }
    }

    function replaceInlineCode(code, replacement, originalText) {
        if (code.firstChild) {
            while (code.firstChild) {
                replacement.appendChild(code.firstChild);
            }
        } else {
            replacement.textContent = originalText;
        }
        code.parentNode.insertBefore(replacement, code);
        code.parentNode.removeChild(code);
    }

    function setButtonState(button, isActive, scope) {
        button.setAttribute('aria-pressed', String(isActive));
        if (button !== allButton) {
            button.style.setProperty('background-color', isActive ? 'rgba(34, 139, 34, .85)' : 'rgba(0, 0, 0, .35)', 'important');
            button.style.setProperty('color', isActive ? '#fff' : 'rgba(255, 255, 255, .75)', 'important');
        }
        button.title = isActive
            ? `Show original ${scope} preformatted content`
            : `Make ${scope} preformatted content translatable`;
    }

    function updateAllButton() {
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const hasBlocks = wrappers.length > 0;
        const allConverted = hasBlocks && wrappers.every((wrapper) => wrapper.querySelector(`[${convertedAttribute}]`));
        setFloatingButtonAvailable(allButton, hasBlocks);
        setButtonState(allButton, allConverted, 'all');
    }

    // Tags skipped by the browser translator need neutral elements. Copy the
    // styles that would otherwise be lost to tag and ancestor selectors.
    const formattedStyleProperties = [
        'display', 'font-family', 'font-size', 'font-style', 'font-weight',
        'font-stretch', 'font-kerning', 'font-feature-settings', 'font-variation-settings',
        'font-variant', 'font-size-adjust', 'font-optical-sizing',
        'line-height', 'letter-spacing', 'word-spacing', 'tab-size', 'text-indent', 'text-align',
        'text-transform', 'text-decoration', 'vertical-align', 'direction', 'writing-mode',
        'white-space', 'word-break', 'word-wrap', 'overflow-wrap',
        'overflow-x', 'overflow-y', 'color', 'background', 'border-radius', 'box-shadow',
        'box-decoration-break', '-webkit-box-decoration-break', 'outline', 'outline-offset',
        'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'border-top', 'border-right', 'border-bottom', 'border-left',
        'box-sizing', 'min-width', 'max-width', 'min-height', 'max-height'
    ];

    function preserveFormattedStyle(source, target, css = window.getComputedStyle?.(source)) {
        if (!css) return;
        for (const name of formattedStyleProperties) {
            const camel = name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
            const value = css.getPropertyValue?.(name) || css[camel];
            if (typeof value === 'string' && value) target.style.setProperty(name, value);
        }
    }

    function getBlockText(node) {
        if (node.nodeType === 1 && node.classList.contains('react-code-lines')) {
            return Array.from(node.querySelectorAll('[data-testid="code-cell"]'))
                .map((line) => line.textContent)
                .join('\n');
        }
        if (node.nodeType === 3) {
            return node.nodeValue || node.textContent || '';
        }
        if (node.nodeType === 1 && node.tagName === 'BR') {
            return '\n';
        }
        const children = Array.from(node.childNodes || node.children || []);
        if (children.length === 0) {
            return node.textContent || '';
        }
        return children.map((child) => getBlockText(child)).join('');
    }

    const skippedCopyTags = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
    const inlineTags = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'CITE', 'DEL', 'DFN', 'EM', 'I',
        'INS', 'MARK', 'Q', 'S', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'U', 'WBR']);
    const skippedTranslationTags = new Set(['PRE', 'CODE', 'KBD', 'SAMP', 'TT']);
    function copyTranslatableBlock(source, replacedAncestor = false, ignoreTranslateAttribute = false) {
        const changeTag = skippedTranslationTags.has(source.tagName);
        const tag = changeTag ? (source.tagName === 'PRE' ? 'div' : 'span') : source.tagName.toLowerCase();
        const copy = document.createElement(tag);
        copyAttributes(source, copy);
        copy.removeAttribute('translate');
        copy.classList.remove('notranslate');
        const preserveStyle = changeTag || replacedAncestor || (!ignoreTranslateAttribute && source.hasAttribute('translate'))
            || source.classList.contains('notranslate');
        const css = window.getComputedStyle?.(source);
        if (preserveStyle) preserveFormattedStyle(source, copy, css);

        const children = Array.from(source.childNodes || source.children || []);
        if (!children.length) copy.textContent = source.textContent || '';
        // Keep each authored line independent when the translator replaces text nodes.
        const preserveBreaks = ['pre', 'pre-wrap', 'pre-line', 'break-spaces'].includes(css?.whiteSpace)
            || ['preserve', 'preserve-breaks', 'break-spaces'].includes(css?.whiteSpaceCollapse);
        const preserveIndent = preserveBreaks && css.whiteSpace !== 'pre-line'
            && css.whiteSpaceCollapse !== 'preserve-breaks';
        let atLineStart = true;
        for (const child of children) {
            if (child.nodeType === 3) {
                const lines = preserveBreaks ? child.nodeValue.split(/\r\n?|\n/) : [child.nodeValue];
                lines.forEach((line, index) => {
                    if (index) {
                        copy.appendChild(document.createElement('br'));
                        atLineStart = true;
                    }
                    const indent = preserveIndent && atLineStart ? line.match(/^[ \t]+/)?.[0] : '';
                    if (indent) {
                        const padding = document.createElement('span');
                        padding.setAttribute('data-tm-pre-indent', '');
                        padding.setAttribute('translate', 'no');
                        padding.textContent = indent;
                        copy.appendChild(padding);
                        line = line.slice(indent.length);
                    }
                    if (line) {
                        copy.appendChild(document.createTextNode(line));
                        atLineStart = false;
                    }
                });
            } else if (child.nodeType === 1 && !skippedCopyTags.has(child.tagName)) {
                copy.appendChild(copyTranslatableBlock(child, preserveStyle));
                atLineStart = child.tagName === 'BR';
            }
        }
        return copy;
    }

    function isGithubMarkdownSource() {
        if (location.hostname !== 'github.com') return false;
        try {
            return /^\/[^/]+\/[^/]+\/blob\/.+\.(?:md|markdown|mdown)$/i.test(
                decodeURIComponent(location.pathname));
        } catch (_) {
            return false;
        }
    }

    // The line-number gutter and the text column are siblings in GitHub's
    // source viewer. Preserve every row, its anchors, and its syntax markup.
    function copyGithubRowNode(source, translateText) {
        if (source.nodeType === 3) {
            return document.createTextNode(source.nodeValue || source.textContent || '');
        }
        if (source.nodeType !== 1) return null;
        const clone = document.createElement(source.tagName.toLowerCase());
        copyAttributes(source, clone);
        if (translateText) {
            clone.removeAttribute('translate');
            clone.classList.remove('notranslate');
        }
        const isCell = source.getAttribute('data-testid') === 'code-cell';
        if (isCell) {
            clone.setAttribute('translate', translateText ? 'yes' : 'no');
            clone.style.setProperty('white-space', 'pre', 'important');
            clone.style.setProperty('overflow-wrap', 'normal', 'important');
            clone.style.setProperty('word-break', 'normal', 'important');
        }
        const children = Array.from(source.childNodes || source.children || []);
        for (const child of children) {
            const copied = copyGithubRowNode(child, translateText);
            if (copied) clone.appendChild(copied);
        }
        if (!children.length) {
            clone.textContent = source.textContent || (isCell ? ' ' : '');
        }
        return clone;
    }

    function copyGithubCodeLines(source, target) {
        target.setAttribute('data-tm-github-code-lines', 'true');
        // Keep the same CSS class so GitHub's code column retains its flex
        // width, tab size, font, and alignment with the numbered gutter.
        target.classList.add('react-code-lines');
        let fenced = false;
        for (const row of Array.from(source.children || [])) {
            const originalCell = row.querySelector('[data-testid="code-cell"]');
            if (!originalCell) continue;
            const text = originalCell.textContent || '';
            const fenceMarker = /^\s*(?:```|~~~)/.test(text);
            const translateText = !fenced && !fenceMarker && !githubLineIsCode(text);
            if (fenceMarker) fenced = !fenced;
            const copy = copyGithubRowNode(row, translateText);
            if (!copy?.querySelector('[data-testid="code-cell"]')) continue;
            const height = row.getBoundingClientRect?.().height || 0;
            if (height >= 10 && height <= 75) {
                copy.style.setProperty('height', `${height}px`, 'important');
                copy.style.setProperty('min-height', `${height}px`, 'important');
                copy.style.setProperty('max-height', `${height}px`, 'important');
            }
            target.appendChild(copy);
        }
    }

    function githubLineIsCode(text) {
        const trimmed = text.trim();
        return !trimmed
            || /^(?:```|~~~|\$ |>>> |#include\b|(?:import|export|const|let|var|function|class|def|SELECT|INSERT|UPDATE)\b)/i.test(trimmed)
            || /^(?:\{|\}|\[\s*\{|\]|<\/?[A-Za-z])/i.test(trimmed)
            || /https?:\/\//i.test(trimmed)
            || /^\s{2,}(?:[\w.-]+[:=]|[{}\[\]])/.test(text);
    }

    // Markdown mixes prose with badges, trees, fences and snippets. Judge its
    // prose excluding fenced code and URLs; never use this for .js/.cs files.
    function githubMarkdownProse(text) {
        if (!isGithubMarkdownSource() || !text) return false;
        const lines = text.split(/\r?\n/);
        if (lines.length < 12) return false;
        let fenced = false, proseChars = 0, otherChars = 0, proseLines = 0;
        for (const line of lines.slice(0, 1200)) {
            const trimmed = line.trim();
            if (/^(?:```|~~~)/.test(trimmed)) {
                fenced = !fenced;
                continue;
            }
            if (fenced || githubLineIsCode(line) || /^\s{4,}\S/.test(line)) {
                otherChars += trimmed.length;
                continue;
            }
            const cleaned = trimmed
                .replace(/!?\[([^\]]*)\]\((?:https?:\/\/|\.{0,2}\/)[^)]+\)/g, '$1')
                .replace(/https?:\/\/\S+/g, '')
                .replace(/`[^`]*`/g, '');
            const words = cleaned.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
            const common = words.filter((word) =>
                /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
            if (words.length >= 6 && common >= 2) {
                proseChars += cleaned.length;
                proseLines++;
            } else {
                otherChars += cleaned.length;
            }
        }
        return proseLines >= 5 && proseChars >= 500
            && proseChars / Math.max(1, proseChars + otherChars) >= 0.24;
    }

    function setConverted(wrapper, shouldConvert) {
        if (!wrapper) {
            return;
        }
        const current = shouldConvert ? originalBlocks.get(wrapper) : wrapper.querySelector(`[${convertedAttribute}]`);
        if (!current) {
            return;
        }
        const githubLines = shouldConvert && current.classList.contains('react-code-lines')
            && current.querySelector('[data-testid="code-cell"]');
        const replacement = shouldConvert
            ? (githubLines ? document.createElement('div')
                : copyTranslatableBlock(current, false, originalTranslateAttributes.get(wrapper) === null))
            : originalBlocks.get(wrapper);
        if (!replacement) {
            return;
        }
        if (shouldConvert) {
            if (githubLines) {
                copyAttributes(current, replacement);
                replacement.classList.remove('notranslate');
                preserveFormattedStyle(current, replacement);
                copyGithubCodeLines(current, replacement);
            }
            replacement.setAttribute(convertedAttribute, 'true');
            makeContentTranslatable(replacement, true);
        } else {
            replacement.removeAttribute(convertedAttribute);
            const saved = originalTranslateAttributes.get(wrapper);
            if (saved === null) replacement.removeAttribute('translate');
            else if (saved !== undefined) replacement.setAttribute('translate', saved);
        }
        wrapper.insertBefore(replacement, current);
        wrapper.removeChild(current);
        setButtonState(wrapper.querySelector('.tm-translate-pre-one'), shouldConvert, 'this');
        updateAllButton();
        refreshTransientControls();
    }

    function enhance(block) {
        if (!block || !block.parentNode || block.closest(`[${wrapperAttribute}]`)) {
            return;
        }
        // GitHub draws the diagram in a separate frame. Its hidden PRE is not
        // the visible content and must not replace the drawing.
        if (block.tagName === 'PRE' && block.getAttribute('aria-label') === 'Raw mermaid code'
            && block.closest('[data-type="mermaid"]')) return;

        const wrapper = document.createElement('div');
        wrapper.setAttribute(wrapperAttribute, 'true');
        const githubSource = block.classList?.contains('react-code-lines')
            && Boolean(block.querySelector('[data-testid="code-cell"]'));
        if (githubSource) wrapper.setAttribute('data-tm-github-line-wrapper', 'true');
        const parent = block.parentNode;
        parent.insertBefore(wrapper, block);
        parent.removeChild(block);
        originalTranslateAttributes.set(wrapper, block.hasAttribute('translate') ? block.getAttribute('translate') : null);
        block.setAttribute('translate', 'no');
        wrapper.appendChild(block);
        originalBlocks.set(wrapper, block);

        const button = document.createElement('button');
        button.className = 'tm-translate-pre-button tm-translate-pre-one';
        button.type = 'button';
        button.textContent = '譯';
        button.setAttribute('aria-label', 'Translate this preformatted block');
        setButtonState(button, false, 'this');
        wrapper.appendChild(button);
        // display:contents makes the code column behave as a direct flex child.
        // The overlay instead uses the enclosing code viewer's coordinates.
        const controlContainer = githubSource ? parent : wrapper;
        if (githubSource && parent.style) {
            const css = window.getComputedStyle(parent);
            if (!css || css.position === 'static') {
                parent.style.setProperty('position', 'relative', 'important');
            }
        }
        makeTransientControlDraggable(button, controlContainer, { bottom: true });
        button.addEventListener('click', () => {
            const enabling = !wrapper.querySelector(`[${convertedAttribute}]`);
            rememberManualTranslationChoice(enabling);
            setConverted(wrapper, enabling);
        });
    }

    // OpenSSH uses long, sometimes non-PRE release-note blocks. Convert only
    // the release body siblings, never the headings or navigation.
    function enhanceOpenSSHReleaseNotes() {
        if (!isOpenSSHReleaseNotes) return;
        for (const heading of document.querySelectorAll('h3')) {
            if (!/^OpenSSH\s+\d/i.test(heading.textContent.trim())) continue;
            let element = heading.nextElementSibling;
            while (element && !/^H[1-6]$/.test(element.tagName)) {
                const next = element.nextElementSibling;
                const tag = element.tagName;
                if (['P', 'DIV', 'BLOCKQUOTE', 'TT', 'SAMP'].includes(tag)
                    && !element.closest(`[${wrapperAttribute}]`)
                    && !element.querySelector('pre')
                    && element.textContent.trim().length >= 100) {
                    enhance(element);
                }
                element = next;
            }
        }
    }

    function rememberManualTranslationChoice(enabled) {
        manualTranslationChoice = true;
        try {
            if (enabled) sessionStorage.removeItem(autoTranslateStorageKey);
            else sessionStorage.setItem(autoTranslateStorageKey, 'off');
        } catch (_) { /* The current document still respects the manual choice. */ }
    }

    function naturalProse(text) {
        if (!text || text.length < 240) return false;
        const words = text.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
        if (words.length < 45) return false;
        const commonWords = words.filter((word) =>
            /^(the|and|that|this|with|from|have|was|were|are|for|but|not|when|which|what|there|they|you|your|we|our|can|would|will|about|into|than|their|been|more|one|like|just|then|because|after|before|these|those|its|it's|has|had|all|some|who|why|how|of|to|in|on|as|is|it|at)$/i.test(word)).length;
        if (commonWords < Math.max(9, words.length * 0.12)) return false;
        const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 160);
        const codeLines = lines.filter((line) =>
            /^(?:import |export |const |let |var |function |class |def |#include|using |public |private |SELECT |INSERT |UPDATE |<\/?[\w!]|\{|\}|\[|\]|\/\/|\*\/|\+[-+]{3,})/i.test(line)
            || /[{};]/.test(line) && /[=<>]|\b(?:return|throw|await|function)\b/.test(line)).length;
        return !lines.length || codeLines / lines.length < 0.32;
    }

    function automaticTranslationDisabled() {
        try { return sessionStorage.getItem(autoTranslateStorageKey) === 'off'; }
        catch (_) { return false; }
    }

    function tryAutomaticTranslation() {
        if (autoTranslationDecided || manualTranslationChoice || automaticTranslationDisabled() || !document.body) return;
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const candidates = wrappers.filter((wrapper) =>
            !wrapper.querySelector(`[${convertedAttribute}]`)
            && (naturalProse(getBlockText(originalBlocks.get(wrapper)))
                || githubMarkdownProse(getBlockText(originalBlocks.get(wrapper)))));
        // Only leaf, text-oriented opt-out elements may be replaced. Do not
        // disturb a translated application's container or a code editor.
        const protectedLeaves = Array.from(document.querySelectorAll('[translate="no"], .notranslate'))
            .filter((element) => ['DIV', 'P', 'SPAN', 'BLOCKQUOTE', 'SECTION', 'ARTICLE'].includes(element.tagName)
                && !element.closest(`[${wrapperAttribute}]`)
                && !element.querySelector('pre, code, textarea, input, button, iframe, script')
                && !Array.from(element.children || []).some((child) =>
                    !inlineTags.has(child.tagName) && child.tagName !== 'BR')
                && !element.closest('[contenteditable="true"]')
                && naturalProse(getBlockText(element)));
        if (!candidates.length && !protectedLeaves.length) return;
        const bodyText = document.body.innerText || getBlockText(document.body) || '';
        const pageSize = bodyText.replace(/\s/g, '').length;
        const untranslatedSize = candidates.reduce((sum, wrapper) =>
            sum + getBlockText(originalBlocks.get(wrapper)).replace(/\s/g, '').length, 0)
            + protectedLeaves.reduce((sum, element) =>
                sum + getBlockText(element).replace(/\s/g, '').length, 0);
        if (pageSize < 240 || untranslatedSize <= pageSize / 2) return;
        autoTranslationDecided = true;
        protectedLeaves.forEach(enhance);
        const eligible = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`))
            .filter((wrapper) => naturalProse(getBlockText(originalBlocks.get(wrapper)))
                || githubMarkdownProse(getBlockText(originalBlocks.get(wrapper))));
        eligible.forEach((wrapper) => setConverted(wrapper, true));
    }

    function scheduleAutomaticTranslation() {
        if (!autoTranslationReady || autoTranslateTimer !== null || autoTranslationDecided
            || manualTranslationChoice || automaticTranslationDisabled()) return;
        if (!document.querySelector(`[${wrapperAttribute}]`)
            && !document.querySelector('[translate="no"], .notranslate')) return;
        autoTranslateTimer = setTimeout(() => {
            autoTranslateTimer = null;
            tryAutomaticTranslation();
        }, 180);
    }

    function scan(root = document, globalChecks = true, inlineCodes = null) {
        // Hydration can append thousands of unrelated gallery items in one
        // mutation delivery. Rechecking every existing article for EACH item
        // scales quadratically and stalls mobile browser main threads.
        if (globalChecks) {
            restoreReadableArticleLanguage();
            allowTranslationForReadableArticle();
        }
        if (root === document) enhanceOpenSSHReleaseNotes();
        enableAstroFullPageNavigation(root);
        enableMastodonTranslation(root);
        preserveWikipediaCollapsedTranslation();
        if (root.nodeType === 1 && isSpecialBlock(root)) {
            enhance(root);
        }
        if (root.querySelectorAll) {
            root.querySelectorAll('.react-code-lines').forEach((block) => {
                if (isSpecialBlock(block)) {
                    enhance(block);
                }
            });
        }
        const containingQuote = root.nodeType === 1 && root.closest ? root.closest('blockquote') : null;
        if (isCodeQuote(containingQuote)) {
            enhance(containingQuote);
        }
        if (root.nodeType === 1 && (root.tagName === 'PRE' || isCodeQuote(root))) {
            enhance(root);
        }
        if (root.querySelectorAll) {
            root.querySelectorAll('pre').forEach(enhance);
            root.querySelectorAll('blockquote').forEach((blockquote) => {
                if (isCodeQuote(blockquote)) {
                    enhance(blockquote);
                }
            });
        }
        const codes = inlineCodes || new Set();
        if (root.nodeType === 1 && root.tagName === 'CODE') codes.add(root);
        if (root.querySelectorAll) {
            root.querySelectorAll('code').forEach(code => codes.add(code));
        }
        if (!inlineCodes) replaceInlineCodes(codes);
        if (globalChecks) {
            updateAllButton();
            scheduleAutomaticTranslation();
        }
    }

    function enableAstroFullPageNavigation(root) {
        if (!astroNavigationEnabled) {
            // Astro publishes its router marker in HEAD. Searching the whole
            // document for every hydration/translation mutation is quadratic.
            if (!document.head?.querySelector('meta[name="astro-view-transitions-enabled"][content="true"]')) return;
            astroNavigationEnabled = true;
            // The router marker can arrive after links when running at document-start.
            root = document;
        }

        const links = [];
        if (root.nodeType === 1 && root.tagName === 'A' && root.hasAttribute('href')) {
            links.push(root);
        }
        if (root.querySelectorAll) links.push(...root.querySelectorAll('a[href]'));
        links.forEach((link) => {
            let url;
            try {
                url = new URL(link.getAttribute('href'), document.baseURI || location.href);
            } catch {
                return;
            }
            if (url.origin !== location.origin) return;
            if (url.pathname === location.pathname && url.search === location.search) return;
            // Astro's supported opt-out gives browser translation a new document to process.
            link.setAttribute('data-astro-reload', 'true');
        });
    }

    function enableMastodonTranslation(root) {
        const candidates = [];
        if (root.nodeType === 1 && root.id === 'mastodon' && root.classList.contains('app-holder')) {
            candidates.push(root);
        }
        if (root.querySelectorAll) {
            candidates.push(...root.querySelectorAll('#mastodon.app-holder'));
        }
        candidates.forEach((app) => {
            makeContentTranslatable(app, true);
        });
    }

    function isCodeQuote(element) {
        if (!element || element.tagName !== 'BLOCKQUOTE' || element.querySelector('pre')) {
            return false;
        }
        const codeText = Array.from(element.querySelectorAll('code'))
            .map((code) => code.textContent.trim())
            .join(' ');
        if (codeText.length < 80) return false;
        // Preserve the original nested-quote conversion when an inner
        // quotation itself contains predominantly code. The outer wrapper
        // keeps the relative quotation layout intact during replacement.
        const nestedQuotes = Array.from(element.querySelectorAll('blockquote'));
        if (nestedQuotes.some(quote => isCodeQuote(quote))) return true;
        // A prose quotation can mention many small snippets whose total
        // length exceeds 80 characters. Do not suppress translation for
        // the whole quotation unless code truly dominates its content.
        const readableText = getBlockText(element).trim();
        return codeText.length / Math.max(1, readableText.length) >= 0.65;
    }

    function isSpecialBlock(element) {
        return element?.classList.contains('react-code-lines')
            && Boolean(element.querySelector('[data-testid="code-cell"]'));
    }

    function preserveWikipediaCollapsedTranslation() {
        if (!isWikipedia || document.getElementById('tm-wikipedia-collapsed-translation')) return;
        // Minerva hides article sections via display:none before its JS starts
        // and via hidden="until-found" afterward. Chromium applies
        // content-visibility:hidden to the latter, so changing display alone
        // leaves the paragraphs unrendered. Keep the marker for Wikipedia's
        // toggle, and clip only these article bodies with their layout enabled.
        const style = document.createElement('style');
        style.id = 'tm-wikipedia-collapsed-translation';
        const heading = 'body.mf-collapsible-sections #mw-content-text '
            + '.mw-parser-output[data-mw-parsoid-version] > section > .mw-heading';
        const clipped = `{
            display: block !important;
            content-visibility: visible !important;
            height: 0 !important; min-height: 0 !important; max-height: 0 !important;
            overflow: hidden !important;
            padding-block: 0 !important; margin-block: 0 !important;
            border-block-width: 0 !important; pointer-events: none !important;
        }`;
        // Match Minerva's responsive initial collapse breakpoint. Sections
        // start expanded on wide screens, even when using the Minerva skin.
        style.textContent = `
            @media screen and (max-width: 639px) {
                .client-js.mf-expand-sections-clientpref-0 ${heading}:not(:has(:target))
                    + .mw-collapsible-content:not(.mf-collapsible-content, :has(:target)) ${clipped}
            }
            ${heading} + .mw-collapsible-content[hidden="until-found"] ${clipped}
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    allButton.addEventListener('click', (event) => {
        event.preventDefault();
        const wrappers = Array.from(document.querySelectorAll(`[${wrapperAttribute}]`));
        const shouldConvert = !wrappers.every((wrapper) => wrapper.querySelector(`[${convertedAttribute}]`));
        rememberManualTranslationChoice(shouldConvert);
        wrappers.forEach((wrapper) => setConverted(wrapper, shouldConvert));
    });
    function mountAllButton() {
        if (!document.body || window !== window.top || floatingMenuDisabled()) return;
        registerFloatingButton('translate', allButton, document.querySelectorAll(`[${wrapperAttribute}]`).length > 0);
        scan();
    }
    mountAllButton();
    if (!document.body) {
        document.addEventListener('DOMContentLoaded', mountAllButton, { once: true });
    }
    scan();
    document.addEventListener('DOMContentLoaded', () => {
        restoreReadableArticleLanguage();
        autoTranslationReady = true;
        scheduleAutomaticTranslation();
    }, { once: true });
    window.addEventListener('load', scheduleAutomaticTranslation, { once: true });

    // HN is server-rendered; expanding/collapsing comments does not insert
    // new comments. A final scan retains PRE and inline code controls.
    // Do not rescan its native translator's ordinary text wrappers.
    if (location.hostname === 'news.ycombinator.com') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => scan(), { once: true });
        }
        return;
    }

    // MathJax owns its rendered formula subtree. Native translation and
    // typesetting may create thousands of glyph/wrapper mutations there.
    // None needs preformatted-text enhancement; avoid rescanning its
    // surrounding quotation and running page-wide checks for these records.
    function isRenderedMathNode(node) {
        const element = node?.nodeType === 1 ? node : node?.parentElement;
        return Boolean(element?.closest?.('mjx-container'));
    }

    new MutationObserver((mutations) => {
        let addedContent = false;
        const inlineCodes = new Set();
        mutations.forEach((mutation) => {
            if (isRenderedMathNode(mutation.target)) return;
            if (restoreInlineCode(mutation.target)) return;
            if (mutation.type === 'attributes') {
                preserveWikipediaCollapsedTranslation();
                if ((mutation.target === document.documentElement && mutation.attributeName === 'translate')
                    || (mutation.target?.tagName === 'META'
                        && ['content', 'name'].includes(mutation.attributeName))) {
                    allowTranslationForReadableArticle();
                }
                return;
            }
            mutation.addedNodes.forEach((node) => {
                if (isRenderedMathNode(node)) return;
                restoreInlineCode(node);
                if (node.nodeType !== Node.ELEMENT_NODE) return;
                // Per-subtree code/quote controls remain synchronous, but
                // costly document-wide article and floating-menu checks only
                // run ONCE after all nodes in this mutation batch.
                scan(node, false, inlineCodes);
                addedContent = true;
            });
        });
        if (addedContent) {
            replaceInlineCodes(inlineCodes);
            restoreReadableArticleLanguage();
            allowTranslationForReadableArticle();
            updateAllButton();
            scheduleAutomaticTranslation();
        }
    }).observe(document.documentElement || document, {
        attributes: true,
        attributeFilter: ['translate', 'content', 'name'],
        characterData: true,
        childList: true,
        subtree: true,
    });
})();

})();
// END TM SCRIPT EXECUTION GATE
