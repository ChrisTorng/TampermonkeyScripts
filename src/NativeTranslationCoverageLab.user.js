// ==UserScript==
// @name Native Translation Coverage Lab
// @namespace https://github.com/ChrisTorng/TampermonkeyScripts
// @version 0.0.2
// @match *://*/*
// @run-at document-start
// @noframes
// @grant none
// ==/UserScript==
(() => {
  'use strict';
  // TEST ONLY. Deliberately restricted to experiment sites; no network calls.
  const record={name:'Native Translation Coverage Lab',namespace:'https://github.com/ChrisTorng/TampermonkeyScripts',version:'0.0.2',bundledIn:null};
  document.addEventListener('tm-webdiag:versions:request:v1',e=>document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1',{detail:JSON.stringify({request:e.detail,...record})})));
  const mirror=location.hostname==='community.wolfram.com', compact=['ngrok.com','github.com'].includes(location.hostname);
  if(!mirror&&!compact)return;
  const start=performance.now();let readyAt=document.readyState==='loading'?0:performance.now();document.addEventListener('DOMContentLoaded',()=>{readyAt=performance.now();},{once:true});
  const timedOut=()=>performance.now()-start>90000||(readyAt>0&&performance.now()-readyAt>45000);
  let stage,sourceTexts=[],observer,style,translatedAt=0,restored=false,currentDoc;
  const translated=()=>/^zh-(TW|Hant)/i.test(document.documentElement?.lang||'');
  function prepare(){
    if(restored||timedOut())return;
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
      sourceTexts.forEach((text,i)=>{const p=document.createElement('p');p.dataset.labCell=String(i);p.textContent=text;stage.append(p);});
      frame.before(stage);document.documentElement.dataset.tmCoveragePrepared=String(Math.round(performance.now()));
    }
  }
  function transfer(){
    if(!stage)return false;
    const frame=document.querySelector('iframe.wolfram-interactive-iframe');if(!frame)return false;
    let doc;try{doc=frame.contentDocument;}catch{return false;}
    if(!doc)return false;
    const cells=[...doc.querySelectorAll('.cell-content')];if(cells.length!==sourceTexts.length)return false;
    const targets=[...stage.querySelectorAll('[data-lab-cell]')].map(p=>({i:+p.dataset.labCell,text:p.innerText})).filter(x=>/[\p{Script=Han}]/u.test(x.text));
    if(!targets.length)return false;
    for(const {i,text} of targets){
      if(!cells[i].isConnected)continue;
      let p=cells[i].previousElementSibling;
      if(p?.dataset.tmCoverageCompanion!==String(i)){p=doc.createElement('p');p.dataset.tmCoverageCompanion=String(i);p.translate=false;p.style.cssText='font:16px/1.6 sans-serif;margin:0 0 8px;';cells[i].before(p);}
      p.textContent=text;
    }
    currentDoc=doc;stage.style.display='none';document.documentElement.dataset.tmCoverageTransferred=String(targets.length);return true;
  }
  function restore(){
    if(compact){style?.remove();restored=true;}
    else if(stage){stage.style.display='none';restored=true;}
    observer?.disconnect();document.documentElement.dataset.tmCoverageRestored=String(Math.round(performance.now()));
  }
  let queued=false;
  observer=new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;prepare();});}});
  observer.observe(document,{childList:true,subtree:true});prepare();
  const timer=setInterval(()=>{
    if(translated()){translatedAt ||= performance.now(); if(mirror&&performance.now()-translatedAt>3500&&transfer()){restore();clearInterval(timer);return;}
      if(compact&&performance.now()-translatedAt>20000){restore();clearInterval(timer);return;}
    }else translatedAt=0;
    if(timedOut()){if(mirror&&translated())transfer();restore();clearInterval(timer);}
  },500);
  // Restore original view when the user switches the original language. Only
  // appended companions are removed; no original cell, formula or link is changed.
  if(mirror)new MutationObserver(()=>{
    if(!translated()&&currentDoc){currentDoc.querySelectorAll('[data-tm-coverage-companion]').forEach(e=>e.remove());currentDoc=null;}
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['lang']});
})();
