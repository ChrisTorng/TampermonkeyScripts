'use strict';
// Real no-extension Edge with Playwright CDP and native UI. Site-specific
// selectors are only measurement boundaries, never translation workarounds.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const puppeteer=require('puppeteer'); const {chromium}=require('playwright');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const name='math',mode='order',test={};
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'native-cross-site-')), out=path.resolve('test-results/native-zoom',name+'-'+mode);
fs.mkdirSync(out,{recursive:true});const result={name,mode,test,events:[],actions:[]};const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
const pref=path.join(profile,'Default','Preferences');fs.mkdirSync(path.dirname(pref));fs.writeFileSync(pref,JSON.stringify({intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']}));
function ui(pid,action){const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'native-translate-auto-uia.ps1'),'-BrowserPid',String(pid),'-Action',action],{encoding:'utf8',timeout:25000,windowsHide:true});let x;try{x=JSON.parse(p.stdout)}catch{x={stdout:p.stdout,stderr:p.stderr}}result.actions.push({action,exit:p.status,...x});save();return p.status===0;}
async function click(pid,action){if(ui(pid,action))return true;if(ui(pid,'Open')){await delay(800);if(ui(pid,action))return true;}return false;}
async function main(){const ignored=(await puppeteer.defaultArgs({headless:false,enableExtensions:true})).filter(x=>x.startsWith('--disable-features=')&&x.includes('Translate'));
 const launcher=await puppeteer.launch({executablePath:path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'),userDataDir:profile,headless:false,pipe:false,enableExtensions:true,ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation',...ignored],args:['--no-first-run','--no-default-browser-check','--lang=en-US',...ignored.map(x=>'--disable-features='+x.replace('--disable-features=','').split(',').filter(v=>v!=='Translate').join(','))]});
 try{result.browser=await launcher.version();const pid=launcher.process().pid;const browser=await chromium.connectOverCDP(launcher.wsEndpoint());const context=browser.contexts()[0];
 const settings=await context.newPage();try{await settings.goto('edge://settings/languages',{timeout:20000});result.settings=await settings.evaluate(async()=>{const a=globalThis.chrome?.languageSettingsPrivate;if(!a)return null;const b=await a.getAlwaysTranslateLanguages();await a.setTranslateTargetLanguage?.('zh-TW');if(!b.includes('en'))await a.setLanguageAlwaysTranslateState('en',true);return {before:b,after:await a.getAlwaysTranslateLanguages(),target:await a.getTranslateTargetLanguage?.()};});}catch(e){result.settings=String(e)}finally{await settings.close();save();}
 // Try the actual browser's Always Translate option, rather than assuming prefs suffice.
 const control=await context.newPage();await control.goto('https://www.iana.org/help/example-domains',{waitUntil:'domcontentloaded',timeout:35000});await control.bringToFront();await delay(4000);
 if(!ui(pid,'Always')){if(!ui(pid,'More')){ui(pid,'Open');await delay(700);ui(pid,'More');}await delay(700);ui(pid,'Always');}
 await delay(1000);const ctl=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));if(ctl.han<10){await click(pid,'Translate');await delay(7000);}result.control=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));await control.close();save();

 console.log('CONTROL',result.control);
 const katex=require('katex');
 const formula=katex.renderToString('x^2+\\frac{1}{y}',{output:'htmlAndMathml'});
 const css=fs.readFileSync(require.resolve('katex/dist/katex.min.css'),'utf8');
 const rows=['normal','protected','block','shadow','nested','label'].map(kind=>{
   const attr=['normal','nested','label'].includes(kind)?'':' translate="no"';
   return '<p id="'+kind+'">Before you start, run <code>npm install</code> in the project folder. Then use <span class="slot"'+attr+'>'+(kind==='nested'?'<span translate="no">'+formula+'</span>':kind==='label'?'<span translate="no">'+formula+'</span> (A)':formula)+'</span> to calculate the final score and record it in the table.</p>';
 }).join('');
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><style>'+css+' #block .slot{display:inline-block}</style><body><h1>How to calculate the final score</h1>'+rows+'<p>This is a tutorial about how to write programs and solve problems. You can read each example in order and compare the results. Please make sure you have installed all of the necessary tools before you proceed to the next exercise.</p>'+
 '<script>let el=document.querySelector("#shadow .slot");let root=el.attachShadow({mode:"open"});root.innerHTML="<style>"+document.querySelector("style").textContent+"</style>"+el.innerHTML;el.textContent="";</script></body></html>';
 for(const variant of ['baseline','nested','math']){
 const url=variant==='math'?'https://alexwang.ai/posts/reasoning-as-pathfinding/':'https://github.com/anthropics/fermats-last-theorem';
 const page=await context.newPage();
 console.log('VARIANT',variant);
 try{
 const fixture=url.includes('fixture.');
 if(fixture)await page.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.href===url)return r.fulfill({contentType:'text/html',body:html});
 if(/^\/fonts\/KaTeX_[\w-]+\.woff2$/.test(u.pathname))return r.fulfill({contentType:'font/woff2',path:path.join(path.dirname(require.resolve('katex/dist/katex.min.css')),u.pathname)});
 return r.abort();
 });
 let source=fs.readFileSync(path.join(__dirname,'../src/TranslatePreformattedText.user.js'),'utf8');
 if(variant==='nested')source=source.replace('code.parentNode.insertBefore(replacement, code);','const shell=document.createElement("span");shell.className="tm-code-shell";shell.appendChild(replacement);code.parentNode.insertBefore(shell,code);');
 await page.addInitScript({content:source});
 await page.addInitScript(()=>{
  const sel='mjx-container,.katex,[data-tm-translatable-inline-code]';
  const tracked=new Map();
  const following=n=>{let p=n.closest('p,li'); if(!p)return '';let range=document.createRange();range.selectNodeContents(p);range.setStartAfter(n);return range.toString().trim()};
  const shape=n=>[...n.querySelectorAll('mjx-c,mjx-frac,mjx-msup,svg use,svg path,.katex-html .base')].map(e=>[e.localName,e.getAttribute('class'),e.getAttribute('d'),e.getAttribute('xlink:href')].join(':')).join('|');
  function snapshot(){
   if(/^zh/i.test(document.documentElement?.lang||''))return;
   for(const n of document.querySelectorAll(sel)){
    if(tracked.has(n)||!n.closest('p,li')||!n.getBoundingClientRect().width)continue;
    const tail=following(n);
    tracked.set(n,{kind:n.matches('mjx-container,.katex')?'math':'code',middle:/[a-z]{3}/i.test(tail),original:n.closest("p,li").innerText.slice(0,360),shape:shape(n)});
   }
  }
  document.addEventListener('DOMContentLoaded',snapshot);
  window.snapshot=snapshot;const timer=setInterval(snapshot,250);setTimeout(()=>clearInterval(timer),4500);
  window.compareInline=()=>['math','code'].map(kind=>{
   let items=[...tracked].filter(([n,i])=>i.kind===kind);
   let connected=items.filter(([n])=>n.isConnected);
   let mid=connected.filter(([n,i])=>i.middle&&/[一-龥]/.test(n.closest('p,li')?.innerText||''));
   return {moved:mid.filter(([n])=>!/[一-龥a-zA-Z]/.test(following(n))).slice(0,3).map(([n,i])=>[n.textContent.slice(0,55),i.original,n.closest('p,li').innerText.slice(0,360)]),shells:document.querySelectorAll('.tm-code-shell').length,kind,initial:items.length,connected:connected.length,translatedMiddle:mid.length,atEnd:mid.filter(([n])=>!/[一-龥a-zA-Z]/.test(following(n))).length,shapeChanges:connected.filter(([n,i])=>i.shape&&shape(n)!==i.shape).length,collapsed:connected.filter(([n])=>!n.getBoundingClientRect().width).length};
  });
 });
 await page.bringToFront();
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
 await delay(5500);
 if(variant==='math'&&await click(pid,'Original')){await delay(5000);await page.evaluate(()=>window.snapshot());await click(pid,'Translate');await delay(7000);}
 console.log('BEFORE',url,await page.evaluate(()=>[document.documentElement.lang,document.body.innerText.slice(0,90)]));
 if(!fixture&&await page.evaluate(()=>!/[一-龥]/.test(document.body.innerText)))await click(pid,'Translate');
 await delay(6000);
 const sample=()=>page.evaluate(()=>{
 const math=[...document.querySelectorAll('mjx-container,.katex,math:not(.katex math):not(mjx-container math)')];
 const code=[...document.querySelectorAll('[data-tm-translatable-inline-code]')];
 const stats=nodes=>({n:nodes.length,zero:nodes.filter(n=>!n.offsetWidth||!n.offsetHeight).length,fonts:nodes.filter(n=>n.querySelector('font')).length,tail:nodes.filter(n=>n.closest('p')&&!n.nextSibling).length});
 return {delta:window.compareInline(),examples:math.filter(n=>n.closest("p")).slice(0,2).map(n=>[n.tagName,n.className,n.getAttribute("translate"),n.getBoundingClientRect().width,n.closest("p").innerText.slice(0,120)]),lang:document.documentElement.lang,han:document.body.innerText.match(/[一-龥]/g)?.length||0,math:stats(math),code:stats(code),rows:[...document.querySelectorAll('p:has(.slot)')].slice(0,8).map(p=>{
 const m=p.querySelector('.slot'),k=(m.shadowRoot||m).querySelector('.katex-html');
 return [p.id,p.innerText.replace(/\s+/g,' ').slice(0,150),m.parentElement.tagName,!!m.nextSibling,k?.offsetWidth,k?.offsetHeight,k?.querySelectorAll('font').length];
 })};
 });
 console.log('SAMPLE',url,response.status(),JSON.stringify(await sample()));
 if(!fixture){for(let i=0;i<5;i++){await page.evaluate(()=>scrollBy(0,innerHeight*.85));await delay(1850);}console.log("DELTA",url,JSON.stringify(await page.evaluate(()=>window.compareInline())));}if(fixture){if(!(await sample()).han){await click(pid,"Translate");await delay(8500);}await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await delay(2500);console.log('SCROLLED',JSON.stringify(await sample()));}
 }catch(e){console.log('BLOCKED',url,e.message.slice(0,180))}finally{await page.close();}
 }
 }finally{await launcher.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
