'use strict';

// Inline a tiny, dependency-free registration into every installable userscript.
// No DOM mutations, polling, shared storage, network access or new GM grants.
const BEGIN = '// BEGIN TM SCRIPT VERSION REGISTRY';
const END = '// END TM SCRIPT VERSION REGISTRY';
function meta(source, key) {
    const header = source.split('// ==/UserScript==')[0];
    const match = header.match(new RegExp('^//\\s*@' + key + '\\s+([^\\r\\n]+)', 'm'));
    if (!match) throw new Error('Missing metadata: ' + key);
    return match[1].trim();
}
function register(record) {
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
}
function render(source, bundledIn = null) {
    const record = { name: meta(source, 'name'), version: meta(source, 'version'),
        namespace: meta(source, 'namespace'), bundledIn };
    return BEGIN + '\n;(' + register.toString() + ')(' + JSON.stringify(record) + ');\n' + END;
}
function strip(source) {
    const start = source.indexOf(BEGIN);
    if (start < 0) return source;
    const end = source.indexOf(END, start);
    if (end < 0) throw new Error('Unterminated registry block');
    return source.slice(0, start).replace(/\r?\n\r?\n$/, '') + source.slice(end + END.length);
}
function inject(source, bundledIn = null) {
    source = strip(source);
    const marker = '// ==/UserScript==';
    const pos = source.indexOf(marker) + marker.length;
    if (pos < marker.length) throw new Error('Missing metadata end');
    // Put the block immediately after metadata; it is independent of the script body.
    const newline = source.includes('\r\n') ? '\r\n' : '\n';
    const block = render(source, bundledIn).replace(/\n/g, newline);
    return source.slice(0, pos) + newline + newline + block + source.slice(pos);
}
function bump(source, date) {
    return source.replace(/^(\/\/\s*@version\s+)(\d{4}-\d{2}-\d{2})_(\d+)\.(\d+)\.(\d+)(?=\r?$)/m,
        (_, prefix, oldDate, major, minor, patch) =>
            prefix + (date > oldDate ? date : oldDate) + '_' + major + '.' + minor + '.' + (Number(patch) + 1));
}
module.exports = { meta, render, inject, strip, bump };
