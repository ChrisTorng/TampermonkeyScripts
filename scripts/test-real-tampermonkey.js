'use strict';
// Real Tampermonkey installation: no page-side userscript injection or GM mocks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { test } = require('node:test');
const { meta } = require('./userscript-registry');
const root = path.resolve(__dirname, '..');
const extension = process.env.TM_EXTENSION_DIR;
const artifacts = path.resolve(process.env.TM_ARTIFACT_DIR || 'test-results/tampermonkey');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const source = name => fs.readFileSync(path.join(root, 'src', name + '.user.js'), 'utf8');

async function eventually(fn, label, timeout = 30000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
        const value = await fn();
        if (value) return value;
        await sleep(200);
    }
    throw Error('Timed out: ' + label);
}

async function run(t, names, viewport, callback) {
    assert(extension, 'Set TM_EXTENSION_DIR to the real unpacked Tampermonkey extension');
    const { chromium } = require('playwright');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-e2e-'));
    const output = path.join(artifacts, t.name.replace(/[^a-z0-9]+/gi, '-'));
    fs.mkdirSync(output, { recursive: true });
    const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
    assert(manifest.manifest_version === 3, 'Expected official MV3 Tampermonkey');
    const server = http.createServer((req, res) => {
        const name = names.find(n => req.url === '/' + n + '.user.js');
        if (name) {
            res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
            return res.end(source(name));
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><title>Local userscript installer</title>' +
            names.map(n => '<p><a href="/' + n + '.user.js">' + n + '</a></p>').join(''));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    let context;
    const log = [];
    try {
        context = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
            channel: 'chromium', headless: false, viewport, locale: 'en-US',
            args: ['--disable-extensions-except=' + path.resolve(extension),
                '--load-extension=' + path.resolve(extension), '--no-first-run',
                '--no-default-browser-check', '--lang=en-US'],
        });
        function monitor(page) {
            page.on('console', msg => log.push({ url: page.url(), type: msg.type(), text: msg.text() }));
            page.on('pageerror', error => log.push({ url: page.url(), error: String(error) }));
        }
        context.pages().forEach(monitor);
        context.on('page', monitor);
        await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
        const worker = await eventually(() => context.serviceWorkers().find(w =>
            w.url().startsWith('chrome-extension://')), 'extension service worker');
        const id = new URL(worker.url()).hostname;
        const info = await worker.evaluate(() => ({ manifest: chrome.runtime.getManifest(), name: chrome.i18n.getMessage('extName') }));
        assert.equal(info.manifest.version, manifest.version);
        console.log('Tampermonkey version:', manifest.version, 'extension:', id);
        const settings = await context.newPage();
        await settings.goto('chrome://extensions/?id=' + id);
        const toggle = settings.locator('#allow-user-scripts');
        await toggle.waitFor({ state: 'visible', timeout: 20000 });
        if (!await toggle.evaluate(e => e.checked)) await toggle.click();
        await eventually(() => toggle.evaluate(e => e.checked), 'Allow User Scripts enabled');
        await settings.screenshot({ path: path.join(output, 'extension-settings.png') });
        await settings.close();

        for (const name of names) {
            const installer = await context.newPage();
            await installer.goto(origin);
            // Browser navigation through a real .user.js link, not a storage import.
            await installer.getByRole('link', { name, exact: true }).click({ noWaitAfter: true });
            const ask = await eventually(async () => {
                for (const page of context.pages()) {
                    if (page.url().startsWith('chrome-extension://' + id + '/') &&
                        await page.locator('input.install, button.install, input[value="Install"], button:has-text("Install")').first().isVisible().catch(() => false)) {
                        return page;
                    }
                }
                return null;
            }, 'Tampermonkey install UI for ' + name, 60000);
            const button = ask.locator('input.install, button.install, input[value="Install"], button:has-text("Install")').first();
            await ask.screenshot({ path: path.join(output, 'install-' + name + '.png') });
            await button.click({ noWaitAfter: true, timeout: 30000 });
            await eventually(async () => ask.isClosed() ||
                !await button.isVisible().catch(() => false), 'installation completed for ' + name, 60000);
            if (!installer.isClosed() && installer !== ask) await installer.close();
        }
        const page = await context.newPage();
        // Saved/synthetic fixtures retain their real origin via Playwright routing.
        // No production page data, user credentials, or diagnostic reports are sent.
        await callback({ context, page, output });
        await page.screenshot({ path: path.join(output, 'result.png'), fullPage: true });
    } finally {
        if (context) {
            for (const [i, page] of context.pages().entries()) {
                if (!page.isClosed()) {
                    await page.screenshot({ path: path.join(output, 'final-' + i + '.png') }).catch(() => {});
                    await page.content().then(html => fs.writeFileSync(path.join(output, 'final-' + i + '.html'), html)).catch(() => {});
                }
            }
            await context.tracing.stop({ path: path.join(output, 'trace.zip') }).catch(() => {});
            await context.close();
        }
        fs.writeFileSync(path.join(output, 'console.json'), JSON.stringify(log, null, 2));
        await new Promise(resolve => server.close(resolve));
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

async function registry(page, name) {
    const script = source(name);
    const expected = { name: meta(script, 'name'), version: meta(script, 'version'), namespace: meta(script, 'namespace') };
    return eventually(async () => {
        const records = await page.evaluate(() => {
            const request = 'e2e-test-' + Math.random().toString(36).slice(2);
            const records = [];
            const listener = event => {
                const value = JSON.parse(event.detail);
                if (value.request === request) records.push(value);
            };
            document.addEventListener('tm-webdiag:versions:response:v1', listener);
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1', { detail: request }));
            document.removeEventListener('tm-webdiag:versions:response:v1', listener);
            return records;
        }).catch(() => []);
        const matches = records.filter(r => r.name === expected.name && r.namespace === expected.namespace &&
            r.version === expected.version && r.bundledIn === null);
        assert(matches.length <= 1, 'Duplicate execution of ' + name);
        return matches.length === 1 ? records : null;
    }, 'real userscript registry: ' + name);
}

function html(body) {
    return '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><body>' + body + '</body></html>';
}
const desktop = { width: 1280, height: 900 };
const narrow = { width: 390, height: 844 };
const redditPath = '/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/';
test('Real TM redirect and site matching with native navigation', { skip: !extension && !process.env.TM_E2E_REQUIRED }, async t => {
    await run(t, ['RedirectUrls', 'RedditHideAppPopup'], desktop, async ({ page }) => {
        await page.route('https://**/*', async route => {
            const url = new URL(route.request().url());
            if (url.hostname === 'old.reddit.com' || url.hostname === 'www.reddit.com') {
                const fixture = url.hostname === 'old.reddit.com' ?
                    'old.reddit.com_r_linux_comments_1puojsr_the_device_that_controls_my_insulin_pump_uses_the.html' :
                    'www.reddit.com_r_robotics_comments_1ps2aw1_in_china_robots_are_now_handling_the_solar_panels.html';
                if (route.request().isNavigationRequest()) {
                    // Redirect behavior only; do not replay active third-party page scripts.
                    const capture = fs.readFileSync(path.join(root, 'tests/RedirectUrls', fixture), 'utf8')
                        .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
                    return route.fulfill({ contentType: 'text/html', body: capture });
                }
            }
            if (url.hostname === 'arxiv.org' && route.request().isNavigationRequest()) {
                return route.fulfill({ contentType: 'text/html', body: html('<h1>arXiv replay</h1>') });
            }
            return route.abort();
        });
        const target = 'https://www.reddit.com' + redditPath;
        await page.goto('https://old.reddit.com' + redditPath).catch(e => { if (!String(e).includes('ERR_ABORTED')) throw e; });
        await page.waitForURL(target);
        await registry(page, 'RedditHideAppPopup');
        await page.goto('https://arxiv.org/abs/2402.07939v1').catch(e => { if (!String(e).includes('ERR_ABORTED')) throw e; });
        await page.waitForURL('https://arxiv.org/html/2402.07939v1');
    });
});
test('Real TM Reddit app popup and scroll recovery', { skip: !extension && !process.env.TM_E2E_REQUIRED }, async t => {
    await run(t, ['RedditHideAppPopup'], narrow, async ({ page }) => {
        await page.route('https://www.reddit.com/**', route => route.fulfill({
            contentType: 'text/html', body: html('<main style="height:2500px">Article</main><div id="app-upsell-blocking-bottom-sheet-direct">Get the Reddit app</div><dialog id="unrelated" open>Unrelated</dialog>')
        }));
        await page.goto('https://www.reddit.com/r/robotics/');
        await registry(page, 'RedditHideAppPopup');
        await eventually(() => page.locator('#app-upsell-blocking-bottom-sheet-direct').isHidden(), 'Reddit app prompt hidden');
        assert(await page.locator('#unrelated').isVisible(), 'Unrelated dialog must remain visible');
        await page.evaluate(() => window.scrollTo(0, 500));
        await eventually(() => page.evaluate(() => scrollY >= 400), 'native scrolling restored');
    });
});
test('Real TM bundle and fullscreen on narrow viewport', { skip: !extension && !process.env.TM_E2E_REQUIRED }, async t => {
    await run(t, ['SharedMenuAllInOne', 'FullscreenGameView', 'ResponsiveScrollIndicator'], narrow, async ({ page, output }) => {
        await page.route('https://tm-fixture.test/**', route => route.fulfill({
            contentType: 'text/html', body: fs.readFileSync(path.join(root, 'tests/ControlButtons/index.html'), 'utf8')
        }));
        await page.goto('https://tm-fixture.test/controls');
        const records = await registry(page, 'SharedMenuAllInOne');
        assert(!records.some(r => r.name === 'Translate Preformatted Text' && r.bundledIn === null), 'Standalone duplicate');
        const version = meta(source('SharedMenuAllInOne'), 'version');
        await page.locator('[id="tm-shared-menu-build-' + version + '"]').waitFor({ state: 'attached' });
        await registry(page, 'FullscreenGameView');
        await registry(page, 'ResponsiveScrollIndicator');
        const menu = page.locator('#tm-shared-floating-menu');
        await menu.waitFor({ state: 'visible' });
        assert.equal(await menu.count(), 1);
        await page.locator('[data-floating-toggle]').click();
        await page.screenshot({ path: path.join(output, 'menu-expanded.png') });
        const fullscreen = page.locator('#tm-fullscreen-game-view-button');
        await fullscreen.scrollIntoViewIfNeeded();
        await fullscreen.waitFor({ state: 'visible' });
        const box = await fullscreen.boundingBox();
        assert(box && box.width > 0 && box.height > 0);
        const hit = await page.evaluate(({ x, y }) => {
            const el = document.elementFromPoint(x, y);
            return !!el?.closest('#tm-fullscreen-game-view-button');
        }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
        assert(hit, 'Fullscreen control is not hit-testable');
        // Mobile-sized desktop Chromium is not Android Edge.
    });
});
