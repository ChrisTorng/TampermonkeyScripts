'use strict';
const assert=require('node:assert/strict');
const {meta}=require('./userscript-registry');
// SourceMonkey docs/sm-dev-tampermonkey.md, tested upstream with TM 5.5.1.
// Use only TM's own dashboard in the isolated profile. Verify persisted source.
async function install(dashboard,source,stage=console.log){
  const name=meta(source,'name'),version=meta(source,'version'),namespace=meta(source,'namespace');
  const result=await dashboard.evaluate(async ({name,namespace,source})=>{
    const call=async(method,args)=>{
      let timer;
      try{return await Promise.race([chrome.runtime.sendMessage({method,...args}),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(method+' timed out for '+name)),30000);})]);}
      finally{clearTimeout(timer);}
    };
    const list=async()=>{
      const {items}=await call('loadTree',{referrer:'options.scripts.userscripts',complete:true});
      return items.filter(x=>x.uuid&&x.name===name&&x.namespace===namespace);
    };
    const old=await list();
    if(old.length>1)throw Error('Duplicate '+name);
    const saved=await call('saveScript',{...(old.length?{uuid:old[0].uuid}:{uuid:'new',new_script:true}),code:source,reload:false});
    if(!saved?.uuid)throw Error('No saveScript uuid for '+name);
    const rows=await list(),row=rows[0];
    const normalize=s=>s.replace(/\r\n/g,'\n');
    return {unique:rows.length===1&&row.uuid===saved.uuid,enabled:row?.enabled,version:row?.version,
      exact:!!row&&normalize(row.code)===normalize(source)};
  },{name,namespace,source});
  stage('TM_READBACK',{name,...result});
  assert(result.unique&&result.enabled&&result.exact&&result.version===version,'TM save mismatch: '+name);
  return {name,version};
}
module.exports={install};
