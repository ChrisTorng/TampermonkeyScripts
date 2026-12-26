'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=name=>fs.readFileSync(__dirname+'/../src/'+name+'.user.js','utf8');
const options={skip:!process.env.OCR_PLAYWRIGHT,timeout:35000};
const launch=()=>require('playwright').chromium.launch({executablePath:process.env.CONTROL_BROWSER_BIN});
for(const live of [false,true]) for(const duplicate of [false,true]){
 test('BetaCat '+(live?'live':'replay')+' duplicate='+duplicate,options,async t=>{
  const browser=await launch();
  try{
   const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:288,height:470}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const url='https://hackernews.betacat.io/';
   if(!live)await page.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html',body:
    '<!doctype html><html lang="en"><body><div class="container">'+
    '<article><div class="post-title">Test article</div><div class="post-summary"><div class="summary-text">This is the summary of the article.</div></div></article>'.repeat(30)+
    '<iframe srcdoc="<p>Embedded article</p>"></iframe></div></body></html>'}):r.abort());
   await page.addInitScript({content:source('SharedMenuAllInOne')+(duplicate?'\n;'+source('TranslatePreformattedText'):'')});
   const response=await page.goto(url,{waitUntil:'commit',timeout:12000});
   if(live&&!response.ok())return t.skip('HTTP '+response.status());
   await page.waitForLoadState('domcontentloaded',{timeout:8000});
   await page.waitForTimeout(900);
   const result=await page.evaluate(async()=>{
    const count=document.querySelectorAll('.post-title').length;
    const controls=document.querySelectorAll('#tm-translate-all-pre').length;
    const button=document.createElement('button');
    let clicked=false;
    button.onclick=()=>clicked=true;
    document.body.append(button);
    await new Promise(resolve=>setTimeout(resolve,120));
    button.click();
    return {count,controls,clicked,ready:document.readyState};
   });
   console.log(result,errors.slice(0,3));
   if(live&&!result.count)return t.skip('No article content');
   assert.ok(result.count&&result.clicked);
   // A separately enabled copy registers a second control. Only use the bundle in production.
   assert.equal(result.controls,duplicate?2:1);
  }finally{await browser.close();}
 });
}
test('Mobile native viewer keeps OCR close to wide image',options,async()=>{
 const browser=await launch();
 try{
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:288,height:470},deviceScaleFactor:3.75});
  await page.route('**/*',r=>r.fulfill({contentType:'image/png',path:__dirname+'/../tests/DirectImage/wide.png'}));
  await page.addInitScript({content:'window.Tesseract={createWorker:async()=>{throw Error("Test stop")}};\n'+source('SharedMenuAllInOne')});
  await page.goto('https://fixture.test/wide.png');
  await page.waitForSelector('[data-tm-image-ocr="panel"]',{timeout:5000});
  const result=await page.evaluate(()=>{
   const image=document.images[0].getBoundingClientRect();
   const panel=document.querySelector('[data-tm-image-ocr="panel"]').getBoundingClientRect();
   return {width:image.width,top:image.top,gap:panel.top-image.bottom,scale:visualViewport.scale};
  });
  console.log(result);
  assert.ok(result.gap>=0&&result.gap*result.scale<=55);
 }finally{await browser.close();}
});
