'use strict';
// Real TM bootstrap. Based on the official Puppeteer extension testing guide
// and SourceMonkey tests/harness/install-in-tampermonkey.spec.ts.
// The browser executes the original scripts through TM; no GM mocks or page injection.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {buildPayload}=require('./managed-tampermonkey');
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
  let last=Date.now();
  return wait(async()=>{
    if(Date.now()-last>4500){await page.reload({waitUntil:'load'});last=Date.now();}
    return page.evaluate(()=>{
    const v=document.documentElement.dataset.tmManagedCanary;
    return v&&JSON.parse(v);
  });},'canary not executing through real Tampermonkey',25000);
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
const {install}=require('./tm-dashboard');
async function enable(settings){
  await settings.bringToFront();
  if(process.env.BROWSER_VARIANT==='cft'){
    const locate=()=>settings.evaluate(()=>{
      const row=document.querySelector('extensions-manager')?.shadowRoot?.querySelector('extensions-detail-view')?.shadowRoot?.querySelector('#allow-user-scripts');
      if(!row||!row.getBoundingClientRect().width)return null;
      row.scrollIntoView({block:'center'});
      const rect=row.getBoundingClientRect();
      return {checked:row.checked,x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    });
    const row=await wait(locate,'Chrome extension details');
    if(!row.checked)await settings.mouse.click(row.x,row.y);
    await wait(async()=>(await locate())?.checked,'Chrome user scripts');
    return stage('USER_SCRIPTS_ENABLED');
  }
  {
    // Edge renders extension details inside a closed root-app shadow tree.
    const cdp=await settings.createCDPSession();
    const switches=async()=>{
      const {nodes}=await cdp.send('Accessibility.getFullAXTree');
      const byId=new Map(nodes.map(n=>[n.nodeId,n]));
      const toggles=nodes.filter(n=>['switch','checkbox','togglebutton','button'].includes(n.role?.value)&&n.properties?.some(p=>p.name==='checked'));
      const ancestors=node=>{
        const ids=[];
        for(let n=node;n;n=byId.get(n.parentId))ids.push(n.nodeId);
        return ids;
      };
      const label=nodes.find(n=>/^allow user scripts$/i.test(n.name?.value?.trim()));
      // Edge may expose a separate StaticText label and an unnamed switch.
      // Select only a unique control in the nearest common accessibility group.
      const row=label&&ancestors(label).map(id=>toggles.filter(t=>ancestors(t).includes(id))).find(a=>a.length);
      const entries=await Promise.all(toggles.map(async n=>{
        const id=n.backendDOMNodeId;
        const box=await cdp.send('DOM.getBoxModel',{backendNodeId:id}).catch(()=>null);
        return {name:n.name?.value||((row?.length===1&&row[0]===n)?label.name.value:''),id,
          checked:n.properties?.find(p=>p.name==='checked')?.value.value,y:box?.model.border[1]};
      }));

      if(label&&!entries.some(e=>/allow user scripts/i.test(e.name))){
        const box=await cdp.send('DOM.getBoxModel',{backendNodeId:label.backendDOMNodeId}).catch(()=>null);
        const aligned=entries.filter(e=>box&&Math.abs(e.y-box.model.border[1])<16);
        if(aligned.length===1)aligned[0].name=label.name.value;
      }
      return entries;
    };
    const find=async()=>(await switches()).find(n=>/allow user scripts/i.test(n.name));
    let toggle;
    try{toggle=await wait(find,'Allow User Scripts switch',12000);}
    finally{stage('BROWSER_SWITCHES',{switches:await switches()});}
    if(String(toggle.checked)==='false'){
      const backendNodeId=toggle.id;
      await cdp.send('DOM.scrollIntoViewIfNeeded',{backendNodeId});
      const {model}=await cdp.send('DOM.getBoxModel',{backendNodeId});
      const [x,y,,,right,bottom]=model.border;
      await settings.mouse.click((x+right)/2,(y+bottom)/2);
    }
    await wait(async()=>String((await find())?.checked)==='true','Browser switch not enabled',8000);
    return stage('USER_SCRIPTS_ENABLED');
  }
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
    const ignored=(await puppeteer.defaultArgs({headless:false,enableExtensions:true})).filter(x=>x.startsWith('--disable-features=')&&x.includes('Translate'));
    const launch=()=>puppeteer.launch({executablePath:executable,userDataDir:profile,headless:false,protocolTimeout:45000,pipe:true,enableExtensions:true,
      ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation',...ignored],
      args:['--enable-unsafe-extension-debugging','--no-first-run','--no-default-browser-check','--lang=en-US',...ignored.map(x=>'--disable-features='+x.replace('--disable-features=','').split(',').filter(v=>v!=='Translate').join(','))]});
    browser=await launch();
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
      evidence.installed.push(await install(dashboard,sources[0],stage));
      stage('TM_REGISTERED',{scripts:await dashboard.evaluate(async()=>(await chrome.userScripts.getScripts()).map(x=>x.id))});
      const first=await canary(page,origin),second=await canary(page,origin);
      assert.match(first.manager,/Tampermonkey/i);assert.equal(first.version,manifest.version);
      assert.equal(second.count,first.count+1);
      evidence.canary={first,second};
      stage('REAL_TM_EXECUTION_CONFIRMED',evidence.canary);
      for(let i=1;i<sources.length;i++)evidence.installed.push(await install(dashboard,sources[i],stage));
      const last=await canary(page,origin);
      evidence.registry=await registry(page,payload.expected.filter(e=>e.name!=='Coding Diff Optimizer'));
      stage('PRODUCTION_REGISTRY_CONFIRMED',{count:evidence.registry.length,last});
      await capture(page,'registry');
    }finally{await capture(page,'canary-final');await page.close();}
    evidence.live={cases:[],errors:[]};
    try{
      await require('./probe-native-browser-translation').runCases(browser,payload.expected,evidence.live,capture,save);
      stage('IN_SESSION_NATIVE_PASSED');
    }catch(error){stage('IN_SESSION_NATIVE_FAILED',{error:String(error)});}
    if(process.env.NATIVE_WOLFRAM_ONLY==='1') {
      assert(evidence.stages.some(x=>x.name==='IN_SESSION_NATIVE_PASSED'),'Wolfram in-session native translation did not pass');
      return;
    }
    if(channel==='msedge'&&process.env.TM_EDITION==='stable'){
      const math=path.join(out,'math');
      fs.mkdirSync(math,{recursive:true});
      evidence.math={cases:[],console:[],errors:[]};
      await require('./probe-edge-native-translation').runMath(browser,
        ['SharedMenuAllInOne','TranslationCrashGuard','FullscreenGameView'],evidence.math,math,capture,true);
      stage('MATH_RESULTS',{statuses:evidence.math.cases.map(x=>x.status)});
    }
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
    if(result!==0){
      // Unpacked CDP extensions can be session-only. Check persistence separately
      // by reattaching the identical extension, never resaving the scripts.
      stage('UNASSISTED_RESTART_PROBE_FAILED',{result});
      browser=await launch();
      assert.equal(await browser.installExtension(extension),id);
      const details=await browser.newPage();
      await details.goto(scheme+'://extensions/?id='+id);
      await enable(details);
      await details.close();
      const verify=await browser.newPage();
      const persisted=await canary(verify,origin);
      assert.equal(persisted.manager,evidence.canary.first.manager);
      assert.equal(persisted.version,manifest.version);
      assert(persisted.count>3,'GM counter was reset');
      const records=await registry(verify,payload.expected.filter(e=>e.name!=='Coding Diff Optimizer'));
      stage('REATTACHED_TM_PERSISTENCE_CONFIRMED',{persisted,records:records.length});
    }
    assert.equal(result,0,'Native translation or unassisted restart did not pass');
    assert(evidence.stages.some(x=>x.name==='IN_SESSION_NATIVE_PASSED'),'In-session translation failed');
    if(evidence.math)assert(evidence.math.cases.length===6&&evidence.math.cases.every(x=>x.status==='VISIBLE_AND_TRANSLATED'),'Math regression or incomplete math test');
    stage('NATIVE_TRANSLATION_PASSED');
  }finally{
    if(browser)await browser.close().catch(()=>{});
    server.closeAllConnections();await new Promise(r=>server.close(r));save();
  }
}
main().catch(e=>{evidence.errors.push(String(e));save();console.error(e);process.exitCode=1;});
