'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ia=fs.readFileSync(path.join(__dirname,'../src/InternetArchive.user.js'),'utf8');
const at=fs.readFileSync(path.join(__dirname,'../src/ArchiveToday.user.js'),'utf8');
const hosts=["nymag.com","www.404media.co","www.bloomberg.com","www.economist.com","www.ft.com","www.nature.com","www.newscientist.com","www.newyorker.com","www.nytimes.com","www.theatlantic.com","www.wired.com","www.wsj.com"];
const originals=["https://www.404media.co/anyone-can-push-updates-to-the-doge-gov-website-2/","https://www.theatlantic.com/magazine/archive/2025/02/american-loneliness-personality-politics/681091/","https://www.wsj.com/world/dozens-feared-dead-in-crash-after-passenger-flight-diverts-from-russia-fb2cdf2c"];
const match=script=>script.split('\n').filter(l=>/^\/\/ @match\s+/.test(l)).map(l=>l.replace(/^\/\/ @match\s+/,''));
const menu=fs.readFileSync(path.join(__dirname,'../src/AllGoInternetArchive.user.js'),'utf8');
const helpers=menu.slice(menu.indexOf('    const archiveTodayHosts'),menu.indexOf('    const excludedHosts'));
const nextReader=new Function('window','hostname',helpers+'return nextReader;')({location:{href:'https://unwall.app/'}},'unwall.app');
function navigate(script,url,type='navigate',state={}) {
 const next=[],location={href:url,hostname:new URL(url).hostname,assign(target){next.push(target)}};
 const window={location,history:{state,replaceState(s){this.state=s}},performance:{getEntriesByType:()=>[{type}]},addEventListener(){}};
 vm.runInNewContext(script,{window,document:{readyState:'complete',addEventListener(){}},URL,console:{log(){}}});
 return next;
}
test('publisher scripts retain disjoint legacy fallbacks',()=>{
 const wayback=match(ia).filter(x=>!x.includes('web.archive.org'));
 const today=match(at).filter(x=>!x.includes('archive.is')&&!x.includes('archive.ph'));
 assert.equal(wayback.length,13);assert.equal(today.length,hosts.length);
 for(const host of hosts){assert.ok(today.includes('https://'+host+'/*'));assert.ok(!wayback.includes('https://'+host+'/*'));}
});
test('all listed publishers use the directory, even outside old path prefixes',()=>{
 for(const original of [...originals,...hosts.map(h=>'https://'+h+'/example?x=1&y=2')]){
  const reader='https://unwall.app/'+original.slice(8);
  assert.deepEqual(navigate(at,original+'#part'),[reader]);
  assert.equal(nextReader(reader),'https://archive.is/submit/?url='+encodeURIComponent(original));
 }
});
test('Wayback fallback uses original, including queries',()=>{
 const original='https://www.bbc.com/news/story?x=1&y=2';
 const reader='https://unwall.app/'+original.slice(8);
 assert.deepEqual(navigate(ia,original),[reader]);
 assert.equal(nextReader(reader),'https://web.archive.org/'+original);
 assert.equal(nextReader('https://unwall.app/web.archive.org/web/123/'+original),'https://web.archive.org/'+original);
 const other='https://www.australiangeographic.com.au/article';
 assert.deepEqual(navigate(ia,other),['https://web.archive.org/'+other]);
});
test('never reapply on traversal or reload of the same entry',()=>{
 for(const [script,url,marker] of [[ia,'https://www.bbc.com/story','tmArticleSource'],[at,originals[1],'tmArticleRedirect']]){
  assert.deepEqual(navigate(script,url,'back_forward'),[]);
  assert.deepEqual(navigate(script,url,'reload',{[marker]:url}),[]);
  assert.equal(navigate(script,url).length,1);
  if(script===at) assert.equal(navigate(script,url,'reload',{tmArticleSource:url}).length,1);
 }
});
test('reader home, authentication, and unrelated hosts',()=>{
 assert.equal(nextReader('https://unwall.app/'),null);
 assert.equal(nextReader('https://hbrtaiwan.com/article'),'https://unwall.app/hbrtaiwan.com/article');
 assert.equal(nextReader('https://bbc.com.example.org/news'),'https://web.archive.org/https://bbc.com.example.org/news');
 for(const url of ['https://www.ft.com/','https://www.ft.com/login','https://www.ft.com/story?access_token=secret','https://archive.is/example','https://archive.ph/example'])
  assert.deepEqual(navigate(at,url),[]);
});

// Exercise the actual shared-menu reader block for an ordinary supported
// publication, with a minimal navigation and button surface.
function sharedMenu(url) {
 const assignments=[], styles={}, listeners={};
 const button={style:{setProperty(k,v,p){styles[k]=[v,p]}},addEventListener(k,fn){listeners[k]=fn}};
 const location={href:url,hostname:new URL(url).hostname,assign(target){assignments.push(target)}};
 const window={location,history:{state:{},replaceState(){}},performance:{getEntriesByType:()=>[{type:'navigate'}]},addEventListener(){}};
 window.self=window.top=window;
 const document={readyState:'complete',body:{},createElement(){return button}};
 const create=menu.slice(menu.indexOf('    function createFloatingGoButton()'),menu.indexOf('    onDocumentReady(createFloatingGoButton);'));
 let registered;
 new Function('window','hostname','document','registerFloatingButton',helpers+create+'createFloatingGoButton();')(
  window,location.hostname,document,(key,control)=>{registered={key,control}});
 return {assignments,styles,listeners,registered};
}
test('directory-only hosts stay on the original until the arrow is clicked',()=>{
 const original='https://www.tomshardware.com/pc-components/example';
 const page=sharedMenu(original);
 assert.deepEqual(page.assignments,[]);
 assert.equal(page.registered.key,'archive');
 assert.equal(page.styles.border[1],'important');
 page.listeners.click();
 assert.deepEqual(page.assignments,['https://unwall.app/'+original.slice(8)]);
});
test('unsupported sites keep the normal arrow without a support border',()=>{
 const original='https://example.org/article';
 const page=sharedMenu(original);
 assert.deepEqual(page.assignments,[]);
 assert.equal(page.styles.border,undefined);
 page.listeners.click();
 assert.deepEqual(page.assignments,['https://web.archive.org/'+original]);
});
test('Unwall pages retain the legacy fallback without a support border',()=>{
 const original='https://www.tomshardware.com/pc-components/example';
 const page=sharedMenu('https://unwall.app/'+original.slice(8));
 assert.deepEqual(page.assignments,[]);
 assert.equal(page.styles.border,undefined);
 page.listeners.click();
 assert.deepEqual(page.assignments,['https://web.archive.org/'+original]);
});

test('Washington Post redirect resolves current URL and does not wait indefinitely for load',()=>{
 const original='https://www.washingtonpost.com/nation/2026/12/30/california-is-giving-customers-right-speak-human/';
 for(const scenario of ['canonical','slow']){
  const callbacks={}, docCallbacks={}, timers=new Map(), next=[], entries=[];
  let id=0;
  const location={href:original,hostname:'www.washingtonpost.com',assign(target){next.push(target)},replace(target){next.push(target)}};
  const document={readyState:'loading',addEventListener(k,f){docCallbacks[k]=f}};
  const window={location,history:{state:{},replaceState(s){this.state=s},pushState(s){entries.push(s);this.state=s}},
   performance:{getEntriesByType:()=>[{type:'navigate'}]},addEventListener(k,f){callbacks[k]=f},
   setTimeout(f,delay){timers.set(++id,{f,delay});return id},clearTimeout(i){timers.delete(i)}};
  window.top=window.self=window;
  vm.runInNewContext(ia,{window,document,URL,console:{log(){}}});
  assert.equal(window.history.state.tmArticleSource,undefined,'do not mark an uncompleted redirect');
  document.readyState='interactive';docCallbacks.DOMContentLoaded?.();
  if(scenario==='canonical'){
   location.href=original+'?canonical=1';document.readyState='complete';callbacks.load?.();
   for(const {f,delay} of [...timers.values()])if(delay===0)f();
  }else{
   for(const {f,delay} of [...timers.values()])if(delay===2000)f();
   assert.equal(entries.length,1,'preserve the publisher history entry during early navigation');
  }
  assert.deepEqual(next,['https://unwall.app/'+location.href.slice(8)]);
 }
});
