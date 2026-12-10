// ==UserScript==
// @name         Image Text OCR
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-10_1.0.2
// @description  Recognize image text locally on demand and expose it below the original image for browser translation.
// @author       Chris Torng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/ImageTextOCR.user.js
// @updateURL    https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/ImageTextOCR.user.js
// @match        http://*/*
// @match        https://*/*
// @exclude      *://*.christorng.idv.tw/*
// @noframes
// @run-at       document-body
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      *
// @require      https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js
// ==/UserScript==

(function () {
    'use strict';

    const MAX_EDGE = 3200;
    const MAX_PIXELS = 8000000;
    const MAX_BYTES = 20 * 1024 * 1024;
    const IDLE_MS = 15000;

    // Group nearby horizontal labels into rows, without pinning translated text
    // into narrow absolute-positioned boxes. A paragraph stays together.
    function layoutRows(data, width, height) {
        const items = [];
        for (const block of data.blocks || []) {
            for (const para of block.paragraphs || []) {
                const text = (para.lines || []).map(line => (line.text || '').trim())
                    .filter(Boolean).join('\n') || (para.text || '').trim();
                const b = para.bbox;
                if (!text || !b || ![b.x0, b.y0, b.x1, b.y1].every(Number.isFinite)
                    || b.x1 <= b.x0 || b.y1 <= b.y0) continue;
                items.push({ text, x: Math.max(0, b.x0), y: Math.max(0, b.y0),
                    w: b.x1 - b.x0, h: b.y1 - b.y0 });
            }
        }
        if (!items.length) return (data.text || '').trim().split(/\n\s*\n/)
            .filter(Boolean).map(text => [{ text, x: 0, w: width, h: 0, y: 0 }]);
        const rows = [];
        for (const item of items.sort((a, b) => a.y - b.y || a.x - b.x)) {
            const row = rows[rows.length - 1];
            const peer = row && row[0];
            if (peer && Math.abs(item.y - peer.y) <= Math.max(5, Math.min(peer.h, item.h) * 0.5)
                && row.every(other => item.x >= other.x + other.w || other.x >= item.x + item.w)) {
                row.push(item);
            } else rows.push([item]);
        }
        return rows.map(row => row.sort((a, b) => a.x - b.x).map(item => ({
            ...item, x: Math.min(item.x, width), w: Math.min(item.w, width),
            y: Math.min(item.y, height)
        })));
    }

    function scaledSize(width, height) {
        const scale = Math.min(1, MAX_EDGE / Math.max(width, height),
            Math.sqrt(MAX_PIXELS / (width * height)));
        return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    }

    // Use the visible part of a horizontally clipped image. The button can
    // enter the viewport progressively as its bottom edge scrolls into view.
    function buttonPosition(rect, viewport) {
        const { left, top, right, bottom } = viewport;
        const edge = Math.min(rect.right, right);
        if (rect.bottom <= top || rect.top >= bottom || edge - Math.max(rect.left, left) < 26) return null;
        if (rect.right + 28 <= right && rect.bottom >= top + 26 && rect.bottom <= bottom) {
            return { x: rect.right + 2, y: rect.bottom - 26 };
        }
        if (rect.bottom + 2 >= bottom) return null;
        return { x: Math.max(left, edge - 26), y: rect.bottom + 2 };
    }

    if (typeof document === 'undefined' && typeof module !== 'undefined') {
        module.exports = { layoutRows, scaledSize, buttonPosition };
        return;
    }
    if (!document.body || !window.IntersectionObserver || document.contentType !== 'text/html') return;

    const own = 'data-tm-image-ocr';
    const states = new Map();
    const visible = new Set();
    let worker, idleTimer, queue = Promise.resolve(), pending = 0, frame = 0;
    let batching = false;
    const style = document.createElement('style');
    style.textContent = [
        'button[' + own + ']{all:initial!important;position:fixed!important;z-index:2147483000!important;',
        'box-sizing:border-box!important;display:block!important;padding:2px!important;width:26px!important;height:26px!important;',
        'font:15px/22px system-ui,sans-serif!important;text-align:center!important;cursor:pointer!important;',
        'color:#888!important;background:rgba(140,140,140,.18)!important;border-radius:5px!important;opacity:.85!important;',
        'touch-action:manipulation!important;user-select:none!important;}',
        'button[' + own + ']:hover,button[' + own + ']:focus-visible{opacity:1!important;}',
        'button[' + own + '][hidden],div[' + own + '][hidden]{display:none!important;}',
        'div[' + own + '="panel"]{display:block!important;box-sizing:border-box!important;max-width:100%!important;',
        'margin:5px 0 10px!important;padding:6px 8px!important;border-inline-start:2px solid rgba(128,128,128,.4)!important;',
        'font:inherit!important;line-height:1.45!important;white-space:normal!important;overflow-wrap:anywhere!important;}',
        'div[' + own + '="row"]{display:flex!important;align-items:flex-start!important;gap:6px!important;',
        'flex-wrap:wrap!important;margin:0 0 .4em!important;max-width:100%!important;}',
        'span[' + own + '="text"]{display:block!important;white-space:pre-line!important;min-width:0!important;overflow-wrap:anywhere!important;}'
    ].join('');
    document.head.append(style);

    const sourceOf = image => image.currentSrc || image.src;
    function eligible(image, rect = image.getBoundingClientRect()) {
        return image.isConnected && image.complete && image.naturalWidth >= 160
            && image.naturalHeight >= 80 && rect.width >= 120 && rect.height >= 60
            && !image.closest('header,nav,footer,button,[role="button"],[aria-hidden="true"],[data-tm-image-ocr]');
    }

    function makeButton(text, title, click) {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute(own, 'button');
        button.setAttribute('translate', 'no');
        button.textContent = text;
        button.title = title;
        button.setAttribute('aria-label', title);
        button.hidden = true;
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            click();
        });
        document.body.append(button);
        return button;
    }
    const all = makeButton('圖譯∞', 'Recognize text in all loaded images', () => void toggleAll());
    all.id = 'tm-image-ocr-all';
    all.style.setProperty('width', '52px', 'important');

    function stateFor(image) {
        let state = states.get(image);
        if (!state) {
            state = { image, src: '', open: false, busy: false, panel: null, result: null, button: null };
            states.set(image, state);
        }
        const src = sourceOf(image);
        if (state.src !== src) {
            state.src = src;
            state.result = null;
            state.open = false;
            state.panel?.remove();
            state.panel = null;
        }
        return state;
    }
    function label(state, value) {
        if (state.button) state.button.textContent = value;
    }
    function position(button, x, y) {
        button.style.setProperty('left', Math.round(x) + 'px', 'important');
        button.style.setProperty('top', Math.round(y) + 'px', 'important');
        button.hidden = false;
    }

    function schedule() {
        if (!frame) frame = requestAnimationFrame(update);
    }
    function update() {
        frame = 0;
        const viewport = window.visualViewport;
        const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
        const right = left + (viewport?.width || document.documentElement.clientWidth);
        const bottom = top + (viewport?.height || window.innerHeight);
        let first = null;
        for (const image of visible) {
            const rect = image.getBoundingClientRect();
            const state = stateFor(image);
            const point = eligible(image, rect) && !document.fullscreenElement
                ? buttonPosition(rect, { left, top, right, bottom }) : null;
            if (!point) {
                if (state.button) state.button.hidden = true;
                continue;
            }
            if (!state.button) state.button = makeButton('譯', 'Recognize image text', () => void toggle(state));
            label(state, state.busy ? '…' : '譯');
            const { x, y } = point;
            position(state.button, x, y);
            state.button.setAttribute('aria-expanded', String(state.open));
            if (x - 54 >= left && rect.bottom + 2 < bottom && (!first || y < first.y)) {
                first = { x, y, below: rect.bottom + 2 };
            }
        }
        if (first) {
            const x = first.x - 54;
            const y = first.below;
            position(all, x, y);
        } else all.hidden = true;
    }

    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (entry.isIntersecting) visible.add(entry.target);
            else {
                visible.delete(entry.target);
                const state = states.get(entry.target);
                if (state?.button) state.button.hidden = true;
            }
        }
        schedule();
    });
    function observe(image) {
        if (states.has(image)) return false;
        stateFor(image);
        observer.observe(image);
        return true;
    }
    function remove(image) {
        const state = states.get(image);
        if (!state) return false;
        observer.unobserve(image);
        visible.delete(image);
        state.button?.remove();
        state.panel?.remove();
        states.delete(image);
        return true;
    }
    function imagesIn(node, callback) {
        if (node.nodeType !== 1 || node.hasAttribute(own)) return false;
        if (node.tagName === 'IMG') return Boolean(callback(node));
        let changed = false;
        node.querySelectorAll('img').forEach(image => { if (callback(image)) changed = true; });
        return changed;
    }
    for (const image of document.images) observe(image);
    new MutationObserver(records => {
        let changed = false;
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node.nodeType !== 1 || node.closest('[' + own + ']')) continue;
                if (imagesIn(node, observe)) changed = true;
            }
            for (const node of record.removedNodes) {
                if (node.nodeType !== 1 || node.hasAttribute(own)) continue;
                if (imagesIn(node, image => !image.isConnected && remove(image))) changed = true;
            }
        }
        if (changed) schedule();
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('load', event => {
        if (event.target.tagName === 'IMG') { observe(event.target); schedule(); }
    }, true);
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule, { passive: true });
    document.addEventListener('fullscreenchange', schedule);
    window.visualViewport?.addEventListener('resize', schedule, { passive: true });
    window.visualViewport?.addEventListener('scroll', schedule, { passive: true });

    function anchor(image) {
        // Never insert controls or OCR output inside an image link or picture.
        let node = image.closest('picture') || image;
        node = node.closest('a') || node;
        return node.closest('p,figure') || node;
    }
    function panelFor(state) {
        if (state.panel?.isConnected) return state.panel;
        const panel = document.createElement('div');
        panel.setAttribute(own, 'panel');
        panel.setAttribute('translate', 'yes');
        panel.lang = 'en';
        panel.hidden = true;
        anchor(state.image).after(panel);
        state.panel = panel;
        return panel;
    }
    function render(state) {
        if (!state.image.isConnected || !state.result) return;
        const panel = panelFor(state);
        // Keep the same DOM on repeat expansion so browser-translated text survives.
        if (!panel.childNodes.length) {
            const { rows, width, error } = state.result;
            if (error) panel.textContent = error;
            else for (const items of rows) {
                const row = document.createElement('div');
                row.setAttribute(own, 'row');
                for (const item of items) {
                    const span = document.createElement('span');
                    span.setAttribute(own, 'text');
                    span.textContent = item.text;
                    if (items.length > 1) span.style.flex = '1 1 ' + Math.max(24, Math.min(70, item.w / width * 100)) + '%';
                    else if (item.x / width > .08) span.style.marginInlineStart = Math.min(35, item.x / width * 100) + '%';
                    row.append(span);
                }
                panel.append(row);
            }
            if (!panel.childNodes.length) panel.textContent = 'No readable English text found.';
        }
        panel.hidden = !state.open;
        schedule();
    }

    function draw(image, width, height) {
        const [w, h] = scaledSize(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(image, 0, 0, w, h);
        // Force a security check before returning the canvas to the OCR library.
        ctx.getImageData(0, 0, 1, 1);
        return { canvas, width: w, height: h };
    }

    function requestImage(src) {
        const url = new URL(src, location.href);
        if (!/^https?:$/.test(url.protocol)) throw new Error('Unsupported image URL');
        return new Promise((resolve, reject) => {
            const request = GM_xmlhttpRequest({
            method: 'GET', url: url.href, anonymous: true, responseType: 'blob', timeout: 20000,
            onprogress: event => {
                if (event.loaded > MAX_BYTES) { request.abort(); reject(new Error('Image too large')); }
            },
            onload: response => {
                if (response.status < 200 || response.status >= 300 || !response.response
                    || response.response.size > MAX_BYTES) reject(new Error('Image unavailable or too large'));
                else resolve(response.response);
            },
            onerror: () => reject(new Error('Image download failed')),
            ontimeout: () => reject(new Error('Image download timed out')),
            onabort: () => reject(new Error('Image download cancelled'))
            });
        });
    }

    async function pixels(image, src) {
        try { return draw(image, image.naturalWidth, image.naturalHeight); }
        catch (_) {
            const blob = await requestImage(src);
            let bitmap;
            try {
                bitmap = await createImageBitmap(blob);
                return draw(bitmap, bitmap.width, bitmap.height);
            } finally { bitmap?.close(); }
        }
    }

    function timeout(promise, ms) {
        let timer;
        return Promise.race([promise, new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('OCR timed out')), ms);
        })]).finally(() => clearTimeout(timer));
    }
    async function getWorker() {
        if (worker) return worker;
        if (typeof Tesseract === 'undefined') throw new Error('OCR engine unavailable');
        const init = Tesseract.createWorker('eng', 1, {
            workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
            corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2',
            langPath: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int'
        });
        try {
            worker = await timeout(init, 90000);
            await timeout(worker.setParameters({ tessedit_pageseg_mode: '11' }), 10000);
            return worker;
        } catch (error) {
            init.then(value => value.terminate()).catch(() => {});
            worker = null;
            throw error;
        }
    }
    function release() {
        const old = worker;
        worker = null;
        if (old) Promise.resolve(old.terminate()).catch(() => {});
    }

    function enqueue(state) {
        if (state.busy) return state.job;
        const src = state.src;
        state.busy = true;
        label(state, '…');
        pending++;
        clearTimeout(idleTimer);
        state.job = queue = queue.then(async () => {
            if (!state.open || !state.image.isConnected || sourceOf(state.image) !== src) return;
            try {
                const { canvas, width, height } = await pixels(state.image, src);
                const engine = await getWorker();
                const { data } = await timeout(engine.recognize(canvas, {}, { text: true, blocks: true }), 90000);
                if (sourceOf(state.image) === src) state.result = { rows: layoutRows(data, width, height), width };
            } catch (error) {
                release();
                if (sourceOf(state.image) === src) state.result = { error: 'OCR failed: ' + (error?.message || String(error)) };
            }
            if (sourceOf(state.image) === src) render(state);
        }).catch(console.warn).finally(() => {
            state.busy = false;
            pending--;
            label(state, '譯');
            if (!pending) idleTimer = setTimeout(release, IDLE_MS);
            schedule();
        });
        return state.job;
    }

    function setOpen(state, open) {
        stateFor(state.image);
        state.open = open;
        if (!open) {
            if (state.panel) state.panel.hidden = true;
            schedule();
            return Promise.resolve();
        }
        if (state.result?.error) {
            state.result = null;
            state.panel?.remove();
            state.panel = null;
        }
        if (state.result) { render(state); return Promise.resolve(); }
        return enqueue(state);
    }
    function toggle(state) { return setOpen(state, !state.open); }
    async function toggleAll() {
        if (batching) {
            for (const state of states.values()) if (state.open) setOpen(state, false);
            return;
        }
        const selected = Array.from(document.images).filter(image => eligible(image)).map(stateFor);
        if (!selected.length) return;
        if (selected.every(state => state.open)) {
            selected.forEach(state => setOpen(state, false));
            return;
        }
        batching = true;
        all.textContent = '…';
        try { await Promise.all(selected.map(state => setOpen(state, true))); }
        finally { batching = false; all.textContent = '圖譯∞'; schedule(); }
    }
    GM_registerMenuCommand('圖片 OCR：辨識／收合全頁已載入圖片', () => void toggleAll());
    schedule();
})();
