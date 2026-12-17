'use strict';
// Official TM provisioning. Registry changes are restricted to disposable GitHub-hosted Windows CI.
const fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const crypto=require('node:crypto'), assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {meta}=require('./userscript-registry');
const scripts=['SharedMenuAllInOne','TranslationCrashGuard','FullscreenGameView','ResponsiveScrollIndicator','CodingOptimizer','NativeTranslationCoverageLab'];
const canary='// ==UserScript==\n// @name TM Managed CI Canary\n// @namespace tm-ci-managed\n// @version 1.0.0\n// @match http://127.0.0.1/*\n// @grant GM_info\n// @grant GM_setValue\n// @grant GM_getValue\n// @run-at document-end\n// ==/UserScript==\n(async()=>{try{const n=(await GM_getValue("count",0))+1;await GM_setValue("count",n);document.documentElement.dataset.tmManagedCanary=JSON.stringify({manager:GM_info.scriptHandler,version:GM_info.version,count:await GM_getValue("count",0)});}catch(e){document.documentElement.dataset.tmManagedError=String(e);}})();';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,label,timeout=120000){
  const end=Date.now()+timeout;
  while(Date.now()<end){const v=await fn();if(v)return v;await sleep(500);}
  throw Error('BLOCKED: '+label);
}
function buildPayload(root){
  const sources=[canary,...scripts.map(n=>fs.readFileSync(path.join(root,'src',n+'.user.js'),'utf8'))];
  const expected=sources.slice(1).map(s=>({name:meta(s,'name'),version:meta(s,'version'),namespace:meta(s,'namespace')}));
  const data={version:'1',scripts:sources.map((s,i)=>({name:meta(s,'name'),enabled:true,position:i+1,uuid:'934e2044-264c-4c7f-8300-'+String(i+1).padStart(12,'0'),source:Buffer.from(s,'utf8').toString('base64')}))};
  const bytes=Buffer.from(JSON.stringify(data),'utf8');
  return {bytes,expected,hash:'1:'+crypto.createHash('sha256').update(bytes).digest('hex')};
}
function reg(args){return execFileSync('reg.exe',args,{encoding:'utf8',windowsHide:true});}
function policyRoot(channel){return channel==='msedge'?'HKLM\\Software\\Policies\\Microsoft\\Edge':'HKLM\\Software\\Policies\\Google\\Chrome';}
async function provision(root,channel,evidence){
  assert(process.platform==='win32'&&process.env.GITHUB_ACTIONS==='true'&&process.env.RUNNER_ENVIRONMENT==='github-hosted','Refusing machine-wide policy outside disposable GitHub-hosted Windows');
  const id=channel==='msedge'?'iikmkjmpaadaobahmlepeloendndfphd':'dhdgffkkebhmkfjojejmpbldmpobfkfo';
  const update=channel==='msedge'?'https://edge.microsoft.com/extensionwebstorebase/v1/crx':'https://clients2.google.com/service/update2/crx';
  const payload=buildPayload(root);
  const requests=[];
  const server=http.createServer((req,res)=>{
    requests.push({url:req.url,time:new Date().toISOString()});
    if(req.url==='/tm.json'){
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      return res.end(payload.bytes);
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="en"><title>Managed userscript canary</title><main><h1>Extension execution check</h1><p>This local document verifies the script manager and persistent storage.</p></main></html>');
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port;
  const key=policyRoot(channel);
  const list=key+'\\ExtensionInstallForcelist';
  const item=key+'\\3rdparty\\extensions\\'+id+'\\jsonImport\\1';
  const add=(k,n,t,v)=>reg(['add',k,'/v',n,'/t',t,'/d',String(v),'/f']);
  const cleanup=async()=>{
    for(const args of [['delete',item,'/f'],['delete',list,'/v','9876','/f']])try{reg(args)}catch{}
    await new Promise(r=>server.close(r));
  };
  try{
    add(list,'9876','REG_SZ',id+';'+update);
    add(item,'hash','REG_SZ',payload.hash);
    add(item,'url','REG_SZ',origin+'/tm.json');
    add(item,'haltOnError','REG_DWORD',1);
    add(item,'installAsSystemScripts','REG_DWORD',0);
    evidence.provisioning={id,hash:payload.hash,bytes:payload.bytes.length,expected:payload.expected,requests,policy:reg(['query',item])};
    return {id,origin,expected:payload.expected,cleanup,requests};
  }catch(e){await cleanup();throw e;}
}
async function records(page){
  return page.evaluate(()=>{
    const request='managed-ci-'+Math.random().toString(36).slice(2);
    const values=[];const listener=e=>{try{const x=JSON.parse(e.detail);if(x.request===request)values.push(x);}catch{}};
    document.addEventListener('tm-webdiag:versions:response:v1',listener);
    document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1',{detail:request}));
    document.removeEventListener('tm-webdiag:versions:response:v1',listener);return values;
  });
}
async function verifyRegistry(page,expected){
  return wait(async()=>{
    const actual=await records(page);
    for(const e of expected){
      const found=actual.filter(x=>x.name===e.name&&x.version===e.version&&x.namespace===e.namespace&&x.bundledIn===null);
      assert(found.length<=1,'Duplicate execution: '+e.name);
      if(!found.length)return null;
    }
    assert(!actual.some(x=>x.name==='Translate Preformatted Text'&&x.bundledIn===null),'Standalone bundle duplicate');
    return actual;
  },'Exact repository userscript registry not observed',30000);
}
async function verifyManaged(context,scheme,managed,evidence,capture){
  const id=managed.id;
  const settings=await context.newPage();
  await settings.goto(scheme+'://policy/');
  await capture(settings,'managed-policy');
  await settings.goto(scheme+'://extensions/?id='+id);
  // Force installation is asynchronous. Reload the details page until it exists.
  await wait(async()=>{
    await settings.reload().catch(()=>{});
    const toggle=settings.locator('#allow-user-scripts');
    if(await toggle.count()){
      if(!await toggle.evaluate(el=>el.checked))await toggle.click({timeout:3000}).catch(()=>{});
      return toggle.evaluate(el=>el.checked).catch(()=>false);
    }
    return context.serviceWorkers().some(w=>w.url().startsWith('chrome-extension://'+id+'/'));
  },'Official extension not installed or permission toggle unavailable',150000);
  await capture(settings,'managed-extension-settings');await settings.close();
  const worker=await wait(()=>context.serviceWorkers().find(w=>w.url().startsWith('chrome-extension://'+id+'/')),'Official extension service worker missing',60000);
  worker.on('console',m=>{evidence.extensionConsole??=[];evidence.extensionConsole.push({type:m.type(),text:m.text()});});
  evidence.extension=await worker.evaluate(async()=>({id:chrome.runtime.id,version:chrome.runtime.getManifest().version,managed:await chrome.storage.managed.get(null)}));
  assert(evidence.extension.id===id);
  const version=evidence.extension.version.split('.').map(Number);
  assert(version[0]>5||version[0]===5&&version[1]>=5,'Managed provisioning requires Tampermonkey 5.5+');
  assert(evidence.extension.managed.jsonImport?.some(x=>x.hash===evidence.provisioning.hash),'Managed policy absent in real extension');
  await wait(()=>managed.requests.some(x=>x.url==='/tm.json'),'Tampermonkey did not fetch provisioning JSON',90000);
  const page=await context.newPage();
  try{
    // Refresh the local document until the extension finishes import. The canary must use real GM APIs.
    const first=await wait(async()=>{
      await page.goto(managed.origin+'/probe',{waitUntil:'load'});
      const v=await page.locator('html').getAttribute('data-tm-managed-canary',{timeout:3000});
      if(!v){await sleep(750);const retry=await page.locator('html').getAttribute('data-tm-managed-canary');return retry&&JSON.parse(retry);}
      return JSON.parse(v);
    },'Managed canary failed to execute',90000);
    assert.match(first.manager,/Tampermonkey/i);
    assert.equal(first.version,evidence.extension.version);
    await page.reload({waitUntil:'load'});
    const second=await wait(async()=>{const v=await page.locator('html').getAttribute('data-tm-managed-canary');return v&&JSON.parse(v);},'GM storage reload failed',15000);
    assert.equal(second.count,first.count+1);
    evidence.canary={first,second};
    evidence.localRegistry=await verifyRegistry(page,managed.expected.filter(e=>e.name!=='Coding Diff Optimizer'));
    await capture(page,'managed-canary');
    evidence.managedStatus='REAL_TM_EXECUTION_CONFIRMED';
    console.log('REAL_TM_EXECUTION_CONFIRMED',evidence.extension.version,JSON.stringify(evidence.canary));
  }finally{await capture(page,'managed-canary-final');await page.close();}
}
module.exports={buildPayload,provision,verifyManaged,verifyRegistry};

