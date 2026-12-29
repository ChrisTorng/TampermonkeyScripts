const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');

const { createHarness } = require('./dom-harness');

const repoRoot = path.join(__dirname, '..');
const scriptPath = path.join(repoRoot, 'src', 'ForceDarkMode.user.js');
const scriptContents = fs.readFileSync(scriptPath, 'utf8');
const fixturePath = path.join(repoRoot, 'tests', 'Force Dark Mode', 'www.lesswrong.com_rationality.html');
const fixtureHtml = fs.readFileSync(fixturePath, 'utf8');

function executeForceDarkMode(url, userAgent = 'Mozilla/5.0 Windows', beforeExecute) {
    const harness = createHarness({
        url,
        readyState: 'loading',
        gmInfo: {
            script: {
                matches: ['https://www.lesswrong.com/*', '*://*/*']
            }
        }
    });
    harness.context.globalThis = harness.context;
    harness.context.global = harness.context;
    harness.context.navigator = { userAgent };
    if (beforeExecute) beforeExecute(harness);
    vm.runInNewContext(scriptContents, harness.context, { filename: scriptPath });
    return harness;
}

describe('ForceDarkMode on captured LessWrong content', () => {
    test('fixture contains captured LessWrong content', () => {
        assert.match(fixtureHtml, /CONTENT_CLASS:\s*VALID_/);
        assert.match(fixtureHtml, /lesswrong/i);
    });

    test('matched URL auto-enables dark style and creates a toggle button', () => {
        const harness = executeForceDarkMode('https://www.lesswrong.com/rationality');
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const style = harness.document.getElementById('tm-force-dark-mode-style');
        const button = harness.document.querySelector('[data-floating-tool="dark"]');

        assert(style, 'Expected dark mode style element to be inserted.');
        assert.match(style.textContent, /color-scheme: dark !important/);
        assert(button, 'Expected floating toggle button to be created.');
        assert.equal(button.textContent, '☽');
        assert.equal(button.getAttribute('aria-pressed'), 'true');
        assert.equal(button.title, 'Force Dark Mode is ON (click to disable)');
    });

    test('toggle button disables and re-enables the dark style', () => {
        const harness = executeForceDarkMode('https://www.lesswrong.com/rationality');
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const button = harness.document.querySelector('[data-floating-tool="dark"]');
        button.click();
        assert.equal(harness.document.getElementById('tm-force-dark-mode-style'), null);
        assert.equal(button.getAttribute('aria-pressed'), 'false');

        button.click();
        assert(harness.document.getElementById('tm-force-dark-mode-style'));
        assert.equal(button.getAttribute('aria-pressed'), 'true');
    });
});

test('Smithsonian and Echo auto-enable on mobile only, including article URLs', () => {
    const mobile = 'Mozilla/5.0 (Linux; Android 10; K) Mobile Safari/537.36 EdgA/160.0.0.0';
    for (const url of ['https://www.smithsonianmag.com/', 'https://smithsonianmag.com/history/article/', 'https://echo.ls/', 'https://www.echo.ls/article/']) {
        const h = executeForceDarkMode(url, mobile);
        h.dispatchDocumentEvent('DOMContentLoaded');
        assert(h.document.getElementById('tm-force-dark-mode-style'));
        const button = h.document.querySelector('[data-floating-tool="dark"]');
        assert.equal(button.getAttribute('aria-pressed'), 'true');
        button.click();
        assert.equal(h.document.getElementById('tm-force-dark-mode-style'), null);
    }
    for (const [url, ua] of [['https://www.smithsonianmag.com/', 'Windows Edg/161.0'], ['https://echo.ls/', 'Windows Edg/161.0'], ['https://smithsonianmag.com.example.org/', mobile], ['https://echo.ls.example.org/', mobile]]) {
        const h = executeForceDarkMode(url, ua);
        h.dispatchDocumentEvent('DOMContentLoaded');
        assert.equal(h.document.getElementById('tm-force-dark-mode-style'), null);
    }
});

test('document-start without html or head waits for the DOM before inserting the auto-enabled style', () => {
    const mobile = 'Mozilla/5.0 (Linux; Android 10; K) Mobile Safari/537.36 EdgA/160.0.0.0';
    let restoreDocument;
    const h = executeForceDarkMode('https://echo.ls/', mobile, ({ document }) => {
        const { documentElement, head, body } = document;
        const querySelector = document.querySelector.bind(document);
        const querySelectorAll = document.querySelectorAll.bind(document);
        document.documentElement = document.head = document.body = null;
        // A real Document returns empty queries before its root exists.
        document.querySelector = selector => document.documentElement ? querySelector(selector) : null;
        document.querySelectorAll = selector => document.documentElement ? querySelectorAll(selector) : [];
        restoreDocument = () => Object.assign(document, { documentElement, head, body });
    });
    assert.equal(h.document.getElementById('tm-force-dark-mode-style'), null);
    restoreDocument();
    h.dispatchDocumentEvent('DOMContentLoaded');
    const button = h.document.querySelector('[data-floating-tool="dark"]');
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert(h.document.getElementById('tm-force-dark-mode-style'));
    button.click();
    assert.equal(h.document.getElementById('tm-force-dark-mode-style'), null);
});

test('moon overrides only root and body background images and restores styles when disabled', () => {
    const h = executeForceDarkMode('https://example.com/article');
    h.dispatchDocumentEvent('DOMContentLoaded');
    const button = h.document.querySelector('[data-floating-tool="dark"]');
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    button.click();
    const style = h.document.getElementById('tm-force-dark-mode-style');
    // The DOM harness does not render CSS; the live browser regression checks actual pixels.
    assert.match(style.textContent, /html, html body \{[^}]*background-color: #121212 !important;[^}]*background-image: none !important;/);
    assert.equal([...style.textContent.matchAll(/background-image: none/g)].length, 1);
    button.click();
    assert.equal(h.document.getElementById('tm-force-dark-mode-style'), null);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
});
