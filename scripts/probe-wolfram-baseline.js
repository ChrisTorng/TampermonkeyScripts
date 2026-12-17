'use strict';
// Same browser launch/profile/preferences as the proven in-session TM bootstrap.
// Omit loading the extension; no private settings outside this temporary profile.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const puppeteer=require('puppeteer');
const {runCases}=require('./probe-native-browser-translation');
const out=path.resolve('test-results/wolfram-baseline');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'wolfram-baseline-'));
const evidence={cases:[],errors:[]};
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(evidence,null,2));
async function main(){
  const executable=path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe');
  const pref=path.join(profile,'Default','Preferences');
  fs.mkdirSync(path.dirname(pref));
  fs.writeFileSync(pref,JSON.stringify({intl:{accept_languages:'zh-TW,zh',selected_languages:'zh-TW,zh'},translate:{enabled:true},translate_blocked_languages:['zh-TW','zh'],translate_allowlists:{en:'zh-TW'},translate_whitelists:{en:'zh-TW'},translate_recent_target:'zh-TW',translate_recent_targets:['zh-TW']}));
  const ignored=(await puppeteer.defaultArgs({headless:false,enableExtensions:true})).filter(x=>x.startsWith('--disable-features=')&&x.includes('Translate'));
  const browser=await puppeteer.launch({executablePath:executable,userDataDir:profile,headless:false,protocolTimeout:45000,pipe:true,enableExtensions:true,
    ignoreDefaultArgs:['--disable-background-networking','--disable-component-extensions-with-background-pages','--enable-automation',...ignored],
    args:['--enable-unsafe-extension-debugging','--no-first-run','--no-default-browser-check','--lang=en-US',...ignored.map(x=>'--disable-features='+x.replace('--disable-features=','').split(',').filter(v=>v!=='Translate').join(','))]});
  try{
    evidence.browser=await browser.version();
    console.log('BASELINE_BROWSER',evidence.browser);
    const capture=async(page,label)=>{
      await page.screenshot({path:path.join(out,label+'.png'),timeout:5000}).catch(()=>{});
      await page.content().then(s=>fs.writeFileSync(path.join(out,label+'.html'),s)).catch(()=>{});
    };
    await runCases(browser,undefined,evidence,capture,save);
  }finally{await browser.close();save();}
}
main().catch(e=>{evidence.errors.push(String(e));console.error(e);save();process.exitCode=1;});
