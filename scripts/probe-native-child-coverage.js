'use strict';
// Real no-extension Edge with Playwright CDP and native UI. Site-specific
// selectors are only measurement boundaries, never translation workarounds.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const puppeteer=require('puppeteer'); const {chromium}=require('playwright');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const scenarios={
  wolfram:{url:'https://community.wolfram.com/t/2027-is-prime-year/28811',root:'body',selector:'.cell-content'},
  ngrok:{url:'https://ngrok.com/blog/open-weight-models',root:'article,main',selector:'p,h2,h3,li'},
  github:{url:'https://github.com/google-antigravity/antigravity-cli/issues/1641',root:'main',selector:'.markdown-body p,.markdown-body li,.markdown-body h2,.markdown-body h3,[data-testid="issue-body"] p'},
  hn:{url:'https://news.ycombinator.com/item?id=50797973',root:'body',selector:'.commtext'},
  bluesky:{url:'https://bsky.app/profile/steverattner.bsky.social/post/3n3txzafd7s2j',root:'main,body',selector:'[data-testid="postText"], [data-testid="postThreadItem"] [dir="auto"]'},
};
const mode=process.env.ZOOM_MODE||'html';const name=process.env.NATIVE_CASE||'ngrok';const test=scenarios[name];if(!test)throw Error('Unknown case');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'native-cross-site-')), out=path.resolve('test-results/native-coverage',name+'-'+mode);
fs.mkdirSync(out,{recursive:true});const result={name,mode,test,events:[],actions:[]};const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
const pref=path.join(profile,'Default','Preferences');fs.mkdirSync(path.dirname(pref));fs.writeFileSync(pref,JSON.stringify({intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']}));
function ui(pid,action){const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'native-translate-auto-uia.ps1'),'-BrowserPid',String(pid),'-Action',action],{encoding:'utf8',timeout:25000,windowsHide:true});let x;try{x=JSON.parse(p.stdout)}catch{x={stdout:p.stdout,stderr:p.stderr}}result.actions.push({action,exit:p.status,...x});console.log('NATIVE_UI',JSON.stringify({action,exit:p.status,name:x.name,matches:x.matches,error:x.stderr?.slice(0,240)}));save();return p.status===0;}
async function click(pid,action){if(ui(pid,action))return true;if(ui(pid,'Open')){await delay(800);if(ui(pid,action))return true;}return false;}
async function main(){const ignored=(await puppeteer.defaultArgs({headless:false,enableExtensions:true})).filter(x=>x.startsWith('--disable-features=')&&x.includes('Translate'));
 const launcher=await puppeteer.launch({executablePath:path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'),userDataDir:profile,headless:false,pipe:false,enableExtensions:true,ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation',...ignored],args:['--no-first-run','--no-default-browser-check','--lang=en-US',...ignored.map(x=>'--disable-features='+x.replace('--disable-features=','').split(',').filter(v=>v!=='Translate').join(','))]});
 try{result.browser=await launcher.version();const pid=launcher.process().pid;const browser=await chromium.connectOverCDP(launcher.wsEndpoint());const context=browser.contexts()[0];
 const settings=await context.newPage();try{await settings.goto('edge://settings/languages',{timeout:20000});result.settings=await settings.evaluate(async()=>{const a=globalThis.chrome?.languageSettingsPrivate;if(!a)return null;const b=await a.getAlwaysTranslateLanguages();await a.setTranslateTargetLanguage?.('zh-TW');if(!b.includes('en'))await a.setLanguageAlwaysTranslateState('en',true);return {before:b,after:await a.getAlwaysTranslateLanguages(),target:await a.getTranslateTargetLanguage?.()};});}catch(e){result.settings=String(e)}finally{await settings.close();save();}
 // Try the actual browser's Always Translate option, rather than assuming prefs suffice.
 const control=await context.newPage();await control.goto('https://www.iana.org/help/example-domains',{waitUntil:'domcontentloaded',timeout:35000});await control.bringToFront();await delay(4000);
 if(!ui(pid,'Always')){if(!ui(pid,'More')){ui(pid,'Open');await delay(700);ui(pid,'More');}await delay(700);ui(pid,'Always');}
 await delay(1000);const ctl=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));if(ctl.han<10){await click(pid,'Translate');await delay(7000);}result.control=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));await control.close();save();
 const page=await context.newPage(),cdp=await context.newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:297,height:453,deviceScaleFactor:3.747334,mobile:true});await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});await cdp.send('Network.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36 EdgA/160.0.0.0',acceptLanguage:'zh-TW,zh'});
 // Apply the experiment at document-start, using a persistent style element
 // or a passive translation mirror sourced from the already-embedded srcdoc.
 await page.addInitScript(({mode})=>{
   function update(){
     if(window===window.top){
       if(document.head&&!document.querySelector('#native-coverage-lab-style')){
         const st=document.createElement('style');st.id='native-coverage-lab-style';
         st.textContent=mode==='child-fixed'
           ? 'iframe.wolfram-notebook-iframe { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 2147483000 !important; }'
           : 'html {zoom: 0.02 !important;} iframe.wolfram-notebook-iframe {height: 10000px !important;}';
         document.head.append(st);document.documentElement.dataset.labZoomPrepared=String(Math.round(performance.now()));
       }
     }else if(document.head&&!document.querySelector('#native-coverage-child-style')){
       const st=document.createElement('style');st.id='native-coverage-child-style';st.textContent=mode==='child-fixed'?'html {zoom: 0.025 !important;}':'html {zoom: 0.12 !important;}';document.head.append(st);document.documentElement.dataset.labChildPrepared=String(Math.round(performance.now()));
     }
   }
   let queued=false;const schedule=()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;update()})}};
   new MutationObserver(schedule).observe(document,{childList:true,subtree:true});schedule();
 }, {mode});
 await page.bringToFront();const res=await page.goto(test.url,{waitUntil:'domcontentloaded',timeout:60000});result.http=res?.status();if(!res?.ok())throw Error('site HTTP '+res?.status());
 const wolframIds=[1,2,3,4,5,7,10,13,14,15,18,22,23,25,28,29,30,31,36,43,47,50,53,57,60,63,68,71,75,81,82,83,86,90,91,94,98,101,102];
 async function snap(label){
  const outer=await page.evaluate(()=>({lang:document.documentElement.lang,zoom:getComputedStyle(document.documentElement).zoom,bodyZoom:getComputedStyle(document.body).zoom,scrollY,innerHeight,clientHeight:document.documentElement.clientHeight,bodyHeight:document.body.scrollHeight,bodyBox:document.body.getBoundingClientRect().height,mirrorPrepared:document.documentElement.dataset.labMirrorPrepared,mirrorBox:document.querySelector('[data-native-mirror]')?.getBoundingClientRect().height,prepared:document.documentElement.dataset.labZoomPrepared,iframes:[...document.querySelectorAll('.wolfram-notebook-iframe')].map(f=>({height:f.getBoundingClientRect().height,cls:f.className,opacity:getComputedStyle(f).opacity}))}));
  let target=page.mainFrame();if(name==='wolfram'&&mode!=='mirror')target=page.frames().find(f=>f.url().includes('interactive-frame'))||page.frames().find(f=>f.url()==='about:srcdoc')||target;
  const value=await target.evaluate(({root,selector,ids,isWolfram})=>{const host=document.querySelector(root);if(!host)return {lang:document.documentElement.lang,items:[],count:0};const stage=document.querySelector('[data-native-mirror]');const unique=[...new Set(stage?stage.querySelectorAll('[data-lab-cell]'):host.querySelectorAll(selector))];const items=unique.map((e,i)=>{const t=(e.innerText||e.textContent||'').trim();return {i,han:(t.match(/\p{Script=Han}/gu)||[]).length,latin:(t.match(/[A-Za-z]/g)||[]).length,chars:t.length};}).filter(x=>isWolfram?ids.includes(x.i):x.latin>=25||x.han>=8);const groups=Array.from({length:5},()=>({n:0,han:0,latin:0,translated:0,anyHan:0}));items.forEach((v,i)=>{const g=groups[Math.min(4,Math.floor(i*5/items.length))];g.n++;g.han+=v.han;g.latin+=v.latin;g.translated+=Number(v.han>=6);g.anyHan+=Number(v.han>=2)});return {lang:document.documentElement.lang,count:items.length,groups,items,bodyChars:host.innerText.length,optOut:host.querySelectorAll('[translate=no],.notranslate').length,structure:{childZoom:getComputedStyle(document.documentElement).zoom,childPrepared:document.documentElement.dataset.labChildPrepared,childHeight:document.body.scrollHeight,childBox:document.body.getBoundingClientRect().height,svg:host.querySelectorAll('svg').length,canvas:host.querySelectorAll('canvas').length,images:host.querySelectorAll('img').length,cells:host.querySelectorAll('.cell-content').length,formulas:host.querySelectorAll('math,mjx-container,.katex').length,codes:host.querySelectorAll('pre,code').length}};}, {...test,ids:wolframIds,isWolfram:name==='wolfram'});
  result.events.push({label,outer,...value});save();console.log('ZOOM_SAMPLE',JSON.stringify({label,outer,lang:value.lang,count:value.count,groups:value.groups,structure:value.structure}));return {outer,...value};
 }
 await delay(5000);await snap('auto-5s');await delay(12000);await snap('auto-17s');await delay(10000);const auto=await snap('auto-final');
 if(/^zh-(TW|Hant)/i.test(auto.outer.lang)){if(!await click(pid,'Original'))throw Error('Show original unavailable');await delay(2200);}
 const source=await snap('source');if(source.count===0)throw Error('No substantial prose measured');
 if(!await click(pid,'Translate'))throw Error('Translate unavailable');await delay(20000);const manual=await snap('manual-final');
 if(mode==='mirror'){
   const translated=await page.evaluate(ids=>[...document.querySelectorAll('[data-native-mirror] [data-lab-cell]')].filter(e=>ids.includes(Number(e.dataset.labCell))&&/\p{Script=Han}/u.test(e.innerText)).map(e=>({index:Number(e.dataset.labCell),text:e.innerText})),wolframIds);
   result.transferred=translated.length;
   const target=page.frames().find(f=>f.url().includes('interactive-frame'))||page.frames().find(f=>f.url()==='about:srcdoc');
   if(target){result.companion=await target.evaluate(translated=>{let n=0;const cells=[...document.querySelectorAll('.cell-content')];for(const item of translated){const cell=cells[item.index];if(!cell)continue;const p=document.createElement('p');p.dataset.labTranslatedCompanion=String(item.index);p.textContent=item.text;p.translate=false;p.style.cssText='font:16px/1.6 sans-serif;margin:0 0 8px;';cell.before(p);n++;}return {n,originalCells:cells.length,svg:document.querySelectorAll('svg').length,images:document.querySelectorAll('img').length};},translated);}
   console.log('MIRROR_TRANSFER',JSON.stringify({transferred:result.transferred,companion:result.companion}));await page.evaluate(()=>{const e=document.querySelector('[data-native-mirror]');if(e)e.style.setProperty('display','none','important');});
 }else {for(const frame of page.frames())await frame.evaluate(()=>{for(const id of ['native-coverage-lab-style','native-coverage-child-style']){const st=document.getElementById(id);if(st)st.textContent='';}}).catch(()=>{});await delay(3500);await snap('after-restore');}
 await page.screenshot({path:path.join(out,'final.png'),timeout:5000}).catch(()=>{});await browser.close();
 }finally{await launcher.close().catch(()=>{});save();}}
main().catch(e=>{result.error=String(e);console.error(e);save();process.exitCode=1;});
