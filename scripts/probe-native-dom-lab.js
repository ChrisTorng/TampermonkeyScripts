'use strict';
// Genuine native Edge translation. Puppeteer launches the verified desktop
// instance; all navigation, DOM changes and evidence use Playwright CDP.
// No Tampermonkey, no translator API, no fake translated text.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const puppeteer=require('puppeteer');
const {chromium}=require('playwright');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const variant=process.env.DOM_LAB_VARIANT||'baseline';
const url='https://community.wolfram.com/t/2027-is-prime-year/28811';
// Independently identified running prose, not code, numerical results or graph labels.
// The absolute-glyph cells 22 and 90 are tested separately from regular prose.
const ids=[1,2,3,4,5,7,10,13,14,15,18,22,23,25,28,29,30,31,36,43,47,50,53,57,60,63,68,71,75,81,82,83,86,90,91,94,98,101,102];
const glyphIds=[22,90];
const out=path.resolve('test-results/native-dom-lab',variant);
fs.mkdirSync(out,{recursive:true});
const result={variant,url,ids,glyphIds,observations:[],actions:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'native-dom-lab-'));
// Identical allowlist to the earlier successful real-TM test. Previously the
// no-extension profile had an empty allowlist despite the settings API write.
const pref=path.join(profile,'Default','Preferences');fs.mkdirSync(path.dirname(pref));
fs.writeFileSync(pref,JSON.stringify({intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']}));

// Runs in each browsing context at document-start. All changes are deliberately
// experimental and limited to the public Wolfram notebook structure.
function installExperiment({variant}) {
  const topLevel=window===window.top;
  if(location.origin!=='https://community.wolfram.com' && location.href!=='about:srcdoc')return;
  if(variant==='baseline')return;
  let installed=false;
  const clean=s=>String(s||'').replace(/[\u200b\u200c\u200d]/g,'').replace(/\s+/g,' ').trim();
  function cells(doc){return [...doc.querySelectorAll('.cell-content')];}
  function simple(doc,sourceCells){
    const section=doc.createElement('section');section.dataset.labNotebook='simple';section.lang='en';section.style.cssText='display:block;max-width:100%;overflow-wrap:anywhere;font:16px/1.6 Arial,sans-serif;color:inherit;';
    sourceCells.forEach((c,i)=>{const el=doc.createElement('p');el.dataset.labCell=String(i);el.textContent=clean(c.textContent);el.style.cssText='margin:0 0 10px;white-space:normal;';section.append(el);});
    return section;
  }
  // Import only passive content into the test document. The sandboxed HTML must
  // not gain executable event handlers or scripts on promotion into the parent.
  function raw(doc,sourceDoc){
    const original=sourceDoc.querySelector('.notebook');if(!original)return null;
    const section=doc.createElement('section');section.dataset.labNotebook='raw';section.lang='en';
    const clone=doc.importNode(original,true);
    clone.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style').forEach(n=>n.remove());
    for(const n of [clone,...clone.querySelectorAll('*')])for(const a of [...n.attributes]){
      if(/^on/i.test(a.name)||/^(srcdoc|autofocus|contenteditable)$/i.test(a.name)||(/^(href|src|xlink:href)$/i.test(a.name)&&/^\s*(?:javascript|vbscript):/i.test(a.value)))n.removeAttribute(a.name);
    }
    section.append(clone);return section;
  }
  function stabilize(container){
    // The Discourse plugin's observer requires data-object-id, so removing
    // this identifier keeps the server-rendered iframe from being replaced.
    container.removeAttribute('data-object-id');
    container.style.minHeight='0';
  }
  function staticExperiment(){
    if(!topLevel||!['static-stable','static-frame-simple','inline-simple','inline-raw'].includes(variant))return;
    for(const frame of document.querySelectorAll('iframe.wolfram-ssr-iframe[srcdoc]')){
      if(frame.dataset.labPrepared)continue;
      const sourceDoc=new DOMParser().parseFromString(frame.getAttribute('srcdoc'),'text/html');
      const original=cells(sourceDoc);if(original.length<100)continue;
      const container=frame.closest('.wolfram-notebook-ssr-container')||frame.parentElement;
      if(!container)continue;
      frame.dataset.labPrepared='1';stabilize(container);
      if(variant==='static-stable'){
        // Remain a normal sandboxed srcdoc iframe; only remove the swap and make source language explicit.
        sourceDoc.documentElement.lang='en';
        frame.setAttribute('srcdoc','<!doctype html>'+sourceDoc.documentElement.outerHTML);
      }else if(variant==='static-frame-simple'){
        const section=simple(sourceDoc,original);sourceDoc.documentElement.lang='en';
        sourceDoc.body.replaceChildren(section);
        // Preserve sandbox. No scripts or translator injected into srcdoc.
        frame.setAttribute('srcdoc','<!doctype html>'+sourceDoc.documentElement.outerHTML);
        frame.style.height='18000px';
      }else{
        const section=variant==='inline-simple'?simple(document,original):raw(document,sourceDoc);
        if(!section)continue;
        // Replace this one display in the lab; avoid leaving hidden duplicated text
        // traversable by the native translator. Original page remains otherwise intact.
        frame.replaceWith(section);
      }
      document.documentElement.dataset.labStage=variant;
      document.documentElement.dataset.labSourceCells=String(original.length);
      document.documentElement.dataset.labPreparedAt=String(Math.round(performance.now()));
    }
  }
  function interactiveExperiment(){
    if(topLevel||!['glyph-protect','interactive-simple'].includes(variant)||!location.pathname.includes('/interactive-frame.html'))return;
    const source=cells(document);if(source.length<100)return;
    if(variant==='glyph-protect'){
      // Leave prose structure unchanged, protect individual layout glyphs.
      // Do not opt out complete .lines blocks because some contain prose.
      const glyphs=document.querySelectorAll('.cell-content .pa.ch');
      let count=0;for(const g of glyphs)if(g.getAttribute('translate')!=='no'){g.setAttribute('translate','no');count++;}
      if(!installed){document.documentElement.dataset.labStage=variant;document.documentElement.dataset.labSourceCells=String(source.length);document.documentElement.dataset.labPreparedAt=String(Math.round(performance.now()));installed=true;}
      document.documentElement.dataset.labProtected=String(glyphs.length);
    }else if(!installed){
      const notebook=document.querySelector('.notebook');if(!notebook)return;
      const section=simple(document,source);installed=true;
      // Keep original intact so app references survive, but exclude it from translation.
      notebook.setAttribute('translate','no');notebook.style.setProperty('display','none','important');
      notebook.after(section);
      document.documentElement.dataset.labStage=variant;document.documentElement.dataset.labSourceCells=String(source.length);document.documentElement.dataset.labPreparedAt=String(Math.round(performance.now()));
    }
  }
  let queued=false;
  function update(){queued=false;try{staticExperiment();interactiveExperiment();}catch(e){document.documentElement&&(document.documentElement.dataset.labError=String(e));}}
  const schedule=()=>{if(!queued){queued=true;queueMicrotask(update);}};
  new MutationObserver(schedule).observe(document,{childList:true,subtree:true});schedule();
  document.addEventListener('DOMContentLoaded',schedule,{once:true});
}
function ui(pid,action){
  const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'wolfram-translate-uia.ps1'),'-BrowserPid',String(pid),'-Action',action],{encoding:'utf8',timeout:25000,windowsHide:true});
  let output;try{output=JSON.parse(p.stdout.trim())}catch{output={stdout:p.stdout,stderr:p.stderr,error:String(p.error||'')}}
  result.actions.push({action,exit:p.status,...output});save();return p.status===0;
}
async function click(pid,action){if(ui(pid,action))return;if(ui(pid,'Open')){await delay(900);if(ui(pid,action))return;}throw Error('Native UI unavailable: '+action);}
function measureDocument(ids){
  const h=t=>(t.match(/\p{Script=Han}/gu)||[]).length,l=t=>(t.match(/[a-z]/gi)||[]).length;
  const section=document.querySelector('[data-lab-notebook]');
  const cells=[...(section?section.querySelectorAll(section.dataset.labNotebook==='simple'?'[data-lab-cell]':'.cell-content'):document.querySelectorAll('.cell-content'))];
  return {url:location.origin+location.pathname,lang:document.documentElement.lang,stage:document.documentElement.dataset.labStage||null,
    preparedAt:document.documentElement.dataset.labPreparedAt||null,protected:document.documentElement.dataset.labProtected||null,error:document.documentElement.dataset.labError||null,
    cells:cells.length,elements:document.getElementsByTagName('*').length,notranslate:document.querySelectorAll('[translate=no],.notranslate').length,
    samples:ids.map(i=>{const t=cells[i]?.innerText||cells[i]?.textContent||'';return {i,han:h(t),latin:l(t),chars:t.length,text:t.replace(/\s+/g,' ').trim().slice(0,90)};})};
}
async function snapshot(page,label){
  const outer=await page.evaluate(()=>({lang:document.documentElement.lang,stage:document.documentElement.dataset.labStage||null,preparedAt:document.documentElement.dataset.labPreparedAt||null,sourceCells:document.documentElement.dataset.labSourceCells||null,error:document.documentElement.dataset.labError||null,scrollY,frames:[...document.querySelectorAll('iframe.wolfram-notebook-iframe')].map(f=>({cls:f.className,opacity:getComputedStyle(f).opacity,height:f.getBoundingClientRect().height}))}));
  const frames=[];for(const frame of page.frames())try{const d=await frame.evaluate(measureDocument,ids);if(d.cells>0)frames.push(d);}catch(e){frames.push({error:String(e)});}
  const candidates=frames.filter(f=>f.cells>=100);const current=candidates.find(f=>f.stage===variant)||candidates.find(f=>f.url?.includes('interactive-frame'))||candidates[0];
  const translated=current?.samples.filter(x=>x.han>=6).map(x=>x.i)||[];
  const row={label,outer,frames,translated,regular:translated.filter(i=>!glyphIds.includes(i)).length,glyph:translated.filter(i=>glyphIds.includes(i)).length};result.observations.push(row);save();
  console.log('LAB_SAMPLE',JSON.stringify({label,outer,docs:frames.map(({samples,...f})=>({...f,translated:samples?.filter(s=>s.han>=6).map(s=>s.i),missing:samples?.filter(s=>s.han<6).map(s=>s.i)})),regular:row.regular,glyph:row.glyph}));
  if(/auto-final|manual-final|late-final|source/.test(label))await page.screenshot({path:path.join(out,label+'.png'),timeout:5000}).catch(()=>{});
  return row;
}
async function main(){
  const executable=path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe');
  const ignored=(await puppeteer.defaultArgs({headless:false,enableExtensions:true})).filter(x=>x.startsWith('--disable-features=')&&x.includes('Translate'));
  const launcher=await puppeteer.launch({executablePath:executable,userDataDir:profile,headless:false,protocolTimeout:45000,pipe:false,enableExtensions:true,
    ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation',...ignored],args:['--no-first-run','--no-default-browser-check','--lang=en-US',...ignored.map(x=>'--disable-features='+x.replace('--disable-features=','').split(',').filter(v=>v!=='Translate').join(','))]});
  try{
    result.browser=await launcher.version();result.nativePid=launcher.process().pid;
    const browser=await chromium.connectOverCDP(launcher.wsEndpoint());const context=browser.contexts()[0];
    // Explicitly verify no extension targets before navigation.
    result.extensionTargets=(await launcher.targets()).filter(t=>t.url().startsWith('chrome-extension://')).map(t=>t.url());
    assert(!result.extensionTargets.some(x=>/dhdgffkkebhmkfjojejmpbldmpobfkfo|gcalenpjmijncebpfijmoaglllgpjagf/.test(x)),'Tampermonkey extension is present');
    const settings=await context.newPage();
    try{
      await settings.goto('edge://settings/languages',{timeout:20000});
      result.languageSettings=await settings.evaluate(async()=>{const api=globalThis.chrome?.languageSettingsPrivate;if(!api)return {available:false};const before=await api.getAlwaysTranslateLanguages();await api.setTranslateTargetLanguage?.('zh-TW');if(!before.includes('en'))await api.setLanguageAlwaysTranslateState('en',true);return {available:true,before,after:await api.getAlwaysTranslateLanguages(),target:await api.getTranslateTargetLanguage?.()};});
    }catch(e){result.languageSettings={error:String(e)};}finally{await settings.close();save();}
    // A known HTTPS language control proves auto translation independently of Wolfram.
    const control=await context.newPage();await control.goto('https://www.iana.org/help/example-domains',{waitUntil:'domcontentloaded',timeout:35000});
    const readControl=()=>control.evaluate(()=>({lang:document.documentElement.lang,han:(document.querySelector('main')?.innerText||document.body.innerText).match(/\p{Script=Han}/gu)?.length||0}));
    await delay(10000);result.controlAuto=await readControl();console.log('CONTROL_AUTO',JSON.stringify(result.controlAuto));
    // If auto did not happen, prove the native service works before running the lab.
    if(result.controlAuto.han<20){await control.bringToFront();await click(result.nativePid,'Translate');await delay(9000);result.controlManual=await readControl();console.log('CONTROL_MANUAL',JSON.stringify(result.controlManual));}
    await control.close();save();
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:297,height:453,deviceScaleFactor:3.747334,mobile:true});
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await cdp.send('Network.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36 EdgA/160.0.0.0',acceptLanguage:'zh-TW,zh'});
    await page.addInitScript(installExperiment,{variant});await page.bringToFront();
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});assert(response?.ok(),'Wolfram HTTP '+response?.status());
    await snapshot(page,'early');await delay(5000);await snapshot(page,'auto-5s');await delay(10000);await snapshot(page,'auto-15s');await delay(10000);const auto=await snapshot(page,'auto-final');
    // Real native UI only. If the browser already translated, restore source
    // first; otherwise Translate is the initial manual trigger.
    if(/^zh-(TW|Hant)/i.test(auto.outer.lang)){await click(result.nativePid,'Original');await delay(2400);}
    const source=await snapshot(page,'source');assert(/^en(?:-|$)/i.test(source.outer.lang),'Original source not restored');
    await click(result.nativePid,'Translate');await delay(18000);const manual=await snapshot(page,'manual-final');
    assert(/^zh-(TW|Hant)/i.test(manual.outer.lang),'Native Translate not verified');
    // Scroll to late prose and repeat the native UI, isolating viewport batching.
    const late=page.frames().find(f=>f.url().includes('interactive-frame'))||page.frames().find(f=>f.url()==='about:srcdoc')||page.mainFrame();
    await late.evaluate(()=>{const e=document.querySelector('[data-lab-cell="82"]')||document.querySelectorAll('.cell-content')[82];e?.scrollIntoView({block:'center'});}).catch(()=>{});
    const frameEl=page.locator('iframe.wolfram-notebook-iframe').last();if(await frameEl.count()&&late===page.mainFrame())await frameEl.scrollIntoViewIfNeeded().catch(()=>{});
    await delay(1500);await click(result.nativePid,'Original');await delay(2200);await click(result.nativePid,'Translate');await delay(18000);const retry=await snapshot(page,'late-final');
    const max=ids.length-glyphIds.length;
    result.outcome={autoRegular:auto.regular,autoGlyph:auto.glyph,manualRegular:manual.regular,manualGlyph:manual.glyph,lateRegular:retry.regular,lateGlyph:retry.glyph,regularTotal:max,glyphTotal:glyphIds.length,autoLanguage:auto.outer.lang,manualLanguage:manual.outer.lang};console.log('LAB_RESULT',JSON.stringify(result.outcome));save();
    await browser.close();
  }finally{await launcher.close().catch(()=>{});save();}
}
main().catch(e=>{result.errors.push(String(e));console.error(e);save();process.exitCode=1;});
