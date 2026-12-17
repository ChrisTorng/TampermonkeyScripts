'use strict';
// Android-sized Wolfram document, genuine desktop Edge native translation bubble.
// Never emulate the translated DOM or call any translator service directly.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const url='https://community.wolfram.com/t/2027-is-prime-year/28811';
const ids=[1,3,25,30,82];
async function runRetry(browser,evidence,capture,save,expected){
  assert(typeof browser.process==='function','Native browser process required');
  const pid=browser.process()?.pid;
  assert(pid,'Missing browser process ID');
  const r=evidence.wolframRetry={url,viewport:{width:297,height:453},status:'BLOCKED',samples:[],actions:[]};
  function ui(action){
    const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(__dirname,'wolfram-translate-uia.ps1'),'-BrowserPid',String(pid),'-Action',action],{encoding:'utf8',timeout:25000,windowsHide:true});
    let output;try{output=JSON.parse(p.stdout.trim())}catch{output={stdout:p.stdout,stderr:p.stderr,error:String(p.error||'')}}
    r.actions.push({action,exit:p.status,...output});
    console.log('NATIVE_RETRY_UI',JSON.stringify(r.actions.at(-1)));save();
    return p.status===0;
  }
  async function click(action){
    if(ui(action))return;
    if(ui('Open')){await sleep(800);if(ui(action))return;}
    throw Error('Native browser control unavailable: '+action);
  }
  const page=await browser.newPage();
  try{
    // Exact reported CSS viewport and Android website presentation; browser is
    // still Windows Edge, so this is explicitly not Android-native coverage.
    await page.setViewport({width:297,height:453,isMobile:true,hasTouch:true,deviceScaleFactor:3.747334});
    await page.setUserAgent('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36 EdgA/160.0.0.0');
    await page.bringToFront();
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    assert(response?.ok(),'Unexpected Wolfram HTTP '+response?.status());
    if(expected)r.registry=await require('./managed-tampermonkey').verifyRegistry(page,expected.filter(e=>e.name!=='Coding Diff Optimizer'));
    async function snapshot(label){
      const outer=await page.evaluate(()=>({lang:document.documentElement.lang,title:document.title,viewport:[innerWidth,innerHeight],scrollY,frames:[...document.querySelectorAll('iframe.wolfram-notebook-iframe')].map(f=>({className:f.className,height:f.getBoundingClientRect().height,opacity:getComputedStyle(f).opacity,srcdoc:f.hasAttribute('srcdoc')}))}));
      const frames=[];
      for(const f of page.frames()){
        if(f===page.mainFrame())continue;
        try{
          const value=await f.evaluate(ids=>{
            const cells=[...document.querySelectorAll('.cell-content')];
            if(!cells.length)return null;
            const han=t=>(t.match(/\p{Script=Han}/gu)||[]).length;
            return {url:location.href,lang:document.documentElement.lang,han:han(document.body.innerText),count:cells.length,totalElements:document.getElementsByTagName('*').length,optouts:document.querySelectorAll('[translate=no],.notranslate').length,
              samples:ids.map(i=>({index:i,han:han(cells[i]?.innerText||''),text:cells[i]?.innerText?.slice(0,450)})),allHan:cells.map(e=>han(e.innerText))};
          },ids);
          if(value)frames.push(value);
        }catch(e){frames.push({url:f.url(),error:String(e)});}
      }
      const row={label,outer,frames};r.samples.push(row);
      console.log('NATIVE_RETRY_SAMPLE',JSON.stringify({label,outer,frames:frames.map(f=>({url:f.url,han:f.han,count:f.count,translatedCells:f.allHan?.filter(n=>n>=6).length,samples:f.samples?.map(x=>[x.index,x.han])}))}));save();
      await capture(page,'wolfram-retry-'+label);return row;
    }
    await sleep(10000);
    const initial=await snapshot('initial');
    // Do not confuse a virgin profile's first-run auto-translate delay with a Wolfram failure.
    if(!/^zh-(TW|Hant)/i.test(initial.outer.lang)){
      await click('Translate');await sleep(18000);
      const manuallyTranslated=await snapshot('initial-manual');
      assert(/^zh-(TW|Hant)/i.test(manuallyTranslated.outer.lang),'Initial native Translate did not change outer language');
    }
    ui('Inspect');
    // Put a known part of the notebook into view before testing repeated UI.
    await page.evaluate(()=>document.querySelector('iframe.wolfram-notebook-iframe')?.scrollIntoView({block:'start'}));
    await sleep(10000);await snapshot('scrolled');
    for(let attempt=1;attempt<=3;attempt++){
      await page.bringToFront();await click('Original');
      await sleep(2500);
      const orig=await snapshot('original-'+attempt);
      assert(/^en(?:-|$)/i.test(orig.outer.lang),'Show original did not restore source document language');
      await click('Translate');
      await sleep(8000);await snapshot('translated-'+attempt+'-8s');
      await sleep(10000);const result=await snapshot('translated-'+attempt+'-18s');
      assert(/^zh-(TW|Hant)/i.test(result.outer.lang),'Translate did not change native document language');
    }
    const after=r.samples.at(-1);
    r.status=after.frames.some(f=>f.samples?.length===ids.length&&f.samples.every(c=>c.han>=6))?'ALL_SAMPLED_PROSE_TRANSLATED':'RETRY_REPRODUCED_INCOMPLETE';
  }catch(e){r.error=String(e);await capture(page,'wolfram-retry-blocked');}
  finally{console.log('NATIVE_RETRY_RESULT',JSON.stringify({status:r.status,error:r.error}));save();await page.close();}
  assert.equal(r.status,'ALL_SAMPLED_PROSE_TRANSLATED','Wolfram native retry result: '+r.status);
}
module.exports={runRetry};
