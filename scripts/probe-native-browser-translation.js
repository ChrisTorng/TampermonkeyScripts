'use strict';
// Native full-page translation only. No translator API, DOM rewrite or request interception.
const managedTools=require('./managed-tampermonkey');
const withTM=process.env.NATIVE_WITH_TM==='1';
const reusedProfile=process.env.NATIVE_REUSE_TM_PROFILE;
assertProfile();
function assertProfile(){if(reusedProfile&&!require('node:fs').existsSync(require('node:path').join(reusedProfile,'.tm-test-profile')))throw Error('Refusing non-test profile');}
// Branded browser launched as a normal process, then attached via CDP.
const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const channel = process.env.NATIVE_BROWSER || 'msedge';
const scheme = channel === 'msedge' ? 'edge' : 'chrome';
const out = path.resolve(process.env.NATIVE_ARTIFACT_DIR||path.join('test-results/native-translation', channel+(withTM?'-managed':'-baseline')));
const dir = reusedProfile||fs.mkdtempSync(path.join(os.tmpdir(), channel+'-native-'));
const sleep = ms => new Promise(r=>setTimeout(r,ms));
const evidence = {channel, withTM:withTM||!!reusedProfile, reusedProfile:!!reusedProfile, cases:[], errors:[], managedStatus:withTM?'BLOCKED':'NOT_REQUESTED'};
fs.mkdirSync(out,{recursive:true});
const candidates = channel === 'msedge'
  ? [path.join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft','Edge','Application','msedge.exe'),path.join(process.env.ProgramFiles||'C:\\Program Files','Microsoft','Edge','Application','msedge.exe')]
  : [path.join(process.env.ProgramFiles||'C:\\Program Files','Google','Chrome','Application','chrome.exe'),path.join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Google','Chrome','Application','chrome.exe')];
const executable = process.env.NATIVE_BROWSER_EXE || candidates.find(p=>fs.existsSync(p));
const save = ()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(evidence,null,2));
async function capture(page, label) {
  await page.screenshot({path:path.join(out,label+'.png'),timeout:5000}).catch(()=>{});
  await page.content().then(x=>fs.writeFileSync(path.join(out,label+'.html'),x)).catch(()=>{});
}
async function until(fn,timeout=45000) {
  const end=Date.now()+timeout;
  while(Date.now()<end){const v=await fn();if(v)return v;await sleep(250);}
  return null;
}
async function snapshot(page,selector) {
  return page.evaluate(selector=>{
    const e=document.querySelector(selector);
    const text=e?.innerText||'';
    return {lang:document.documentElement.lang, text:text.slice(0,12000),
      han:(text.match(/\p{Script=Han}/gu)||[]).length,
      latin:(text.match(/[A-Za-z]/g)||[]).length,
      t:performance.now(), elements:document.getElementsByTagName('*').length,
      longTasks:window.__nativeProbeLongTasks||[]};
  },selector);
}
async function main(){
  assert(executable && fs.existsSync(executable),'Branded browser executable missing: '+channel);
  fs.mkdirSync(path.join(dir,'Default'),{recursive:true});
  if(!reusedProfile)fs.writeFileSync(path.join(dir,'Default','Preferences'),JSON.stringify({
    intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},
    translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],
    translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},
    translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']
  }));
  // No --disable-features, --enable-automation, --disable-background-networking,
  // --headless, or Playwright-supplied switches.
  const args=['--remote-debugging-port=0','--user-data-dir='+dir,'--lang=zh-TW',
    '--no-first-run','--no-default-browser-check','--window-size=1280,900','about:blank'];
  evidence.executable=executable;evidence.args=args;
  // Clear only the stale debugging port marker in this isolated profile.
  fs.rmSync(path.join(dir,'DevToolsActivePort'),{force:true});
  let managed;
  if(withTM)managed=await managedTools.provision(path.resolve(__dirname,'..'),channel,evidence);
  const child=spawn(executable,args,{stdio:'ignore',windowsHide:false});
  child.on('error',e=>evidence.errors.push(String(e)));
  let browser;
  try{
    const portFile=path.join(dir,'DevToolsActivePort');
    const port=await until(()=>fs.existsSync(portFile)&&fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0],20000);
    assert(port,'Native browser CDP port missing');
    browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);
    const context=browser.contexts()[0];
    await context.addInitScript(()=>{
      window.__nativeProbeLongTasks=[];
      try{new PerformanceObserver(list=>{
        for(const e of list.getEntries())if(window.__nativeProbeLongTasks.length<500)
          window.__nativeProbeLongTasks.push({start:e.startTime,duration:e.duration});
      }).observe({type:'longtask',buffered:true});}catch{}
    });
    const version=await context.newPage();
    await version.goto(scheme+'://version/');
    evidence.browser=await version.locator('body').innerText();
    await capture(version,'version');await version.close();
    if(managed)await managedTools.verifyManaged(context,scheme,managed,evidence,capture);
    let expected=managed?.expected;
    if(reusedProfile){
      expected=managedTools.buildPayload(path.resolve(__dirname,'..')).expected;
      const p=await context.newPage();
      try{
        await p.goto(process.env.NATIVE_PROBE_ORIGIN+'/probe');
        const value=await until(()=>p.evaluate(()=>{const v=document.documentElement.dataset.tmManagedCanary;return v&&JSON.parse(v);}),30000);
        assert(value,'BLOCKED: Tampermonkey canary missing after ordinary browser restart');
        assert.match(value.manager,/Tampermonkey/i);
        assert.equal(value.version,process.env.NATIVE_EXPECTED_TM_VERSION);
        assert(value.count>=3,'GM storage not preserved across restart');
        evidence.restart={canary:value,registry:await managedTools.verifyRegistry(p,expected.filter(e=>e.name!=='Coding Diff Optimizer'))};
        console.log('REAL_TM_RESTART_CONFIRMED',JSON.stringify(value));
      }finally{await capture(p,'restart-canary');await p.close();}
    }
    save();
    await runCases(context,expected,evidence,capture,save);
  }finally{
    if(browser)await browser.close().catch(()=>{});
    child.kill();if(managed)await managed.cleanup();save();
  }
}
async function runCases(context,expected,evidence,capture,save){
    // Chromium settings/languages_page/languages.ts. Query the browser's actual
    // settings because first-run migration may clear preferences written on disk.
    const settings=await context.newPage();
    try{
      await settings.goto(scheme+'://settings/languages',{timeout:15000});
      evidence.languageSettings=await settings.evaluate(async()=>{
        const api=globalThis.chrome?.languageSettingsPrivate;
        if(!api?.setLanguageAlwaysTranslateState||!api?.getAlwaysTranslateLanguages)
          return {available:false};
        const before=await api.getAlwaysTranslateLanguages();
        await api.setTranslateTargetLanguage?.('zh-TW');
        if(location.protocol && before.includes('en'))await api.setLanguageAlwaysTranslateState('en',false);
        await api.setLanguageAlwaysTranslateState('en',true);
        return {available:true,before,after:await api.getAlwaysTranslateLanguages(),
          target:await api.getTranslateTargetLanguage?.()};
      });
    }catch(e){evidence.languageSettings={error:String(e)};}
    finally{await settings.close();console.log('LANGUAGE_SETTINGS',JSON.stringify(evidence.languageSettings));save();}
    // Real live HTTPS pages; avoid localhost, fake origins, and routed documents.
    const cases=[
      {label:'english-control',url:'https://www.iana.org/help/example-domains',selector:'main'},
      {label:'github-issue-1641',url:'https://github.com/google-antigravity/antigravity-cli/issues/1641',selector:'main'},
      {label:'math-article',url:'https://www.daniellowengrub.com/blog/2026/11/29/vnp',selector:'main, article, body'}
    ];
    if(process.env.NATIVE_WOLFRAM_ONLY==='1')cases.splice(1);
    for(const c of cases){
      const page=await context.newPage();
      const result={...c,status:'BLOCKED'};evidence.cases.push(result);
      try{
        const response=await page.goto(c.url,{waitUntil:'domcontentloaded',timeout:30000});
        await page.waitForSelector(c.selector,{timeout:10000});
        result.initial=await snapshot(page,c.selector);
        if(!response||!response.ok())throw Error('Unexpected HTTP status '+response?.status());
        // Capture response evidence without routing, translating or rewriting the page.
        const original=await response.text();
        result.sourceLang=original.match(/<html\b[^>]*?\slang\s*=\s*["']([^"']+)/i)?.[1]?.trim()||'';
        const prose=original.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ');
        result.sourceLatin=(prose.match(/[a-z]/gi)||[]).length;
        result.sourceHan=(prose.match(/\p{Script=Han}/gu)||[]).length;
        if(expected) result.registry=await managedTools.verifyRegistry(page,expected.filter(e=>e.name!=='Coding Diff Optimizer'||c.label==='github-issue-1641'));
        if(result.initial.latin<100&&result.sourceLatin<100)throw Error('English source not established');
        // Require substantial newly translated visible prose, not just a lang change.
        const early=/^en(?:-|$)/i.test(result.sourceLang)&&result.sourceLatin>=100&&
          /^zh-(TW|Hant)/i.test(result.initial.lang)&&result.initial.han>=result.sourceHan+40;
        result.alreadyTranslatedAtFirstSample=early;
        const translated=early?result.initial:await until(async()=>{
          const v=await snapshot(page,c.selector);
          return v.han>=Math.max(40,result.initial.han+40) ? v : null;
        },45000);
        if(translated){result.firstObserved=translated;result.status='NATIVE_TRANSLATION_OBSERVED';}
        else result.error='No substantial Han text observed in 45 seconds';
        if(c.label==='math-article'){
          // A translated paragraph may still contain visible, unrendered TeX.
          await page.evaluate(async()=>{await Promise.race([window.MathJax?.startup?.promise,new Promise(r=>setTimeout(r,5000))]);}).catch(()=>{});
          result.math=await page.evaluate(()=>{
            const text=document.body.innerText;
            return {rawTex:(text.match(/\\(?:mathrm|mathbb|frac|mathbf)\s*\{/g)||[]).length,
              damagedDelimiters:(text.match(/\\[（）［］]/g)||[]).length,
              containers:document.querySelectorAll('mjx-container,.katex').length};
          });
          console.log('MATH_ARTICLE',JSON.stringify(result.math));
        }
        await capture(page,c.label);
        result.final=await snapshot(page,c.selector);
      }catch(e){result.error=String(e);await capture(page,c.label+'-error');}
      finally{console.log(c.label,result.status,result.alreadyTranslatedAtFirstSample?'EARLY':'',result.error||'');save();await page.close();}
    }
    if(process.env.NATIVE_WOLFRAM_ONLY==='1') {
      if(process.env.NATIVE_WOLFRAM_RETRY==='1')await require('./probe-wolfram-retranslate').runRetry(context,evidence,capture,save,expected);
      else {
        assert(evidence.cases[0].status==='NATIVE_TRANSLATION_OBSERVED','Native translation control not proven');
        await require('./probe-wolfram-native').runWolfram(context,evidence,capture,save,expected);
      }
    }
    const internals=await context.newPage();
    await internals.goto(scheme+'://translate-internals/').catch(e=>evidence.errors.push(String(e)));
    await capture(internals,'translate-internals');
    evidence.internals=await internals.evaluate(()=>document.body.innerText).catch(()=>null);
    await internals.close();save();
    assert(evidence.cases[0].status==='NATIVE_TRANSLATION_OBSERVED','Native translation not proven in English control');
    assert(evidence.cases.every(c=>c.status==='NATIVE_TRANSLATION_OBSERVED'),'One or more live cases blocked');
}
module.exports={runCases};
if(require.main===module)main().catch(e=>{evidence.errors.push(String(e));save();console.error(e);process.exitCode=1;});
