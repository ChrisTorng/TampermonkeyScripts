// ==UserScript==
// @name Native Translation Coverage Lab
// @namespace https://github.com/ChrisTorng/TampermonkeyScripts
// @version 0.0.6
// @match https://community.wolfram.com/t/2027-is-prime-year/28811*
// @match https://ngrok.com/blog/open-weight-models*
// @match https://github.com/google-antigravity/antigravity-cli/issues/1641*
// @run-at document-start
// @noframes
// @grant none
// ==/UserScript==
(() => {
  'use strict';
  // TEST ONLY. Deliberately restricted to experiment sites; no network calls.
  const record={name:'Native Translation Coverage Lab',namespace:'https://github.com/ChrisTorng/TampermonkeyScripts',version:'0.0.6',bundledIn:null};
  document.addEventListener('tm-webdiag:versions:request:v1',e=>document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1',{detail:JSON.stringify({request:e.detail,...record})})));
  const mirror=location.hostname==='community.wolfram.com', compact=['ngrok.com','github.com'].includes(location.hostname);
  if(!mirror&&!compact)return;
  const start=performance.now();
  let stage,sourceTexts=[],sourceProse=[],observer,style,translatedAt=0,restored=false;
  const translated=()=>/^zh-(TW|Hant)/i.test(document.documentElement?.lang||'');
  function prepare(){
    // Reading-only lab: leave Wolfram's server-rendered representation in
    // place; interactive absolute layout failed overlap regression.
    if(mirror)for(const container of document.querySelectorAll('.wolfram-notebook-ssr-container[data-object-id]'))container.removeAttribute('data-object-id');
    if(restored||performance.now()-start>35000)return;
    if(compact){
      if(!document.head||style?.isConnected)return;
      style=document.createElement('style');style.id='tm-coverage-lab-style';style.textContent='html { zoom: 0.008 !important; }';document.head.append(style);
      document.documentElement.dataset.tmCoveragePrepared=String(Math.round(performance.now()));
    }else{
      if(stage?.isConnected)return;
      const frame=document.querySelector('iframe.wolfram-ssr-iframe[srcdoc]');if(!frame)return;
      const doc=new DOMParser().parseFromString(frame.getAttribute('srcdoc'),'text/html');
      const cells=[...doc.querySelectorAll('.cell-content')];if(!cells.length)return;
      stage=document.createElement('section');stage.dataset.nativeMirror='1';stage.lang='en';stage.style.cssText='display:block;zoom:0.025;overflow-wrap:anywhere;font:16px/1.6 Arial;';
      sourceTexts=cells.map(c=>(c.textContent||'').replace(/[\u200b\u200c\u200d]/g,'').replace(/\s+/g,' ').trim());
      sourceProse=cells.map((c,i)=>{
        const text=sourceTexts[i];
        // Only suppress original rendering for clearly prose-only cells.
        // Leave equations, links, program code, drawings, and mixed cells intact.
        if(c.querySelector('svg,canvas,img,math,pre,code,sup,sub,table,[role="math"],a,button,input,select,textarea,video,audio,object,iframe,[role="button"],[contenteditable]'))return false;
        if(/[=<>∑∏√∫∞≠≤≥±×÷→←↔∈∉⊂⊃∪∩∂∇∝≈≡^_{}\\|]/u.test(text)||/\b(?:Function|Table|Plot|ListPlot|Manipulate|Module|PrimeQ|Range)\s*\[/u.test(text))return false;
        const words=text.match(/[A-Za-z]{2,}/g)||[];
        return words.length>=4 && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(text) && text.length>=20;
      });
      sourceTexts.forEach((text,i)=>{const p=document.createElement('p');p.dataset.labCell=String(i);p.textContent=text;stage.append(p);});
      frame.before(stage);document.documentElement.dataset.tmCoveragePrepared=String(Math.round(performance.now()));
    }
  }
  // Apply only translated prose in regular flow. Never insert inside a
  // Notebook cell's absolute-positioned drawing or layout container.
  let cache=new Map(), frameState, lastChange=0, lastCount=0;
  const mark=(k,v)=>document.documentElement.dataset['tmCoverage'+k]=String(v);
  function clean(s){return (s||'').replace(/[\u200b\u200c\u200d]/g,'').replace(/\s+/g,' ').trim();}
  function collect(){
    if(!stage?.isConnected||restored)return;
    for(const p of stage.querySelectorAll('[data-lab-cell]')){
      const i=Number(p.dataset.labCell),text=clean(p.textContent);
      if((text.match(/\p{Script=Han}/gu)||[]).length>=2 && /[A-Za-z]{2,}/.test(sourceTexts[i]||'')){
        if(cache.get(i)!==text){cache.set(i,text);lastChange=performance.now();}
      }
    }
    mark('MirrorHan',cache.size);mark('SourceCount',sourceTexts.length);
  }
  function clearFrame(){
    if(!frameState)return;
    for(const p of frameState.doc.querySelectorAll('[data-tm-coverage-companion]'))p.remove();
    for(const [anchor,original] of frameState.hidden){
      if(original.value)anchor.style.setProperty('display',original.value,original.priority);else anchor.style.removeProperty('display');
      delete anchor.dataset.tmCoverageReplaced;
    }
    if(frameState.changedHeight){const {frame,height,priority}=frameState;if(height)frame.style.setProperty('height',height,priority);else frame.style.removeProperty('height');}
    frameState=null;
  }
  function selectFrame(){
    const frames=[...document.querySelectorAll('iframe.wolfram-ssr-iframe')];
    for(const frame of frames){
      const cs=getComputedStyle(frame);if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)===0)continue;
      let doc;try{doc=frame.contentDocument;}catch{continue;}if(!doc?.body)continue;
      const cells=[...doc.querySelectorAll('.cell-content')];mark('FrameCells',cells.length);
      if(cells.length!==sourceTexts.length)continue;
      return {frame,doc,cells};
    }
  }
  function transfer(){
    if(!cache.size){mark('Reason','mirror-no-han');return false;}
    const selected=selectFrame();if(!selected){mark('Reason','no-visible-matching-frame');return false;}
    const {frame,doc,cells}=selected;
    if(frameState?.doc!==doc){clearFrame();frameState={frame,doc,height:frame.style.getPropertyValue('height'),priority:frame.style.getPropertyPriority('height'),changedHeight:false,seen:new Map(),hidden:new Map()};}
    const view=frame.getBoundingClientRect(),h=window.visualViewport?.height||innerHeight;
    let skip=0, native=0;
    for(const [i,text] of cache){
      const cell=cells[i];if(!cell?.isConnected)continue;
      let note=frameState.seen.get(i);
      // A native translation takes precedence; remove any redundant note.
      if(!cell.closest('[data-tm-coverage-replaced]')&&(cell.innerText.match(/\p{Script=Han}/gu)||[]).length>=2){if(note){note.remove();frameState.seen.delete(i);}native++;continue;}
      const anchor=cell.closest('.cell-wrapper')||cell.closest('.nativeStyleWrapper');
      if(!anchor||anchor.querySelectorAll('.cell-content').length!==1){skip++;continue;}
      if(note?.isConnected){if(note.textContent!==text)note.textContent=text;continue;}
      const rect=anchor.getBoundingClientRect();if(view.top+rect.bottom < -h || view.top+rect.top>h*3)continue;
      const parent=anchor.parentElement,win=doc.defaultView;
      if(!parent||!win){skip++;continue;}
      const parentStyle=win.getComputedStyle(parent),anchorStyle=win.getComputedStyle(anchor);
      // Only add a normal-flow sibling when the original is itself in flow.
      if(!['block','flow-root'].includes(parentStyle.display)||['absolute','fixed'].includes(anchorStyle.position)||parentStyle.writingMode!=='horizontal-tb'){skip++;continue;}
      note=doc.createElement('div');note.dataset.tmCoverageCompanion=String(i);note.translate=false;
      note.style.cssText='display:block!important;position:static!important;float:none!important;clear:both!important;box-sizing:border-box!important;width:auto!important;height:auto!important;min-height:0!important;max-height:none!important;white-space:normal!important;overflow-wrap:anywhere!important;font:16px/1.5 sans-serif!important;color:inherit!important;margin:4px 0 6px!important;padding:3px 6px!important;border-left:2px solid currentColor;';
      note.textContent=text;anchor.after(note);
      // An original cell is never deleted. For confirmed prose-only cells
      // the original is hidden reversibly, but only once the Chinese note
      // is present in normal flow. Otherwise original first, Chinese next.
      const replace=sourceProse[i]&& !cell.querySelector('svg,canvas,img,math,pre,code,sup,sub,table,[role="math"],a,button,input,select,textarea,video,audio,object,iframe,[contenteditable]');
      const n=note.getBoundingClientRect(),after=anchor.getBoundingClientRect();
      if(n.height<=0||n.top<after.bottom-1){note.remove();skip++;continue;}
      if(replace){
        const original={value:anchor.style.getPropertyValue('display'),priority:anchor.style.getPropertyPriority('display')};
        anchor.style.setProperty('display','none','important');anchor.dataset.tmCoverageReplaced=String(i);
        note.dataset.tmCoverageMode='zh-only';
        const live=note.getBoundingClientRect();
        if(live.height<=0||Math.abs(live.top-rect.top)>Math.max(50,rect.height)){
          if(original.value)anchor.style.setProperty('display',original.value,original.priority);else anchor.style.removeProperty('display');
          delete anchor.dataset.tmCoverageReplaced;note.dataset.tmCoverageMode='bilingual';
        }else frameState.hidden.set(anchor,original);
      }else note.dataset.tmCoverageMode='bilingual';
      frameState.seen.set(i,note);
    }
    if(frame.classList.contains('wolfram-ssr-iframe')){
      const height=Math.max(doc.documentElement.scrollHeight,doc.body.scrollHeight);
      if(height>frame.clientHeight+2){frame.style.setProperty('height',Math.ceil(height+2)+'px','important');frameState.changedHeight=true;}
    }
    mark('Frame',frame.classList.contains('wolfram-ssr-iframe')?'srcdoc':'interactive');
    mark('Transferred',frameState.seen.size);mark('Replaced',frameState.hidden.size);mark('Bilingual',frameState.seen.size-frameState.hidden.size);mark('Native',native);mark('Skipped',skip);mark('Reason','progressive');
    return true;
  }
  function restore(){
    if(compact){style?.remove();restored=true;}
    else if(stage){stage.style.display='none';restored=true;}
    observer?.disconnect();mark('Restored',Math.round(performance.now()));
  }
  let queued=false;
  observer=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;prepare();});}});
  observer.observe(document,{childList:true,subtree:true});prepare();
  let pending=false;
  function onScroll(){if(!mirror||!translated()||pending)return;pending=true;setTimeout(()=>{pending=false;transfer();},150);}
  if(mirror){window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll,{passive:true});}
  const timer=setInterval(()=>{
    const now=performance.now();
    if(translated()){
      translatedAt ||= now;
      if(mirror){collect();transfer();if(!restored&&cache.size&&now-translatedAt>=8000&&now-lastChange>=3000)restore();}
      else if(now-translatedAt>20000){restore();clearInterval(timer);return;}
    }else translatedAt=0;
    if(now-start>=35000){if(mirror&&translated()){collect();transfer();}if(!restored)restore();clearInterval(timer);}
  },700);
  if(mirror)new MutationObserver(()=>{
    if(!translated()){clearFrame();cache.clear();}
  }).observe(document.documentElement||document,{subtree:true,attributes:true,attributeFilter:['lang']});
})();
