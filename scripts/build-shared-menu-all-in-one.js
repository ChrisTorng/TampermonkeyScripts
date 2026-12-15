'use strict';

// Generate one bundle from six canonical sources. OCR discovery is paced;
// recognition workers remain explicitly requested only.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const registry = require('./userscript-registry');

const root = path.join(__dirname, '..');
const names = [
    'AllGoInternetArchive',
    'InternetArchive',
    'ForceMobileView',
    'ForceDarkMode',
    'TranslatePreformattedText',
    'ImageTextOCR'
];
const bundlePath = path.join(root, 'src', 'SharedMenuAllInOne.user.js');
const metaPath = path.join(root, 'src', 'SharedMenuAllInOne.meta.js');
const raw = 'https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/';
const versionPattern = /^\/\/ @version\s+([^\r\n]+)$/m;

function metadata(source) {
    const end = source.indexOf('// ==/UserScript==');
    assert(end >= 0, 'Missing userscript metadata');
    const header = source.slice(0, end);
    function values(kind) {
        return Array.from(header.matchAll(new RegExp('^// @' + kind + '\\s+(.+)$', 'gm')),
            match => match[1].trim());
    }
    return { matches: values('match'), excludes: values('exclude') };
}

function header(version) {
    return [
        '// ==UserScript==',
        '// @name         Shared Floating Menu — All in One',
        '// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts/all-in-one',
        '// @version      ' + version,
        '// @description  Bundle six shared floating-menu scripts with on-demand image OCR and immediate main-version notices.',
        '// @author       ChrisTorng',
        '// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/',
        '// @downloadURL  ' + raw + 'SharedMenuAllInOne.user.js',
        '// @updateURL    ' + raw + 'SharedMenuAllInOne.meta.js',
        '// @match        *://*/*',
        '// @exclude      *://challenges.cloudflare.com/*',
        '// @exclude      *://*.challenges.cloudflare.com/*',
        '// @run-at       document-start',
        '// @sandbox      raw',
        '// @grant        GM_info',
        '// @grant        GM_openInTab',
        '// @grant        GM_getValue',
        '// @grant        GM_setValue',
        '// @grant        GM_listValues',
        '// @grant        GM_deleteValue',
        '// @grant        GM_addValueChangeListener',
        '// @grant        GM_removeValueChangeListener',
        '// @grant        GM_getTab',
        '// @grant        GM_saveTab',
        '// @grant        GM_getTabs',
        '// @grant        window.focus',
        '// @grant        GM_xmlhttpRequest',
        '// @connect      raw.githubusercontent.com',
        '// @connect      self',
        '// @connect      storage.googleapis.com',
        '// @connect      substackcdn.com',
        '// @connect      substack-post-media.s3.amazonaws.com',
        '// @connect      pbs.twimg.com',
        '// @connect      cdn.jsdelivr.net',
        '// @require      https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js',
        '// ==/UserScript==',
        ''
    ].join('\n');
}

function renderMeta(version) {
    return header(version).replace(/^\/\/ @(?:match|exclude|run-at|sandbox|grant|connect|require)\s+[^\n]*\n/gm, '');
}

// Leave browser security checks entirely to the site and the browser.
function startWhenSafe(runBundle) {
    const host = location.hostname.toLowerCase();
    if (host === 'challenges.cloudflare.com' || host.endsWith('.challenges.cloudflare.com')) return;

    function challengeTitle() {
        return /^(?:just a moment|請稍候|請稍等|请稍候|请稍等)[.。…\s]*$/i.test(document.title.trim());
    }
    function fullPageChallenge() {
        // A normal site may embed Turnstile; a widget alone is not a full-page challenge.
        return (document.querySelector('.main-wrapper .main-content') &&
            document.querySelector('.footer .ray-id')) ||
            (challengeTitle() && document.querySelector(
                'script[src*="/cdn-cgi/challenge-platform/"], #challenge-form, #challenge-running, #challenge-stage, .ray-id'));
    }
    let observer;
    let finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        observer?.disconnect();
        document.removeEventListener('DOMContentLoaded', finish);
        if (!fullPageChallenge()) runBundle();
    }
    function check() {
        if (fullPageChallenge()) {
            finish();
        } else if (document.readyState !== 'loading' ||
            (document.title.trim() && !challengeTitle())) {
            finish();
        }
    }
    // Usually the title is already available. Otherwise wait only for enough
    // markup to classify the page, not for images or other external assets.
    check();
    if (finished) return;
    document.addEventListener('DOMContentLoaded', finish, { once: true });
    observer = new MutationObserver(check);
    observer.observe(document, { childList: true, subtree: true, characterData: true });
}

function renderBundle(version, files, updateRuntime) {
    const out = [
        header(version),
        registry.render(header(version)),
        '',
        '(function () {',
        "    'use strict';",
        '    function runBundle() {',
        '    // A small DOM marker independently confirms the running test build.',
        '    if (window.top === window.self && document.documentElement) {',
        '        const id = "tm-shared-menu-build-" + ' + JSON.stringify(version) + ';',
        '        if (!document.getElementById(id)) {',
        '            const marker = document.createElement("meta"); marker.id = id;',
        '            (document.head || document.documentElement).appendChild(marker);',
        '        }',
        '    }',
        '    // Runtime dispatch preserves the exact original userscript scope.',
        '    function matchesPattern(pattern, url) {',
        "        const parts = pattern.split('*');",
        '        if (parts.length === 1) return pattern === url;',
        '        if (!url.startsWith(parts[0])) return false;',
        '        let offset = parts[0].length;',
        '        for (let i = 1; i < parts.length - 1; i++) {',
        '            const index = url.indexOf(parts[i], offset);',
        '            if (index < 0) return false;',
        '            offset = index + parts[i].length;',
        '        }',
        '        return url.slice(offset).endsWith(parts[parts.length - 1]);',
        '    }',
        '    function applies(matches, excludes) {',
        '        const url = location.href;',
        '        return matches.some(pattern => matchesPattern(pattern, url))',
        '            && !excludes.some(pattern => matchesPattern(pattern, url));',
        '    }',
        '    const __tmOriginalGMInfo = typeof GM_info === "undefined" ? null : GM_info;'
    ];
    for (const name of names) {
        const original = files[name];
        assert(original, 'Missing ' + name);
        const source = registry.inject(original, version);
        assert(source, 'Missing ' + name);
        const marker = '// ==/UserScript==';
        const index = source.indexOf(marker);
        assert(index >= 0, 'Missing metadata end in ' + name);
        const meta = metadata(source);
        out.push('    // BEGIN BUNDLED ' + name);
        out.push('    if (' + (name === 'ImageTextOCR' ? 'window.top === window.self && ' : '') + 'applies(' + JSON.stringify(meta.matches) + ', ' + JSON.stringify(meta.excludes) + ')) {');
        out.push('        try {');
        // When the original script reads GM_info.script.matches, it must see
        // its own metadata, not the bundle's catch-all @match pattern.
        out.push('        const GM_info = __tmOriginalGMInfo ? Object.assign({}, __tmOriginalGMInfo, { script: Object.assign({}, __tmOriginalGMInfo.script, { matches: ' + JSON.stringify(meta.matches) + ', excludes: ' + JSON.stringify(meta.excludes) + ' }) }) : undefined;');
        out.push(source.slice(index + marker.length));
        out.push('        } catch (error) { console.error("SharedMenuAllInOne: ' + name + ' failed", error); }');
        out.push('    }');
        out.push('    // END BUNDLED ' + name);
    }
    // Remove the obsolete OCR model only at the first load of this bundle version.
    out.push('    try { if (window.top === window.self && typeof GM_listValues === "function" && typeof GM_deleteValue === "function" && GM_getValue("tm-bundle-last-installed-version", "") !== ' + JSON.stringify(version) + ' && GM_listValues().includes("tm-ocr-model-eng-best-int-1.0.0-gzip-v1")) GM_deleteValue("tm-ocr-model-eng-best-int-1.0.0-gzip-v1"); } catch (_) {}');
    out.push(updateRuntime
        .replaceAll('__ALL_IN_ONE_VERSION__', JSON.stringify(version))
        .replaceAll('__ALL_IN_ONE_INSTALL_URL__', JSON.stringify(raw + 'SharedMenuAllInOne.user.js'))
        .replaceAll('__ALL_IN_ONE_META_URL__', JSON.stringify(raw + 'SharedMenuAllInOne.meta.js')));
    out.push('    }', '    (' + startWhenSafe.toString() + ')(runBundle);', '})();', registry.close(), '');
    return out.join('\n');
}

function versionFromExisting() {
    if (!fs.existsSync(bundlePath)) return '2026-11-23_1.0.0';
    const match = fs.readFileSync(bundlePath, 'utf8').match(versionPattern);
    assert(match, 'Existing all-in-one script must have @version');
    return match[1];
}

function bumpedVersion(previous) {
    const now = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
    const parts = previous.match(/^(\d{4}-\d{2}-\d{2})_(\d+)\.(\d+)\.(\d+)$/);
    assert(parts, 'Invalid current @version');
    const date = now > parts[1] ? now : parts[1];
    return date + '_' + parts[2] + '.' + parts[3] + '.' + (Number(parts[4]) + 1);
}

function main() {
    const args = new Set(process.argv.slice(2));
    const previous = versionFromExisting();
    const version = args.has('--bump') ? bumpedVersion(previous) : previous;
    const files = Object.fromEntries(names.map(name => [
        name, fs.readFileSync(path.join(root, 'src', name + '.user.js'), 'utf8')
    ]));
    const updateRuntime = fs.readFileSync(
        path.join(root, 'scripts', 'shared-menu-all-in-one-updates.js'), 'utf8');
    const bundle = renderBundle(version, files, updateRuntime);
    const meta = renderMeta(version);
    if (args.has('--check')) {
        assert.equal(fs.readFileSync(bundlePath, 'utf8'), bundle,
            'Bundle is stale: run node scripts/build-shared-menu-all-in-one.js --bump');
        assert.equal(fs.readFileSync(metaPath, 'utf8'), meta,
            'Metadata is stale: run node scripts/build-shared-menu-all-in-one.js --bump');
    } else {
        fs.writeFileSync(bundlePath, bundle);
        fs.writeFileSync(metaPath, meta);
        process.stdout.write('Generated SharedMenuAllInOne ' + version + '\n');
    }
}

if (require.main === module) main();
module.exports = { metadata, renderBundle, renderMeta, bumpedVersion, names, startWhenSafe };
