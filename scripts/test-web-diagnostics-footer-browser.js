'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')); } catch (_) {}
const script = fs.readFileSync(process.env.WEBDIAG_TEST_SCRIPT || path.join(__dirname, '../src/WebDiagnostics.user.js'), 'utf8');

test('report footer fits under Smithsonian captured global button CSS', { skip: !chromium }, async () => {
    // Exact global button rule from the 2026-12-27 desktop diagnostic CSSOM.
    const css = '.button, button, input[type="submit"] { background: rgb(36, 36, 36); color: rgb(252, 252, 252); font-family: proxima-nova, sans-serif; font-size: 18px; font-weight: 700; line-height: 1.3; width: 100%; max-width: 300px; margin: 16px 0px; border: 0px; text-align: center; }';
    const browser = await chromium.launch({ headless: true, executablePath: process.env.EDGE_PATH || undefined });
    try {
        for (const width of [1272, 539, 288]) {
            const page = await browser.newPage({ viewport: { width, height: 588 } });
            // Replay only the captured rule; no requests reach the live site.
            await page.route('**/*', route => route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body><p>Diagnostic layout replay</p></body>'}));
            await page.goto('https://www.smithsonianmag.com/');
            await page.evaluate(() => {
                window.commands = [];
                window.GM_getValue = (_, fallback) => fallback;
                window.GM_setValue = () => {};
                window.GM_deleteValue = () => {};
                window.GM_xmlhttpRequest = opts => opts.onload({status:200,responseText:'{"ok":true,"authorized":true}'});
                window.GM_registerMenuCommand = (name, callback) => window.commands.push([name, callback]);
            });
            await page.addScriptTag({content:script});
            await page.evaluate(() => window.commands.find(([name]) => name.includes('直接開啟'))[1]());
            const geometry = await page.evaluate(() => {
                const rect = id => document.getElementById('tm-webdiag-'+id).getBoundingClientRect().toJSON();
                return {panel:rect('panel'), buttons:['submit','defer','success'].map(rect), close:rect('close')};
            });
            const {panel, buttons, close} = geometry;
            const detail = 'Width '+width+': '+JSON.stringify(geometry);
            assert(buttons.every(r => r.width >= 35 && r.left >= panel.left && r.right <= panel.right+1 && r.bottom <= panel.bottom+1 && r.top >= panel.top && Math.abs(r.top-buttons[0].top)<1), detail);
            assert(buttons[0].right <= buttons[1].left && buttons[1].right <= buttons[2].left && close.width < panel.width/2, detail);
            await page.close();
        }
    } finally { await browser.close(); }
});
