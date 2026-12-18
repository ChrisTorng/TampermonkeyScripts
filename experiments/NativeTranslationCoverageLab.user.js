// ==UserScript==
// @name Native Translation Coverage Lab
// @namespace https://github.com/ChrisTorng/TampermonkeyScripts
// @version 0.0.10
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
  const record={name:'Native Translation Coverage Lab',namespace:'https://github.com/ChrisTorng/TampermonkeyScripts',version:'0.0.10',bundledIn:null};
  document.addEventListener('tm-webdiag:versions:request:v1',e=>document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1',{detail:JSON.stringify({request:e.detail,...record})})));
  const mirror=location.hostname==='community.wolfram.com', compact=['ngrok.com','github.com'].includes(location.hostname);
  if(!mirror&&!compact)return;
  let start=performance.now();
  let stage,stageOriginal,sourceHtml,lastTranslation=new Map(),sourceTexts=[],sourceProse=[],models=[],observer,style,translatedAt=0,restored=false;
  const translated=()=>/^zh-(TW|Hant)/i.test(document.documentElement?.lang||'');
  function prepare(){
    // Reading-only lab: leave Wolfram's server-rendered representation in
    // place; interactive absolute layout failed overlap regression.
    if(mirror){
      for(const container of document.querySelectorAll('.wolfram-notebook-ssr-container[data-object-id]'))container.removeAttribute('data-object-id');
      const frame=document.querySelector('iframe.wolfram-ssr-iframe[srcdoc]');
      if(frame&&sourceHtml&&frame.getAttribute('srcdoc')===sourceHtml){
        if(!stage?.isConnected&&!translated()&&stageOriginal){stage=stageOriginal.cloneNode(true);frame.before(stage);}
        if(translated()&&lastTranslation.size&&!cache.size){cache=new Map(lastTranslation);}
        if(translated()&&cache.size)onScroll();
        return;
      }
      if(frame&&sourceHtml&&frame.getAttribute('srcdoc')!==sourceHtml){
        clearFrame();cache.clear();lastTranslation.clear();stage?.remove();stage=null;sourceHtml=null;restored=false;start=performance.now();beginTimer();
      }
    }
    if(restored||performance.now()-start>35000)return;
    if(compact){
      if(!document.head||style?.isConnected)return;
      style=document.createElement('style');style.id='tm-coverage-lab-style';style.textContent='html { zoom: 0.008 !important; }';document.head.append(style);
      document.documentElement.dataset.tmCoveragePrepared=String(Math.round(performance.now()));
    }else{
      if(stage?.isConnected)return;
      const frame=document.querySelector('iframe.wolfram-ssr-iframe[srcdoc]');if(!frame)return;
      sourceHtml=frame.getAttribute('srcdoc');
      const doc=new DOMParser().parseFromString(sourceHtml,'text/html');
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
      models=cells.map(c=>model(c));
      sourceTexts.forEach((text,i)=>{
        const p=document.createElement('p');p.dataset.labCell=String(i);
        if(models[i])for(const t of models[i].parts){
          if(typeof t==='string')p.append(t);
          else {const el=document.createElement(t.kind==='link'?'a':'span');el.dataset.labToken=String(t.index);el.textContent=t.label;
            if(t.kind==='link')el.href=t.href;
            // Keep token labels visible to the native translator so word order has context.
            // The original formula or protected function name is restored by identity.
            p.append(el);}
        }
        else p.textContent=text;
        stage.append(p);
      });
      stageOriginal=stage.cloneNode(true);
      frame.before(stage);document.documentElement.dataset.tmCoveragePrepared=String(Math.round(performance.now()));
    }
  }
  // Apply only translated prose in regular flow. Never insert inside a
  // Notebook cell's absolute-positioned drawing or layout container.
  let cache=new Map(), frameState, lastChange=0, lastCount=0;
  const mark=(k,v)=>document.documentElement.dataset['tmCoverage'+k]=String(v);
  function clean(s){return (s||'').replace(/[\u200b\u200c\u200d]/g,'').replace(/\s+/g,' ').trim();}
  // Build a flow representation of server-rendered prose. The notebook
  // renderer can emit one absolutely positioned span per character.
  // Keep every formula box as a protected atomic token and every URL as
  // a real anchor, rather than flattening either into translated text.
  function model(cell){
    if(cell.querySelector('svg,canvas,img,math,pre,code,table,button,input,select,textarea,video,audio,object,iframe,[contenteditable],script'))return null;
    const layouts=[...cell.querySelectorAll('.native-layout.native-layout-simple')];
    let root=layouts.length===1?layouts[0]:null;
    if(!root){
      const lines=[...cell.querySelectorAll('.lines.nb-linewrap')].filter(n=>[...n.children].filter(e=>e.matches('span.pa.ch._ccc12')).length>=20);
      if(lines.length===1&&clean(lines[0].textContent)===clean(cell.textContent))root=lines[0];
    }
    if(!root||root.querySelector('._ccc5'))return null;
    if(clean(root.textContent)!==clean(cell.textContent))return null;
    const parts=[],tokens=[];
    function append(text){if(!text)return;const i=parts.length-1;if(typeof parts[i]==='string')parts[i]+=text;else parts.push(text);}
    function walk(n){
      if(n.nodeType===3){append(n.nodeValue);return true;}
      if(n.nodeType!==1)return true;
      if(n.tagName==='BR'){append(' ');return true;}
      if(n.tagName==='A'){
        let href;try{href=new URL(n.getAttribute('href'),location.href);}catch{return false;}
        if(!['https:','http:'].includes(href.protocol))return false;
        const label=clean(n.textContent);if(!label)return false;
        const t={kind:'link',label,href:href.href,protect:/FunctionRepository\/resources\//i.test(href.pathname)||/^https?:\/\//i.test(label),index:tokens.length};tokens.push(t);parts.push(t);return true;
      }
      if(n.tagName==='DIV'&&n.style.display==='inline-block'&&n.querySelector('.lines')){
        if([...n.querySelectorAll('*')].some(e=>!['DIV','SPAN'].includes(e.tagName)))return false;
        if(!clean(n.textContent))return false;
        const t={kind:'math',label:clean(n.textContent),node:n,index:tokens.length};tokens.push(t);parts.push(t);return true;
      }
      if(!['SPAN','DIV'].includes(n.tagName))return false;
      return [...n.childNodes].every(walk);
    }
    if(![...root.childNodes].every(walk))return null;
    const prose=parts.filter(p=>typeof p==='string').join(' ');
    if(!/[A-Za-z]{3,}/.test(prose)||/\b(?:ClearAll|Module|Manipulate|Plot|Table)\s*\[/.test(prose))return null;
    return {parts,tokens};
  }
  function readParts(p,m){
    if(!m)return null;
    const parts=[],seen=new Set();
    function walk(n){
      if(n.nodeType===3){parts.push(n.nodeValue);return true;}
      if(n.nodeType!==1)return true;
      if(n.hasAttribute('data-lab-token')){
        const i=Number(n.dataset.labToken),t=m.tokens[i];
        if(!t||seen.has(i))return false;
        const label=clean(n.textContent);
        if(t.kind==='link'&&!t.protect&&!label)return false;
        if(t.kind==='link'&&n.getAttribute('href')!==t.href)return false;
        seen.add(i);parts.push({i,label:t.kind==='math'||t.protect?t.label:label});return true;
      }
      return [...n.childNodes].every(walk);
    }
    return [...p.childNodes].every(walk)&&seen.size===m.tokens.length?parts:null;
  }
  function fill(note,i,result){
    const m=models[i],live=note.ownerDocument;
    note.replaceChildren();
    if(!result.parts||!m){note.textContent=result.text;return false;}
    for(const part of result.parts){
      if(typeof part==='string'){note.append(part);continue;}
      const t=m.tokens[part.i];
      if(t.kind==='link'){
        const a=live.createElement('a');a.href=t.href;a.textContent=part.label;a.target='_blank';a.rel='noopener noreferrer';a.dataset.tmCoverageLink=String(part.i);note.append(a);
      }else{
        const box=live.importNode(t.node,true);
        for(const el of [box,...box.querySelectorAll('*')])for(const attr of [...el.attributes])if(attr.name!=='class'&&attr.name!=='style')el.removeAttribute(attr.name);
        box.classList.remove('pa');box.style.setProperty('position','relative','important');box.style.removeProperty('left');box.style.removeProperty('top');box.style.setProperty('display','inline-block','important');box.dataset.tmCoverageMath=String(part.i);box.translate=false;note.append(box);
      }
    }
    return true;
  }
  function collect(){
    if(!stage?.isConnected||restored)return;
    for(const p of stage.querySelectorAll('[data-lab-cell]')){
      const i=Number(p.dataset.labCell),text=clean(p.textContent);
      if((text.match(/\p{Script=Han}/gu)||[]).length>=2 && /[A-Za-z]{2,}/.test(sourceTexts[i]||'')){
        const result={text,parts:readParts(p,models[i])};
        if(JSON.stringify(cache.get(i))!==JSON.stringify(result)){cache.set(i,result);lastChange=performance.now();}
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
      if(cells.length!==sourceTexts.length||frame.getAttribute('srcdoc')!==sourceHtml)continue;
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
    for(const [i,result] of cache){
      const text=result.text;
      if(!models[i])continue;
      const cell=cells[i];if(!cell?.isConnected)continue;
      let note=frameState.seen.get(i);
      // A native translation takes precedence; remove any redundant note.
      if(!result.parts&&!cell.closest('[data-tm-coverage-replaced]')&&(cell.innerText.match(/\p{Script=Han}/gu)||[]).length>=2){if(note){note.remove();frameState.seen.delete(i);}native++;continue;}
      const anchor=cell.closest('.cell-wrapper')||cell.closest('.nativeStyleWrapper');
      if(!anchor||anchor.querySelectorAll('.cell-content').length!==1){skip++;continue;}
      if(note?.isConnected){if(note.dataset.tmCoverageResult!==JSON.stringify(result)){if(note.dataset.tmCoverageMode==='zh-only'&&!result.parts&&models[i])continue;fill(note,i,result);note.dataset.tmCoverageResult=JSON.stringify(result);}continue;}
      const rect=anchor.getBoundingClientRect();if(view.top+rect.bottom < -h || view.top+rect.top>h*3)continue;
      const parent=anchor.parentElement,win=doc.defaultView;
      if(!parent||!win){skip++;continue;}
      const parentStyle=win.getComputedStyle(parent),anchorStyle=win.getComputedStyle(anchor);
      // Only add a normal-flow sibling when the original is itself in flow.
      if(!['block','flow-root'].includes(parentStyle.display)||['absolute','fixed'].includes(anchorStyle.position)||parentStyle.writingMode!=='horizontal-tb'){skip++;continue;}
      note=doc.createElement('div');note.dataset.tmCoverageCompanion=String(i);note.translate=false;
      note.style.cssText='display:block!important;position:static!important;float:none!important;clear:both!important;box-sizing:border-box!important;width:auto!important;height:auto!important;min-height:0!important;max-height:none!important;white-space:normal!important;overflow-wrap:anywhere!important;font:16px/1.5 sans-serif!important;color:inherit!important;margin:4px 0 6px!important;padding:3px 6px!important;border-left:2px solid currentColor;';
      const rich=fill(note,i,result);note.dataset.tmCoverageResult=JSON.stringify(result);anchor.after(note);
      // An original cell is never deleted. For confirmed prose-only cells
      // the original is hidden reversibly, but only once the Chinese note
      // is present in normal flow. Otherwise original first, Chinese next.
      const replace=rich || (!models[i]&&sourceProse[i]&& !cell.querySelector('svg,canvas,img,math,pre,code,sup,sub,table,[role="math"],a,button,input,select,textarea,video,audio,object,iframe,[contenteditable]'));
      const n=note.getBoundingClientRect(),after=anchor.getBoundingClientRect();
      const mathValid=[...note.querySelectorAll('[data-tm-coverage-math]')].every(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=n.left-2&&r.right<=n.right+2&&r.top>=n.top-2&&r.bottom<=n.bottom+2;});
      if(n.height<=0||n.top<after.bottom-1){note.remove();skip++;continue;}
      if(replace&&mathValid){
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
    if(!mirror)observer?.disconnect();mark('Restored',Math.round(performance.now()));
  }
  let queued=false;
  observer=new MutationObserver(records=>{
    if(mirror&&stage?.isConnected&&frameState?.frame?.isConnected&&!records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('.wolfram-notebook-ssr-container,iframe.wolfram-ssr-iframe')||n.querySelector('.wolfram-notebook-ssr-container,iframe.wolfram-ssr-iframe')))))return;
    if(!queued){queued=true;queueMicrotask(()=>{queued=false;prepare();});}
  });
  observer.observe(document,{childList:true,subtree:true});prepare();
  let pending=false;
  function onScroll(){if(!mirror||!translated()||pending)return;pending=true;setTimeout(()=>{pending=false;transfer();},150);}
  if(mirror){window.addEventListener('scroll',onScroll,{passive:true});window.addEventListener('resize',onScroll,{passive:true});}
  let timer=null,wasTranslated=false;
  function tick(){
    const now=performance.now();
    if(translated()){
      wasTranslated=true;translatedAt ||= now;
      if(mirror){collect();transfer();if(!restored&&cache.size&&now-translatedAt>=8000&&now-lastChange>=3000)restore();}
      else if(now-translatedAt>20000){restore();stopTimer();return;}
    }else translatedAt=0;
    if(now-start>=35000){
      if(mirror&&translated()){collect();transfer();}
      if(!restored&&(!mirror||translated()||!stage||!wasTranslated))restore();
      stopTimer();
    }
  }
  function beginTimer(){if(timer===null)timer=setInterval(tick,700);}
  function stopTimer(){if(timer!==null){clearInterval(timer);timer=null;}}
  beginTimer();
  if(mirror)new MutationObserver(()=>{
    if(translated()){
      wasTranslated=true;
      const f=document.querySelector('iframe.wolfram-ssr-iframe[srcdoc]');
      if(f&&f.getAttribute('srcdoc')===sourceHtml&&lastTranslation.size)cache=new Map(lastTranslation);
      prepare();beginTimer();return;
    }
    if(!wasTranslated)return;
    wasTranslated=false;if(cache.size)lastTranslation=new Map(cache);clearFrame();cache.clear();lastChange=0;translatedAt=0;start=performance.now();restored=false;
    if(stage){stage.style.display='block';}
    for(const key of ['Restored','Transferred','Replaced','Bilingual','Native','MirrorHan'])delete document.documentElement.dataset['tmCoverage'+key];
    // Edge restores the original DOM itself. Rebuild only if the hidden mirror
    // was left in translated state after Show original.
    setTimeout(()=>{if(translated()||!stageOriginal||!stage)return;
      if(/[\p{Script=Han}]/u.test(stage.textContent)){const fresh=stageOriginal.cloneNode(true);stage.replaceWith(fresh);stage=fresh;}
    },500);
    prepare();beginTimer();
  }).observe(document.documentElement||document,{attributes:true,attributeFilter:['lang']});
})();
