'use strict';
// Probe genuine Edge auto-translation in the outer Discourse page and its notebook frame.
// No content injection, fallback translator, or request interception.
const assert = require('node:assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = 'https://community.wolfram.com/t/2027-is-prime-year/28811';
const selector = '.cell-content';
async function runWolfram(context, evidence, capture, save, expected) {
  const result = evidence.wolfram = {url, status:'BLOCKED', samples:[], scrolls:[], errors:[]};
  const page = await context.newPage();
  page.on('pageerror', e => result.errors.push(String(e)));
  try {
    await page.bringToFront();
    if(page.setViewportSize)await page.setViewportSize({width:800,height:600});
    else if(page.setViewport)await page.setViewport({width:800,height:600});
    const res = await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    assert(res?.ok(), 'Wolfram HTTP status '+res?.status());
    const end = Date.now()+45000;
    let frame;
    while(Date.now()<end && !frame) {
      for(const f of page.frames()) {
        if(f===page.mainFrame()) continue;
        if(await f.evaluate(()=>!!document.querySelector('.notebook-html .cell-content')).catch(()=>false)) {
          frame=f;break;
        }
      }
      if(!frame) await sleep(500);
    }
    assert(frame, 'Live notebook frame not present');
    result.frameURL=frame.url();
    if(expected) result.registry=await require('./managed-tampermonkey').verifyRegistry(page,expected.filter(e=>e.name!=='Coding Diff Optimizer'));
    console.log('WOLFRAM_REGISTRY',JSON.stringify(result.registry||[]));
    // Determine stable source-cell indices from the real iframe srcdoc, which is
    // unaffected by the browser's translated child DOM. Sample prose, not code.
    let source=await page.evaluate(()=>{
      const iframe=document.querySelector('iframe.wolfram-notebook-iframe[srcdoc]');
      if(!iframe)return null;
      const doc=new DOMParser().parseFromString(iframe.getAttribute('srcdoc'),'text/html');
      const cells=Array.from(doc.querySelectorAll('.cell-content'));
      const candidates=cells.map((e,i)=>({i,text:e.textContent.trim()}))
        .filter(({text})=>text.length>=65&&text.length<=500&&
          (text.match(/[a-z]{3,}/gi)||[]).length>=9&&
          /[.!?]$/.test(text)&&!/[{}\\[\\]<>]/.test(text)&&!/[\\p{Script=Han}]/u.test(text));
      const chosen=[0,.25,.5,.75,1].map(x=>candidates[Math.round(x*(candidates.length-1))]).filter(Boolean);
      return {cells:cells.length,candidates:candidates.length,chosen:[...new Map(chosen.map(x=>[x.i,x])).values()]};
    });
    // The live Discourse application may create a different iframe than the
    // crawler response. The actual public HTTP response inspected on 2026-12-18
    // contained 121 notebook cells. These indices correspond to five prose
    // cells selected from that original response, spanning the notebook.
    if(!source || source.chosen.length<3){
      const live=await frame.evaluate(selector=>({
        cells:document.querySelectorAll(selector).length,
        texts:Array.from(document.querySelectorAll(selector)).map((e,i)=>({i,text:e.innerText.trim()})),
        title:document.title
      }),selector);
      const frames=await page.evaluate(()=>Array.from(document.querySelectorAll('iframe')).map(f=>({className:f.className,src:f.getAttribute('src')?.slice(0,200),hasSrcdoc:f.hasAttribute('srcdoc')})));
      console.log('WOLFRAM_LIVE_FRAME',JSON.stringify({url:result.frameURL,cells:live.cells,title:live.title,frames}));
      if(live.cells===121){
        source={cells:121,sourceKind:'captured-http-prose-indices',chosen:[1,3,25,30,82].map(i=>live.texts[i])};
      }else{
        const prose=live.texts.filter(({text})=>text.length>=65&&text.length<=500&&
          (text.match(/[a-z]{3,}/gi)||[]).length>=9&&/[.!?]$/.test(text)&&!/[{}\[\]<>]/.test(text));
        const chosen=[0,.25,.5,.75,1].map(x=>prose[Math.round(x*(prose.length-1))]).filter(Boolean);
        source={cells:live.cells,sourceKind:'live-initial-english-prose',chosen:[...new Map(chosen.map(x=>[x.i,x])).values()]};
      }
    }
    assert(source?.chosen?.length>=3, 'Cannot identify notebook source prose from actual frame');
    result.source=source;
    const ids=source.chosen.map(x=>x.i);
    async function take(label, activeIndex) {
      const outer=await page.evaluate(()=>({
        title:document.title, lang:document.documentElement.lang,
        heading:document.querySelector('h1')?.innerText,scrollY,
        frames:Array.from(document.querySelectorAll('iframe')).map(f=>({className:f.className,src:f.getAttribute('src'),srcdocSize:f.getAttribute('srcdoc')?.length,height:f.getBoundingClientRect().height})),
        longTasks:window.__nativeProbeLongTasks||[]
      }));
      if(frame.isDetached?.() || frame.detached) {
        for(const f of page.frames()){
          if(await f.evaluate(()=>!!document.querySelector('.notebook-html .cell-content')).catch(()=>false)){
            frame=f;result.replacements=(result.replacements||0)+1;break;
          }
        }
      }
      const inner=await frame.evaluate(({selector,ids})=>{
        const all=Array.from(document.querySelectorAll(selector));
        const han=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
        return {lang:document.documentElement.lang,cells:all.length,elementCount:document.getElementsByTagName('*').length,han:han(document.body.innerText),
          cellsSample:ids.map(i=>{const element=all[i],text=element?.innerText||'';return {i,text:text.slice(0,650),han:han(text),y:element?.getBoundingClientRect().top};})};
      },{selector,ids});
      result.samples.push({label,activeIndex,outer,inner});
      console.log('WOLFRAM_SAMPLE',JSON.stringify({label,activeIndex,title:outer.title,lang:outer.lang,frameHan:inner.han,cellCounts:inner.cellsSample.map(c=>[c.i,c.han]),cells:inner.cells}));
      save();
    }
    await take('initial');
    await capture(page,'wolfram-initial');
    for(const [step,index] of [...ids,ids[0],ids[ids.length-1]].entries()){
      await frame.evaluate(({selector,index})=>document.querySelectorAll(selector)[index]?.scrollIntoView({block:'center'}),{selector,index});
      result.scrolls.push(index);
      await sleep(2000);await take('scroll-'+step+'-2s',index);
      await sleep(8500);await take('scroll-'+step+'-10s',index);
      await capture(page,'wolfram-scroll-'+step);
    }
    await sleep(10000);await take('final');
    const seen=new Set(),lost=new Set();
    for(const sample of result.samples)for(const cell of sample.inner.cellsSample){
      if(cell.han>=6)seen.add(cell.i);
      else if(seen.has(cell.i))lost.add(cell.i);
    }
    result.translatedIndices=[...seen];result.revertedIndices=[...lost];
    const last=result.samples.at(-1).inner.cellsSample;
    result.status=lost.size?'REVERTED':last.every(x=>x.han>=6)?'ALL_SAMPLED_PROSE_TRANSLATED':seen.size?'PARTIAL_TRANSLATION':'NO_NOTEBOOK_TRANSLATION';
  } catch(e) {
    result.error=String(e);await capture(page,'wolfram-blocked');
  } finally {
    console.log('WOLFRAM_RESULT',JSON.stringify({status:result.status,translatedIndices:result.translatedIndices,revertedIndices:result.revertedIndices,error:result.error}));
    await page.close();save();
  }
  assert.equal(result.status,'ALL_SAMPLED_PROSE_TRANSLATED','Notebook native translation failure: '+result.status);
}
module.exports={runWolfram};
