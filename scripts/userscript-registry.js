'use strict';

// Inline a tiny, dependency-free registration into every installable userscript.
// No DOM mutations, polling, network access or new GM grants.
const BEGIN = '// BEGIN TM SCRIPT VERSION REGISTRY';
const END = '// END TM SCRIPT VERSION REGISTRY';
function meta(source, key) {
    const header = source.split('// ==/UserScript==')[0];
    const match = header.match(new RegExp('^//\\s*@' + key + '\\s+([^\\r\\n]+)', 'm'));
    if (!match) throw new Error('Missing metadata: ' + key);
    return match[1].trim();
}
// This function is embedded verbatim in every participating userscript.
// All settings are page-local, untrusted diagnostic hints, never authorization.
function register(record) {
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
}
const GATE_END = '// END TM SCRIPT EXECUTION GATE';
function close() { return '})();\n' + GATE_END; }
function render(source, bundledIn = null) {
    const record = { name: meta(source, 'name'), version: meta(source, 'version'),
        namespace: meta(source, 'namespace'), bundledIn };
    return BEGIN + '\n;(function () {\nconst tmWebdiagControl = (' + register.toString() + ')('
        + JSON.stringify(record) + ');\nif (!tmWebdiagControl.enabled) return;\n' + END;
}
function strip(source) {
    const start = source.indexOf(BEGIN);
    if (start < 0) return source;
    const end = source.indexOf(END, start);
    if (end < 0) throw new Error('Unterminated registry block');
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const footer = newline + close().replace(/\n/g, newline) + newline;
    if (source.endsWith(footer)) source = source.slice(0, -footer.length);
    else if (source.includes(GATE_END)) throw new Error('Malformed execution gate footer');
    return source.slice(0, start).replace(/\r?\n\r?\n$/, '') + source.slice(end + END.length);
}
function inject(source, bundledIn = null) {
    source = strip(source);
    const marker = '// ==/UserScript==';
    const pos = source.indexOf(marker) + marker.length;
    if (pos < marker.length) throw new Error('Missing metadata end');
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const block = render(source, bundledIn).replace(/\n/g, newline);
    return source.slice(0, pos) + newline + newline + block + source.slice(pos)
        + newline + close().replace(/\n/g, newline) + newline;
}
function bump(source, date) {
    return source.replace(/^(\/\/\s*@version\s+)(\d{4}-\d{2}-\d{2})_(\d+)\.(\d+)\.(\d+)(?=\r?$)/m,
        (_, prefix, oldDate, major, minor, patch) =>
            prefix + (date > oldDate ? date : oldDate) + '_' + major + '.' + minor + '.' + (Number(patch) + 1));
}
module.exports = { meta, render, inject, strip, bump, close };
