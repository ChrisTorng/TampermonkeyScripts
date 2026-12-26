'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

for (const script of ['ImageTextOCR', 'SharedMenuAllInOne']) {
test(script + ' starts OCR even when fit-to-window shrinks a native PNG', {
    skip: !process.env.OCR_PLAYWRIGHT && 'Set OCR_PLAYWRIGHT=1 with Playwright installed'
}, async () => {
    const browser = await require('playwright').chromium.launch({
        executablePath: process.env.CONTROL_BROWSER_BIN || undefined
    });
    try {
        const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const images = {};
        for (const [width, height] of [[300,300],[2400,200],[240,3600]]) {
            images['/'+width+'.png'] = await page.evaluate(([w,h]) => {
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').fillText('Chart data', 10, 15);
                return canvas.toDataURL().split(',')[1];
            }, [width,height]);
        }
        await page.route('https://fixture.test/**', route => {
            const png = images[new URL(route.request().url()).pathname];
            if (route.request().url().endsWith('/article')) return route.fulfill({
                contentType:'text/html',body:'<!doctype html><body><img width="360" height="30" src="/2400.png"></body>'
            });
            return png ? route.fulfill({contentType:'image/png',body:Buffer.from(png,'base64')}) : route.abort();
        });
        // Only the worker is stubbed. Chromium owns the image document and layout.
        await page.addInitScript(() => {
            window.starts = 0;
            window.Tesseract = {createWorker:async () => { window.starts++; throw Error('Test stop'); }};
        });
        await page.addInitScript({path:path.resolve(__dirname,'../src/'+script+'.user.js')});
        for (const url of Object.keys(images)) {
            await page.goto('https://fixture.test'+url);
            assert.equal(await page.evaluate(() => document.contentType),'image/png');
            await page.waitForFunction(() => window.starts > 0, null, {timeout:3000}).catch(()=>{});
            const result = await page.evaluate(() => [document.images[0].width,document.images[0].height,
                document.querySelectorAll('[data-direct-image] button').length, window.starts]);
            assert.deepEqual(errors,[]);
            assert.deepEqual(result.slice(2),[1,1],url+' rendered at '+result.slice(0,2).join('x'));
        }
        await page.goto('https://fixture.test/article');
        await page.waitForTimeout(500);
        assert.equal(await page.evaluate(() => window.starts),0);
        assert.equal(await page.locator('[data-tm-image-ocr="controls"]').count(),0);
    } finally {
        await browser.close();
    }
});
}
