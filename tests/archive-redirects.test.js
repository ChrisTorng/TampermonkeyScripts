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
 for(const [script,url] of [[ia,'https://www.bbc.com/story'],[at,originals[1]]]){
  assert.deepEqual(navigate(script,url,'back_forward'),[]);
  assert.deepEqual(navigate(script,url,'reload',{tmArticleSource:url}),[]);
  assert.equal(navigate(script,url).length,1);
 }
});
test('reader home, authentication, and unrelated hosts',()=>{
 assert.equal(nextReader('https://unwall.app/'),null);
 assert.equal(nextReader('https://hbrtaiwan.com/article'),'https://unwall.app/hbrtaiwan.com/article');
 assert.equal(nextReader('https://bbc.com.example.org/news'),'https://web.archive.org/https://bbc.com.example.org/news');
 for(const url of ['https://www.ft.com/','https://www.ft.com/login','https://www.ft.com/story?access_token=secret','https://archive.is/example','https://archive.ph/example'])
  assert.deepEqual(navigate(at,url),[]);
});
