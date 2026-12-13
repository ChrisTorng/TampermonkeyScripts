'use strict';
// Run the entire Edge test in the SAME developer-tools session. An unpacked
// extension installed through Extensions.loadUnpacked may not survive restart.
const puppeteer = require('puppeteer-core');
const path = require('node:path');
const fs = require('node:fs');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const bound = (promise, ms=8000) => {
    let timer;
    return Promise.race([promise, new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Operation timed out')),ms)})]).finally(()=>clearTimeout(timer));
};
const NAME = 'Shared Floating Menu — All in One';
const probe = page => bound(page.evaluate(() => {
    const rows=[], nonce='native-e2e-'+Date.now();
    const handler=e=>{try{const r=JSON.parse(e.detail);if(r.request===nonce)rows.push(r)}catch{}};
    document.addEventListener('tm-webdiag:versions:response:v1',handler);
    document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1',{detail:nonce}));
    document.removeEventListener('tm-webdiag:versions:response:v1',handler);
    return {rows,menu:!!document.getElementById('tm-shared-floating-menu'),
        ocr:!!document.getElementById('tm-image-ocr-all'),heartbeat:window.tmTest||null};
}),6000);

async function enableUserScripts(browser, worker, id) {
    const allowed=()=>bound(worker.evaluate(async()=>{try{await chrome.userScripts.getScripts();return true}catch{return false}}),5000);
    if(await allowed())return;
    const page=await browser.newPage();
    try {
        for(const url of ['edge://extensions/?id='+id,'edge://extensions/']){
            await page.goto(url,{waitUntil:'domcontentloaded',timeout:15000});
            await sleep(800);
            const changed=await page.evaluate(()=>{
                function all(root){return [...root.querySelectorAll('*')].flatMap(e=>e.shadowRoot?[e,...all(e.shadowRoot)]:[e])}
                const elements=all(document);
                const row=elements.find(e=>['allow-user-scripts','allowUserScripts','devMode'].includes(e.id));
                if(!row)return false;
                const toggle=row.shadowRoot?.querySelector('cr-toggle')||row.querySelector('cr-toggle')||row;
                if(!toggle.checked&&toggle.getAttribute('aria-pressed')!=='true')toggle.click();
                return true;
            });
            console.log('User scripts settings:',url,changed);
            for(let i=0;i<12;i++){if(await allowed())return;await sleep(250)}
        }
        throw Error('Allow User Scripts not enabled');
    }finally{await page.close()}
}

async function install(browser, origin, url) {
    const page=await browser.newPage();
    await page.goto(origin+'options.html#nav=utils',{waitUntil:'domcontentloaded',timeout:15000});
    const field=await page.waitForSelector('input[id$="_url"]',{visible:true,timeout:15000});
    await field.type(url);
    const clicked=await field.evaluate(e=>{
        for(let p=e.parentElement,i=0;p&&i<4;p=p.parentElement,i++){
            const b=[...p.querySelectorAll('button,input[type=button],input[type=submit]')].find(b=>b.getClientRects().length&&/^(Install|Import)$/i.test((b.innerText||b.value||b.title||'').trim()));
            if(b){b.click();return true}
        }
        return false;
    });
    if(!clicked)throw Error('Utilities Install button not found');
    const deadline=Date.now()+25000;
    while(Date.now()<deadline){
        for(const tab of await browser.pages()){
            if(!tab.url().startsWith(origin)||!/(ask\.html|confirm)/.test(tab.url()))continue;
            const button=await tab.$('input.install,button.install,input[value="Install"],input[value="Reinstall"],input[value="Update"]');
            if(button&&await button.evaluate(b=>!!b.getClientRects().length)){
                await button.click(); console.log('Confirmed:',url); await sleep(1200);return;
            }
        }
        await sleep(250);
    }
    throw Error('Installation confirmation not found: '+url);
}

async function measure(browser, config, kind){
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e).slice(0,300)));
    const session=await page.createCDPSession();
    await session.send('Performance.enable');
    const result={fixture:kind,version:config.expected,status:'FAIL',pageErrors:errors};
    try{
        let target=config.base+'/fixture/'+kind;
        if(kind==='github'){
            target='https://github.com/deepbeepmeep/WanGP/blob/main/docs/SPATIAL_UPSAMPLERS.md';
            const html=await (await fetch(config.base+'/fixture/github')).text();
            await page.setRequestInterception(true);
            page.on('request',r=>{
                if(r.url()===target)void r.respond({status:200,contentType:'text/html',body:html}).catch(()=>{});
                else if(r.url().startsWith('https://github.com/'))void r.abort().catch(()=>{});
                else void r.continue().catch(()=>{});
            });
        }
        const started=Date.now();
        await page.goto(target,{waitUntil:'load',timeout:15000});
        result.loadSeconds=(Date.now()-started)/1000;
        const expected=config.expectedCompanions[kind]||{};
        let ready=false, state;
        const deadline=Date.now()+15000;
        do{
            state=await probe(page);
            result.observedVersions=state.rows.filter(r=>r.name===NAME&&!r.bundledIn).map(r=>r.version);
            result.ocrRegistrations=state.rows.filter(r=>r.name==='Image Text OCR');
            result.ocrMenuPresent=state.ocr;
            result.menuPresent=state.menu;
            result.observedScripts=state.rows.map(r=>r.name);
            ready=result.observedVersions.length===1&&result.observedVersions[0]===config.expected&&state.menu&&
                (!config.expectedOcr||(result.ocrRegistrations.length===1&&state.ocr))&&
                Object.entries(expected).every(([name,version])=>state.rows.some(r=>r.name===name&&r.version===version&&!r.bundledIn));
            if(!ready)await sleep(250);
        }while(!ready&&Date.now()<deadline);
        if(!ready)throw Error('Missing expected runtime registrations or menu');
        const metrics=async()=>Object.fromEntries((await bound(session.send('Performance.getMetrics'),6000)).metrics.map(m=>[m.name,m.value]));
        await sleep(1000);
        let previous=await metrics();
        const begin=await probe(page);
        const samples=[];
        for(let i=0;i<5;i++){
            const t=Date.now();await sleep(1500);
            const current=await metrics();state=await probe(page);
            samples.push(+((current.TaskDuration-previous.TaskDuration)/((Date.now()-t)/1000)).toFixed(3));
            previous=current;
        }
        result.mainThreadBusyFractions=samples;
        result.heartbeatDelta=(state.heartbeat?.beats||0)-(begin.heartbeat?.beats||0);
        result.maxHeartbeatGapMs=state.heartbeat?.maxGap;
        if(samples.some((v,i)=>i&&v>.8&&samples[i-1]>.8))throw Error('Sustained renderer main-thread saturation');
        if(result.heartbeatDelta<15)throw Error('Page heartbeat stalled');
        result.status='PASS';
    }catch(e){result.error=String(e)}
    finally{console.log(JSON.stringify(result));try{await bound(page.close(),5000)}catch{}}
    return result;
}

async function main(){
    const [executablePath,userDataDir,extensionDir,configPath]=process.argv.slice(2);
    if(!configPath||fs.existsSync(userDataDir))throw Error('Fresh test profile and configuration required');
    const config=JSON.parse(fs.readFileSync(configPath,'utf8'));
    const browser=await puppeteer.launch({executablePath,userDataDir,headless:false,pipe:true,
        enableExtensions:true,args:['--no-first-run','--lang=en-US'],timeout:60000});
    try{
        const installed=await browser.installExtension(path.resolve(extensionDir));
        const id=typeof installed==='string'?installed:installed.id;
        console.log('Developer-tools installation:',id);
        if(!id||!/^[a-p]{32}$/.test(id))throw Error('Extension installation did not return an ID');
        const origin='chrome-extension://'+id+'/';
        const ui=await browser.newPage();
        await ui.goto(origin+'options.html',{waitUntil:'domcontentloaded',timeout:15000});
        const target=await browser.waitForTarget(t=>t.type()==='service_worker'&&t.url().startsWith(origin),{timeout:25000});
        const worker=await target.worker();
        if(!worker)throw Error('Extension worker not accessible');
        const runtime=await worker.evaluate(()=>({name:chrome.runtime.getManifest().name.replace(/__MSG_(.+?)__/g,(_,key)=>chrome.i18n.getMessage(key)),version:chrome.runtime.getManifest().version}));
        console.log('Running extension:',JSON.stringify(runtime));
        if(!/Tampermonkey/i.test(runtime.name)||runtime.version!==config.expectTm)throw Error('Unexpected extension identity');
        await enableUserScripts(browser,worker,id);
        for(const filename of config.filenames)await install(browser,origin,config.base+'/'+filename);
        const results=[];
        for(const kind of ['plain','images','dynamic','github']){
            results.push(await measure(browser,config,kind));
            if(results.at(-1).status!=='PASS')break;
        }
        fs.writeFileSync(config.output,JSON.stringify({extension:runtime,browser:config.browser,results},null,2));
        process.exitCode=results.length===4&&results.every(r=>r.status==='PASS')?0:1;
    }finally{try{await bound(browser.close(),8000)}catch{}}
}
main().catch(e=>{console.error(e);process.exitCode=2});
