'use strict';
// Only for a fresh, disposable CI browser profile. Use the browser's
// documented developer-tools extension installation API.
const puppeteer = require('puppeteer-core');
const path = require('node:path');
const fs = require('node:fs');

async function main() {
    const [executablePath, userDataDir, extensionDir] = process.argv.slice(2);
    if (!executablePath || !userDataDir || !extensionDir) throw Error('Expected executable, profile and extension paths');
    if (fs.existsSync(userDataDir)) throw Error('Refusing to bootstrap an existing profile');
    const browser = await puppeteer.launch({
        executablePath, userDataDir, headless: false, pipe: true,
        enableExtensions: true, args: ['--no-first-run', '--lang=en-US'],
        timeout: 60000,
    });
    try {
        const installed = await browser.installExtension(path.resolve(extensionDir));
        const id = typeof installed === 'string' ? installed : installed.id;
        console.log('Developer-tools installation:', id);
        if (!id || !/^[a-p]{32}$/.test(id)) throw Error('Extension installation did not return an ID');
        console.log(JSON.stringify({extensionId:id}));
    } finally {
        await browser.close();
    }
}
main().catch(error => { console.error(error); process.exitCode=1; });
