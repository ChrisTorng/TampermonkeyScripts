'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {buildPayload}=require('./managed-tampermonkey');
test('Official provisioning JSON preserves exact checkout sources and stable unique UUIDs',()=>{
  const root=path.resolve(__dirname,'..');
  const a=buildPayload(root),b=buildPayload(root);
  assert.deepEqual(a.bytes,b.bytes);
  assert.equal(a.hash,'1:'+crypto.createHash('sha256').update(a.bytes).digest('hex'));
  const j=JSON.parse(a.bytes);
  assert.equal(j.version,'1');
  assert.equal(j.scripts.length,6);
  assert.equal(new Set(j.scripts.map(s=>s.uuid)).size,6);
  const files=['SharedMenuAllInOne','TranslationCrashGuard','FullscreenGameView','ResponsiveScrollIndicator','CodingOptimizer'];
  files.forEach((f,i)=>assert.deepEqual(Buffer.from(j.scripts[i+1].source,'base64'),fs.readFileSync(path.join(root,'src',f+'.user.js'))));
  assert(j.scripts.every(s=>s.enabled));
  assert.equal(a.expected.length,5);
});
