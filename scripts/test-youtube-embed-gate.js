const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');

const { createHarness } = require('./dom-harness');

const repoRoot = path.join(__dirname, '..');
const scriptPath = path.join(repoRoot, 'src', 'YouTubeTools.user.js');
const scriptContents = fs.readFileSync(scriptPath, 'utf8');

const EMBED_URL = 'https://www.youtube.com/embed/c-iDXpP4C8o?feature=oembed';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/150.0 Mobile Safari/537.36 EdgA/150.0';
const DESKTOP_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36';

function execute(url, options = {}) {
    const harness = createHarness({ url, readyState: 'loading' });
    harness.window.navigator = { userAgent: options.userAgent || DESKTOP_UA };
    harness.context.globalThis = harness.context;
    harness.context.global = harness.context;
    if (options.removeHead) harness.document.head = null;
    vm.runInNewContext(scriptContents, harness.context, { filename: scriptPath });
    return harness;
}

function embeddedStyles(harness) {
    return Array.from(harness.document.querySelectorAll('style'))
        .map(style => style.textContent || '')
        .filter(text => text.includes('tm-yt-embedded-landscape-rotated'));
}

describe('YouTube Tools embedded-frame gating', () => {
    test('desktop embed frames stay untouched: no style injected', () => {
        const harness = execute(EMBED_URL, { userAgent: DESKTOP_UA });
        assert.equal(embeddedStyles(harness).length, 0,
            'desktop embed frames must not receive the rotation style tag');
    });

    test('Android embed frames keep the rotation style tag', () => {
        const harness = execute(EMBED_URL, { userAgent: ANDROID_UA });
        assert.equal(embeddedStyles(harness).length, 1,
            'Android embed frames keep orientation support');
    });

    test('document_start injection without <head> does not throw', () => {
        const harness = execute(EMBED_URL, { userAgent: ANDROID_UA, removeHead: true });
        assert.equal(embeddedStyles(harness).length, 1,
            'style attaches to <html> when <head> is missing at injection time');
    });

    test('watch pages keep working on desktop', () => {
        const harness = execute('https://www.youtube.com/watch?v=zeWBx3AePow', { userAgent: DESKTOP_UA });
        const player = harness.document.createElement('div');
        player.className = 'html5-video-player';
        const video = harness.document.createElement('video');
        video.playbackRate = 1;
        player.appendChild(video);
        harness.appendToBody(player);
        harness.dispatchDocumentEvent('DOMContentLoaded');
        // The speed toolbar is created on the watch page for every platform.
        assert.ok(harness.document.getElementById('tm-yt-speed-overlay'),
            'watch page overlay must still mount on desktop');
    });
});