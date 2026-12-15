'use strict';
// Experimental real Edge translation probe. Never substitute a mock translator.
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { meta } = require('./userscript-registry');
const root = path.resolve(__dirname, '..');
const out = path.resolve('test-results/edge-translation');
const withTM = process.env.EDGE_WITH_TM === '1';
const id = 'iikmkjmpaadaobahmlepeloendndfphd';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, label, ms = 60000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (await fn()) return;
        await sleep(250);
    }
    throw Error('BLOCKED: ' + label);
}
async function records(page) {
    return page.evaluate(() => {
        const token = 'edge-probe-' + Math.random().toString(36).slice(2);
        const result = [];
        const listen = e => { const value = JSON.parse(e.detail); if (value.request === token) result.push(value); };
        document.addEventListener('tm-webdiag:versions:response:v1', listen);
        document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1', {detail:token}));
        document.removeEventListener('tm-webdiag:versions:response:v1', listen);
        return result;
    });
}
async function capture(page, prefix) {
    await page.screenshot({ path: path.join(out, prefix + '.png') }).catch(() => {});
    await page.content().then(html => fs.writeFileSync(path.join(out, prefix + '.html'), html)).catch(() => {});
}
async function install(context, origin) {
    await until(() => context.serviceWorkers().some(w => w.url().startsWith('chrome-extension://' + id + '/')),
        'official Edge Add-ons Tampermonkey service worker was not installed', 120000);
    const worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://' + id + '/'));
    console.log('Actual Tampermonkey manifest version:', await worker.evaluate(() => chrome.runtime.getManifest().version));
    const settings = await context.newPage();
    await settings.goto('edge://extensions/?id=' + id);
    await capture(settings, 'extension-settings');
    const toggle = settings.locator('#allow-user-scripts');
    if (await toggle.count()) {
        if (!await toggle.evaluate(e => e.checked)) await toggle.click();
        await until(() => toggle.evaluate(e => e.checked), 'Allow User Scripts is not enabled');
    }
    await settings.close();
    const names = ['SharedMenuAllInOne', 'TranslationCrashGuard', 'FullscreenGameView'];
    for (const name of names) {
        const page = await context.newPage();
        await page.goto(origin + '/installer');
        await page.getByRole('link', {name, exact:true}).click({noWaitAfter:true});
        let prompt;
        const selector = 'input.install, button.install, input[value="Install"], button:has-text("Install")';
        await until(async () => {
            for (const p of context.pages()) {
                if (p.url().startsWith('chrome-extension://' + id + '/') &&
                    await p.locator(selector).first().isVisible().catch(() => false)) {
                    prompt = p; return true;
                }
            }
            return false;
        }, 'real install UI for ' + name);
        await capture(prompt, 'install-' + name);
        await prompt.locator(selector).first().click({noWaitAfter:true});
        await until(async () => prompt.isClosed() ||
            !await prompt.locator(selector).first().isVisible().catch(() => false), 'install completion ' + name);
        if (!page.isClosed() && page !== prompt) await page.close();
    }
    return names;
}

async function snapshot(page, method, copy) {
    return page.evaluate(({method,copy}) => {
        const control = document.querySelector('#control-' + copy);
        const p = document.querySelector('#' + method + '-' + copy);
        const visible = el => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0 &&
                el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
        };
        const slots = [...(p?.querySelectorAll('[data-math]') || [])].map(s => {
            const output = s.querySelector('mjx-container, .katex, svg, img, .MathJax');
            const painted = output?.querySelector('svg, mjx-math, .katex-html') || output;
            return {id:s.dataset.math, tex:s.dataset.tex, text:s.textContent,
                visible:visible(s) && visible(painted), markup:output?.outerHTML || null,
                box:painted?.getBoundingClientRect().toJSON() || null};
        });
        return {control:control?.innerText || '', paragraph:p?.innerText || '', html:p?.outerHTML || '',
            slots, scrollY, viewport:innerHeight, lang:document.documentElement.lang};
    }, {method,copy});
}
const chinese = value => (value.match(/\p{Script=Han}/gu) || []).length >= 8;
async function main() {
    fs.mkdirSync(out, {recursive:true});
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-translate-'));
    const profile = path.join(dir, 'Default');
    fs.mkdirSync(profile);
    // Chromium-family preference candidates: Edge may differ; success requires actual translated text.
    fs.writeFileSync(path.join(profile, 'Preferences'), JSON.stringify({
        intl:{accept_languages:'zh-TW,zh', selected_languages:'zh-TW,zh'},
        translate:{enabled:true},
        translate_blocked_languages:['zh-TW','zh'],
        translate_whitelists:{en:'zh-TW'},
        translate_allowlists:{en:'zh-TW'},
        translate_recent_target:'zh-TW',
        translate_recent_targets:['zh-TW']
    }));
    const names = ['SharedMenuAllInOne','TranslationCrashGuard','FullscreenGameView'];
    const server = http.createServer((req,res) => {
        const name = names.find(n => req.url === '/' + n + '.user.js');
        if (name) {
            res.writeHead(200, {'Content-Type':'application/javascript'});
            return res.end(fs.readFileSync(path.join(root,'src',name+'.user.js')));
        }
        res.writeHead(200, {'Content-Type':'text/html'});
        res.end('<!doctype html><html lang="zh-TW"><title>Installer</title>' +
            names.map(n=>'<a href="/'+n+'.user.js">'+n+'</a><br>').join(''));
    });
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const origin = 'http://127.0.0.1:' + server.address().port;
    let context;
    const evidence = {withTM, cases:[], errors:[], console:[]};
    try {
        context = await chromium.launchPersistentContext(dir, {
            channel:'msedge', headless:false, viewport:{width:390,height:844},
            // Playwright default flags can disable browser UI features/extension loading.
            ignoreDefaultArgs:['--disable-extensions','--disable-component-extensions-with-background-pages',
                '--disable-background-networking','--disable-features=Translate',
                '--enable-automation'],
            args:['--lang=zh-TW','--no-first-run','--no-default-browser-check'],
        });
        const version = await context.newPage();
        await version.goto('edge://version/');
        evidence.browser = await version.locator('body').innerText();
        await capture(version,'edge-version');
        console.log(evidence.browser.slice(0,1800));
        await version.close();
        await context.tracing.start({screenshots:true,snapshots:true,sources:false});
        const installed = withTM ? await install(context, origin) : [];
        await runMath(context,installed||[],evidence,out,capture,false);
        const internals = await context.newPage();
        await internals.goto('edge://translate-internals/').catch(()=>{});
        await capture(internals,'translate-internals');
        assert(evidence.cases.some(x=>x.status!=='BLOCKED'),'Native Edge translation was not demonstrated in any math case');
        assert(!evidence.cases.some(x=>x.status==='BLOCKED'),'Some cases blocked; inspect artifacts');
    } finally {
        if(context) {
            for(const [i,p] of context.pages().entries()) if(!p.isClosed()) await capture(p,'final-'+i);
            await context.tracing.stop({path:path.join(out,'trace.zip')}).catch(()=>{});
            await context.close();
        }
        fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(evidence,null,2));
        await new Promise(r=>server.close(r));
        fs.rmSync(dir,{recursive:true,force:true});
    }
}
async function runMath(context,installed,evidence,out,capture,puppeteer){
        // Route only the checked-in public fixture document. Real library assets and
        // native Microsoft Translator requests are not mocked or intercepted.
        const base = 'https://christorng.idv.tw/TampermonkeyScripts/tests/MathTranslationStrategies/';
        // Use an independent origin when testing scripts excluded on christorng.idv.tw.
        const testBase = 'https://math-regression.example.com/';
        for (const engine of ['mathjax4-chtml','mathjax4-svg','katex']) {
            for (const method of ['siblings','protected']) {
                const label = engine + '-' + method;
                const page = await context.newPage();
                page.on('console', m=>evidence.console.push({label,type:m.type(),text:m.text()}));
                page.on('pageerror', e=>evidence.errors.push({label,error:String(e)}));
                const filename = 'inline-' + engine + '.html';
                if(puppeteer){
                    await page.setViewport({width:390,height:844});
                    const session=await page.createCDPSession();
                    const body=fs.readFileSync(path.join(root,'tests','MathTranslationStrategies',filename),'base64');
                    session.on('Fetch.requestPaused',async({requestId})=>{
                        await session.send('Fetch.fulfillRequest',{requestId,responseCode:200,
                            responseHeaders:[{name:'Content-Type',value:'text/html; charset=utf-8'}],body})
                            .catch(e=>evidence.errors.push(String(e)));
                    });
                    await session.send('Fetch.enable',{patterns:[{urlPattern:testBase+filename+'*',resourceType:'Document'}]});
                }else await page.route(testBase + filename + '*', route => route.fulfill({
                    contentType:'text/html; charset=utf-8',
                    body:fs.readFileSync(path.join(root,'tests','MathTranslationStrategies',filename),'utf8')
                }));
                const result = {label, fixture:base+filename, status:'BLOCKED'};
                evidence.cases.push(result);
                try {
                    await page.goto(testBase+filename+'?mode=focus&method='+method, {waitUntil:'domcontentloaded'});
                    if (installed.length) {
                        // Check actual script identity, not just extension installation.
                        for (const name of installed) {
                            const src = fs.readFileSync(path.join(root,'src',name+'.user.js'),'utf8');
                            const expected = {name:meta(src,'name'),version:meta(src,'version')};
                            await until(async () => (await records(page)).some(r =>
                                r.name===expected.name && r.version===expected.version && r.bundledIn===null),
                                'userscript not executing: '+name,20000);
                        }
                        result.registry = await records(page);
                    }
                    await until(() => page.evaluate(() =>
                        document.documentElement.dataset.inlineEngineState === 'rendered'),
                        'real math library did not render', 35000);
                    result.initial = await snapshot(page,method,'first');
                    await capture(page,label+'-initial');
                    await until(async () => chinese((await snapshot(page,method,'first')).control),
                        'native Edge translation not confirmed in the control paragraph', 45000);
                    await sleep(1500);
                    result.first = await snapshot(page,method,'first');
                    await capture(page,label+'-translated-first');
                    await page.evaluate(id=>document.getElementById(id).scrollIntoView({block:'center'}),method+'-second');
                    await until(async () => chinese((await snapshot(page,method,'second')).control),
                        'below-fold native Edge translation not confirmed',45000);
                    await sleep(1500);
                    result.second = await snapshot(page,method,'second');
                    await capture(page,label+'-translated-second');
                    const good = x => chinese(x.paragraph) && x.slots.length===3 &&
                        x.slots.every((s,i)=>s.visible && s.id===String(i));
                    // This is an automated indicator, not a semantic or pixel-perfect verdict.
                    result.status = good(result.first)&&good(result.second) ? 'VISIBLE_AND_TRANSLATED' : 'MATH_REGRESSION';
                } catch(e) {
                    result.error=String(e);
                    await capture(page,label+'-blocked');
                } finally {
                    console.log(label,result.status,result.error||'');
                    await page.close();
                    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(evidence,null,2));
                }
            }
        }
}
module.exports={runMath};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
