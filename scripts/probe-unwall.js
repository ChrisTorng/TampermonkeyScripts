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
 console.log('Browser',result.browser, result.settings);
 const text='The young student walked along the river to the public library and borrowed a book about the history of the city. The teacher explained how to read the map and find a different way home. ';
 const article=Array.from({length:90},(_,i)=>'<p>Chapter '+i+'. '+text.repeat(3)+'</p>'+(i===20?'<div style="height:12500px"></div>':'')).join('');
 const control=await context.newPage();
 await control.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><body>'+text.repeat(8)+'</body></html>'}));
 await control.goto('https://example.org/fixture');
 await control.bringToFront();await delay(4000);
  if(!ui(pid,'Always')){if(!ui(pid,'More')){ui(pid,'Open');await delay(700);ui(pid,'More');}await delay(700);ui(pid,'Always');}
 await delay(1000);const ctl=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));if(ctl.han<10){await click(pid,'Translate');await delay(7000);}result.control=await control.evaluate(()=>({lang:document.documentElement.lang,han:(document.body.innerText.match(/\p{Script=Han}/gu)||[]).length}));await control.close();save();

 console.log('CONTROL',result.control);
 for(const variant of ['before','after']){
 console.log('variant',variant);
 const page=await context.newPage();
 await page.setViewportSize({width:288,height:432});
 await page.route('https://unwall.app/**',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<html lang="en"><body><main>'+text.repeat(8)+'</main><iframe title="Article content" style="position:fixed;inset:0;width:100%;height:100%;border:none;background:white"></iframe></body></html>'}):r.abort());
 await page.addInitScript({path:variant==='before'?'src/TranslatePreformattedText.user.js':'scripts/fixture-after.js'});
 await page.goto('https://unwall.app/test-fixture');
 await page.bringToFront();
 await page.evaluate(a=>{let d=document.querySelector('iframe').contentDocument; d.open();d.write('<html lang=en><main>'+a+'</main></html>');d.close()},article);
 await delay(8500);
 async function measure(label){
 console.log(label,JSON.stringify(await page.evaluate(()=>{
 const v=document.getElementById('tm-unwall-reader'),d=document.querySelector('iframe').contentDocument;
 const count=e=>Array.from(e.querySelectorAll('p'),p=>/[\u3400-\u9fff]/.test(p.textContent)?1:0);
 const a=count(v),b=count(d);
 return {lang:document.documentElement.lang,mirror:a.join(''),frame:b.join(''),sourceIndex:Array.from(d.querySelectorAll('p')).findIndex(e=>e.getBoundingClientRect().bottom>0),mirrorIndex:Array.from(v.children).findIndex(e=>e.getBoundingClientRect().bottom>0)};
 })))}
 await measure('AUTO');
 if(!await page.evaluate(()=>/[\u3400-\u9fff]/.test(document.body.innerText))){console.log('manual',await click(pid,'Translate'));await delay(6000);await measure('MANUAL')}
 for(const n of [12,30,45,55,70,86,40]){
 await page.evaluate(n=>document.querySelector('iframe').contentDocument.querySelectorAll('p')[n].scrollIntoView(),n);
 await delay(3000);await measure('step '+n)}
 await page.close();}
 }finally{await launcher.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
