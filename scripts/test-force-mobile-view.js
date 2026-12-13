const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');

const { createHarness } = require('./dom-harness');

const repoRoot = path.join(__dirname, '..');
const scriptPath = path.join(repoRoot, 'src', 'ForceMobileView.user.js');
const scriptContents = fs.readFileSync(scriptPath, 'utf8');
const hnFixturePath = path.join(repoRoot, 'tests', 'Force Mobile View', 'news.ycombinator.com_item_id_46255285.html');
const archiveFixturePath = path.join(repoRoot, 'tests', 'Force Mobile View', 'archive.is_75aY9.html');
const lcamtufFixturePath = path.join(repoRoot, 'tests', 'Force Mobile View', 'lcamtuf.coredump.cx_prep_index-old.shtml.html');
const steveBlankFixturePath = path.join(repoRoot, 'tests', 'Force Mobile View', 'steveblank.com_2026_04_09_nowhere-is-safe.html');
const hnFixtureHtml = fs.readFileSync(hnFixturePath, 'utf8');
const archiveFixtureHtml = fs.readFileSync(archiveFixturePath, 'utf8');
const lcamtufFixtureHtml = fs.readFileSync(lcamtufFixturePath, 'utf8');
const steveBlankFixtureHtml = fs.readFileSync(steveBlankFixturePath, 'utf8');

function executeForceMobileView(url, options = {}) {
    const harness = createHarness({
        url,
        readyState: 'loading',
        localStorageSeed: options.localStorageSeed || {},
        sessionStorageSeed: options.sessionStorageSeed || {},
        gmInfo: {
            script: {
                matches: ['https://news.ycombinator.com/item?*', 'https://archive.is/*', 'https://paulbourke.net/*', 'https://www.paulbourke.net/*', '*://*/*']
            }
        },
        matchMedia(query) {
            if (query.includes('orientation: portrait')) {
                return { matches: true, media: query, addEventListener() {}, removeEventListener() {} };
            }
            if (query.includes('max-width: 768px') || query.includes('pointer: coarse')) {
                return { matches: true, media: query, addEventListener() {}, removeEventListener() {} };
            }
            return { matches: false, media: query, addEventListener() {}, removeEventListener() {} };
        },
        computedFontSize(element) {
            if (typeof options.computedFontSize === 'function') {
                return options.computedFontSize(element);
            }
            return element.tagName === 'SPAN' ? '10px' : '16px';
        },
        computedStyle(element) {
            if (typeof options.computedStyle === 'function') {
                return options.computedStyle(element);
            }
            return {
                fontSize: element.tagName === 'SPAN' ? '10px' : '16px',
                marginLeft: '0px',
                marginRight: '0px',
                paddingLeft: '0px',
                paddingRight: '0px'
            };
        }
    });
    harness.window.innerWidth = 360;
    harness.window.innerHeight = 720;
    harness.window.visualViewport.width = 360;
    harness.document.documentElement.clientWidth = 360;
    harness.document.body.clientWidth = 360;

    if (options.fixtureHtml) {
        harness.document.body.innerHTML = options.fixtureHtml;
    }

    const setupResult = typeof options.setupBody === 'function' ? options.setupBody(harness) : {};

    const textElement = harness.document.createElement('span');
    textElement.textContent = 'small text';
    if (!options.omitSampleText) harness.appendToBody(textElement);

    if (options.userAgent) harness.context.navigator = { userAgent: options.userAgent };
    harness.context.globalThis = harness.context;
    harness.context.global = harness.context;
    vm.runInNewContext(scriptContents, harness.context, { filename: scriptPath });
    return { harness, textElement, ...setupResult };
}

describe('ForceMobileView on captured pages', () => {
    test('fixtures contain captured HN, archive.is, lcamtuf, and Steve Blank content', () => {
        assert.match(hnFixtureHtml, /CONTENT_CLASS:\s*VALID_/);
        assert.match(hnFixtureHtml, /hnmain/);
        assert.match(archiveFixtureHtml, /CONTENT_CLASS:\s*VALID_/);
        assert.match(archiveFixtureHtml, /archive\.is/i);
        assert.match(lcamtufFixtureHtml, /CONTENT_CLASS:\s*VALID_/);
        assert.match(lcamtufFixtureHtml, /lcamtuf\.coredump\.cx/i);
        assert.match(steveBlankFixtureHtml, /CONTENT_CLASS:\s*VALID_/);
        assert.match(steveBlankFixtureHtml, /steveblank\.com/i);
    });

    test('matched URL auto-enables mobile view style, min font enforcement, and toggle button', () => {
        const { harness, textElement } = executeForceMobileView('https://paulbourke.net/geometry/');
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const style = harness.document.getElementById('tm-force-width-style');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');

        assert(style, 'Expected mobile view style element to be inserted.');
        assert.match(style.textContent, /max-width: 100vw !important/);
        assert.match(style.textContent, /line-height: 1[.]45 !important; height: auto !important/);
        assert(button, 'Expected mobile view toggle button to be created.');
        assert.equal(button.getAttribute('aria-pressed'), 'true');
        assert.equal(textElement.style.getPropertyValue('font-size'), '18px');
        assert.equal(textElement.style.getPropertyValue('line-height'), '25.2px');
        assert.equal(textElement.getAttribute('data-tm-force-width-min-font'), 'true');
    });


    test('long HN discussions use CSS instead of per-node layout mutations', () => {
        let reads = 0;
        const { harness, thread } = executeForceMobileView('https://news.ycombinator.com/item?id=50797973', {
            computedStyle() { reads++; return { fontSize: '10px', lineHeight: '12px' }; },
            setupBody(harness) {
                const thread = harness.document.createElement('table');
                thread.id = 'hnmain';
                for (let i = 0; i < 901; i++) {
                    const row = harness.document.createElement('div');
                    row.className = 'commtext';
                    row.textContent = 'A discussion comment.';
                    thread.appendChild(row);
                }
                harness.appendToBody(thread);
                return { thread };
            }
        });
        const style = harness.document.getElementById('tm-force-width-style');
        assert(style);
        assert.match(style.textContent, /--tm-hn-reading-font: clamp\(10pt, 5vw, 40px\)/);
        assert.match(style.textContent, /font-size: var\(--tm-hn-reading-font\) !important/);
        assert.doesNotMatch(style.textContent, /body \*:not|table-layout: auto !important|#hnmain font/);
        assert.match(style.textContent, /#hnmain \{ width: 100% !important; min-width: 0 !important/);
        assert.match(style.textContent, /#hnmain \.toptext, #hnmain \.titleline > a,\s*#hnmain \.commtext\.c00 \{ color: #484848; \}/);
        assert.match(style.textContent, /#hnmain \.subtext, #hnmain \.subtext a,\s*#hnmain \.comhead, #hnmain \.comhead a \{ color: #606060; \}/);
        assert.match(style.textContent, /#hnmain \.commtext\.c73 \{ color: #666666; \}/);
        assert.doesNotMatch(style.textContent, /#hnmain \.commtext\s+a\s*\{\s*color/);
        assert.equal(thread.querySelectorAll('[data-tm-force-width-min-font]').length, 0);
        const before = reads;
        const translated = harness.document.createElement('font');
        translated.textContent = 'Translated comment';
        thread.children[0].appendChild(translated);
        harness.triggerMutation([translated], { target: thread.children[0] });
        assert.equal(translated.style.getPropertyValue('font-size'), '');
        assert.equal(reads, before, 'Translated nodes must not trigger a per-node layout pass.');
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        button.click();
        assert.equal(harness.document.getElementById('tm-force-width-style'), null);
        button.click();
        assert(harness.document.getElementById('tm-force-width-style'));
    });

    test('Hacker News listings and profiles are not auto-enlarged even with translated tiny text', () => {
        const urls = [
            'https://news.ycombinator.com/',
            'https://news.ycombinator.com/news',
            'https://news.ycombinator.com/front?day=2024-11-08',
            'https://news.ycombinator.com/user?id=mailyk',
            'https://news.ycombinator.com/item?other=46255285'
        ];
        for (const url of urls) {
            const { harness } = executeForceMobileView(url, {
                userAgent: 'Mozilla/5.0 (Linux; Android 16)',
                setupBody(harness) {
                    for (let i = 0; i < 5; i++) {
                        const item = harness.document.createElement('p');
                        item.textContent = 'This translated story list has many lines of tiny text that would otherwise trigger the mobile auto-reader.';
                        harness.appendToBody(item);
                    }
                },
                computedStyle(element) {
                    return {
                        fontSize: element.style.getPropertyValue('font-size') || '9px',
                        lineHeight: element.style.getPropertyValue('line-height') || '12px'
                    };
                }
            });
            harness.dispatchDocumentEvent('DOMContentLoaded');
            harness.runAllTimeouts();
            harness.dispatchWindowEvent('load');
            harness.runAllTimeouts();
            assert.equal(harness.document.getElementById('tm-force-width-style'), null, url);
            assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null, url);
            assert.equal(harness.document.querySelector('[data-floating-tool="mobile"]').getAttribute('aria-pressed'), 'false', url);
        }
    });

    test('Hacker News front list retains a manual mobile toggle', () => {
        const { harness } = executeForceMobileView('https://news.ycombinator.com/front?day=2024-11-08', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)'
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        assert.equal(button.getAttribute('aria-pressed'), 'false');
        button.click();
        assert(harness.document.getElementById('tm-force-width-style'));
        assert.equal(button.getAttribute('aria-pressed'), 'true');
        button.click();
        assert.equal(harness.document.getElementById('tm-force-width-style'), null);
    });

    test('manual mobile font size cannot feed back from an em-sized body or visual viewport', () => {
        const { harness, textElement } = executeForceMobileView('https://adventofcode.com/2026/about');
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        button.click();
        const style = harness.document.getElementById('tm-force-width-style');
        assert.match(style.textContent, /min-width: 0 !important/);
        assert.equal(textElement.style.getPropertyValue('font-size'), '18px');
        // Simulate the captured 60em body expansion and repeated Edge resize.
        for (const width of [1080, 3240, 9720, 29160, 233280]) {
            harness.document.body.clientWidth = width;
            harness.window.visualViewport.width = width;
            harness.dispatchWindowEvent('resize');
            harness.runAllTimeouts();
            assert.equal(textElement.style.getPropertyValue('font-size'), '18px');
        }
        // Even a pathological layout viewport is bounded.
        harness.document.documentElement.clientWidth = 233280;
        harness.dispatchWindowEvent('resize');
        harness.runAllTimeouts();
        assert.equal(textElement.style.getPropertyValue('font-size'), '40px');
        button.click();
        assert.equal(textElement.style.getPropertyValue('font-size'), '');
    });

    test('paulbourke.net pages auto-enable mobile view by default', () => {
        const { harness } = executeForceMobileView('https://paulbourke.net/geometry/');
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const style = harness.document.getElementById('tm-force-width-style');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');

        assert(style, 'Expected Paul Bourke pages to auto-enable mobile view style.');
        assert(button, 'Expected mobile view toggle button to be created.');
        assert.equal(button.getAttribute('aria-pressed'), 'true');
    });

    test('non-matched URL with insufficient sampled text remains off', () => {
        const { harness } = executeForceMobileView('https://lcamtuf.coredump.cx/prep/index-old.shtml', {
            fixtureHtml: lcamtufFixtureHtml,
            computedFontSize(element) {
                if (element.tagName === 'BODY') {
                    return '9px';
                }
                if (element.textContent && element.textContent.trim().length > 0) {
                    return '9px';
                }
                return '16px';
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const style = harness.document.getElementById('tm-force-width-style');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');

        assert.equal(style, null, 'Expected style injection to remain disabled for non-matched URLs.');
        assert(button, 'Expected mobile view toggle button to be created.');
        assert.equal(button.getAttribute('aria-pressed'), 'false');
    });


    test('archive snapshot defaults ON, enlarges #CONTENT only, and remains manually reversible', () => {
        for (const url of ['https://archive.is/R5XUn', 'https://archive.ph/R5XUn', 'https://archive.is/75aY9']) {
            const { harness, textElement, archiveContent, headerText, contentText } = executeForceMobileView(url, {
                userAgent: 'Mozilla/5.0 (Linux; Android 16)',
                setupBody(h) {
                    h.window.visualViewport.scale = 0.4;
                    h.document.documentElement.clientWidth = 1028;
                    h.document.body.clientWidth = 1028;
                    const header = h.document.createElement('div');
                    header.id = 'HEADER';
                    const headerText = h.document.createElement('span');
                    headerText.textContent = 'Archive.today fixed source toolbar';
                    header.appendChild(headerText);
                    h.appendToBody(header);
                    const archiveContent = h.document.createElement('div');
                    archiveContent.id = 'CONTENT';
                    const contentText = h.document.createElement('span');
                    contentText.textContent = 'An archive article with a readable content body';
                    archiveContent.appendChild(contentText);
                    h.appendToBody(archiveContent);
                    return { archiveContent, headerText, contentText };
                }
            });
            harness.dispatchDocumentEvent('DOMContentLoaded');
            const button = harness.document.querySelector('[data-floating-tool="mobile"]');
            assert.equal(button.getAttribute('aria-pressed'), 'true', url);
            const style = harness.document.getElementById('tm-force-width-style');
            assert(style, url);
            assert.match(style.textContent, /#CONTENT/);
            assert.doesNotMatch(style.textContent, /body \*/);
            assert.equal(headerText.getAttribute('data-tm-force-width-min-font'), null);
            assert.equal(headerText.style.getPropertyValue('font-size'), '');
            assert.equal(contentText.style.getPropertyValue('font-size'), '40px');
            assert.equal(contentText.style.getPropertyValue('line-height'), '56px');
            assert.equal(textElement.style.getPropertyValue('font-size'), '', 'Text outside #CONTENT must remain unchanged');
            button.click();
            assert.equal(button.getAttribute('aria-pressed'), 'false');
            assert.equal(harness.document.getElementById('tm-force-width-style'), null);
            assert.equal(contentText.style.getPropertyValue('font-size'), '');
            button.click();
            assert.equal(button.getAttribute('aria-pressed'), 'true');
            assert.equal(contentText.style.getPropertyValue('font-size'), '40px');
            harness.window.visualViewport.scale = 1;
            harness.dispatchVisualViewportEvent('resize');
            harness.runAllTimeouts();
            assert.equal(contentText.style.getPropertyValue('font-size'), '16px');
        }
    });

    test('excessive horizontal spacing is trimmed on enable and restored on disable', () => {
        const { harness, post } = executeForceMobileView('https://paulbourke.net/geometry/', {
            setupBody(harness) {
                const post = harness.document.createElement('article');
                post.id = 'post';
                post.textContent = 'content';
                harness.appendToBody(post);
                return { post };
            },
            computedStyle(element) {
                return {
                    fontSize: '16px',
                    marginLeft: element.id === 'post' ? '24px' : '0px',
                    marginRight: element.id === 'post' ? '24px' : '0px',
                    paddingLeft: element.id === 'post' ? '18px' : '0px',
                    paddingRight: element.id === 'post' ? '18px' : '0px'
                };
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');

        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        assert.equal(post.getAttribute('data-tm-force-width-spacing-trimmed'), 'true');

        assert.equal(post.style.getPropertyValue('margin-left'), '0px');
        assert.equal(post.style.getPropertyValue('padding-left'), '2px');
        assert.equal(post.style.getPropertyValue('padding-right'), '2px');
        assert.equal(post.getAttribute('data-tm-force-width-spacing-trimmed'), 'true');
        const totalSideWhitespace = Number.parseFloat(post.style.getPropertyValue('margin-left') || '0') +
            Number.parseFloat(post.style.getPropertyValue('margin-right') || '0') +
            Number.parseFloat(post.style.getPropertyValue('padding-left') || '0') +
            Number.parseFloat(post.style.getPropertyValue('padding-right') || '0');
        assert(totalSideWhitespace <= 4, 'Expected side whitespace to stay minimal on narrow mobile screens.');

        button.click();
        assert.equal(post.style.getPropertyValue('margin-left'), '');
        assert.equal(post.style.getPropertyValue('padding-left'), '');
        assert.equal(post.getAttribute('data-tm-force-width-spacing-trimmed'), null);
    });

    test('legacy font-only boost overlaps text lines, while current behavior raises parent line-height', () => {
        const { harness } = executeForceMobileView('https://paulbourke.net/geometry/', {
            fixtureHtml: steveBlankFixtureHtml,
            computedStyle(element) {
                const inlineFont = element.style.getPropertyValue('font-size');
                const inlineLineHeight = element.style.getPropertyValue('line-height');
                if (element.id === 'problem-line-box') {
                    return {
                        fontSize: inlineFont || '20px',
                        lineHeight: inlineLineHeight || '12px',
                        marginLeft: '0px',
                        marginRight: '0px',
                        paddingLeft: '0px',
                        paddingRight: '0px'
                    };
                }
                if (element.id === 'problem-small-text') {
                    return {
                        fontSize: inlineFont || '10px',
                        lineHeight: inlineLineHeight || '10px',
                        marginLeft: '0px',
                        marginRight: '0px',
                        paddingLeft: '0px',
                        paddingRight: '0px'
                    };
                }
                return {
                    fontSize: inlineFont || '16px',
                    lineHeight: inlineLineHeight || '22px',
                    marginLeft: '0px',
                    marginRight: '0px',
                    paddingLeft: '0px',
                    paddingRight: '0px'
                };
            }
        });
        const paragraph = harness.document.createElement('p');
        paragraph.id = 'problem-line-box';
        const span = harness.document.createElement('span');
        span.id = 'problem-small-text';
        span.textContent = 'Dense translated text';
        paragraph.appendChild(span);
        harness.appendToBody(paragraph);
        harness.triggerMutation([paragraph]);

        const legacyLineHeight = 12;
        const legacyFontAfterBoost = 18;
        assert(legacyLineHeight < legacyFontAfterBoost, 'Legacy font-only boost would have line overlap.');

        harness.dispatchDocumentEvent('DOMContentLoaded');
        assert.equal(span.style.getPropertyValue('font-size'), '18px');
        assert.equal(span.style.getPropertyValue('line-height'), '25.2px');
        assert.equal(paragraph.getAttribute('data-tm-force-width-min-line-height-only'), 'true');
        assert.equal(paragraph.style.getPropertyValue('line-height'), '28px');
    });
});


describe('Force Mobile View automatic readability pilot', () => {
    const readable = 'A representative paragraph that fills enough of the mobile page to measure meaningful body text rather than a small icon or caption.';

    function addParagraphs(harness, count, text = readable) {
        for (let i = 0; i < count; i++) {
            const paragraph = harness.document.createElement('p');
            paragraph.textContent = text;
            harness.appendToBody(paragraph);
        }
    }


    test('applies a responsive viewport and width overrides before DOMContentLoaded on Data Explorer', () => {
        const { harness } = executeForceMobileView('https://data.stackexchange.com/stackoverflow/query/1926661#graph?t=1', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36',
            setupBody(harness) {
                harness.window.screen = { width: 360 };
                harness.window.innerWidth = 980;
                harness.document.documentElement.clientWidth = 980;
                harness.document.body.clientWidth = 980;
                harness.window.visualViewport.width = 980;
                harness.window.visualViewport.scale = 0.36;
                addParagraphs(harness, 4);
            }
        });
        // These exist already, before the browser finishes its first layout.
        const style = harness.document.getElementById('tm-force-mobile-auto-style');
        assert(style);
        assert(harness.document.querySelector('meta[name="viewport"]'));
        assert.match(style.textContent, /text-size-adjust: 100% !important/);
        assert.match(style.textContent, /body #query-results/);
        assert.match(style.textContent, /body #resultsetStats/);
        assert.match(style.textContent, /body #footer-menu/);
        assert.match(style.textContent, /height: auto !important/);
        assert.match(style.textContent, /line-height: 1\.45 !important/);
        assert.equal(harness.location.reloadCallCount, 0);
        harness.window.innerWidth = 360;
        harness.document.documentElement.clientWidth = 360;
        harness.document.body.clientWidth = 360;
        harness.window.visualViewport.width = 360;
        harness.window.visualViewport.scale = 1;
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert.equal(harness.location.reloadCallCount, 0);
        assert.equal(harness.document.querySelector('[data-floating-tool="mobile"]').getAttribute('aria-pressed'), 'true');
    });

    test('tap OFF on Data Explorer stores opt-out and reloads to recover original viewport', () => {
        const { harness } = executeForceMobileView('https://data.stackexchange.com/stackoverflow/query/1926661', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)'
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        button.click();
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v2:data.stackexchange.com'), 'off');
        assert.equal(harness.location.reloadCallCount, 1);
        assert.equal(harness.document.getElementById('tm-force-width-style'), null);
    });


    test('a failed v1 pilot opt-out does not silently prevent corrected v2 reflow', () => {
        const { harness } = executeForceMobileView('https://data.stackexchange.com/stackoverflow/query/1926661', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            localStorageSeed: { 'tm-force-mobile-auto-v1:data.stackexchange.com': 'off' }
        });
        assert(harness.document.querySelector('meta[name="viewport"]'));
        assert(harness.document.getElementById('tm-force-mobile-auto-style'));
    });

    test('severe full-document overflow in early reflow reloads safely without repeat attempts', () => {
        const { harness } = executeForceMobileView('https://data.stackexchange.com/stackoverflow/query/1926661', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) {
                harness.window.innerWidth = 360;
                harness.document.documentElement.clientWidth = 360;
                harness.document.body.clientWidth = 360;
                addParagraphs(harness, 4);
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.document.documentElement.scrollWidth = 600;
        harness.runAllTimeouts();
        assert.equal(harness.location.reloadCallCount, 1);
        assert.equal(harness.sessionStorage.getItem('tm-force-mobile-failed-v2:/stackoverflow/query/1926661'), 'failed');
    });

    test('after opt-out Data Explorer stays untouched until user re-enables via reload', () => {
        const { harness } = executeForceMobileView('https://data.stackexchange.com/stackoverflow/query/1926661', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            localStorageSeed: { 'tm-force-mobile-auto-v2:data.stackexchange.com': 'off' }
        });
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        assert.equal(button.getAttribute('aria-pressed'), 'false');
        button.click();
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v2:data.stackexchange.com'), null);
        assert.equal(harness.location.reloadCallCount, 1);
        assert.equal(harness.document.getElementById('tm-force-width-style'), null);
    });

    test('unverified legacy layouts do not dynamically inject viewport after load', () => {
        const { harness } = executeForceMobileView('https://example.org/legacy', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) {
                harness.window.screen = { width: 360 };
                harness.window.innerWidth = 980;
                harness.document.documentElement.clientWidth = 980;
                harness.window.visualViewport.width = 980;
                harness.window.visualViewport.scale = 0.36;
                addParagraphs(harness, 4);
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert.equal(harness.document.querySelector('meta[name="viewport"]'), null);
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        assert.equal(harness.location.reloadCallCount, 0);
    });

    test('does not auto-enable for a normal-sized mobile article with one small caption', () => {
        const { harness } = executeForceMobileView('https://example.org/article', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) {
                addParagraphs(harness, 4);
                const caption = harness.document.createElement('span');
                caption.textContent = 'footnote text';
                caption.id = 'caption';
                harness.appendToBody(caption);
            },
            computedStyle(element) {
                return { fontSize: element.id === 'caption' ? '9px' : '16px', lineHeight: '24px' };
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
    });

    test('auto-enables on Android with sustained tiny article text and preserves the original viewport', () => {
        const { harness } = executeForceMobileView('https://example.org/tiny', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) { addParagraphs(harness, 4); },
            computedStyle(element) {
                const inlineSize = element.style.getPropertyValue('font-size');
                return { fontSize: inlineSize || (element.tagName === 'P' ? '10px' : '16px'),
                    lineHeight: element.style.getPropertyValue('line-height') || '14px' };
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert(harness.document.getElementById('tm-force-mobile-auto-style'));
        assert.equal(harness.document.querySelector('meta[name="viewport"]'), null);
        const firstParagraph = harness.document.querySelector('p');
        assert.equal(firstParagraph.style.getPropertyValue('font-size'), '15px');
        assert.equal(firstParagraph.style.getPropertyValue('line-height'), '1.45');
        harness.runAllTimeouts();
        assert(harness.document.getElementById('tm-force-mobile-auto-style'));
    });

    test('never auto-enables on Windows even if a page is tiny', () => {
        const { harness } = executeForceMobileView('https://example.org/tiny', {
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
            setupBody(harness) { addParagraphs(harness, 4); },
            computedStyle() { return { fontSize: '8px', lineHeight: '12px' }; }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
    });

    test('rolls back a layout producing horizontal overflow without a retry loop', () => {
        const { harness } = executeForceMobileView('https://example.org/overflow', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) { addParagraphs(harness, 5); },
            computedStyle(element) {
                return { fontSize: element.style.getPropertyValue('font-size') || (element.tagName === 'P' ? '9px' : '16px'),
                    lineHeight: '24px' };
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert(harness.document.getElementById('tm-force-mobile-auto-style'));
        harness.document.documentElement.scrollWidth = 550;
        harness.runAllTimeouts();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        assert.equal(harness.document.querySelector('p').style.getPropertyValue('font-size'), '');
        harness.dispatchWindowEvent('load');
        harness.runAllTimeouts();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
    });

    test('manual OFF is persistent per site, manual ON remains available', () => {
        const { harness } = executeForceMobileView('https://example.org/tiny', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            setupBody(harness) { addParagraphs(harness, 4); },
            computedStyle(element) {
                return { fontSize: element.style.getPropertyValue('font-size') || (element.tagName === 'P' ? '9px' : '16px'),
                    lineHeight: '24px' };
            }
        });
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        button.click();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v2:example.org'), 'off');
        harness.dispatchWindowEvent('load');
        harness.runAllTimeouts();
        assert.equal(harness.document.getElementById('tm-force-mobile-auto-style'), null);
        button.click();
        assert(harness.document.getElementById('tm-force-width-style'));
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v1:example.org'), null);
    });
    test('raw plain-text documents receive a viewport before translation and menu layout', () => {
        const { harness } = executeForceMobileView('https://commandlinesystems.com/magic.txt', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 EdgA/158',
            setupBody(h) {
                h.window.screen = { width: 360 };
                h.window.innerWidth = 980;
                h.window.visualViewport.width = 980;
                h.window.visualViewport.scale = 0.36;
                h.document.documentElement.clientWidth = 980;
                const pre = h.document.createElement('pre');
                pre.textContent = 'The digital age is changing our approach to computing. '.repeat(20);
                h.appendToBody(pre);
            }
        });
        const viewport = harness.document.querySelector('meta[name="viewport"]');
        const style = harness.document.getElementById('tm-force-mobile-auto-style');
        assert(viewport, 'The viewport must be inserted at document-start.');
        assert.equal(viewport.getAttribute('content'), 'width=device-width, initial-scale=1');
        assert.match(style.textContent, /body > pre/);
        assert.match(style.textContent, /overflow-wrap: anywhere/);
        assert.doesNotMatch(style.textContent, /tm-shared-floating-menu/);
        harness.window.innerWidth = 360;
        harness.document.documentElement.clientWidth = 360;
        harness.window.visualViewport.width = 360;
        harness.window.visualViewport.scale = 1;
        harness.dispatchDocumentEvent('DOMContentLoaded');
        harness.runAllTimeouts();
        assert.equal(harness.location.reloadCallCount, 0);
        const toggle = harness.document.querySelector('[data-floating-tool="mobile"]');
        assert.equal(toggle.getAttribute('aria-pressed'), 'true');
        toggle.click();
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v2:commandlinesystems.com'), 'off');
        assert.equal(harness.location.reloadCallCount, 1);
    });

    test('an opted-out raw .txt document can re-enable mobile viewport by clicking the menu', () => {
        const { harness } = executeForceMobileView('https://commandlinesystems.com/magic.txt', {
            userAgent: 'Mozilla/5.0 (Linux; Android 16)',
            localStorageSeed: { 'tm-force-mobile-auto-v2:commandlinesystems.com': 'off' }
        });
        assert.equal(harness.document.querySelector('meta[name="viewport"]'), null);
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const button = harness.document.querySelector('[data-floating-tool="mobile"]');
        button.click();
        assert.equal(harness.location.reloadCallCount, 1);
        assert.equal(harness.window.localStorage.getItem('tm-force-mobile-auto-v2:commandlinesystems.com'), null);
    });

    test('a physically tiny menu on a single non-.txt prose PRE requests one safe early reload', () => {
        const url = 'https://example.org/article';
        const prose = 'The story is about the history of programming and how we use our computers every day. '.repeat(18);
        const options = {
            omitSampleText: true,
            userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 EdgA/158',
            setupBody(h) {
                h.window.visualViewport.scale = 0.36;
                const pre = h.document.createElement('pre');
                pre.textContent = prose;
                h.appendToBody(pre);
            }
        };
        const { harness } = executeForceMobileView(url, options);
        harness.dispatchDocumentEvent('DOMContentLoaded');
        const toggle = harness.document.querySelector('[data-floating-toggle]');
        toggle.getBoundingClientRect = () => ({ width: 38, height: 32, left: 0, right: 38, top: 70, bottom: 102 });
        harness.dispatchWindowEvent('load');
        assert.equal(harness.location.reloadCallCount, 1);
        assert.equal(harness.sessionStorage.getItem('tm-force-mobile-simple-pre:/article'), 'yes');

        const next = executeForceMobileView(url, {
            ...options,
            sessionStorageSeed: { 'tm-force-mobile-simple-pre:/article': 'yes' }
        }).harness;
        assert(next.document.querySelector('meta[name="viewport"]'));
        assert(next.document.getElementById('tm-force-mobile-auto-style'));
        next.dispatchDocumentEvent('DOMContentLoaded');
        next.dispatchWindowEvent('load');
        assert.equal(next.location.reloadCallCount, 0);
    });

    test('menu-size fallback never reloads a multi-section prose page or a code-only PRE', () => {
        const doTest = (text, addSecond) => {
            const { harness } = executeForceMobileView('https://example.org/legacy', {
                omitSampleText: true,
                userAgent: 'Mozilla/5.0 (Linux; Android 16)',
                setupBody(h) {
                    h.window.visualViewport.scale = 0.36;
                    const pre = h.document.createElement('pre');
                    pre.textContent = text;
                    h.appendToBody(pre);
                    if (addSecond) {
                        const p = h.document.createElement('p');
                        p.textContent = 'Other section';
                        h.appendToBody(p);
                    }
                }
            });
            harness.dispatchDocumentEvent('DOMContentLoaded');
            const toggle = harness.document.querySelector('[data-floating-toggle]');
            toggle.getBoundingClientRect = () => ({ width: 38, height: 32 });
            harness.dispatchWindowEvent('load');
            assert.equal(harness.location.reloadCallCount, 0);
            assert.equal(harness.sessionStorage.getItem('tm-force-mobile-simple-pre:/legacy'), null);
        };
        doTest('const x = () => { return 42; };\n'.repeat(80), false);
        doTest('The history of computing and the tools that we use every day. '.repeat(22), true);
    });

});


test('Scott blog early layout uses separate viewport-width columns and no generic font override', () => {
    const { harness, textElement } = executeForceMobileView('https://scottaaronson.blog/?p=10379', {userAgent:'Mozilla/5.0 Android 16'});
    harness.dispatchDocumentEvent('DOMContentLoaded');
    harness.dispatchWindowEvent('resize');
    harness.runAllTimeouts();
    const style = harness.document.getElementById('tm-force-mobile-auto-style');
    assert(style);
    assert.match(style.textContent, /grid-template-columns: repeat\(2, minmax\(0, 100vw\)\)/);
    assert.match(style.textContent, /position: static !important/);
    assert.equal(textElement.style.getPropertyValue('font-size'), '');
});


test('manual enlargement leaves SVG coordinates, foreignObject and math internals intact', () => {
    const { harness, textElement, svg, label, foreignText, mathText, caption } =
        executeForceMobileView('https://example.org/fft', {
            setupBody(h) {
                const d = h.document;
                const figure = d.createElement('figure');
                const svg = d.createElement('svg');
                svg.setAttribute('viewBox', '0 0 400 200');
                svg.style.setProperty('font-size', '12px');
                const label = d.createElement('text');
                label.setAttribute('x', '17');
                label.style.setProperty('font-size', '9px');
                svg.appendChild(label);
                const foreign = d.createElement('foreignObject');
                const foreignText = d.createElement('p');
                foreignText.style.setProperty('padding-left', '12px');
                foreign.appendChild(foreignText);
                svg.appendChild(foreign);
                figure.appendChild(svg);
                const caption = d.createElement('figcaption');
                caption.textContent = 'A diagram caption';
                figure.appendChild(caption);
                h.appendToBody(figure);
                const math = d.createElement('mjx-container');
                const mathText = d.createElement('span');
                math.appendChild(mathText);
                h.appendToBody(math);
                return { svg, label, foreignText, mathText, caption };
            },
            computedStyle(element) {
                return { fontSize: element.style.getPropertyValue('font-size') || '10px',
                    lineHeight: '12px', paddingLeft: '12px' };
            }
        });
    harness.dispatchDocumentEvent('DOMContentLoaded');
    harness.document.documentElement.clientWidth = 784;
    const button = harness.document.querySelector('[data-floating-tool="mobile"]');
    button.click();
    assert.equal(textElement.style.getPropertyValue('font-size'), '39px');
    assert.equal(caption.style.getPropertyValue('font-size'), '39px');
    assert.equal(label.style.getPropertyValue('font-size'), '9px');
    assert.equal(label.getAttribute('x'), '17');
    assert.equal(foreignText.style.getPropertyValue('padding-left'), '12px');
    assert.equal(foreignText.style.getPropertyValue('font-size'), '');
    assert.equal(mathText.style.getPropertyValue('font-size'), '');
    assert.equal(svg.style.getPropertyValue('font-size'), '12px');
    const later = harness.document.createElement('tspan');
    label.appendChild(later);
    harness.triggerMutation([later], { target: label });
    assert.equal(later.style.getPropertyValue('font-size'), '');
    harness.document.documentElement.clientWidth = 360;
    harness.dispatchWindowEvent('resize');
    harness.runAllTimeouts();
    assert.equal(label.style.getPropertyValue('font-size'), '9px');
    button.click();
    assert.equal(svg.style.getPropertyPriority('font-size'), '');
    assert.equal(svg.style.getPropertyValue('font-size'), '12px');
    assert.equal(caption.style.getPropertyValue('font-size'), '');
});


test('Chromium fits single article figures to the reading width without distorting SVG or icons', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable'
}, () => {
    const os = require('node:os');
    const { pathToFileURL } = require('node:url');
    const { spawnSync } = require('node:child_process');
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-figure-fit-'));
    try {
        const html = [
            '<!doctype html><html><head><meta charset="utf-8"><style>',
            'body{margin:0} figure{margin:10px 0} figure svg{display:block;margin:auto} svg text{font-size:10px} #icon{width:24px;height:24px}',
            '</style></head><body><article>',
            '<p>Normal article text <svg id="icon" viewBox="0 0 24 24"><path d="M0 0L24 24"/></svg></p>',
            '<figure><svg id="small" width="460" height="356" viewBox="0 0 460 356"><text id="label" x="17" y="30">110000</text><rect x="100" y="100" width="20" height="20"/></svg><figcaption>Caption</figcaption></figure>',
            '<figure><svg id="large" width="1272" height="736" viewBox="0 0 1272 736"><text x="20" y="30">FFT</text></svg></figure>',
            '<figure><img id="raster" width="160" height="80" src="data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22160%22%20height=%2280%22%3E%3C/svg%3E"></figure>',
            '<figure><svg id="panel" width="100" height="50" viewBox="0 0 100 50"></svg><svg width="100" height="50" viewBox="0 0 100 50"></svg></figure>',
            '<p><span class="katex"><svg id="formula" width="36" height="20" viewBox="0 0 36 20"><path d="M0 0L36 20"/></svg></span></p>',
            '</article><p id="browser-result">Pending</p>',
            '<script>const realMatchMedia=window.matchMedia.bind(window);window.matchMedia=q=>q.includes("pointer: coarse")?{matches:true}:realMatchMedia(q);</script>',
            '<script>' + scriptContents.replace(/<\/script/gi, '<\\/script') + '</script>',
            '<script>document.addEventListener("DOMContentLoaded",()=>{',
            'const out=document.getElementById("browser-result");const el=id=>document.getElementById(id);const verify=(ok,msg)=>{if(!ok)throw Error(msg)};',
            'try{const small=el("small"), label=el("label"), original=small.getBoundingClientRect().width;',
            'const font=getComputedStyle(label).fontSize;const button=document.querySelector("[data-floating-tool=mobile]");verify(button,"toggle missing");button.click();',
            'const fit=(id,ratio)=>{const e=el(id),r=e.getBoundingClientRect(),p=e.closest("figure").getBoundingClientRect();verify(Math.abs(r.width-p.width)<5,id+" not full width: "+r.width+"/"+p.width);verify(r.width<=innerWidth+1,id+" overflow");verify(Math.abs(r.width/r.height-ratio)<0.02,id+" distorted: "+r.width+"/"+r.height);};',
            'fit("small",460/356);fit("large",1272/736);fit("raster",2);verify(small.getBoundingClientRect().width>original,"small SVG not enlarged");',
            'verify(getComputedStyle(label).fontSize===font && label.getAttribute("x")==="17","SVG text changed");',
            'verify(el("icon").getBoundingClientRect().width===24,"inline icon enlarged");verify(el("formula").getBoundingClientRect().width===36,"formula enlarged");verify(el("panel").getBoundingClientRect().width===100,"multi-panel figure enlarged");',
            'button.click();verify(Math.abs(small.getBoundingClientRect().width-original)<1,"disable did not restore original width");out.dataset.testStatus="passed";out.textContent="Figure geometry verified";',
            '}catch(e){out.dataset.testStatus="failed";out.textContent=e.stack||e.message}});</script></body></html>'
        ].join('\n');
        const file = path.join(folder, 'figure.html');
        fs.writeFileSync(file, html);
        const run = spawnSync(process.env.CONTROL_BROWSER_BIN, [
            '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
            '--user-data-dir=' + path.join(folder, 'profile'),
            '--virtual-time-budget=3000', '--window-size=760,900', '--dump-dom', pathToFileURL(file).href
        ], { encoding:'utf8', timeout:30000, maxBuffer:4*1024*1024 });
        assert.ifError(run.error);
        assert.equal(run.status, 0, run.stderr);
        const report = run.stdout.match(/<p id="browser-result"[^>]*>[\s\S]*?<\/p>/)?.[0] || 'Missing browser report';
        assert.match(report, /data-test-status="passed"/, report);
    } finally { fs.rmSync(folder, { recursive:true, force:true }); }
});
