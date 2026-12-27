// ==UserScript==
// @name         Web Diagnostics
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-28_1.2.40
// @description  Universal opt-in web diagnostics: sanitized DOM, CSS, layout, viewport reconstruction, translation flags, bounded same-origin frame translation statistics including Unwall, and console logs, with automatic running-script versions, optional installed-script inventory, default viewport reconstruction, paired Cloudflare reporting, success/deferred receipts and local TXT export.
// @author       Chris Torng
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      tm-web-diagnostics.christorng.workers.dev
// @updateURL    https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/WebDiagnostics.user.js
// @downloadURL  https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/WebDiagnostics.user.js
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
})({"name":"Web Diagnostics","version":"2026-12-28_1.2.40","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';
    if (!/^https?:$/.test(location.protocol)) return;

    const ENDPOINT = 'https://tm-web-diagnostics.christorng.workers.dev';
    const VERSION = '2026-12-28_1.2.40';
    const HISTORY_LIMIT = 40;
    const HTML_LIMIT = 4_000_000;
    const REPORT_BUDGET = 4_650_000;
    const CSS_LIMIT = 550_000;
    const IMAGE_LIMIT = 700_000;
    const FRAME_CHANNEL = 'tm-webdiag-frame-v1';
    const FRAME_KEY = 'tm-webdiag-frame-once:';
    const FRAME_LIMIT = 550000;
    const FRAME_WAIT = 2200;
    // A child never shows controls or uploads data. It only writes a private
    // GM response to a short-lived request created by the reporting userscript.
    // The page's postMessage contains the request ID, not the report or secret.
    if (window !== window.top) {
        window.addEventListener('message', receiveFrameRequest);
        return;
    }

    // Only bounded, anonymous timing data; no URLs, DOM or attribution.
    // It stays local until the user explicitly submits a report.
    const longTasks = [];
    let longTaskObserver = null;
    function collectLongTasks(entries) {
        for (const entry of entries) {
            if (!Number.isFinite(entry.startTime) || !Number.isFinite(entry.duration)) continue;
            longTasks.push({ startMs: Math.round(entry.startTime), durationMs: Math.round(entry.duration) });
            if (longTasks.length > 32) longTasks.shift();
        }
    }
    try {
        if (typeof PerformanceObserver === 'function' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
            longTaskObserver = new PerformanceObserver(list => collectLongTasks(list.getEntries()));
            longTaskObserver.observe({ type: 'longtask', buffered: true });
        }
    } catch (_) { longTaskObserver = null; }

    function safeFrameUrl(value, base = location.href) {
        try {
            const u = new URL(value, base);
            return /^https?:$/.test(u.protocol) && !u.username && !u.password
                ? u.origin + u.pathname : null;
        } catch (_) { return null; }
    }

    function frameInventory() {
        const scripts = Array.from(document.querySelectorAll('script'));
        const svg = Array.from(document.querySelectorAll('svg'));
        const image = Array.from(document.querySelectorAll('img'));
        const paint = [];
        for (const root of svg.slice(0, 24)) {
            const box = root.getBoundingClientRect();
            if (box.width <= 0 || box.height <= 0) continue;
            const samples = Array.from(root.querySelectorAll('path,line,rect,circle,text,polygon,polyline')).slice(0, 12);
            paint.push({
                width: box.width, height: box.height, viewBox: root.getAttribute('viewBox'),
                samples: samples.map(node => {
                    const css = getComputedStyle(node);
                    return {
                        tag: node.localName, fill: css.getPropertyValue('fill'),
                        stroke: css.getPropertyValue('stroke'),
                        opacity: css.getPropertyValue('opacity'),
                        strokeWidth: css.getPropertyValue('stroke-width')
                    };
                })
            });
        }
        return {
            readyState: document.readyState,
            runningUserscripts: collectRunningScripts(),
            inlineScripts: scripts.filter(node => !node.getAttribute('src')).length,
            inlineScriptCharacters: scripts.filter(node => !node.getAttribute('src'))
                .reduce((n, node) => n + (node.textContent || '').length, 0),
            externalScripts: scripts.filter(node => node.getAttribute('src')).map(node => safeFrameUrl(node.getAttribute('src'))).filter(Boolean).slice(0, 30),
            inlineStyles: document.querySelectorAll('style').length,
            svg: svg.length, canvas: document.querySelectorAll('canvas').length,
            buttons: document.querySelectorAll('button,[role="button"]').length,
            image: image.length,
            svgImageCount: image.filter(node => /^data:image\/svg\+xml/i.test(node.getAttribute('src') || '')).length,
            paint
        };
    }

    function receiveFrameRequest(event) {
        const data = event.data;
        if (event.source !== window.parent || data?.channel !== FRAME_CHANNEL ||
            !/^[a-zA-Z0-9-]{8,100}$/.test(data.id || '')) return;
        const key = FRAME_KEY + data.id;
        const request = GM_getValue(key, null);
        if (!request || request.state !== 'request' ||
            request.parentOrigin !== event.origin ||
            request.frameUrl !== safeFrameUrl(location.href) ||
            Date.now() > request.expires || request.expires - Date.now() > 10000 ||
            !document.documentElement || !document.body) return;
        if (document.querySelector('input[type="password"]')) {
            GM_setValue(key, { state: 'response', status: 'password-form-excluded' });
            return;
        }
        try {
            const dom = captureDom(request.includeText === true, FRAME_LIMIT);
            const inventory = frameInventory();
            GM_setValue(key, { state: 'response', status: 'captured', dom, inventory });
        } catch (_) {
            GM_setValue(key, { state: 'response', status: 'capture-error' });
        }
    }

    // Readable frames can lack a runnable child userscript (e.g. a sandbox
    // with allow-same-origin but no allow-scripts). Read only bounded counts
    // from their accessible DOM during explicit reports. Never copy srcdoc,
    // frame text, form content, or cross-origin frame data.
    function summarizeFrameTranslation(frame, frameUrl = null, written = false) {
        const unavailable = written ? 'written-frame-unavailable' :
            frameUrl ? 'same-origin-frame-unavailable' : 'srcdoc-unavailable';
        try {
            if (frameUrl && new URL(frameUrl).origin !== location.origin) return { status: unavailable };
            const doc = frame.contentDocument;
            if (!doc?.body || !doc.documentElement || (frameUrl
                    ? safeFrameUrl(doc.URL) !== frameUrl
                    : written ? !['about:blank', document.URL].includes(doc.URL) : doc.URL !== 'about:srcdoc')) {
                return { status: unavailable };
            }
            if (doc.querySelector('input[type="password"]')) return { status: 'password-form-excluded' };
            const walker = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */);
            const samples = [];
            let scanned = 0, node, truncated = false, characters = 0;
            const excluded = 'script,style,noscript,template,textarea,input,select,option,[contenteditable],[hidden],[aria-hidden="true"]';
            while ((node = walker.nextNode())) {
                if (++scanned > 12000 || characters >= 400000) { truncated = true; break; }
                const element = node.parentElement;
                if (!element || element.closest(excluded)) continue;
                const raw = node.nodeValue || '';
                const text = raw.slice(0, 8192);
                if (raw.length > text.length) truncated = true;
                characters += text.length;
                const han = (text.match(/[\u3400-\u9fff]/g) || []).length;
                const latin = (text.match(/[A-Za-z]/g) || []).length;
                if (han < 4 && latin < 12) continue; // Ignore fragmented formula tokens.
                samples.push({ han, latin, optOut: Boolean(element.closest('[translate="no"],.notranslate')) });
            }
            const segments = Array.from({ length: 5 }, () => ({ textNodes: 0, han: 0, latin: 0, optedOutNodes: 0 }));
            samples.forEach((sample, i) => {
                const segment = segments[Math.min(4, Math.floor(i * 5 / samples.length))];
                segment.textNodes++;
                segment.han += sample.han;
                segment.latin += sample.latin;
                if (sample.optOut) segment.optedOutNodes++;
            });
            const lang = doc.documentElement.getAttribute('lang') || '';
            return { status: 'captured-translation-summary', translation: {
                lang: /^[a-z0-9-]{1,35}$/i.test(lang) ? lang : null,
                scannedTextNodes: Math.min(scanned, 12000), substantialTextNodes: samples.length,
                truncated, segments
            }};
        } catch (_) { return { status: unavailable }; }
    }

    function collectFrameReports(includeText) {
        const all = Array.from(document.querySelectorAll('iframe[src], iframe[srcdoc]'));
        const unwall = location.hostname === 'unwall.app';
        if (unwall) {
            const article = document.querySelector('iframe[title="Article content"]:not([src]):not([srcdoc])');
            if (article) all.unshift(article);
        }
        if (!all.length) return null;
        const frames = all.slice(0, 6);
        const entries = [];
        for (const frame of frames) {
            if (unwall && !frame.hasAttribute('src') && !frame.hasAttribute('srcdoc')) {
                const mode = document.getElementById('tm-unwall-toggle')?.dataset.mode;
                const reader = document.getElementById('tm-unwall-reader');
                const sample = (reader?.textContent || '').slice(0, 100000);
                entries.push({ source: 'written', url: null,
                    readerMode: reader?.dataset.unwallMirror === 'true' ? 'mirror' :
                        ['reader', 'original'].includes(mode) ? mode : 'inactive',
                    readerHan: (sample.match(/[\u3400-\u9fff]/g) || []).length,
                    readerLatin: (sample.match(/[A-Za-z]/g) || []).length,
                    ...summarizeFrameTranslation(frame, null, true) });
                continue;
            }
            if (frame.hasAttribute('srcdoc')) {
                entries.push({ source: 'srcdoc', url: null, sandbox: frame.getAttribute('sandbox'),
                    ...summarizeFrameTranslation(frame) });
                continue;
            }
            const frameUrl = safeFrameUrl(frame.getAttribute('src'), document.baseURI || location.href);
            const item = {
                url: frameUrl, sandbox: frame.getAttribute('sandbox'),
                status: 'unsupported-url'
            };
            entries.push(item);
            // Same-origin URL frames should retain their translation summary
            // even when the child userscript does not answer postMessage.
            if (frameUrl && new URL(frameUrl).origin === location.origin) {
                const summary = summarizeFrameTranslation(frame, frameUrl);
                if (summary.translation) item.translation = summary.translation;
                if (summary.status === 'password-form-excluded') {
                    item.status = summary.status;
                    continue;
                }
            }
            if (!frameUrl || !frame.contentWindow) continue;
            const id = generatedId();
            const key = FRAME_KEY + id;
            item.status = 'no-response';
            item.key = key;
            GM_setValue(key, {
                state: 'request', parentOrigin: location.origin, frameUrl,
                includeText: includeText === true, expires: Date.now() + 5000
            });
            try {
                frame.contentWindow.postMessage({ channel: FRAME_CHANNEL, id }, '*');
            } catch (_) { item.status = 'post-message-error'; }
        }
        return new Promise(resolve => {
            let ticks = 0;
            const finish = () => {
                let pending = false;
                for (const item of entries) {
                    if (!item.key) continue;
                    const result = GM_getValue(item.key, null);
                    if (result?.state === 'response') {
                        item.status = result.status;
                        if (result.status === 'captured') {
                            item.dom = result.dom;
                            item.inventory = result.inventory;
                        }
                        GM_deleteValue(item.key);
                        delete item.key;
                    } else pending = true;
                }
                if (pending && ++ticks < Math.ceil(FRAME_WAIT / 100)) {
                    setTimeout(finish, 100);
                    return;
                }
                for (const item of entries) {
                    if (item.key) GM_deleteValue(item.key);
                    delete item.key;
                    if (item.translation && ['no-response', 'post-message-error'].includes(item.status)) {
                        item.childStatus = item.status;
                        item.status = 'captured-translation-summary';
                    }
                }
                resolve({ total: all.length, frames: entries });
            };
            finish();
        });
    }

    function attachFrameReports(report, result) {
        report.embeddedFrames = result;
        // Keep a conservative UTF-8 size budget below the existing 5 MiB
        // collector limit. Prefer frame inventory over an oversized DOM.
        const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
        if (typeof TextEncoder === 'undefined') return;
        for (const frame of result.frames.slice().reverse()) {
            if (bytes(report) <= 4_500_000) break;
            if (frame.dom) {
                frame.dom = { originalDomCharacters: frame.dom.originalDomCharacters,
                    domTruncated: true, domHtml: '' };
                frame.status = 'inventory-only-size-limit';
            }
        }
    }

    const START_KEY = 'tm-webdiag-record-next:' + location.origin + location.pathname;
    const AUTO_KEY = 'tm-webdiag-auto-once:' + location.origin + location.pathname;
    const AUTO_QUIET_MS = 3000;
    const AUTO_MIN_WAIT_MS = 8000;
    const AUTO_MAX_WAIT_MS = 90000;
    const arm = GM_getValue(AUTO_KEY, null);
    const autoReportArmed = arm?.mode === 'once' && Number.isFinite(arm.armedAt)
        && Date.now() >= arm.armedAt && Date.now() - arm.armedAt < 5 * 60 * 1000;
    if (arm) GM_setValue(AUTO_KEY, null); // Consume one-shot permission first.
    let latestResult = '', latestResultAt = 0;
    const REPORT_ACK_MS = 3000;
    let onResult = () => {};
    let openReportPanel = () => {};
    let openScriptControls = () => {};
    function showResult(message) { latestResult = message; latestResultAt = Date.now(); onResult(message); }
    const snapshots = [];
    const events = [];
    const started = Date.now();
    const generatedId = () => typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    function secretHex() {
        return Array.from(crypto.getRandomValues(new Uint8Array(32)),
            b => b.toString(16).padStart(2, '0')).join('');
    }
    let deviceId = GM_getValue('tm-webdiag-device-id', '');
    let secret = GM_getValue('tm-webdiag-device-secret', '');
    if (!deviceId) {
        deviceId = generatedId();
        GM_setValue('tm-webdiag-device-id', deviceId);
    }
    if (!/^[0-9a-f]{64}$/.test(secret)) {
        secret = secretHex();
        GM_setValue('tm-webdiag-device-secret', secret);
    }

    function post(path, data, onProgress) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'POST',
                url: ENDPOINT + path,
                headers: { 'Content-Type': 'application/json' },
                data: JSON.stringify(data),
                timeout: 30000,
                upload: { onprogress: event => { if (event.lengthComputable && onProgress) onProgress(Math.round(100 * event.loaded / event.total)); } },
                onload: (response) => {
                    let value;
                    try { value = JSON.parse(response.responseText || '{}'); }
                    catch { reject(new Error('Invalid Cloudflare response')); return; }
                    if (response.status < 200 || response.status >= 300) {
                        reject(new Error(value.error || 'HTTP ' + response.status));
                    } else resolve(value);
                },
                onerror: response => reject(new Error('Cloudflare connection failed (HTTP ' +
                    (Number.isFinite(response?.status) ? response.status : 'unknown') + ')')),
                ontimeout: () => reject(new Error('Cloudflare request timed out')),
                onabort: () => reject(new Error('Cloudflare request aborted'))
            });
        });
    }

    const RECENT_REPORTS = 'tm-webdiag-recent-issue-receipts';
    const RECEIPT_AGE = 30 * 86400000;
    const isReportId = value => typeof value === 'string' && /^\d{8}-[A-Z2-9]{12}$/.test(value);

    function successPage() {
        const u = new URL(location.href);
        const page = safeFrameUrl(u.href);
        const candidate = u.origin === 'https://news.ycombinator.com' && u.pathname === '/item'
            ? u.searchParams.get('id') : null;
        const publicThreadId = /^\d{1,12}$/.test(candidate || '') ? candidate : null;
        // Other query-based resources may share a path. Do not falsely link them.
        const key = page && (publicThreadId ? page + '?id=' + publicThreadId : u.search ? null : page);
        return { page, publicThreadId, key };
    }

    function recentReceipts() {
        const stored = GM_getValue(RECENT_REPORTS, []);
        return (Array.isArray(stored) ? stored : []).filter(entry =>
            entry && typeof entry.key === 'string' && isReportId(entry.id)
            && entry.at <= Date.now() && Date.now() - entry.at < RECEIPT_AGE);
    }

    function rememberIssueReceipt(key, id) {
        if (!key || !isReportId(id)) return;
        try {
            const remaining = recentReceipts().filter(entry => entry.key !== key);
            GM_setValue(RECENT_REPORTS, [{ key, id, at: Date.now() }, ...remaining].slice(0, 24));
        } catch (_) { /* A local storage error must not hide the upload receipt. */ }
    }

    function flags(element) {
        if (!element) return null;
        return {
            tag: element.tagName,
            translate: element.getAttribute('translate'),
            notranslate: element.classList.contains('notranslate'),
            lang: element.getAttribute('lang'),
            contenteditable: element.getAttribute('contenteditable')
        };
    }

    function ancestorChain(node) {
        const result = [];
        for (let current = node, depth = 0; current && depth < 24; current = current.parentElement, depth++) {
            result.push(flags(current));
            if (current === document.documentElement) break;
        }
        return result;
    }

    function summarizeRegion(element) {
        const paragraphs = Array.from(element.querySelectorAll('p'));
        const substantial = paragraphs.filter(p => (p.textContent || '').trim().length >= 70);
        let han = 0, latin = 0;
        for (const p of substantial.slice(0, 8)) {
            const text = (p.textContent || '').slice(0, 2000);
            han += (text.match(/[\u3400-\u9fff]/g) || []).length;
            latin += (text.match(/[a-zA-Z]/g) || []).length;
        }
        const heading = element.querySelector('h1,h2');
        return {
            tag: element.tagName,
            headingPresent: Boolean(heading),
            headingLength: heading ? (heading.textContent || '').trim().length : 0,
            paragraphCount: paragraphs.length,
            substantialParagraphs: substantial.length,
            substantialCharacters: substantial.reduce((sum, p) => sum + (p.textContent || '').trim().length, 0),
            sampleLetterCounts: { han, latin },
            ancestorChain: ancestorChain(substantial[0] || heading || element)
        };
    }

    function snapshot(stage) {
        const google = document.querySelector('meta[name="google"]');
        const blockers = Array.from(document.querySelectorAll('[translate="no"], .notranslate'));
        return {
            stage, elapsedMs: Date.now() - started, readyState: document.readyState,
            html: flags(document.documentElement), body: flags(document.body),
            browserLanguage: navigator.language || null,
            googleNotranslate: Boolean(google && /notranslate/i.test(google.getAttribute('content') || '')),
            totalOptOuts: blockers.length,
            optOutExamples: blockers.slice(0, 12).map(flags),
            regions: Array.from(document.querySelectorAll('article,main,[role="main"]'))
                .slice(0, 8).map(summarizeRegion),
            frameworkMarkers: {
                next: Boolean(document.querySelector('#__next')),
                nuxt: Boolean(document.querySelector('#__nuxt')),
                astro: Boolean(document.querySelector('meta[name="astro-view-transitions-enabled"]'))
            }
        };
    }
    function recordSnapshot(stage) {
        try {
            if (snapshots.length >= 10) snapshots.shift();
            snapshots.push(snapshot(stage));
        } catch (_) { /* Never break the page while collecting diagnostics. */ }
    }

    function scrub(message) {
        return String(message)
            .replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]')
            .replace(/(?:token|secret|password|authorization|apikey|api_key)\s*[:=]\s*["']?[^,\s"'&]+/gi, '$1=[REDACTED]')
            .replace(/(?:eyJ[a-zA-Z0-9_-]{20,}\.){2}[a-zA-Z0-9_-]+/g, '[JWT REDACTED]')
            .slice(0, 240);
    }

    let recording = false;
    let originalConsole = null;
    let errorListener = null;
    let rejectionListener = null;
    function recordEvent(type, args) {
        const values = Array.from(args || []).slice(0, 4).map(value => {
            if (typeof value === 'string') return scrub(value);
            if (value instanceof Error) return scrub(value.name + ': ' + value.message);
            if (value && typeof value === 'object') return '[object ' + scrub(value.constructor?.name || 'Object') + ']';
            return scrub(value);
        });
        events.push({ elapsedMs: Date.now() - started, type, values });
        if (events.length > HISTORY_LIMIT) events.shift();
    }
    function startRecording() {
        if (recording) return;
        recording = true;
        originalConsole = {};
        for (const type of ['log', 'info', 'warn', 'error', 'debug']) {
            try {
                const old = console[type];
                if (typeof old !== 'function') continue;
                originalConsole[type] = old;
                console[type] = function (...args) {
                    try { recordEvent(type, args); } catch (_) {}
                    return old.apply(this, args);
                };
            } catch (_) { /* Some pages make console methods immutable. */ }
        }
        errorListener = e => recordEvent('window-error', [e.message || 'script error']);
        rejectionListener = e => recordEvent('unhandled-rejection', [
            e.reason?.message || e.reason || 'promise rejected'
        ]);
        window.addEventListener('error', errorListener, true);
        window.addEventListener('unhandledrejection', rejectionListener);
        recordSnapshot('recording-start');
    }

    // Copy structure faithfully while excluding hidden credentials, hydration payloads,
    // input values, script contents, event handlers and arbitrary data attributes.
    // Full readable text is an explicit per-report choice.
    function captureDom(includeText, limit = HTML_LIMIT) {
        const clone = document.documentElement.cloneNode(true);
        for (const element of Array.from(clone.querySelectorAll('*'))) {
            // Do not write any string to script text/src sinks, even in a detached
            // clone: Trusted Types enforcement applies there too. Template contents
            // are not traversed by querySelectorAll, so remove them as well.
            if (['script', 'template'].includes(String(element.localName || element.tagName).toLowerCase())) {
                element.remove();
                continue;
            }
            if (['STYLE', 'NOSCRIPT'].includes(element.tagName)) {
                element.textContent = '[source omitted]';
            }
            if (['INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(element.tagName)
                || element.hasAttribute('contenteditable')) {
                element.textContent = '[input redacted]';
            }
            for (const attribute of Array.from(element.attributes)) {
                const name = attribute.name.toLowerCase();
                const svgGeometry = element.namespaceURI === 'http://www.w3.org/2000/svg' &&
                    ['viewbox', 'width', 'height', 'd', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
                        'cx', 'cy', 'r', 'rx', 'ry', 'points', 'transform', 'fill', 'stroke',
                        'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity'].includes(name) &&
                    !/url\s*\(/i.test(attribute.value) && attribute.value.length <= 24000;
                const safeMeta = element.tagName === 'META' &&
                    ['viewport', 'color-scheme', 'theme-color'].includes((element.getAttribute('name') || '').toLowerCase()) &&
                    ['name', 'content'].includes(name);
                const keep = safeMeta || svgGeometry || ['width', 'height', 'rel', 'media', 'id', 'class', 'role', 'lang', 'dir', 'translate', 'contenteditable',
                    'aria-hidden', 'aria-expanded', 'data-testid', 'type', 'style'].includes(name);
                if (name === 'href' || name === 'src') {
                    try {
                        const u = new URL(attribute.value, location.href);
                        if (/^https?:$/.test(u.protocol)) element.setAttribute(name, u.origin + u.pathname);
                        else element.removeAttribute(name);
                    } catch { element.removeAttribute(name); }
                } else if (keep) {
                    if (name === 'style') {
                        element.setAttribute('style', attribute.value
                            .replace(/url\s*\([^)]*\)/gi, 'url([redacted])').slice(0, 2000));
                    }
                    if (name === 'id' || name === 'class' || name === 'data-testid') {
                        element.setAttribute(name, attribute.value.slice(0, 256));
                    }
                } else element.removeAttribute(attribute.name);
            }
        }
        if (!includeText) {
            const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
            let textNode;
            while ((textNode = walker.nextNode())) {
                if (textNode.nodeValue && textNode.nodeValue.trim()) {
                    textNode.nodeValue = '[text:' + textNode.nodeValue.length + ']';
                }
            }
        }
        const raw = '<!DOCTYPE html>\n' + clone.outerHTML;
        return { domHtml: raw.length <= limit ? raw : raw.slice(0, limit),
            domTruncated: raw.length > limit,
            originalDomCharacters: raw.length };
    }

    // CSSOM snapshots are taken only on an explicit report, not while browsing.
    function safeCss(value, base = location.href) {
        return String(value || '').replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_, quote, url) => {
            const safe = safeFrameUrl(url, base);
            return safe ? 'url("' + safe.replace(/"/g, '%22') + '")' : 'url([redacted])';
        }).replace(/(@import\s+)(['"])(.*?)\2/gi, (_, prefix, quote, url) =>
            prefix + '"' + (safeFrameUrl(url, base) || '[redacted]') + '"');
    }

    function captureStyles() {
        const sheets = [];
        let remaining = CSS_LIMIT;
        for (const sheet of Array.from(document.styleSheets || []).slice(0, 150)) {
            const entry = {
                url: sheet.href ? safeFrameUrl(sheet.href) : null,
                id: String(sheet.ownerNode?.id || '').slice(0, 128),
                disabled: Boolean(sheet.disabled), media: String(sheet.media?.mediaText || '').slice(0, 250)
            };
            try {
                const rules = sheet.cssRules;
                entry.rules = '';
                entry.ruleCount = rules.length;
                for (const rule of Array.from(rules)) {
                    const value = safeCss(rule.cssText, sheet.href || location.href) + '\n';
                    if (value.length > remaining) {
                        entry.truncated = true;
                        break;
                    }
                    entry.rules += value;
                    remaining -= value.length;
                }
            } catch (_) { entry.status = 'cssom-inaccessible'; }
            sheets.push(entry);
        }
        return { sheets, truncated: remaining < 1 || sheets.some(s => s.truncated) ||
            (document.styleSheets?.length || 0) > 150 };
    }

    function captureRenderedLayout(includePreview = false) {
        const vv = window.visualViewport;
        const left = vv?.offsetLeft || 0, top = vv?.offsetTop || 0;
        const width = vv?.width || window.innerWidth, height = vv?.height || window.innerHeight;
        const properties = ['display', 'position', 'width', 'height', 'min-width', 'max-width',
            'min-height', 'max-height', 'box-sizing', 'margin', 'padding', 'float', 'overflow',
            'overflow-x', 'overflow-y', 'color', 'background-color', 'background-image',
            'background-size', 'background-position', 'background-repeat', 'font-size',
            'font-family', 'font-weight', 'line-height', 'text-size-adjust', '-webkit-text-size-adjust',
            'white-space', 'word-break', 'overflow-wrap', 'transform', 'zoom', 'opacity', 'z-index',
            'filter', 'color-scheme', 'visibility'];
        const elements = [];
        const nodes = Array.from(document.querySelectorAll('*'));
        const priority = [document.documentElement, document.body,
            ...Array.from(document.querySelectorAll('header, main, article, #page, #content, #header, #headerimg, .entry, .post, .widecolumn')).slice(0, 60)];
        const candidates = [...new Set([...priority, ...nodes.slice(0, 4500)])];
        for (const node of candidates) {
            if (!node || elements.length >= 180 || node.closest?.('#tm-webdiag-host, script, style, input, textarea, select, [contenteditable]')) continue;
            const rect = node.getBoundingClientRect();
            if (!priority.includes(node) && !(rect.width > 0 && rect.height > 0 &&
                rect.right > left && rect.bottom > top && rect.left < left + width && rect.top < top + height)) continue;
            const css = getComputedStyle(node);
            const computed = {};
            for (const key of properties) {
                const value = css.getPropertyValue?.(key);
                if (value) computed[key] = safeCss(value).slice(0, 900);
            }
            // Reuse this bounded layout walk for the optional preview. Never
            // read form values, hidden text, or recursive subtree text.
            let previewText;
            if (includePreview && !node.closest?.('[hidden], [aria-hidden="true"], input, textarea, select, option, [contenteditable], script, style, template, noscript, iframe, video, svg')
                && computed.visibility !== 'hidden' && computed.display !== 'none' && computed.opacity !== '0'
                && rect.width > 0 && rect.height > 0 && rect.right > left && rect.bottom > top
                && rect.left < left + width && rect.top < top + height) {
                previewText = '';
                const children = node.childNodes || [];
                for (let i = 0; i < Math.min(children.length, 32) && previewText.length < 240; i++) {
                    const child = children[i];
                    if (child?.nodeType === 3) previewText += String(child.nodeValue || '').slice(0, 240 - previewText.length);
                }
                previewText = previewText.replace(/\s+/g, ' ').trim();
            }
            elements.push({ tag: node.localName || node.tagName,
                ...(previewText ? { previewText } : {}),
                id: String(node.id || '').slice(0, 128), className: String(node.getAttribute('class') || '').slice(0, 250),
                rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
                scrollWidth: node.scrollWidth, scrollHeight: node.scrollHeight, computed });
        }
        return { visualViewport: { left, top, width, height, scale: vv?.scale || 1,
                pageLeft: vv?.pageLeft ?? window.scrollX ?? 0, pageTop: vv?.pageTop ?? window.scrollY ?? 0 },
            documentWidth: document.documentElement.scrollWidth, documentHeight: document.documentElement.scrollHeight,
            viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute('content') || null,
            inspected: candidates.length, truncated: nodes.length > 4500 || elements.length >= 180, elements };
    }

    function encodeScreenshot(canvas, kind) {
        const width = canvas.width, height = canvas.height;
        for (const quality of [0.82, 0.65, 0.45, 0.28]) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (dataUrl.startsWith('data:image/jpeg;base64,') && dataUrl.length <= IMAGE_LIMIT) {
                return { status: 'captured', kind, width, height, dataUrl };
            }
        }
        return { status: 'image-size-limit', kind };
    }

    async function captureAttachedScreenshot(file) {
        const kind = 'user-attached-screen-image';
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 15_000_000)
            return { status: 'unsupported-image-or-size', kind };
        const url = URL.createObjectURL(file);
        try {
            const img = new Image();
            img.src = url;
            await img.decode();
            const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            return encodeScreenshot(canvas, kind);
        } catch (_) { return { status: 'capture-error', kind }; }
        finally { URL.revokeObjectURL(url); }
    }

    // Draw only the already collected, bounded geometry onto a detached canvas.
    // No live DOM cloning, iframe insertion, CSS replay, external assets or
    // html2canvas. This is a schematic preview, NOT a pixel-exact screenshot.
    function captureScreenshot(report, includeText, file) {
        const kind = 'bounded-layout-preview-not-native-screenshot';
        if (!includeText) { report.screenshot = { status: 'not-opted-in', kind }; return null; }
        if (document.querySelector('input[type="password"]')) {
            report.screenshot = { status: 'password-form-excluded', kind }; return null;
        }
        if (file) return captureAttachedScreenshot(file);
        const layout = report.renderedLayout;
        const viewport = layout?.visualViewport;
        if (!viewport || !Array.isArray(layout.elements) ||
            !Number.isFinite(viewport.width) || !Number.isFinite(viewport.height) ||
            viewport.width <= 0 || viewport.height <= 0) {
            report.screenshot = { status: 'layout-unavailable', kind }; return null;
        }
        try {
            const scale = Math.min(1.5, 1200 / Math.max(viewport.width, viewport.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(viewport.width * scale));
            canvas.height = Math.max(1, Math.round(viewport.height * scale));
            const ctx = canvas.getContext?.('2d');
            if (!ctx) { report.screenshot = { status: 'renderer-unavailable', kind }; return null; }
            const left = viewport.left || 0, top = viewport.top || 0;
            const width = viewport.width, height = viewport.height;
            ctx.scale(scale, scale);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            const boxes = [];
            for (const element of layout.elements.slice(0, 180)) {
                const r = element.rect, css = element.computed || {};
                if (!r || ![r.x, r.y, r.width, r.height].every(Number.isFinite) ||
                    r.width <= 0 || r.height <= 0 || css.display === 'none' ||
                    css.visibility === 'hidden' || css.opacity === '0') continue;
                const x = r.x - left, y = r.y - top;
                const x0 = Math.max(0, x), y0 = Math.max(0, y);
                const x1 = Math.min(width, x + r.width), y1 = Math.min(height, y + r.height);
                if (x1 <= x0 || y1 <= y0) continue;
                const w = x1 - x0, h = y1 - y0;
                boxes.push({ element, css, x, y, x0, y0, w, h });
                const bg = css['background-color'];
                if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
                    ctx.fillStyle = 'transparent';
                    ctx.fillStyle = bg;
                    ctx.fillRect(x0, y0, w, h);
                }
                if (/^(img|svg|canvas|video|iframe|input|textarea|select)$/i.test(element.tag || '')) {
                    ctx.strokeStyle = '#888888';
                    ctx.strokeRect(x0, y0, w, h);
                }
            }
            // Text is approximate and bounded; paint after backgrounds so that
            // transparent child boxes do not hide their parent text.
            for (const { element, css, x, y, x0, y0, w, h } of boxes) {
                if (!element.previewText) continue;
                const size = Math.max(8, Math.min(48, parseFloat(css['font-size']) || 14));
                const lineHeight = Math.max(size, Math.min(size * 2, parseFloat(css['line-height']) || size * 1.3));
                const px = x + Math.max(0, Math.min(24, parseFloat(css.padding) || 0));
                const py = y + size;
                const maxWidth = Math.max(1, x0 + w - px);
                ctx.save();
                ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
                ctx.fillStyle = '#333333';
                if (css.color) ctx.fillStyle = css.color;
                ctx.font = (Number(css['font-weight']) >= 600 ? 'bold ' : '') + size + 'px sans-serif';
                let line = '', row = 0;
                for (const word of element.previewText.slice(0, 240).split(' ')) {
                    const next = line ? line + ' ' + word : word;
                    if (line && ctx.measureText(next).width > maxWidth) {
                        ctx.fillText(line, px, py + row * lineHeight, maxWidth);
                        line = word;
                        if (++row >= 4) break;
                    } else line = next;
                }
                if (line && row < 4) ctx.fillText(line, px, py + row * lineHeight, maxWidth);
                ctx.restore();
            }
            return Promise.resolve(encodeScreenshot(canvas, kind));
        } catch (_) {
            report.screenshot = { status: 'capture-error', kind }; return null;
        }
    }

    // Keep the existing collector and its private one-day storage. Never let
    // multibyte text or an image exceed the collector's 5 MiB request limit.
    function fitReportBudget(report) {
        const size = () => typeof TextEncoder === 'function'
            ? new TextEncoder().encode(JSON.stringify(report)).length
            : JSON.stringify(report).length * 3;
        if (size() <= REPORT_BUDGET) return;
        for (const frame of (report.embeddedFrames?.frames || []).slice().reverse()) {
            if (size() <= REPORT_BUDGET) break;
            if (frame.dom) {
                frame.dom = { originalDomCharacters: frame.dom.originalDomCharacters,
                    domHtml: '', domTruncated: true };
                frame.status = 'inventory-only-size-limit';
            }
        }
        while (size() > REPORT_BUDGET && report.domHtml.length > 10000) {
            report.domHtml = report.domHtml.slice(0, Math.floor(report.domHtml.length * 0.7));
            report.domTruncated = true;
        }
        if (size() > REPORT_BUDGET && report.stylesheets) {
            for (const sheet of (report.stylesheets.sheets || []).slice().reverse()) {
                if (size() <= REPORT_BUDGET) break;
                delete sheet.rules; sheet.truncated = true;
            }
            report.stylesheets.truncated = true;
        }
        if (size() > REPORT_BUDGET && report.renderedLayout) {
            report.renderedLayout.elements = [];
            report.renderedLayout.truncated = true;
        }
        if (size() > REPORT_BUDGET && report.screenshot?.dataUrl) {
            delete report.screenshot.dataUrl;
            report.screenshot.status = 'report-size-limit';
        }
    }

    // Geometry only: never read the editor's contents, selector, name, or value.
    const reportInteractionGeometry = [];
    function isActiveTextEditor(element = document.activeElement) {
        return !!element && (element.isContentEditable ||
            !!element.matches?.('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="url"], input[type="tel"], input[type="email"], input[type="password"], input[type="number"]'));
    }
    function measureReportInteraction(reason) {
        const v = window.visualViewport;
        const control = document.getElementById('tm-webdiag-toggle');
        const host = document.getElementById('tm-webdiag-host');
        const rect = el => {
            const b = el?.getBoundingClientRect();
            return b ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
        };
        const r = rect(control);
        const a = document.activeElement;
        const editor = isActiveTextEditor(a);
        const er = editor ? a.getBoundingClientRect() : null;
        reportInteractionGeometry.push({
            reason, at: new Date().toISOString(), editorFocused: editor,
            innerHeight: window.innerHeight, clientHeight: document.documentElement.clientHeight,
            visualHeight: v?.height ?? window.innerHeight, visualTop: v?.offsetTop ?? 0,
            visualWidth: v?.width ?? window.innerWidth, visualScale: v?.scale ?? 1,
            reportBottom: r?.bottom ?? null, editorTop: er?.top ?? null, editorBottom: er?.bottom ?? null,
            visualLeft: v?.offsetLeft ?? 0,
            pinched: host?.dataset.pinched ?? null, panelOpen: host?.dataset.open ?? null,
            scrollHidden: document.documentElement.getAttribute('data-tm-edge-scroll-hidden'),
            toggleRect: r, toggleVisibility: control ? getComputedStyle(control).visibility : null,
            panelRect: rect(document.getElementById('tm-webdiag-panel')),
            submitRect: rect(document.getElementById('tm-webdiag-submit'))
        });
        if (reportInteractionGeometry.length > 24) reportInteractionGeometry.shift();
    }
    function preserveEditorFocus(event) {
        // Cancel only pointer focus transfer, not click. Keep keyboard navigation.
        if (event.button !== 0 || event.isPrimary === false || !isActiveTextEditor()) return;
        const control = event.target?.closest?.('button, input[type="checkbox"], label');
        if (!control || !event.cancelable) return;
        if (event.type === 'pointerdown') measureReportInteraction('before-pointerdown');
        event.preventDefault();
    }
    // The extension dashboard is privileged. A JSON backup is the only
    // full-list source used here; retain metadata only, never backup contents.
    const INVENTORY_KEY = 'tm-webdiag-script-inventory-v1';
    const INVENTORY_MAX_BYTES = 30 * 1024 * 1024;
    function metadataField(value, key) {
        if (typeof value !== 'string') return null;
        const result = value.match(new RegExp('^\\s*//\\s*@' + key + '\\s+([^\\r\\n]+)', 'm'));
        return result ? result[1].trim().slice(0, 200) : null;
    }
    function parseScriptInventory(raw) {
        const backup = JSON.parse(raw);
        if (!Array.isArray(backup?.scripts) || backup.scripts.length > 500)
            throw new Error('Invalid Tampermonkey JSON backup or more than 500 scripts');
        const scripts = backup.scripts.map(entry => {
            if (!entry || typeof entry !== 'object' || typeof entry.source !== 'string')
                throw new Error('Missing script source in backup');
            let prefix = entry.source.slice(0, 65536);
            if (!prefix.includes('==UserScript==')) {
                const encoded = prefix.replace(/\s/g, '');
                const bytes = atob(encoded.slice(0, encoded.length - encoded.length % 4));
                prefix = new TextDecoder().decode(Uint8Array.from(bytes, c => c.charCodeAt(0)));
            }
            const header = prefix.match(/\/\/\s*==UserScript==[\s\S]*?\/\/\s*==\/UserScript==/)?.[0];
            if (!header) throw new Error('Missing userscript metadata header');
            const name = metadataField(header, 'name') ||
                (typeof entry.name === 'string' ? entry.name.slice(0, 200) : null);
            if (!name) throw new Error('Missing script name');
            return { name, namespace: metadataField(header, 'namespace'),
                version: metadataField(header, 'version'),
                enabled: typeof entry.enabled === 'boolean' ? entry.enabled : null };
        });
        return { source: 'tampermonkey-json-export', importedAt: new Date().toISOString(), scripts };
    }
    // A synchronous request across userscript sandboxes. String-only event
    // details avoid cross-compartment object access. The page can spoof
    // responses, so this is diagnostic evidence, not an authentication API.
    function collectRunningScripts() {
        const scripts = [];
        const request = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID() : 'diag-' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const responseType = 'tm-webdiag:versions:response:v1';
        const receive = event => {
            if (scripts.length >= 200 || typeof event.detail !== 'string' || event.detail.length > 1500) return;
            try {
                const data = JSON.parse(event.detail);
                if (data.request !== request || typeof data.name !== 'string' || !data.name ||
                    data.name.length > 200 || typeof data.namespace !== 'string' || data.namespace.length > 300 ||
                    typeof data.version !== 'string' || !/^(?:\d{4}-\d{2}-\d{2}_)?\d+(?:\.\d+){1,3}$/.test(data.version) ||
                    !(data.bundledIn === null || (typeof data.bundledIn === 'string' &&
                        /^\d{4}-\d{2}-\d{2}_\d+\.\d+\.\d+$/.test(data.bundledIn)))) return;
                scripts.push({ name: data.name, namespace: data.namespace, version: data.version,
                    bundledIn: data.bundledIn,
                    control: data.control?.protocol === 1 && typeof data.control.enabled === 'boolean'
                        && ['top', 'same-origin-frame', 'unavailable'].includes(data.control.scope)
                        ? { protocol: 1, enabled: data.control.enabled, scope: data.control.scope } : null });
            } catch (_) { /* Ignore malformed page events. */ }
        };
        if (typeof CustomEvent !== 'function') return { status: 'unavailable', scripts };
        try {
            document.addEventListener(responseType, receive);
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1', { detail: request }));
            return { status: 'observed-current-document', scripts, truncated: scripts.length >= 200 };
        } catch (_) { return { status: 'collection-error', scripts }; }
        finally { document.removeEventListener(responseType, receive); }
    }
    // Keep only script metadata, never visited URLs or page contents.
    // One observation at the existing after-8s callback, and on explicit reports.
    // UTC day granularity avoids writes on ordinary repeated page visits.
    const RECENT_VERSIONS_KEY = 'tm-webdiag-recent-versions-v1';
    const RECENT_VERSION_LIMIT = 200;
    const RECENT_VERSION_DAYS = 30;
    function mergeRecentVersions(previous, observed, now) {
        const day = new Date(now).toISOString().slice(0, 10);
        const cutoff = new Date(now - (RECENT_VERSION_DAYS - 1) * 86400000).toISOString().slice(0, 10);
        const records = new Map();
        const key = item => JSON.stringify([item.name, item.namespace, item.version, item.bundledIn]);
        const valid = item => item && typeof item.name === 'string' && item.name.length > 0 &&
            item.name.length <= 200 && typeof item.namespace === 'string' && item.namespace.length <= 300 &&
            typeof item.version === 'string' && /^(?:\d{4}-\d{2}-\d{2}_)?\d+(?:\.\d+){1,3}$/.test(item.version) &&
            (item.bundledIn === null || (typeof item.bundledIn === 'string' &&
                /^\d{4}-\d{2}-\d{2}_\d+\.\d+\.\d+$/.test(item.bundledIn)));
        const metadata = item => ({ name: item.name, namespace: item.namespace,
            version: item.version, bundledIn: item.bundledIn });
        for (const item of Array.isArray(previous) ? previous.slice(0, RECENT_VERSION_LIMIT) : []) {
            if (valid(item) && /^\d{4}-\d{2}-\d{2}$/.test(item.lastSeenDay) &&
                item.lastSeenDay >= cutoff && item.lastSeenDay <= day) {
                records.set(key(item), { ...metadata(item), lastSeenDay: item.lastSeenDay });
            }
        }
        for (const item of observed.slice(0, RECENT_VERSION_LIMIT)) {
            if (valid(item)) records.set(key(item), { ...metadata(item), lastSeenDay: day });
        }
        return Array.from(records.values()).sort((a, b) =>
            b.lastSeenDay.localeCompare(a.lastSeenDay) || key(a).localeCompare(key(b))).slice(0, RECENT_VERSION_LIMIT);
    }
    function rememberRunningVersions(running) {
        try {
            const previous = GM_getValue(RECENT_VERSIONS_KEY, []);
            const recent = mergeRecentVersions(previous, running.scripts, Date.now());
            if (JSON.stringify(previous) !== JSON.stringify(recent)) GM_setValue(RECENT_VERSIONS_KEY, recent);
            return { status: 'observed-recently-not-installed-inventory', retentionDays: RECENT_VERSION_DAYS, scripts: recent };
        } catch (_) { return { status: 'storage-unavailable', scripts: [] }; }
    }
    function debugControlReport() {
        const state = tmWebdiagControl.read();
        // Only script identities, never the page URL or raw storage.
        return { protocol: 1, available: state.available, defaultEnabled: !state.all,
            overrides: state.overrides };
    }

    function scriptInventory() {
        const saved = GM_getValue(INVENTORY_KEY, null);
        const info = typeof GM_info === 'object' && GM_info ? GM_info : {};
        const running = collectRunningScripts();
        return {
            manager: typeof info.scriptHandler === 'string' ? info.scriptHandler : null,
            managerVersion: typeof info.version === 'string' ? info.version : null,
            runningDiagnostic: { name: 'Web Diagnostics', version: VERSION, enabled: true },
            running,
            debugControl: debugControlReport(),
            recent: rememberRunningVersions(running),
            status: saved && Array.isArray(saved.scripts) ? 'imported-snapshot-not-live' : 'not-imported',
            snapshot: saved && Array.isArray(saved.scripts) ? saved : null
        };
    }

    // Recovery for a page that stalls during full diagnostic collection.
    // No page traversal, cloned DOM, style/layout reads, frame messaging,
    // screenshot reconstruction or live cross-sandbox inventory requests.
    function buildLightReport() {
        try { if (longTaskObserver) collectLongTasks(longTaskObserver.takeRecords()); } catch (_) {}
        let recent = [];
        try { recent = GM_getValue(RECENT_VERSIONS_KEY, []); } catch (_) {}
        return {
            format: 2, diagnosticVersion: VERSION,
            url: location.origin + location.pathname,
            capturedAt: new Date().toISOString(),
            userAgent: navigator.userAgent,
            mode: 'structure', lightweight: true,
            userscriptInventory: {
                runningDiagnostic: { name: 'Web Diagnostics', version: VERSION, enabled: true },
                running: { status: 'skipped-lightweight', scripts: [] },
                debugControl: debugControlReport(),
                recent: { status: 'cached-only', scripts: Array.isArray(recent) ? recent.slice(0, RECENT_VERSION_LIMIT) : [] }
            },
            snapshots: [], longTasks: longTasks.slice(),
            longTaskSupported: Boolean(longTaskObserver), events: events.slice(),
            reportInteractionGeometry: reportInteractionGeometry.slice(),
            domHtml: '', domTruncated: true, originalDomCharacters: 0,
            domStatus: 'skipped-lightweight', renderedLayout: { status: 'skipped-lightweight' },
            screenshot: { status: 'skipped-lightweight' },
            embeddedFrames: { status: 'skipped-lightweight', frames: [] }
        };
    }

    function buildReport(includeText, includePreview = false) {
        try { if (longTaskObserver) collectLongTasks(longTaskObserver.takeRecords()); } catch (_) {}
        measureReportInteraction('build-report');
        recordSnapshot('report');
        let dom;
        try { dom = captureDom(includeText); }
        catch (error) {
            // Fail closed: never fall back to the unsanitized original document.
            dom = { domHtml: '', domTruncated: true, originalDomCharacters: 0,
                domStatus: 'capture-error', domErrorType: String(error?.name || 'Error').slice(0, 60) };
        }
        let renderedLayout, stylesheets;
        try { renderedLayout = captureRenderedLayout(includeText && includePreview); }
        catch (_) { renderedLayout = { status: 'capture-error' }; }
        if (includeText) {
            try { stylesheets = captureStyles(); }
            catch (_) { stylesheets = { status: 'capture-error' }; }
        }
        return {
            format: 2, diagnosticVersion: VERSION,
            url: location.origin + location.pathname,
            capturedAt: new Date().toISOString(),
            viewport: { width: window.innerWidth, height: window.innerHeight,
                dpr: window.devicePixelRatio || 1,
                visualScale: window.visualViewport?.scale || 1 },
            userAgent: navigator.userAgent,
            userscriptInventory: scriptInventory(),
            mode: includeText ? 'public-text' : 'structure',
            snapshots: snapshots.slice(),
            longTasks: longTasks.slice(),
            longTaskSupported: Boolean(longTaskObserver),
            events: events.slice(),
            reportInteractionGeometry: reportInteractionGeometry.slice(),
            ...dom, renderedLayout, stylesheets
        };
    }

    // The local file contains the sanitized report only, never the transport
    // envelope or pairing credentials. A real link preserves the user gesture
    // even when screenshot/frame collection completes asynchronously.
    function makeLocalReportFile(report) {
        const host = location.hostname.replace(/[^a-zA-Z0-9.-]/g, '_');
        const stamp = report.capturedAt.replace(/[^0-9]/g, '').slice(0, 14);
        const name = 'TM-Diagnostic-' + host + '-' + stamp + '.txt';
        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'text/plain;charset=utf-8' });
        return { name, url: URL.createObjectURL(blob) };
    }

    let diagnosticNormalScale = 1;
    let diagnosticLayoutWidth = 0;
    let diagnosticPinchArmed = false;
    let diagnosticPinched = false;
    let diagnosticOrientation = window.screen?.orientation?.type;
    let diagnosticDock = null;
    let diagnosticOffset = { x: 0, y: 0 };
    let raisedModal = null;
    function releaseRaisedToggle(host) {
        if (!host) return;
        try { if (host.matches(':popover-open')) host.hidePopover(); } catch (_) {}
        host.removeAttribute('popover');
        if (raisedModal && host.parentElement === raisedModal)
            document.documentElement.appendChild(host);
        raisedModal = null;
    }
    // One hit test at the existing four-second UI maintenance tick, never
    // during scroll, and no page-wide observer or geometry polling.
    function recoverCoveredToggle() {
        const host = document.getElementById('tm-webdiag-host');
        const toggle = host?.querySelector('#tm-webdiag-toggle');
        if (!toggle || host.dataset.open === 'true' || document.hidden || document.fullscreenElement ||
            document.documentElement.classList?.contains('tm-fullscreen-game-view-active') ||
            typeof host.showPopover !== 'function' || !document.elementFromPoint) return;
        if (raisedModal && !raisedModal.matches(':modal')) releaseRaisedToggle(host);
        if (getComputedStyle(toggle).visibility === 'hidden') return;
        const rect = toggle.getBoundingClientRect();
        const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
        if (!rect.width || !rect.height || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return;
        const hit = document.elementFromPoint(x, y);
        if (hit === toggle || toggle.contains(hit) || hit?.closest?.('#tm-reading-insights,#tm-shared-floating-menu')) return;
        const modal = hit?.closest?.('dialog:modal') || Array.from(document.querySelectorAll('dialog:modal')).at(-1) || null;
        if (host.matches(':popover-open') && raisedModal === modal) return;
        releaseRaisedToggle(host);
        if (modal) { modal.appendChild(host); raisedModal = modal; }
        host.setAttribute('popover', 'manual');
        try { host.showPopover(); } catch (_) { releaseRaisedToggle(host); }
    }
    // Compensate only the report UI for Edge's shrink-to-fit on desktop-width pages.
    // Never alter the webpage or its viewport.
    function fitDiagnosticViewport() {
        const host = document.getElementById('tm-webdiag-host');
        const toggle = host?.querySelector('#tm-webdiag-toggle');
        const panel = host?.querySelector('#tm-webdiag-panel');
        if (!toggle || !panel) return;
        const vv = window.visualViewport;
        const scale = Number.isFinite(vv?.scale) && vv.scale > 0 ? vv.scale : 1;
        const orientation = window.screen?.orientation?.type;
        const layoutWidth = document.documentElement.clientWidth || window.innerWidth;
        const visualWidth = vv?.width || layoutWidth;
        // Edge auto-refits desktop-width pages during loading and translation.
        // Match the shared menu: a scale change is not evidence of a pinch.
        const layoutChanged = !diagnosticLayoutWidth ||
            Math.abs(layoutWidth - diagnosticLayoutWidth) > 2 ||
            orientation !== diagnosticOrientation;
        if (layoutChanged) {
            diagnosticOrientation = orientation;
            diagnosticLayoutWidth = layoutWidth;
            diagnosticPinchArmed = diagnosticPinched = false;
            diagnosticDock = null;
        }
        if (!diagnosticPinchArmed && !diagnosticPinched) diagnosticNormalScale = scale;
        const pinched = (diagnosticPinchArmed || diagnosticPinched) &&
            scale > diagnosticNormalScale * 1.01;
        if (diagnosticPinched && !pinched) {
            diagnosticPinchArmed = false;
            diagnosticNormalScale = scale;
        }
        diagnosticPinched = pinched;
        host.dataset.pinched = String(pinched);
        const set = (el, prop, value) => {
            if (el.style.getPropertyValue(prop) !== value)
                el.style.setProperty(prop, value, 'important');
        };
        set(host, 'display', 'block');
        const anchoredPinch = pinched && diagnosticDock?.host === host;
        const zoom = scale < 0.9 ? Math.min(3.5, 1 / scale) : 1;
        if (anchoredPinch) {
            // Keep the closed floating button at its pre-pinch layout dock.
            set(host, 'position', 'fixed');
            set(host, 'left', (8 * diagnosticDock.zoom + diagnosticOffset.x) + 'px');
            set(host, 'top', 'auto');
            set(host, 'bottom', (10 * diagnosticDock.zoom - diagnosticOffset.y) + 'px');
            if (panel.hidden) return;
        }
        const vw = vv?.width || window.innerWidth;
        const vh = vv?.height || window.innerHeight;
        const x = vv?.offsetLeft || 0;
        const y = vv?.offsetTop || 0;
        // An explicitly opened panel must fit the current visual viewport,
        // even if the floating button intentionally stays at its layout dock.
        const panelZoom = anchoredPinch ? 1 / scale : zoom;
        const width = Math.max(1, Math.min(370, vw / panelZoom - 16));
        const height = Math.max(1, Math.min(420, vh / panelZoom - 20));
        const left = diagnosticOffset.x ? Math.max(x, Math.min(x + vw - 52 * zoom, x + 8 * zoom + diagnosticOffset.x)) : x + 8 * zoom;
        // Native fixed positioning follows browser toolbar animation on the
        // compositor. Applying a JS height delta on every toolbar scroll can
        // double-compensate a stale visualViewport value. Only compensate an
        // occluding keyboard (or a panned visual viewport).
        const occlusion = Math.max(0, window.innerHeight - y - vh);
        const keyboardOrPan = y > 1 || visualWidth < layoutWidth - 2 ||
            (isActiveTextEditor() && occlusion * scale > 100);
        const bottomInset = keyboardOrPan ? occlusion : 0;
        if (!anchoredPinch) {
            set(host, 'position', 'fixed');
            set(host, 'top', 'auto');
            set(host, 'left', left + 'px');
            const bottom = bottomInset + 10 * zoom - diagnosticOffset.y;
            set(host, 'bottom', (diagnosticOffset.y ? Math.max(bottomInset, Math.min(bottomInset + vh - 32 * zoom, bottom)) : bottom) + 'px');
            set(toggle, 'transform', zoom === 1 ? 'none' : 'scale(' + zoom + ')');
            set(toggle, 'transform-origin', 'bottom left');
            diagnosticDock = { host, zoom };
        }
        set(panel, 'position', 'fixed');
        set(panel, 'transform', panelZoom === 1 ? 'none' : 'scale(' + panelZoom + ')');
        set(panel, 'transform-origin', 'bottom left');
        set(panel, 'left', (x + 8 * panelZoom) + 'px');
        set(panel, 'top', 'auto');
        set(panel, 'bottom', ((anchoredPinch ? occlusion : bottomInset) + 10 * panelZoom) + 'px');
        set(panel, 'width', width + 'px');
        set(panel, 'height', 'auto');
        set(panel, 'max-height', height + 'px');
    }

    function installUI() {
        if (!document.documentElement) return;
        let host = document.getElementById('tm-webdiag-host');
        if (!host) {
            host = document.createElement('div');
            host.id = 'tm-webdiag-host';
            host.setAttribute('translate', 'no');
            document.documentElement.appendChild(host);
        }
        if (host.querySelector('#tm-webdiag-toggle')) { fitDiagnosticViewport(); return; }
        const css = document.createElement('style');
        css.textContent = [
            '#tm-webdiag-modal::backdrop{background:transparent!important}',
            '#tm-webdiag-host{all:initial!important;position:fixed!important;bottom:10px!important;left:8px!important;max-width:calc(100vw - 16px)!important;z-index:2147483647!important;pointer-events:none!important;-webkit-text-size-adjust:none!important;text-size-adjust:none!important}',
            '#tm-webdiag-host[popover]{margin:0!important;inset:auto!important;overflow:visible!important;border:0!important;background:transparent!important}',
            '#tm-webdiag-toggle{touch-action:none!important}',
            '#tm-webdiag-host *{box-sizing:border-box!important;font:14px/1.4 system-ui,sans-serif!important}',
            '#tm-webdiag-host button,#tm-webdiag-host input{pointer-events:auto!important}',
            '#tm-webdiag-host button{background:#363636!important;color:#fff!important;border:1px solid #777!important;border-radius:7px!important;padding:5px 8px!important;margin:0!important;width:auto!important;max-width:none!important;min-width:0!important;cursor:pointer!important;touch-action:manipulation!important}',
            '#tm-webdiag-panel{position:fixed!important;bottom:10px!important;left:max(8px,env(safe-area-inset-left,0px))!important;background:#202020!important;color:#fff!important;border:1px solid #666!important;border-radius:9px!important;width:min(370px,calc(100vw - 16px))!important;height:min(72dvh,560px)!important;max-height:calc(100dvh - 90px)!important;overflow:hidden!important;overscroll-behavior:contain!important;pointer-events:auto!important;flex-direction:column!important}',
            '#tm-webdiag-panel[hidden]{display:none!important}',
            '#tm-webdiag-export-link[hidden]{display:none!important}',
            '#tm-webdiag-export-link{display:inline-block!important;color:#fff!important;background:#126a4f!important;border:1px solid #777!important;border-radius:7px!important;padding:5px 8px!important;margin:4px 0!important;text-decoration:none!important;pointer-events:auto!important}',
            '#tm-webdiag-panel-header{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;position:relative!important;top:0!important;background:#202020!important;padding:6px 0!important;z-index:1!important}',
            '#tm-webdiag-close{margin:0!important;padding:4px 9px!important;flex:0 0 auto!important;white-space:nowrap!important}',
            '#tm-webdiag-panel p{margin:7px 0!important;color:#ddd!important}',
            '#tm-webdiag-panel label{display:flex!important;align-items:center!important;gap:4px!important;color:#fff!important;margin:0!important;min-width:0!important}',
            '#tm-webdiag-panel label input[type="checkbox"]{flex:0 0 auto!important;margin:0!important}',
            '#tm-webdiag-panel label input[type="file"]{display:block!important;width:100%!important;min-width:0!important;max-width:100%!important;font-size:12px!important}',
            '#tm-webdiag-panel [hidden]{display:none!important}',
            '#tm-webdiag-panel [data-status]:empty{display:none!important}',
            '#tm-webdiag-panel code{font:12px monospace!important;overflow-wrap:anywhere!important;color:#fff!important}',
            '#tm-webdiag-panel [data-status]{white-space:pre-wrap!important;overflow-wrap:anywhere!important;font-size:13px!important;margin:7px 0 0!important;max-height:64px!important;overflow-y:auto!important}',
            '#tm-webdiag-panel-header{flex:0 0 auto!important;padding:5px 8px!important;border-bottom:1px solid #555!important}',
            '#tm-webdiag-body{flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;padding:5px 8px!important}',
            '#tm-webdiag-footer{flex:0 0 auto!important;border-top:1px solid #555!important;padding:5px 8px!important}',
            '#tm-webdiag-actions{display:grid!important;grid-template-columns:minmax(0,1.25fr) repeat(2,minmax(0,1fr))!important;gap:4px!important}',
            '#tm-webdiag-actions button{min-width:0!important;min-height:32px!important;white-space:normal!important;overflow-wrap:anywhere!important;padding:4px!important}',
            '#tm-webdiag-pairing[hidden]{display:none!important}',
            '#tm-webdiag-host[data-open="true"] #tm-webdiag-toggle{min-width:52px!important;background:#126a4f!important}',
            '#tm-webdiag-footer{display:contents!important}',
            '#tm-webdiag-panel-header{order:-2!important}',
            '#tm-webdiag-panel [data-status]{order:-1!important;margin:4px 8px!important}',
            '#tm-webdiag-body{order:0!important;flex:0 1 auto!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:5px!important;align-items:center!important}',
            '#tm-webdiag-body > *{min-width:0!important;margin:0!important}',
            '#tm-webdiag-body > p,#tm-webdiag-pairing,#tm-webdiag-script-content,#tm-webdiag-body > label:has(input[type="file"]),#tm-webdiag-export-link{grid-column:1/-1!important}',
            '#tm-webdiag-body > button,#tm-webdiag-script-toggle{font-size:13px!important;padding:4px!important;min-height:30px!important;white-space:normal!important;overflow-wrap:normal!important}',
            '#tm-webdiag-body > label{font-size:13px!important;line-height:1.3!important}',
            '#tm-webdiag-body > label:has(input[type="file"]){flex-wrap:wrap!important}',
            '#tm-webdiag-script-controls{display:contents!important}',
            '#tm-webdiag-script-toggle{width:100%!important}',
            '#tm-webdiag-script-content label{display:flex!important;align-items:flex-start!important;margin:4px 0!important}',
            '#tm-webdiag-script-content label span{min-width:0!important;overflow-wrap:anywhere!important}',
            '#tm-webdiag-body > #tm-webdiag-import-inventory:has(+button[hidden]){grid-column:1/-1!important}',
            '#tm-webdiag-actions{order:1!important;flex:0 0 auto!important;padding:0!important;align-items:stretch!important}',
            '#tm-webdiag-actions #tm-webdiag-submit{background:#126a4f!important}',
            '#tm-webdiag-actions #tm-webdiag-success{background:#205f76!important}',
            '#tm-webdiag-body #tm-webdiag-next{margin:0!important}',
            '#tm-webdiag-host[data-open="true"] #tm-webdiag-toggle{visibility:hidden!important;pointer-events:none!important}',
            'html:has(#tm-webdiag-host[data-open="true"]) #tm-hacker-news-comments{visibility:hidden!important;pointer-events:none!important}',
            'html:has(#tm-webdiag-host[data-open="true"]:not([data-pinched="true"])) #tm-shared-floating-menu{visibility:hidden!important}',
            '#tm-webdiag-result{display:none!important;position:fixed!important;bottom:calc(60px + env(safe-area-inset-bottom,0px))!important;left:max(8px,env(safe-area-inset-left,0px))!important;right:auto!important;width:min(310px,calc(100vw - 16px))!important;max-width:calc(100vw - 16px)!important;pointer-events:none!important;background:#202020!important;color:#fff!important;padding:6px 9px!important;border-radius:6px!important;overflow-wrap:anywhere!important;margin:0!important;box-shadow:0 2px 9px #0007!important}',
            '#tm-webdiag-result[data-visible="true"]{display:block!important}'
        ].join('\n');
        host.appendChild(css);
        const toggle = document.createElement('button');
        toggle.id = 'tm-webdiag-toggle';
        toggle.type = 'button';
        toggle.textContent = '回報';
        toggle.title = 'Universal Web Diagnostics';
        host.appendChild(toggle);
        toggle.style.setProperty('touch-action','none','important');
        let drag = null, suppressClick = false;
        toggle.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0) return;
            suppressClick = false;
            const rect = toggle.getBoundingClientRect();
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY,
                offset: { ...diagnosticOffset }, rect };
            try { toggle.setPointerCapture?.(event.pointerId); } catch (_) {}
        });
        toggle.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;
            const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
            if (!suppressClick && Math.hypot(dx, dy) < 6) return;
            suppressClick = true;
            diagnosticOffset = {
                x: drag.offset.x + Math.max(-drag.rect.left, Math.min(innerWidth-drag.rect.right, dx)),
                y: drag.offset.y + Math.max(-drag.rect.top, Math.min(innerHeight-drag.rect.bottom, dy))
            };
            fitDiagnosticViewport();
        });
        const stopDrag = event => { if (drag?.id === event.pointerId) drag = null; };
        toggle.addEventListener('pointerup',stopDrag);
        toggle.addEventListener('pointercancel',stopDrag);
        toggle.addEventListener('lostpointercapture',stopDrag);
        const panel = document.createElement('section');
        panel.id = 'tm-webdiag-panel';
        panel.hidden = true;
        const header = document.createElement('div');
        header.id = 'tm-webdiag-panel-header';
        const headline = document.createElement('strong');
        headline.textContent = '網頁問題回報';
        const close = document.createElement('button');
        close.id = 'tm-webdiag-close';
        close.type = 'button';
        close.textContent = '關閉';
        close.title = '收合回報面板';
        header.appendChild(headline);
        header.appendChild(close);
        panel.appendChild(header);
        const body = document.createElement('div');
        body.id = 'tm-webdiag-body';
        panel.appendChild(body);
        const pairingState = document.createElement('p');
        pairingState.id = 'tm-webdiag-pair-state';
        pairingState.textContent = '配對狀態：尚未檢查';
        body.appendChild(pairingState);
        const pairing = document.createElement('div');
        pairing.id = 'tm-webdiag-pairing';
        pairing.hidden = true;
        pairing.style.setProperty('display', 'none', 'important');
        body.appendChild(pairing);
        const notice = document.createElement('p');
        notice.textContent = '表單值、Cookie、網址參數不會回報；可存取的內嵌頁面會一併回報。';
        notice.hidden = true;
        body.appendChild(notice);
        const status = document.createElement('p');
        status.dataset.status = 'true';
        status.textContent = latestResult || '';
        status.setAttribute('role','status');
        status.setAttribute('aria-live','polite');
        const info = document.createElement('p');
        const pair = document.createElement('button');
        pair.type = 'button';
        pair.textContent = '建立配對碼';
        const check = document.createElement('button');
        check.type = 'button';
        check.textContent = '確認已配對';
        const monitor = document.createElement('button');
        monitor.type = 'button';
        monitor.textContent = recording ? '已開始記錄' : '開始記錄 Console';
        const next = document.createElement('button');
        next.id = 'tm-webdiag-next';
        next.type = 'button';
        next.textContent = '重新整理並自動回報';
        const reloadHelp = document.createElement('p');
        reloadHelp.textContent = '重整並回報：授權下一次載入穩定後自動送出一次（最多 90 秒）。';
        const label = document.createElement('label');
        const include = document.createElement('input');
        include.type = 'checkbox';
        include.checked = true;
        label.appendChild(include);
        label.title = '包含公開頁面文字、CSS';
        label.appendChild(document.createTextNode(' 公開文字、CSS'));
        const screenshotLabel = document.createElement('label');
        const screenshot = document.createElement('input');
        screenshot.id = 'tm-webdiag-include-screenshot';
        screenshot.type = 'checkbox';
        screenshot.checked = true;
        screenshotLabel.appendChild(screenshot);
        screenshotLabel.title = '附上安全版面重繪（預設；非原生截圖）';
        screenshotLabel.appendChild(document.createTextNode(' 版面重繪'));
        const inventoryButton = document.createElement('button');
        inventoryButton.type = 'button';
        inventoryButton.id = 'tm-webdiag-import-inventory';
        const clearInventory = document.createElement('button');
        clearInventory.type = 'button';
        clearInventory.textContent = '清除腳本清單';
        const inventoryStatus = document.createElement('p');
        const refreshInventory = () => {
            const saved = GM_getValue(INVENTORY_KEY, null);
            inventoryButton.textContent = saved ? '更新 TM 清單' : '匯入 TM 清單（選填）';
            inventoryButton.title = '匯入完整 TM 安裝清單（JSON，選填）；自有腳本版本會自動回報。';
            inventoryStatus.textContent = saved ? `已匯入 ${saved.scripts.length} 支（非即時）` : '未匯入 TM 清單';
            inventoryStatus.title = saved ? saved.importedAt : '自有腳本版本會自動回報';
            clearInventory.hidden = !saved;
        };
        refreshInventory();
        const debugSection = document.createElement('div');
        debugSection.id = 'tm-webdiag-script-controls';
        const debugToggle = document.createElement('button');
        debugToggle.id = 'tm-webdiag-script-toggle';
        debugToggle.type = 'button';
        debugToggle.textContent = '腳本除錯設定';
        const debugContent = document.createElement('div');
        debugContent.id = 'tm-webdiag-script-content';
        debugContent.hidden = true;
        debugContent.style.setProperty('display', 'none', 'important');
        debugToggle.setAttribute('aria-expanded', 'false');
        const debugHelp = document.createElement('p');
        debugHelp.textContent = '僅限本分頁與網址；需套用重整。不支援舊版、跨來源 iframe 或 TM 預先載入的 @require。';
        const debugList = document.createElement('div');
        debugList.id = 'tm-webdiag-script-list';
        const debugStatus = document.createElement('p');
        debugStatus.setAttribute('aria-live', 'polite');
        const debugButtons = document.createElement('div');
        debugButtons.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
        const debugButton = (id, text) => {
            const button = document.createElement('button');
            button.type = 'button'; button.id = id; button.textContent = text;
            debugButtons.appendChild(button);
            return button;
        };
        const enableAll = debugButton('tm-webdiag-enable-all', '全部啟用');
        const disableAll = debugButton('tm-webdiag-disable-all', '全部停用');
        const applyDebug = debugButton('tm-webdiag-apply-scripts', '套用並重整');
        debugContent.appendChild(debugHelp);
        debugContent.appendChild(debugButtons);
        debugContent.appendChild(debugStatus);
        debugContent.appendChild(debugList);
        debugSection.appendChild(debugToggle);
        debugSection.appendChild(debugContent);
        let draft = null, observedRows = [], draftUrl = '', initial = '';
        const bundleId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts/all-in-one',
            'Shared Floating Menu — All in One', false]);
        const isModule = id => { const [ns, , bundled] = JSON.parse(id); return bundled && ['http://tampermonkey.net/', 'https://github.com/ChrisTorng/TampermonkeyScripts'].includes(ns); };
        const toKey = item => tmWebdiagControl.identity(item);
        function setChoice(id, checked) {
            draft.overrides = draft.overrides.filter(a => a[0] !== id);
            if (checked === draft.all) draft.overrides.push([id, checked]);
        }
        function signature(state) {
            return JSON.stringify([state.all, state.overrides.slice().sort((a,b) => a[0].localeCompare(b[0]))]);
        }
        function renderDebug() {
            while (debugList.firstChild) debugList.removeChild(debugList.firstChild);
            const rows = new Map();
            for (const item of observedRows) {
                const id = toKey(item);
                if (!rows.has(id)) rows.set(id, item);
            }
            // A gated-off bundle cannot register its children. Keep previously
            // observed identities visible so a module can be re-enabled directly.
            for (const id of draft.known) {
                if (rows.has(id)) continue;
                const [namespace, name, bundled] = JSON.parse(id);
                rows.set(id, { namespace, name, bundledIn: bundled ? 'previous' : null,
                    missing: true, control: null });
            }
            for (const [id, item] of rows) {
                const protectedScript = id === tmWebdiagControl.protectedId;
                const supported = protectedScript || item.missing || item.control?.scope === 'top';
                const checked = supported ? tmWebdiagControl.choice(draft,id) : true;
                const row = document.createElement('label');
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = checked;
                checkbox.disabled = protectedScript || !supported || !draft.available;
                checkbox.setAttribute('data-script-id', id);
                const description = protectedScript ? '固定啟用' : !supported ? '舊版／無法控制'
                    : item.missing ? '本頁未觀察' : item.control.enabled ? '目前啟用' : '目前除錯停用';
                const pending = !protectedScript && supported && !item.missing && item.control.enabled !== checked
                    ? ' → 重整後' + (checked ? '啟用' : '停用') : '';
                const text = document.createElement('span');
                text.textContent = ' ' + item.name + (item.bundledIn ? '（整合版模組）' : '')
                    + (item.version ? ' · ' + item.version : '') + ' · ' + description + pending;
                row.appendChild(checkbox); row.appendChild(text);
                checkbox.addEventListener('change', event => {
                    if (event.isTrusted !== true || checkbox.disabled || location.href !== draftUrl) {
                        checkbox.checked = checked; return;
                    }
                    setChoice(id, checkbox.checked);
                    if (id === bundleId) {
                        for (const child of draft.known.filter(isModule)) setChoice(child, checkbox.checked);
                    } else if (isModule(id) && checkbox.checked) setChoice(bundleId, true);
                    renderDebug();
                });
                debugList.appendChild(row);
            }
            const dirty = signature(draft) !== initial;
            debugStatus.textContent = !draft.available ? '無法存取 sessionStorage，未變更任何腳本。'
                : dirty ? '尚未套用，請重整。'
                : draft.all || draft.overrides.length ? '本頁使用暫時除錯設定。' : '本頁未設定暫時停用。';
            enableAll.disabled = disableAll.disabled = !draft.available;
            applyDebug.disabled = !draft.available || !dirty;
            debugToggle.textContent = '腳本除錯設定' + (draft.all || draft.overrides.length ? '（有停用）' : '');
        }
        function refreshDebug(observed) {
            if (!draft || draftUrl !== location.href) {
                draft = tmWebdiagControl.read();
                draftUrl = location.href;
                initial = signature(draft);
            }
            observedRows = observed.scripts;
            draft.known = [...new Set([...draft.known,
                ...observedRows.filter(item => item.control?.scope === 'top').map(toKey)])].slice(0, 200);
            renderDebug();
        }
        function showDebug(open, observed) {
            debugContent.hidden = !open;
            debugContent.style.setProperty('display', open ? 'block' : 'none', 'important');
            debugToggle.setAttribute('aria-expanded', String(open));
            if (open) refreshDebug(observed || collectRunningScripts());
        }
        debugToggle.addEventListener('click', event => {
            if (event.isTrusted !== true) return;
            showDebug(debugContent.hidden);
        });
        enableAll.addEventListener('click', event => {
            if (event.isTrusted !== true || !draft?.available) return;
            draft.all = false; draft.overrides = []; renderDebug();
        });
        disableAll.addEventListener('click', event => {
            if (event.isTrusted !== true || !draft?.available) return;
            draft.all = true; draft.overrides = []; renderDebug();
        });
        applyDebug.addEventListener('click', event => {
            if (event.isTrusted !== true || !draft || applyDebug.disabled) return;
            if (location.href !== draftUrl) {
                draft = null; refreshDebug(collectRunningScripts());
                debugStatus.textContent = '網址已變更，請重新選擇。'; return;
            }
            if (!tmWebdiagControl.save(draft)) {
                debugStatus.textContent = '無法儲存，未重新整理。'; return;
            }
            window.location.reload();
        });
        openScriptControls = () => { openReportPanel(); showDebug(true); };
        inventoryButton.addEventListener('click', event => {
            if (event.isTrusted !== true) return;
            // Keep the backup picker detached from the host page's DOM.
            const picker = document.createElement('input');
            picker.type = 'file';
            picker.accept = '.json,.txt,application/json';
            picker.addEventListener('change', async () => {
                try {
                    const file = picker.files?.[0];
                    if (!file) return;
                    if (file.size > INVENTORY_MAX_BYTES) throw new Error('JSON exceeds 30 MiB');
                    GM_setValue(INVENTORY_KEY, parseScriptInventory(await file.text()));
                    refreshInventory();
                    setStatus('已在本機保存腳本名稱、版本及啟用狀態；下次回報一併送出。');
                } catch (_) { setStatus('無法讀取 TM JSON 匯出檔；原有清單未變更。'); }
            }, { once: true });
            picker.click();
        });
        clearInventory.addEventListener('click', event => {
            if (event.isTrusted !== true) return;
            GM_deleteValue(INVENTORY_KEY);
            refreshInventory();
        });
        const imageLabel = document.createElement('label');
        imageLabel.textContent = '原生截圖（選填）';
        imageLabel.title = '請先確認截圖無敏感資訊';
        const imageFile = document.createElement('input');
        imageFile.type = 'file';
        imageFile.accept = 'image/png,image/jpeg,image/webp';
        imageFile.id = 'tm-webdiag-screenshot-file';
        imageLabel.appendChild(imageFile);
        const submit = document.createElement('button');
        submit.id = 'tm-webdiag-submit';
        submit.type = 'button';
        submit.textContent = '立即送出';
        const quick = document.createElement('button');
        quick.id = 'tm-webdiag-quick';
        quick.type = 'button';
        quick.textContent = '輕量回報';
        quick.title = '不擷取 DOM、CSS、畫面或內嵌頁面，僅傳送錯誤、耗時與已知版本';
        const defer = document.createElement('button');
        defer.type = 'button';
        defer.id = 'tm-webdiag-defer';
        defer.textContent = '暫時放棄';
        defer.title = '送出完整診斷，標記問題尚未解決、暫不處理';
        const success = document.createElement('button');
        success.id = 'tm-webdiag-success';
        success.type = 'button';
        success.textContent = '回報成功';
        success.title = '確認已實測成功；不擷取或上傳畫面';
        const exportButton = document.createElement('button');
        exportButton.id = 'tm-webdiag-export';
        exportButton.type = 'button';
        exportButton.textContent = '下載報告';
        const exportLink = document.createElement('a');
        exportLink.id = 'tm-webdiag-export-link';
        exportLink.hidden = true;
        exportLink.textContent = '儲存 TXT 檔案';
        exportLink.setAttribute('translate', 'no');
        let exportUrl = '';
        function clearExport() {
            if (exportUrl) URL.revokeObjectURL(exportUrl);
            exportUrl = '';
            exportLink.hidden = true;
            exportLink.removeAttribute('href');
            exportLink.removeAttribute('download');
        }
        function offerExport(report) {
            clearExport();
            const file = makeLocalReportFile(report);
            exportUrl = file.url;
            exportLink.setAttribute('href', file.url);
            exportLink.setAttribute('download', file.name);
            exportLink.hidden = false;
        }
        window.addEventListener('pagehide', event => { if (!event.persisted) clearExport(); });
        for (const element of [pair, check, info]) pairing.appendChild(element);
        for (const element of [next, monitor, label, screenshotLabel, imageLabel, debugSection, quick, inventoryButton, clearInventory, inventoryStatus, exportButton, exportLink]) body.appendChild(element);
        const footer = document.createElement('div');
        footer.id = 'tm-webdiag-footer';
        const actions = document.createElement('div');
        actions.id = 'tm-webdiag-actions';
        // The lower-left submit occupies the closed report button's hit area.
        actions.appendChild(submit);
        actions.appendChild(defer);
        actions.appendChild(success);
        footer.appendChild(actions);
        footer.appendChild(status);
        panel.appendChild(footer);
        host.appendChild(panel);
        const result = document.createElement('p');
        result.id = 'tm-webdiag-result';
        host.appendChild(result);
        // Touch and mouse report actions must not blur the active page editor.
        host.addEventListener('pointerdown', preserveEditorFocus, { capture: true, passive: false });
        host.addEventListener('mousedown', preserveEditorFocus, { capture: true, passive: false });
        host.addEventListener('click', event => {
            if (event.isTrusted && event.target?.closest?.('button, input[type="checkbox"], label')) {
                measureReportInteraction('control-click');
            }
        }, true);
        // Label activation can independently focus its checkbox.
        label.addEventListener('click', event => {
            if (event.target !== include && isActiveTextEditor()) {
                event.preventDefault();
                include.checked = !include.checked;
                include.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });
        let pairingAuthorized = null, ackTimer = null;
        const recentlySent=()=>latestResult.startsWith('已送出') && Date.now()-latestResultAt<REPORT_ACK_MS;
        const showPairing = visible => {
            pairing.hidden = !visible;
            pairing.style.setProperty('display', visible ? 'block' : 'none', 'important');
        };
        onResult = message => {
            // The full report ID is always available in the panel status.
            // A second full-width result below the panel created a duplicate
            // mobile banner and could overflow the viewport.
            status.textContent = message;
            result.dataset.visible = 'false';
            clearTimeout(ackTimer);
            if (message.startsWith('已送出')) {
                setPanelOpen(false);
                const remaining=REPORT_ACK_MS-(Date.now()-latestResultAt);
                if(remaining>0)ackTimer=setTimeout(()=>{
                    ackTimer=null;
                    if(panel.hidden)toggle.textContent='回報';
                },remaining);
            } else setPanelOpen(true);
        };
        
        async function refreshPairing() {
            pairingState.textContent = '配對狀態：正在檢查…';
            showPairing(false);
            try {
                const r = await post('/api/status', { deviceId, secret });
                pairingAuthorized = r.authorized === true;
                pairingState.textContent = pairingAuthorized ? '配對狀態：已配對' : '配對狀態：尚未配對';
                showPairing(!pairingAuthorized);
                if (!pairingAuthorized && !latestResult) status.textContent = '請先完成配對。';
                return pairingAuthorized;
            } catch (e) {
                pairingState.textContent = '配對狀態：檢查失敗';
                showPairing(true);
                status.textContent = '檢查失敗：' + e.message;
                return false;
            }
        }
        const setStatus = text => { status.textContent = text; };
        let reportDialog = null;
        const leaveReportDialog = () => {
            if (!reportDialog) return;
            const dialog = reportDialog;
            reportDialog = null;
            document.documentElement.appendChild(host);
            if (dialog.open) dialog.close();
            dialog.remove();
        };
        const enterReportDialog = () => {
            if (reportDialog) return;
            // A native modal makes every outside element inert, regardless of
            // z-index. Only an explicit report action may open a new top layer.
            let modal;
            try { modal = document.querySelector('dialog:modal'); } catch (_) { return; }
            if (!modal) return;
            releaseRaisedToggle(host);
            const dialog = document.createElement('dialog');
            if (typeof dialog.showModal !== 'function') return;
            dialog.setAttribute('aria-label', '網頁回報');
            dialog.setAttribute('translate', 'no');
            dialog.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;background:transparent!important;border:0!important;pointer-events:none!important;overflow:visible!important;';
            dialog.id = 'tm-webdiag-modal';
            document.documentElement.appendChild(dialog);
            dialog.appendChild(host);
            try { dialog.showModal(); } catch (_) {
                document.documentElement.appendChild(host); dialog.remove(); return;
            }
            reportDialog = dialog;
            dialog.addEventListener('close', () => {
                if (reportDialog === dialog) setPanelOpen(false);
            });
        };
        const setPanelOpen = open => {
            if (open) enterReportDialog();
            else leaveReportDialog();
            panel.hidden = !open;
            // Inline !important wins over a host website's global display rules
            // and makes the hidden state reliable in mobile Edge.
            panel.style.setProperty('display', open ? 'flex' : 'none', 'important');
            panel.setAttribute('aria-hidden', String(!open));
            toggle.setAttribute('aria-expanded', String(open));
            host.dataset.open = String(open);
            result.dataset.visible = 'false';
            if (open) { const observed = collectRunningScripts(); refreshInventory();
                inventoryStatus.textContent = '本頁 ' + observed.scripts.length + ' 支；' + inventoryStatus.textContent;
                if (!debugContent.hidden) refreshDebug(observed);
                else {
                    const state = tmWebdiagControl.read();
                    debugToggle.textContent = '腳本除錯設定' + (state.all || state.overrides.length ? '（有停用）' : '');
                }
                toggle.textContent = '回報'; fitDiagnosticViewport(); }
            else toggle.textContent = recentlySent() ? '已送出' : '回報';
        };
        openReportPanel = () => { setPanelOpen(true); void refreshPairing(); };
        toggle.setAttribute('aria-controls', 'tm-webdiag-panel');
        setPanelOpen(false);
        if (latestResult) onResult(latestResult);
        toggle.addEventListener('click', event => {
            if (suppressClick) { suppressClick = false; return; }
            if (event.isTrusted === false || submit.disabled) return;
            if (panel.hidden) { setPanelOpen(true); void refreshPairing(); }
            else if (!submit.disabled) void sendReport();
        });
        pair.addEventListener('click', async () => {
            setStatus('正在建立配對碼…');
            try {
                const r = await post('/api/pair', { deviceId, secret });
                info.textContent = '配對碼：' + r.pairingCode + '（60 分鐘內有效），交給 ChatGPT 完成核准。';
                setStatus('等待配對核准');
            } catch (e) { setStatus('配對失敗：' + e.message); }
        });
        check.addEventListener('click', () => { void refreshPairing(); });
        monitor.addEventListener('click', () => {
            startRecording();
            monitor.textContent = '已開始記錄';
            setStatus('開始記錄新產生的 Console 訊息與例外；不包含開始前的紀錄');
        });
        next.addEventListener('click', async event => {
            // Reject synthetic clicks from arbitrary websites.
            if (event.isTrusted === false || next.disabled || submit.disabled) return;
            submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = true;
            const authorized = pairingAuthorized === true || await refreshPairing();
            if (!authorized) {
                setStatus('尚未配對，請先完成配對。');
                submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = false;
                return;
            }
            GM_setValue(AUTO_KEY, { mode: 'once', armedAt: Date.now(), includeText: include.checked, includeScreenshot: screenshot.checked });
            setStatus('正在重新整理，頁面穩定後將自動送出一次。');
            window.location.reload();
        });
        async function captureCurrentReport() {
            const report = buildReport(include.checked, screenshot.checked && !imageFile.files?.[0]);
            setStatus('正在處理畫面與內嵌頁面…');
            let screenshotTask;
            try { screenshotTask = captureScreenshot(report, include.checked && (screenshot.checked || !!imageFile.files?.[0]), imageFile.files?.[0]); }
            catch (_) { report.screenshot = { status: 'capture-error' }; }
            try {
                const frameTask = collectFrameReports(include.checked);
                if (frameTask) attachFrameReports(report, await frameTask);
            } catch (_) { report.embeddedFrames = { status: 'capture-error', frames: [] }; }
            if (screenshotTask) {
                try { report.screenshot = await screenshotTask; }
                catch (_) { report.screenshot = { status: 'capture-error' }; }
            }
            return report;
        }
        exportButton.addEventListener('click', async event => {
            if (event.isTrusted === false || submit.disabled || exportButton.disabled) return;
            submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = true;
            setStatus('正在擷取本機報告…');
            exportButton.textContent = '擷取中…';
            try {
                clearExport();
                const report = await captureCurrentReport();
                offerExport(report);
                setStatus('報告已準備好，請點「儲存 TXT 檔案」，不會上傳至 Cloudflare。');
            } catch (e) { setStatus('下載準備失敗：' + e.message); }
            finally {
                submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = false;
                exportButton.textContent = '下載報告';
            }
        });
        success.addEventListener('click', async event => {
            if (event.isTrusted !== true || success.disabled || submit.disabled) return;
            submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = true;
            success.textContent = '送出中…';
            setStatus('正在送出成功回報，不擷取畫面…');
            try {
                const { page, publicThreadId, key } = successPage();
                if (!page) throw new Error('無法辨識目前網頁');
                const relatedReportId = key ? recentReceipts().find(entry => entry.key === key)?.id : null;
                const response = await post('/api/success', { deviceId, secret, page, publicThreadId,
                    relatedReportId, scriptVersion: VERSION });
                if (response.ok !== true || response.outcome !== 'verified' || !isReportId(response.reportId)) {
                    throw new Error('伺服器未確認成功回報');
                }
                showResult('已送出成功回報 ' + response.reportId);
            } catch (e) {
                showResult('未收到成功回報確認：' + e.message + '。請確認配對後再試。');
                void refreshPairing();
            } finally {
                submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = false;
                success.textContent = '回報成功';
            }
        });
        async function sendReport(event, deferred = false, lightweight = false) {
            if (event?.isTrusted === false || submit.disabled || (deferred && event?.isTrusted !== true)) return;
            const action = lightweight ? quick : deferred ? defer : submit;
            submit.disabled = quick.disabled = true;
            setStatus(lightweight ? '正在準備輕量回報…' : '1/3 正在擷取 DOM、CSS 與位置…');
            action.textContent = '擷取中…';
            next.disabled = exportButton.disabled = defer.disabled = success.disabled = true;
            let report;
            try {
                const issuePage = successPage();
                report = lightweight ? buildLightReport() : await captureCurrentReport();
                if (deferred) {
                    report.outcome = 'deferred';
                    report.publicThreadId = issuePage.publicThreadId;
                    report.relatedReportId = issuePage.key
                        ? recentReceipts().find(entry => entry.key === issuePage.key)?.id : null;
                }
                fitReportBudget(report);
                setStatus('3/3 正在上傳至 Cloudflare…');
                action.textContent = '上傳中…';
                const response = await post('/api/report', { deviceId, secret, report }, percent => {
                    setStatus('3/3 正在上傳至 Cloudflare… ' + percent + '%');
                });
                if (deferred && (response.ok !== true || response.outcome !== 'deferred' || !isReportId(response.reportId))) {
                    throw new Error('伺服器未確認暫時放棄的狀態');
                }
                rememberIssueReceipt(issuePage.key, response.reportId);
                imageFile.value = '';
                showResult((lightweight ? '已送出輕量回報 ' : deferred ? '已送出暫時放棄回報 ' : '已送出報告 ') + response.reportId + '（' + (response.retentionDays || 1) + ' 天後自動刪除）'
                    + (report.screenshot?.status === 'captured' ? '；附畫面' : '；畫面：' + report.screenshot?.status));
            } catch (e) {
                let fallback = '';
                if (report) {
                    try { offerExport(report); fallback = ' 或點「儲存 TXT 檔案」。'; }
                    catch (_) { /* Preserve the original upload error. */ }
                }
                showResult('送出失敗：' + e.message + '。未收到伺服器成功確認，可再手動送出。' + fallback);
            } finally {
                submit.disabled = next.disabled = exportButton.disabled = defer.disabled = success.disabled = false;
                quick.disabled = false;
                action.textContent = lightweight ? '輕量回報' : deferred ? '暫時放棄' : '立即送出';
            }
        }
        submit.addEventListener('click', event => { void sendReport(event); });
        quick.addEventListener('click', event => { void sendReport(event, false, true); });
        defer.addEventListener('click', event => { void sendReport(event, true); });
        close.addEventListener('click', () => { setPanelOpen(false); });
        fitDiagnosticViewport();
    }

    function startAutomaticReport() {
        if (!autoReportArmed) return;
        startRecording();
        let completed = false;
        let loaded = document.readyState === 'complete';
        let lastChange = Date.now();
        const startedWaiting = Date.now();
        const observer = new MutationObserver(records => {
            if (records.some(record => !record.target?.closest?.('#tm-webdiag-host'))) {
                lastChange = Date.now();
            }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
        const tick = async () => {
            if (completed) return;
            const elapsed = Date.now() - startedWaiting;
            const timeout = elapsed >= AUTO_MAX_WAIT_MS;
            if (document.readyState === 'complete') loaded = true;
            if (!timeout && (elapsed < AUTO_MIN_WAIT_MS
                || !loaded || Date.now() - lastChange < AUTO_QUIET_MS)) return;
            completed = true;
            observer.disconnect();
            clearInterval(interval);
            recordSnapshot(timeout ? 'auto-timeout' : 'auto-page-stable');
            try {
                const issuePage = successPage();
                const report = buildReport(arm?.includeText === true, arm?.includeScreenshot !== false);
                let screenshotTask;
                try { screenshotTask = captureScreenshot(report, arm?.includeText === true && arm?.includeScreenshot !== false); }
                catch (_) { report.screenshot = { status: 'capture-error' }; }
                try {
                    const frameTask = collectFrameReports(arm?.includeText === true);
                    if (frameTask) attachFrameReports(report, await frameTask);
                } catch (_) { report.embeddedFrames = { status: 'capture-error', frames: [] }; }
                if (screenshotTask) {
                    try { report.screenshot = await screenshotTask; }
                    catch (_) { report.screenshot = { status: 'capture-error' }; }
                }
                report.autoSubmission = { triggeredBy: 'explicit-reload-click',
                    reason: timeout ? 'timeout' : 'page-stable', waitedMs: elapsed,
                    readyState: document.readyState, quietMs: Date.now() - lastChange };
                fitReportBudget(report);
                const response = await post('/api/report', { deviceId, secret, report });
                rememberIssueReceipt(issuePage.key, response.reportId);
                showResult('已送出重新整理後的報告 ' + response.reportId
                    + (timeout ? '（頁面尚未確認穩定）' : '') + '（' + (response.retentionDays || 1) + ' 天後自動刪除）'
                    + (report.screenshot?.status === 'captured' ? '；附畫面' : '；畫面：' + report.screenshot?.status));
            } catch (e) {
                showResult('自動回報失敗：' + e.message + '；未自動重試，可手動送出。');
            }
        };
        const interval = setInterval(() => { void tick(); }, 500);
        window.addEventListener('load', () => { loaded = true; }, { once: true });
        setTimeout(() => { void tick(); }, AUTO_MAX_WAIT_MS);
    }

    document.addEventListener('touchstart', event => {
        if (!diagnosticPinched && event.touches?.length >= 2) {
            diagnosticNormalScale = window.visualViewport?.scale || 1;
            diagnosticPinchArmed = true;
        }
    }, { capture: true, passive: true });
    const endDiagnosticPinch = event => {
        if (!diagnosticPinched && (!event.touches || event.touches.length < 2)) diagnosticPinchArmed = false;
    };
    document.addEventListener('touchend', endDiagnosticPinch, { capture: true, passive: true });
    document.addEventListener('touchcancel', endDiagnosticPinch, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', fitDiagnosticViewport);
    window.visualViewport?.addEventListener('scroll', fitDiagnosticViewport);
    window.addEventListener('scroll', fitDiagnosticViewport, { passive: true });
    window.addEventListener('resize', fitDiagnosticViewport);
    window.addEventListener('orientationchange', fitDiagnosticViewport);
    window.addEventListener('touchstart', fitDiagnosticViewport, { passive: true });
    window.addEventListener('focusin', fitDiagnosticViewport, { passive: true });
    window.addEventListener('focusout', fitDiagnosticViewport, { passive: true });
    recordSnapshot('document-start');
    if (GM_getValue(START_KEY, false)) {
        GM_setValue(START_KEY, false);
        startRecording();
    }
    startAutomaticReport();
    installUI();
    // Recovery does not submit or collect content.
    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('網頁回報：腳本除錯設定', () => {
            installUI(); openScriptControls();
        });
        GM_registerMenuCommand('網頁回報：重設腳本除錯並重整', () => {
            if (tmWebdiagControl.save(tmWebdiagControl.fresh())) window.location.reload();
            else { installUI(); openScriptControls(); showResult('無法清除本頁的除錯設定。'); }
        });
        GM_registerMenuCommand('網頁回報：直接開啟回報面板', () => {
            measureReportInteraction('menu-recovery-before');
            installUI();
            openReportPanel();
            measureReportInteraction('menu-recovery-after');
        });
    }
    document.addEventListener('DOMContentLoaded', () => {
        recordSnapshot('dom-ready');
        installUI();
    }, { once: true });
    window.addEventListener('load', () => {
        recordSnapshot('load');
        installUI();
    }, { once: true });
    setTimeout(() => { recordSnapshot('after-2s'); installUI(); }, 2000);
    setTimeout(() => { recordSnapshot('after-8s'); installUI(); rememberRunningVersions(collectRunningScripts()); }, 8000);
    // SPA hydration or translator rewrites can remove injected DOM.
    // Reattach a single existing control; never scan/rewrite site article nodes.
    setInterval(() => { installUI(); recoverCoveredToggle(); }, 4000);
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
