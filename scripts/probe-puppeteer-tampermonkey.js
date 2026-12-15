'use strict';
// Real TM bootstrap. Based on the official Puppeteer extension testing guide
// and SourceMonkey tests/harness/install-in-tampermonkey.spec.ts.
// The browser executes the original scripts through TM; no GM mocks or page injection.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {buildPayload}=require('./managed-tampermonkey');
const {meta}=require('./userscript-registry');
const root=path.resolve(__dirname,'..');
const out=path.resolve(process.env.TM_BOOTSTRAP_ARTIFACTS||'test-results/puppeteer-tm');
const profile=path.resolve(process.env.TM_TEST_PROFILE||fs.mkdtempSync(path.join(os.tmpdir(),'tm-puppeteer-')));
const extension=path.resolve(process.env.TM_EXTENSION_DIR||'missing-extension');
const channel=process.env.NATIVE_BROWSER||'chrome';
const scheme=channel==='msedge'?'edge':'chrome';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const evidence={channel,profile,extension,stages:[],errors:[],installed:[]};
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'bootstrap.json'),JSON.stringify(evidence,null,2));
function stage(name,details={}){evidence.stages.push({name,...details});console.log(name,JSON.stringify(details));save();}
async function wait(fn,label,ms=30000){
  const end=Date.now()+ms;
  while(Date.now()<end){const v=await fn();if(v)return v;await sleep(250);}
  throw Error('BLOCKED: '+label);
}
async function capture(page,label){
  await page.screenshot({path:path.join(out,label+'.png'),timeout:5000}).catch(()=>{});
  await page.content().then(s=>fs.writeFileSync(path.join(out,label+'.html'),s)).catch(()=>{});
}
async function canary(page,origin){
  await page.goto(origin+'/probe',{waitUntil:'load'});
  return wait(()=>page.evaluate(()=>{
    const v=document.documentElement.dataset.tmManagedCanary;
    return v&&JSON.parse(v);
  }),'canary not executing through real Tampermonkey',25000);
}
async function registry(page,expected){
  return wait(async()=>{
    const actual=await page.evaluate(()=>{
      const request='puppeteer-tm-'+Math.random().toString(36).slice(2);
      const records=[];
      const listener=e=>{try{const v=JSON.parse(e.detail);if(v.request===request)records.push(v);}catch{}};
      document.addEventListener('tm-webdiag:versions:response:v1',listener);
      document.dispatchEvent(new CustomEvent('tm-webdiag:versions:request:v1',{detail:request}));
      document.removeEventListener('tm-webdiag:versions:response:v1',listener);
      return records;
    });
    for(const e of expected){
      const a=actual.filter(x=>x.name===e.name&&x.version===e.version&&x.namespace===e.namespace&&x.bundledIn===null);
      assert(a.length<=1,'Duplicate script: '+e.name);
      if(!a.length)return null;
    }
    assert(!actual.some(x=>x.name==='Translate Preformatted Text'&&x.bundledIn===null),'Standalone bundle duplicate');
    return actual;
  },'Exact version registry not observed',30000);
}
// SourceMonkey docs/sm-dev-tampermonkey.md, tested upstream with TM 5.5.1.
// Use only TM's own dashboard in the isolated profile. Verify persisted source.
async function install(dashboard,source){
  const name=meta(source,'name'),version=meta(source,'version'),namespace=meta(source,'namespace');
  const result=await dashboard.evaluate(async ({name,namespace,source})=>{
    const call=async(method,args)=>{
      let timer;
      try{return await Promise.race([chrome.runtime.sendMessage({method,...args}),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(method+' timed out for '+name)),30000);})]);}
      finally{clearTimeout(timer);}
    };
    const list=async()=>{
      const {items}=await call('loadTree',{referrer:'options.scripts.userscripts',complete:true});
      return items.filter(x=>x.uuid&&x.name===name&&x.namespace===namespace);
    };
    const old=await list();
    if(old.length>1)throw Error('Duplicate '+name);
    const saved=await call('saveScript',{...(old.length?{uuid:old[0].uuid}:{uuid:'new',new_script:true}),code:source,reload:false});
    if(!saved?.uuid)throw Error('No saveScript uuid for '+name);
    const rows=await list(),row=rows[0];
    const normalize=s=>s.replace(/\r\n/g,'\n');
    return {unique:rows.length===1&&row.uuid===saved.uuid,enabled:row?.enabled,version:row?.version,
      exact:!!row&&normalize(row.code)===normalize(source)};
  },{name,namespace,source});
  stage('TM_READBACK',{name,...result});
  assert(result.unique&&result.enabled&&result.exact&&result.version===version,'TM save mismatch: '+name);
  evidence.installed.push({name,version});save();
}
function controls(){
  const elements=[];
  function walk(root){
    for(const e of root.querySelectorAll('*')){
      if(e.shadowRoot)walk(e.shadowRoot);
      if(e.matches('cr-toggle,input[type=checkbox],[role=switch],[role=checkbox],#allow-user-scripts')&&e.getBoundingClientRect().width)elements.push(e);
    }
  }
  walk(document);
  return elements.map(e=>({id:e.id,tag:e.localName,label:e.getAttribute('aria-label')||e.labels?.[0]?.innerText||e.parentElement?.innerText?.slice(0,120),checked:e.checked??e.getAttribute('aria-checked')}));
}
async function enable(settings){
  await settings.bringToFront();
  if(channel==='msedge'){
    // Edge renders extension details inside a closed root-app shadow tree.
    const cdp=await settings.createCDPSession();
    const switches=async()=>{
      const {nodes}=await cdp.send('Accessibility.getFullAXTree');
      return nodes.filter(n=>['switch','checkbox','togglebutton'].includes(n.role?.value))
        .map(n=>({name:n.name?.value,id:n.backendDOMNodeId,checked:n.properties?.find(p=>p.name==='checked')?.value.value}));
    };
    const find=async()=>(await switches()).find(n=>/allow user scripts/i.test(n.name));
    let toggle;
    try{toggle=await wait(find,'Edge Allow User Scripts switch',12000);}
    finally{stage('EDGE_SWITCHES',{switches:await switches()});}
    if(String(toggle.checked)==='false'){
      const backendNodeId=toggle.id;
      await cdp.send('DOM.scrollIntoViewIfNeeded',{backendNodeId});
      const {model}=await cdp.send('DOM.getBoxModel',{backendNodeId});
      const [x,y,,,right,bottom]=model.border;
      await settings.mouse.click((x+right)/2,(y+bottom)/2);
    }
    await wait(async()=>String((await find())?.checked)==='true','Edge switch not enabled',8000);
    return stage('EDGE_USER_SCRIPTS_ENABLED');
  }
  await sleep(1800);
  stage('SETTINGS',{controls:await settings.evaluate(controls),text:await settings.evaluate(()=>document.body.innerText.slice(0,1200))});
  const handle=await settings.evaluateHandle(()=>{
    const candidates=[];
    function walk(root){
      for(const e of root.querySelectorAll('*')){
        if(e.shadowRoot)walk(e.shadowRoot);
        if(!e.getBoundingClientRect().width)continue;
        if(e.id==='allow-user-scripts'||(e.matches('cr-toggle,input,[role=switch],[role=checkbox],button')&&
          /allow user scripts/i.test([e.getAttribute('aria-label'),e.labels?.[0]?.innerText,e.parentElement?.innerText?.slice(0,100)].join(' '))))candidates.push(e);
      }
    }
    walk(document);
    const row=candidates.find(e=>e.id==='allow-user-scripts')||candidates[0];
    return row?.shadowRoot?.querySelector('cr-toggle')||row;
  });
  if(!handle.asElement())return stage('NO_TOGGLE_CHECK_API');
  const before=await handle.evaluate(e=>e.checked??e.getAttribute('aria-checked')==='true');
  if(!before)await handle.asElement().click();
  await sleep(800);
  stage('SETTINGS_AFTER',{before,controls:await settings.evaluate(controls)});
}
async function main(){
  assert(process.env.TM_EXTENSION_DIR,'Set TM_EXTENSION_DIR to an unpacked official CRX');
  const manifest=JSON.parse(fs.readFileSync(path.join(extension,'manifest.json'),'utf8'));
  assert.equal(manifest.manifest_version,3);
  assert(manifest.permissions?.includes('userScripts')||manifest.optional_permissions?.includes('userScripts'),'Expected TM MV3 userScripts permission');
  // Never use a normal/personal profile: an existing directory must contain our own marker.
  fs.mkdirSync(profile,{recursive:true});
  const marker=path.join(profile,'.tm-test-profile');
  assert(fs.existsSync(marker)||fs.readdirSync(profile).length===0,'Refusing an existing non-test profile');
  fs.writeFileSync(marker,'Dedicated test profile only\n');
  const pref=path.join(profile,'Default','Preferences');
  if(!fs.existsSync(pref)){
    fs.mkdirSync(path.dirname(pref),{recursive:true});
    fs.writeFileSync(pref,JSON.stringify({intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']}));
  }
  const puppeteer=require('puppeteer');
  const executable=process.env.NATIVE_BROWSER_EXE||await puppeteer.executablePath();
  evidence.packageVersion=manifest.version;evidence.executable=executable;
  const payload=buildPayload(root);
  const sources=JSON.parse(payload.bytes).scripts.map(x=>Buffer.from(x.source,'base64').toString('utf8'));
  const server=http.createServer((req,res)=>{
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="en"><title>TM canary</title><main><p>This local document tests Tampermonkey script execution and persistent storage.</p></main></html>');
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    // Google official extension testing API. The debugging pipe is local only.
    // Unsafe extension debugging is restricted to this dedicated isolated profile.
    browser=await puppeteer.launch({executablePath:executable,userDataDir:profile,headless:false,pipe:true,enableExtensions:true,
      ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation','--disable-features=Translate'],
      args:['--enable-unsafe-extension-debugging','--no-first-run','--no-default-browser-check','--lang=en-US']});
    const id=await browser.installExtension(extension);
    stage('EXTENSION_LOADED',{id,packageVersion:manifest.version,browser:await browser.version()});
    const settings=await browser.newPage();
    try{
      await settings.goto(scheme+'://extensions/?id='+id);
      await enable(settings);
    }finally{await capture(settings,'extension-settings');await settings.close();}
    const dashboard=await browser.newPage();
    try{
      await dashboard.goto('chrome-extension://'+id+'/options.html#nav=dashboard');
      const info=await dashboard.evaluate(()=>({id:chrome.runtime.id,version:chrome.runtime.getManifest().version,userScripts:typeof chrome.userScripts?.getScripts}));
      assert.equal(info.id,id);assert.equal(info.version,manifest.version);
      await dashboard.evaluate(async()=>{await chrome.userScripts.getScripts();});
      stage('REAL_EXTENSION_API_CONFIRMED',info);
    }finally{await capture(dashboard,'dashboard-before');}
    // Canary first; separate environment failure from production script failures.
    const page=await browser.newPage();
    try{
      await install(dashboard,sources[0]);
      const first=await canary(page,origin),second=await canary(page,origin);
      assert.match(first.manager,/Tampermonkey/i);assert.equal(first.version,manifest.version);
      assert.equal(second.count,first.count+1);
      evidence.canary={first,second};
      stage('REAL_TM_EXECUTION_CONFIRMED',evidence.canary);
      for(let i=1;i<sources.length;i++)await install(dashboard,sources[i]);
      const last=await canary(page,origin);
      evidence.registry=await registry(page,payload.expected.filter(e=>e.name!=='Coding Diff Optimizer'));
      stage('PRODUCTION_REGISTRY_CONFIRMED',{count:evidence.registry.length,last});
      await capture(page,'registry');
    }finally{await capture(page,'canary-final');await page.close();}
    await browser.close();browser=null;
    // Reopen the same dedicated profile as a normal browser and attach via Playwright CDP.
    // This is an independent restart check: no Puppeteer extension loading or reinstallation.
    stage('RESTARTING_FOR_NATIVE_TRANSLATION');
    const result=await new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,[path.join(__dirname,'probe-native-browser-translation.js')],{
      stdio:'inherit',env:{...process.env,NATIVE_BROWSER:channel,NATIVE_BROWSER_EXE:executable,
        NATIVE_WITH_TM:'0',NATIVE_REUSE_TM_PROFILE:profile,NATIVE_EXPECTED_TM_ID:id,NATIVE_EXPECTED_TM_VERSION:manifest.version,
        NATIVE_PROBE_ORIGIN:origin,NATIVE_ARTIFACT_DIR:path.join(out,'native')}});
      const timer=setTimeout(()=>{child.kill();reject(Error('Native probe timed out'));},500000);
      child.once('error',e=>{clearTimeout(timer);reject(e);});
      child.once('exit',code=>{clearTimeout(timer);resolve(code);});
    });
    evidence.nativeExit=result;
    assert.equal(result,0,'Native translation or restart validation did not pass');
    stage('NATIVE_TRANSLATION_PASSED');
  }finally{
    if(browser)await browser.close().catch(()=>{});
    await new Promise(r=>server.close(r));save();
  }
}
main().catch(e=>{evidence.errors.push(String(e));save();console.error(e);process.exitCode=1;});
