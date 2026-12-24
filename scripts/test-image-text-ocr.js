const test=require('node:test');
const assert=require('node:assert/strict');
const {readingColumns,scaledSize,photoLike,hasRecognizedText}=require('../src/ImageTextOCR.user.js');
test('slide with two columns reconstructs paragraphs, not alternating rows',()=>{
    const a=(text,x,y,w=120)=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+14}});
    const lines=[
      a('Three theses about mathematics',20,10,230),a('Three bets for the future',310,10,210),
      a('1. We have been wrong about math for',20,40,250),a('1. There is no reserved domain for',310,40,250),
      a('2,300 years.',42,55),a('humans, except being human.',332,55,190),
      a('2. Mathematics is core cognitive',20,85,240),a('2. It is not just the old prestige',310,85,230),
      a('infrastructure for the human',42,100,205),a('economy — the old myths about',332,100,200),
      a('species.',42,115,55),a('human cognition are collapsing too.',332,115,245),
      a('3. The mathematical prestige economy',20,145,250),a('3. The market demand for meaning',310,145,240),
      a('was dysfunctional long before AI',42,160,220),a('and understanding will go up.',332,160,205),
      a('came to disrupt it.',42,175,145)
    ];
    const cols=readingColumns({blocks:[{paragraphs:[{lines}]}]},600);
    assert.equal(cols.length,2);
    assert.equal(cols[0].heading,'Three theses about mathematics');
    assert.equal(cols[1].heading,'Three bets for the future');
    assert.deepEqual(cols[0].paragraphs,['1. We have been wrong about math for 2,300 years.','2. Mathematics is core cognitive infrastructure for the human species.','3. The mathematical prestige economy was dysfunctional long before AI came to disrupt it.']);
    assert.equal(cols[1].paragraphs[1],'2. It is not just the old prestige economy — the old myths about human cognition are collapsing too.');
});
test('ACX survey: full-width question and scale do not join independent side labels',()=>{
    // Actual Tesseract 6.0.1 word boxes from the 789x256 public survey image.
    const boxes=[
        ["Which", 41, 46, 93, 60], ["is", 100, 46, 112, 60], ["closer", 118, 46, 170, 60], ["to", 174, 48, 191, 60],
        ["your", 196, 50, 234, 64], ["opinion", 239, 46, 300, 64], ["on", 307, 50, 327, 60], ["\"the", 333, 46, 365, 60],
        ["hard", 371, 46, 408, 60], ["problem", 414, 46, 483, 64], ["of", 489, 46, 507, 60], ["consciousness\"?", 511, 46, 654, 60],
        ["1", 306, 107, 312, 119], ["2", 348, 107, 357, 119], ["3", 391, 107, 399, 119], ["4", 433, 107, 442, 119],
        ["5", 476, 107, 485, 119], ["Boring,", 52, 150, 105, 168], ["obvious,", 110, 150, 174, 167], ["not", 180, 152, 205, 164],
        ["sure", 209, 154, 243, 164], ["why", 247, 150, 279, 168], ["00000", 298, 155, 492, 179], ["Very", 545, 155, 580, 172],
        ["mysterious", 585, 154, 671, 172], ["and", 676, 154, 704, 168], ["other", 59, 174, 100, 188], ["people", 105, 174, 157, 192],
        ["get", 162, 176, 186, 192], ["so", 191, 178, 210, 188], ["excited", 214, 174, 270, 188], ["confusing", 587, 178, 664, 196],
        ["about", 126, 198, 171, 212], ["this", 175, 198, 204, 212],
    ];
    const positionedWords=boxes.map(([text,x,y,right,bottom])=>({text,x,y,right,bottom,h:bottom-y}));
    assert.deepEqual(readingColumns({positionedWords},789)[0].paragraphs,[
        'Which is closer to your opinion on "the hard problem of consciousness"?',
        '1 2 3 4 5',
        'Boring, obvious, not sure why other people get so excited about this',
        '00000',
        'Very mysterious and confusing'
    ]);
});
test('fallback joins visual lines into sentences',()=>{
    assert.deepEqual(readingColumns({text:'First line\nSecond line\n\nNext paragraph'},300)[0].paragraphs,['First line Second line','Next paragraph']);
});
test('image bounds preserve aspect ratio',()=>assert.deepEqual(scaledSize(10000,5000),[3200,1600]));
test('blank and gradient photos lack aligned glyphs',()=>{
    const w=120,h=100,rgba=new Uint8ClampedArray(w*h*4);
    rgba.fill(255);assert.equal(photoLike(rgba,w,h),true);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=Math.abs((x*7+y*3)%440-220);}
    assert.equal(photoLike(rgba,w,h),true);
});
test('repeated contrasting glyph shapes trigger text screening',()=>{
    const w=220,h=110,rgba=new Uint8ClampedArray(w*h*4);rgba.fill(255);
    for(const y0 of [20,50])for(let i=0;i<15;i++){
        const x0=10+i*12;
        for(let y=y0;y<y0+10;y++)for(let x=x0;x<x0+7;x++){
            if(x>x0+1&&y>y0+1&&y<y0+5)continue;
            const k=(y*w+x)*4;rgba[k]=rgba[k+1]=rgba[k+2]=0;
        }
    }
    assert.equal(photoLike(rgba,w,h),false);
});

test('OCR filters low-confidence photographic noise but accepts document prose',()=>{
    assert.equal(hasRecognizedText({text:'I I i 1',confidence:15}),false);
    assert.equal(hasRecognizedText({text:'This is readable prose.',confidence:82}),true);
    assert.equal(hasRecognizedText({text:'This is unreadable noise',confidence:12}),false);
});

// Wait for the fixture's explicit verdict in real time. --dump-dom with
// virtual time can return a blank output before Chromium finishes decoding
// off-screen images or schedules a rendering callback.
async function browserFixture(executable, file, profile) {
    const {spawn}=require('node:child_process');
    const {pathToFileURL}=require('node:url');
    const {setTimeout: delay}=require('node:timers/promises');
    const browser=spawn(executable,[
        '--headless=new','--disable-gpu','--no-sandbox','--no-first-run',
        '--disable-dev-shm-usage','--user-data-dir='+profile,'--window-size=400,800','--remote-debugging-pipe','about:blank'
    ],{stdio:['ignore','ignore','pipe','pipe','pipe']});
    const closed=new Promise(resolve=>browser.once('close',resolve));
    const pending=new Map();
    let id=0, buffer='', stderr='';
    browser.stdio[2].setEncoding('utf8').on('data', chunk=>{stderr=(stderr+chunk).slice(-2400);});
    const fail=error=>{for(const task of pending.values())task.reject(error);pending.clear();};
    browser.on('error',fail);
    browser.on('exit',code=>fail(Error('Chrome exited with '+code+': '+stderr)));
    browser.stdio[3].on('error',fail);
    browser.stdio[4].setEncoding('utf8').on('data',chunk=>{
        buffer+=chunk;
        for(let end;(end=buffer.indexOf('\0'))>=0;){
            const packet=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);
            const task=pending.get(packet.id);
            if(!task)continue;
            pending.delete(packet.id);
            if(packet.error)task.reject(Error(packet.error.message));else task.resolve(packet.result);
        }
    });
    const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
        const request={id:++id,method,params,sessionId};
        pending.set(id,{resolve,reject});
        browser.stdio[3].write(JSON.stringify(request)+'\0');
    });
    const control=new AbortController();
    const run=async()=>{
        const {targetId}=await send('Target.createTarget',{url:'about:blank'});
        const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
        await send('Page.navigate',{url:pathToFileURL(file).href},sessionId);
        while(!control.signal.aborted){
            try{
                const {result}=await send('Runtime.evaluate',{expression:"document.getElementById('result')?.value",returnByValue:true},sessionId);
                if(result?.value)return result.value;
            }catch(error){
                if(!/context.*(?:destroyed|available)|Cannot find.*context/i.test(error.message))throw error;
            }
            await delay(40);
        }
    };
    try{
        return await Promise.race([run(),delay(20000,undefined,{signal:control.signal}).then(()=>{throw Error('No OCR fixture verdict: '+stderr);})]);
    }finally{
        control.abort();
        browser.kill();
        await Promise.race([closed,delay(2000,undefined,{ref:false})]);
    }
}

test('CSS controls stay with their image on scroll, with one menu action', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async()=>{
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-ocr-browser-'));
    try{
        const source=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        const fixture=path.join(dir,'fixture.html');
        fs.writeFileSync(fixture,"<!doctype html><meta charset=\"utf-8\"><style>body{margin:8px}figure{margin:0}img{display:block;width:100%;max-width:360px;height:auto}</style>\n<body><div style=\"height:180px\"></div><main aria-hidden=\"true\"><article><figure><a href=\"#original\"><div class=\"image2-inset\"><picture><img id=\"slide\"></picture></div></a><figcaption>Slide 6</figcaption></figure></article></main><div style=\"height:1600px\"></div><output id=\"result\"></output><script>\n(async()=>{\nconst out=document.querySelector('#result');\ntry{\nconst slide=document.querySelector('#slide'),c=document.createElement('canvas');\nc.width=600;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,600,300);\nctx.fillStyle='black';ctx.font='30px sans-serif';ctx.fillText('Example text',30,50);\nslide.src=c.toDataURL();await slide.decode();\nwindow.IntersectionObserver=class{constructor(fn){this.fn=fn}observe(t){queueMicrotask(()=>this.fn([{target:t,isIntersecting:t!==slide}]))}unobserve(){}};\nconst sc=document.createElement('script');sc.textContent=__SOURCE__;document.body.append(sc);\nfor(let i=0;i<100&&!document.querySelector('[data-tm-image-ocr=\"controls\"]');i++)await new Promise(r=>setTimeout(r,10));\nawait new Promise(r=>setTimeout(r,60));\nlet controls=document.querySelector('[data-tm-image-ocr=\"controls\"]');\nconst check=(v,msg)=>{if(!v)throw Error(msg)};\ncheck(controls && controls.previousElementSibling===slide.closest('figure'),'control is not a figure sibling');\ncheck(document.querySelectorAll('#tm-image-ocr-all').length===1,'missing or duplicate menu action');\ncheck(document.querySelector('#tm-image-ocr-all').parentElement.id==='tm-shared-floating-menu','global control outside menu');\ncheck(getComputedStyle(controls).position===(CSS.supports('right:anchor(right)')?'absolute':'static'),'incorrect CSS anchor positioning');\nconst a=controls.getBoundingClientRect().top-slide.getBoundingClientRect().bottom;\nwindow.scrollTo(0,150);\nconst b=controls.getBoundingClientRect().top-slide.getBoundingClientRect().bottom;\ncheck(Math.abs(a-b)<1,'control drifted relative to image');\ncheck(controls.querySelector('button').textContent==='譯','wrong label');\ncontrols.remove();\nfor(let i=0;i<100&&!document.querySelector('[data-tm-image-ocr=\"controls\"]');i++)await new Promise(r=>setTimeout(r,10));\ncontrols=document.querySelector('[data-tm-image-ocr=\"controls\"]');\ncheck(controls?.previousElementSibling===slide.closest('figure'),'removed control was not restored');\nslide.closest('main').removeAttribute('aria-hidden');\nconst menu=document.querySelector('#tm-shared-floating-menu');\nconst order=Array.from(menu.querySelectorAll('[data-floating-tool]')).map(el=>el.getAttribute('data-floating-tool'));\ncheck(order.indexOf('image-ocr-select')===order.indexOf('image-ocr')+1,'selection is not beside image OCR');\n\n// Stub only OCR recognition; exercise the real image, DOM, menu and scroll code.\nlet recognized=0;\nconst mockEngine={createWorker:async()=>({\n  setParameters:async()=>{},terminate:async()=>{},\n  recognize:async canvas=>{recognized++;return {data:canvas.width===620?{text:'I I i',confidence:10}:{text:'This is a complete translated paragraph.',confidence:95}}}\n})};\nwindow.Tesseract=mockEngine;\nconst wait=async (check,label='OCR state')=>{for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('timed out waiting for '+label);};\nconst all=document.querySelector('#tm-image-ocr-all');\nconst panelFor=img=>img.closest('figure').nextElementSibling?.nextElementSibling;\nall.click();\nawait wait(()=>panelFor(slide)?.getAttribute('data-tm-image-ocr')==='panel');\nconst panel=panelFor(slide);\ncheck(!panel.hidden,'existing image did not open');\nconst cs=getComputedStyle(panel);\ncheck(['Top','Right','Bottom','Left'].every(side=>parseFloat(cs['border'+side+'Width'])>0),'result lacks complete outline');\ncheck(all.getAttribute('aria-pressed')==='true','full-page mode is not active');\nasync function addImage(width,height){\n const figure=document.createElement('figure'),img=document.createElement('img');\n const c=document.createElement('canvas');c.width=width;c.height=height;\n const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);\n img.src=c.toDataURL();await img.decode();\n img.loading='lazy';figure.append(img);document.body.append(figure);return img;\n}\nconst late=await addImage(300,620);\nawait wait(()=>panelFor(late)?.getAttribute('data-tm-image-ocr')==='panel');\ncheck(!panelFor(late).hidden,'late-loaded image was not opened in full-page mode');\nconst photo=await addImage(620,300);\nawait wait(()=>recognized>=3);\nawait wait(()=>photo.closest('figure').nextElementSibling?.hidden===true);\ncheck(photo.closest('figure').nextElementSibling?.nextElementSibling?.getAttribute('data-tm-image-ocr')!=='panel','photo gained an OCR panel');\nall.click();\ncheck(panel.hidden&&panelFor(late).hidden,'full-page collapse did not close all results');\ncontrols.querySelector('button').click();\ncheck(!panel.hidden&&panelFor(late).hidden,'individual toggle opened another image');\ncontrols.querySelector('button').click();\ncheck(panel.hidden,'individual toggle failed to collapse complete panel');\ncheck(recognized===3,'cached OCR results were recomputed');\n\n// Simulate a browser-tainted canvas without contacting external servers.\nconst originalDraw=CanvasRenderingContext2D.prototype.drawImage;\nconst originalRead=CanvasRenderingContext2D.prototype.getImageData;\nCanvasRenderingContext2D.prototype.drawImage=function(image,...args){\n    originalDraw.call(this,image,...args);\n    this.canvas.__testTainted=image.id==='cross-origin-photo';\n};\nCanvasRenderingContext2D.prototype.getImageData=function(...args){\n    if(this.canvas.__testTainted)throw new DOMException('Tainted canvas','SecurityError');\n    return originalRead.apply(this,args);\n};\nlet requests=[];\nwindow.fetch=async()=>{throw new Error('Mock CORS rejection');};\n// A decoded canvas is sufficient for the fake GM response. Avoid testing\n// asynchronous image decoding inside Chromium's virtual-time harness.\nconst png=document.createElement('canvas');\npng.width=500;png.height=300;\npng.close=()=>{};\nwindow.createImageBitmap=async()=>png;\nconst blob=new Blob(['mock-image'],{type:'image/png'});\nwindow.GM_xmlhttpRequest=options=>{\n    requests.push(options);\n    queueMicrotask(()=>options.onload({status:200,response:blob}));\n    return {abort(){}};\n};\nconst foreignFigure=document.createElement('figure'),foreign=document.createElement('img');\nforeign.id='cross-origin-photo';\nforeign.src=slide.src;\nawait foreign.decode();\nObject.defineProperty(foreign,'currentSrc',{value:'https://storage.googleapis.com/example/photo.png'});\nforeignFigure.append(foreign);document.body.append(foreignFigure);\nconst foreignControls=()=>foreignFigure.nextElementSibling;\nawait wait(()=>foreignControls()?.getAttribute('data-tm-image-ocr')==='controls'&&!foreignControls().hidden,'automatic late cross-origin control');\ncheck(requests.length===0,'passive cross-origin screening made a privileged request');\ncheck(recognized===3,'passive cross-origin screening initialized OCR');\nwindow.scrollTo(0,500);\nawait new Promise(resolve=>setTimeout(resolve,30));\ncheck(requests.length===0,'scrolling initiated a privileged request');\nforeignControls().querySelector('button').click();\nawait wait(()=>panelFor(foreign)?.getAttribute('data-tm-image-ocr')==='panel','explicit cross-origin result');\ncheck(!panelFor(foreign).hidden,'explicit cross-origin OCR did not render');\ncheck(requests.length===1&&requests[0].anonymous===true&&requests[0].method==='GET','explicit OCR must use one anonymous GET');\ncheck(requests[0].url==='https://storage.googleapis.com/example/photo.png','explicit OCR requested the wrong URL');\n\n // Reproduce the three bounded Nitter media ancestors from the diagnostic.\n const gallery=document.createElement('div');gallery.className='attachments';gallery.style.cssText='display:flex;flex-direction:column;max-height:600px;overflow:hidden;';\n const galleryRow=document.createElement('div');galleryRow.style.cssText='display:flex;max-height:379.5px;overflow:hidden;';\n const attachment=document.createElement('div');attachment.style.cssText='max-height:530px;overflow:hidden;flex:1;';\n const link=document.createElement('a');const clipped=document.createElement('img');clipped.src=slide.src;await clipped.decode();link.append(clipped);attachment.append(link);galleryRow.append(attachment);gallery.append(galleryRow);\n // The captured Nitter tweet-body disables inherited pointer events; an absolute link fills the card.\n const card=document.createElement('div');card.style.cssText='position:relative;display:flex;padding:10px;';\n const tweetLink=document.createElement('a');tweetLink.href='#unexpected-navigation';tweetLink.style.cssText='position:absolute;inset:0;';\n let navigated=0;tweetLink.addEventListener('click',event=>{event.preventDefault();navigated++;});\n const tweetBody=document.createElement('div');tweetBody.style.cssText='flex:1;min-width:0;pointer-events:none;z-index:1;';\n gallery.style.pointerEvents='all';tweetBody.append(gallery);card.append(tweetLink,tweetBody);document.body.append(card);\n document.querySelector('#tm-image-ocr-select').click();\n await wait(()=>gallery.nextElementSibling?.getAttribute('data-tm-image-ocr')==='controls','gallery controls outside clipped ancestors');\n const galleryControls=gallery.nextElementSibling;\n const heightBefore=gallery.getBoundingClientRect().height;\n const galleryButton=galleryControls.querySelector('button');\n galleryButton.scrollIntoView({block:'center'});\n const buttonRect=galleryButton.getBoundingClientRect();\n const hit=document.elementFromPoint(buttonRect.x+buttonRect.width/2,buttonRect.y+buttonRect.height/2);\n check(hit===galleryButton,'individual OCR click fell through to post link');\n hit.click();\n check(navigated===0,'individual OCR navigated to the post');\n await wait(()=>galleryControls.nextElementSibling?.getAttribute('data-tm-image-ocr')==='panel','gallery OCR panel');\n const galleryPanel=galleryControls.nextElementSibling;\n check(galleryPanel.parentElement===gallery.parentElement,'gallery panel still inside clipped container');\n galleryPanel.scrollIntoView({block:'center'});\n const panelRect=galleryPanel.getBoundingClientRect();\n const panelHit=document.elementFromPoint(panelRect.x+panelRect.width/2,panelRect.y+panelRect.height/2);\n check(panelHit===galleryPanel||galleryPanel.contains(panelHit),'OCR text cannot receive pointer events');\n panelHit.click();\n check(navigated===0,'clicking OCR text navigated to the post');\n galleryButton.scrollIntoView({block:'center'});\n const cardRect=card.getBoundingClientRect();\n const outsideHit=document.elementFromPoint(cardRect.x+2,galleryButton.getBoundingClientRect().y+8);\n check(outsideHit===tweetLink,'normal post link hit area was disabled');\n outsideHit.click();\n check(navigated===1,'normal post navigation stopped working');\n check(Math.abs(gallery.getBoundingClientRect().height-heightBefore)<1,'gallery image height changed');\n const longText=document.createElement('p');longText.textContent='Full OCR text. '.repeat(180);galleryPanel.append(longText);\n const last=document.createElement('div');last.textContent='Last answer: 5';galleryPanel.append(last);\n check(galleryPanel.getBoundingClientRect().height>600,'OCR panel did not expand naturally');\n check(last.getBoundingClientRect().bottom<=galleryPanel.getBoundingClientRect().bottom,'last paragraph clipped');\n check(document.documentElement.scrollHeight>=last.getBoundingClientRect().bottom+window.scrollY-2,'last paragraph not reachable by page scroll');\n\n // Existing scrollable content must retain its local OCR result.\n const scrollBox=document.createElement('div');scrollBox.style.cssText='height:220px;overflow-y:auto;';\n const scFigure=document.createElement('figure'),scImg=document.createElement('img');scImg.src=slide.src;await scImg.decode();scFigure.append(scImg);scrollBox.append(scFigure);document.body.append(scrollBox);\n await wait(()=>scFigure.nextElementSibling?.getAttribute('data-tm-image-ocr')==='controls','OCR inside native scroll container');\n check(scFigure.nextElementSibling.parentElement===scrollBox,'OCR escaped normal scroll container');\n\nout.textContent='PASS';\n}catch(e){out.textContent=e.message;}\n})();\n</script>".replace('__SOURCE__',()=>JSON.stringify(source)));
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

// Include acquisition/cache regression tests in the existing CI entry point.
require('./test-image-ocr-cache');

// Passive controls use bounded local-only classification, never recognition.
test('OCR discovery is viewport-gated and bounded; worker starts on explicit request',()=>{
    const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
    const own=source.slice(source.indexOf('    // END SHARED FLOATING MENU'));
    assert.match(own,/const PASSIVE_LIMIT=24/);
    assert.match(own,/new IntersectionObserver/);
    assert.match(own,/passiveTimer=setTimeout\(drainPassive,80\)/);
    assert.match(own,/src\.origin!==location\.origin/);
    assert.match(own,/discoveryTimer=setTimeout\(discover,160\)/);
    assert.doesNotMatch(own,/querySelectorAll\(['"]img['"]\)/);
    assert.match(own,/const engine=typeof Tesseract/);
    assert.match(own,/event\.origin!==address\.origin\|\|event\.source!==popup/);
});

test('native-image mode exposes one anchored control and automatically starts recognition', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async () => {
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-ocr-direct-'));
    try{
        const source=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        const fixture=path.join(dir,'image-document.html');
        fs.writeFileSync(fixture,`<!doctype html><meta name="viewport" content="width=device-width">
<body style="margin:0"><img style="display:block;margin:auto"><output id="result"></output>
<script>
(async()=>{
 const out=document.querySelector('#result');
 const assert=(condition,message)=>{if(!condition)throw Error(message)};
 try{
   // Chromium's native JPEG viewer creates a direct body > img. Override only
   // the MIME property here so the repository fixture does not fetch a URL.
   Object.defineProperty(document,'contentType',{value:'image/jpeg'});
   const img=document.querySelector('img'),canvas=document.createElement('canvas');
   canvas.width=300;canvas.height=300;
   canvas.getContext('2d').fillRect(0,0,300,300);
   img.src=canvas.toDataURL();
   await img.decode();
   const before=img.getBoundingClientRect().toJSON();
   let started=0;
   window.Tesseract={createWorker:async()=>{started++;throw Error('Mock worker failure');}};
   const script=document.createElement('script');script.textContent=${JSON.stringify(source)};document.body.append(script);
   const controls=img.nextElementSibling;
   const btn=controls?.querySelector('button');
   assert(controls?.hasAttribute('data-direct-image')&&btn?.textContent==='…','automatic control missing');
   assert(JSON.stringify(img.getBoundingClientRect().toJSON())===JSON.stringify(before),'image geometry changed');
   const rect=btn.getBoundingClientRect();
   assert(rect.right<=before.right&&before.right-rect.right<=8,'control not at right edge');
   assert(rect.top>=before.bottom&&rect.top-before.bottom<=8,'control not below image');
   assert(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===btn,'button cannot be clicked');
   for(let i=0;i<100&&!started;i++)await new Promise(r=>setTimeout(r,10));
   assert(started===1,'standalone image should start recognition once');
   out.value='PASS';
 }catch(e){out.value=e.message;}
})();
</script>`);
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

test('recovery selects uncovered bands and ignores flat or gradual lighting',()=>{
    const {recoveryCandidates,regionEvidence}=require('../src/ImageTextOCR.user.js');
    const known=[{x:24,right:700,y:30,bottom:75},{x:90,right:760,y:350,bottom:400}];
    const gaps=recoveryCandidates(known,900,920);
    assert.ok(gaps.some(b=>b.x===0&&b.w===900&&b.y>=400&&b.y+b.h===920));
    assert.ok(recoveryCandidates([],900,920).length>=2,'unread document must have candidates');
    const width=120,height=120,bounds={x:0,y:0,w:120,h:120};
    const rgba=new Uint8Array(width*height*4);
    function fill(color){for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const k=(y*width+x)*4;rgba.fill(color(x,y),k,k+3);rgba[k+3]=255;
    }}
    fill((x,y)=>22+Math.floor(x/9)+Math.floor(y/20));
    assert.equal(regionEvidence(rgba,width,height,bounds),0);
    fill((x,y)=>y>=35&&y<67&&y%12<5&&x>=10&&x<100&&x%7<3?43:26);
    assert.ok(regionEvidence(rgba,width,height,bounds)>0);
});

test('recovery remaps tile coordinates, retains primary wording and skips noisy duplicates',()=>{
    const {combineRecoveredWords,ocrWords,readingColumns}=require('../src/ImageTextOCR.user.js');
    const word=(text,x,y,confidence=80)=>({text,confidence,bbox:{x0:x,y0:y,x1:x+32,y1:y+12}});
    const packet=words=>({blocks:[{paragraphs:[{lines:[{words}]}]}]});
    const base=ocrWords(packet([word('Original',20,85)]));
    const merged=combineRecoveredWords(base,packet([
        word('Duplicate',20,5),word('Quiet',20,74),word('rehearsal',60,74),
        word('starts',100,74),word('noise',142,74,19),
    ]),{x:0,y:80,w:250,h:140},250,140);
    assert.deepEqual(merged.map(w=>w.text),['Original','Quiet','rehearsal','starts']);
    assert.equal(merged.at(-1).y,154);
    assert.deepEqual(readingColumns({positionedWords:merged},250)[0].paragraphs,['Original','Quiet rehearsal starts']);
    assert.deepEqual(combineRecoveredWords(base,packet([word('noise',20,75,19)]),
        {x:0,y:80,w:250,h:140},250,140),base);
});

test('individual OCR withholds bookmark text until worker recovery settles', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async () => {
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-ocr-recovery-'));
    try{
        const source=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        const fixture=path.join(dir,'recovery.html');
        fs.writeFileSync(fixture,`<!doctype html><meta name="viewport" content="width=device-width">
<body><img><output id="result"></output><script>
(async()=>{
 const out=document.querySelector('#result');
 const check=(v,m)=>{if(!v)throw Error(m);};
 const until=async fn=>{
   for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,15));}
   throw Error('No recovery fixture event');
 };
 const word=(text,x,y)=>({text,confidence:94,bbox:{x0:x,y0:y,x1:x+30,y1:y+12}});
 const packet=words=>({text:words.map(w=>w.text).join(' '),confidence:94,blocks:[{paragraphs:[{lines:[{words}]}]}]});
 try{
   Object.defineProperty(document,'contentType',{value:'image/jpeg'});
   Object.defineProperty(window.visualViewport,'scale',{value:0.36622583866119385});
   Object.defineProperty(window.visualViewport,'width',{value:787});
   Object.defineProperty(navigator,'language',{value:'zh-TW'});
   window.Translator={availability:async()=> 'available',create:async()=>({translate:async()=> '中文譯文',destroy(){}})};
   const img=document.querySelector('img'),canvas=document.createElement('canvas');
   canvas.width=600;canvas.height=540;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#282828';ctx.fillRect(0,0,600,540);
   ctx.fillStyle='#414141';
   for(let y=325;y<400;y+=18)for(let x=40;x<470;x+=13)ctx.fillRect(x,y,5,8);
   img.src=canvas.toDataURL();await img.decode();
   let calls=0,finish;
   window.Tesseract={createWorker:async()=>({
     setParameters:async()=>{},terminate:async()=>{},
     recognize:async input=>{
       calls++;
       if(calls===1)return {data:packet([word('Primary',20,30),word('bright',60,30),word('heading',100,30)])};
       check(input instanceof Blob&&input.type==='image/png','regional OCR did not use worker PNG');
       return new Promise(resolve=>{finish=()=>resolve({data:packet([word('Quiet',20,130),word('rehearsal',60,130),word('notes',100,130)])});});
     }
   })};
   const sc=document.createElement('script');sc.textContent=${JSON.stringify(source)};document.body.append(sc);
   const button=img.nextElementSibling.querySelector('button');
   const handoff=()=>document.querySelector('template[data-tm-direct-image-ocr-source]');
   check(button.getAttribute('aria-expanded')==='true','standalone recognition did not open automatically');
   await until(()=>finish);
   check(!handoff(),'partial first pass exposed to bookmarks');
   finish();
   await until(handoff);
   check(document.documentElement.lang==='en','native image lacks source language');
   const panel=handoff().parentElement;
   check(parseFloat(getComputedStyle(panel).fontSize)>43,'native OCR font did not compensate initial zoom');
   check(panel.getBoundingClientRect().width>750,'native OCR panel did not use the visible image viewport');
   check(parseFloat(getComputedStyle(panel).borderTopWidth)>4,'native OCR border does not compensate initial scale');
   const text=handoff().content.textContent;
   check(/Primary bright heading/.test(text)&&/Quiet rehearsal notes/.test(text),'final handoff lost OCR text');
   check(calls===2,'unexpected additional OCR');
   await until(()=>panel.lang==='zh-Hant');
   check(panel.textContent.includes('中文譯文'),'ready local Translator did not translate OCR');
   check(handoff().content.textContent===text,'translation changed original bookmark OCR');
   out.value='PASS';
 }catch(e){out.value=e.message;}
})();
</script>`);
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

test('requested OCR worker remains warm while reading and releases when the tab hides', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async () => {
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-ocr-idle-'));
    try{
        const source=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        const fixture=path.join(dir,'idle.html');
        fs.writeFileSync(fixture,`<!doctype html><meta name="viewport" content="width=device-width">
<article><figure><img></figure><figure><img></figure></article><output id="result"></output><script>
(async()=>{
const check=(v,m)=>{if(!v)throw Error(m)};
const until=async fn=>{for(let i=0;i<160;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('idle fixture timeout')};
try{
 let hidden=false;Object.defineProperty(document,'hidden',{get:()=>hidden,configurable:true});
 const realTimeout=window.setTimeout.bind(window);
 let idleMs=0;
 window.setTimeout=(f,ms,...args)=>{if(ms===60000)idleMs=ms;return realTimeout(f,ms,...args)};
 const canvas=document.createElement('canvas');canvas.width=600;canvas.height=300;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,600,300);ctx.fillStyle='black';ctx.font='24px sans-serif';ctx.fillText('Chart text',10,30);
 for(const img of document.querySelectorAll('img')){img.src=canvas.toDataURL();await img.decode();}
 let created=0,terminated=0;
 window.Tesseract={createWorker:async()=>{created++;return {setParameters:async()=>{},terminate:async()=>{terminated++},recognize:async()=>({data:{text:'A complete English paragraph.',confidence:95}})}}};
 const sc=document.createElement('script');sc.textContent=${JSON.stringify(source)};document.body.append(sc);
 await until(()=>document.querySelectorAll('[data-tm-image-ocr="button"]').length===2);
 check(created===0,'passive scanning started OCR');
 const buttons=document.querySelectorAll('[data-tm-image-ocr="button"]');buttons[0].click();
 await until(()=>idleMs===60000);
 check(created===1&&terminated===0,'visible idle worker not retained');
 buttons[1].click();
 await until(()=>document.querySelectorAll('[data-tm-image-ocr="panel"]').length===2&&buttons[1].textContent==='譯');
 check(created===1,'second image restarted the worker');
 hidden=true;document.dispatchEvent(new Event('visibilitychange'));
 await until(()=>terminated===1);
 check(terminated===1,'hidden idle worker was not released');
 document.querySelector('#result').value='PASS';
}catch(e){document.querySelector('#result').value=e.message;}
})();</script>`);
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

test('density-corrected responsive article chart retains its translate control', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async () => {
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-ocr-responsive-'));
    try {
        const source=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        const fixture=path.join(dir,'responsive.html');
        fs.writeFileSync(fixture,`<!doctype html><meta name="viewport" content="width=device-width">
<article><figure><picture><img width="608" height="197"></picture></figure></article><output id="result"></output>
<script>(async()=>{
try{
 const image=document.querySelector('img'),canvas=document.createElement('canvas');
 canvas.width=789;canvas.height=256;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,789,256);
 ctx.fillStyle='black';ctx.font='28px sans-serif';ctx.fillText('Chart one: responsive chart labels',15,50);
 image.sizes='178px';image.srcset=canvas.toDataURL()+' 789w';await image.decode();
 if(!(image.naturalWidth>=100&&image.naturalHeight<80&&image.naturalHeight>=40))throw Error('Unexpected natural dimensions '+image.naturalWidth+'x'+image.naturalHeight);
 const s=document.createElement('script');s.textContent=${JSON.stringify(source)};document.body.append(s);
 for(let i=0;i<100;i++){
   if(document.querySelector('[data-tm-image-ocr="button"]')){document.querySelector('#result').value='PASS';return;}
   await new Promise(r=>setTimeout(r,20));
 }
 throw Error('Responsive chart has no OCR control');
}catch(e){document.querySelector('#result').value=e.message;}
})();</script>`);
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    } finally {fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});

test('gallery grid keeps two columns and exposes the explicit report above a native modal', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to a Chromium executable',
}, async()=>{
    const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tm-gallery-browser-'));
    try{
        const ocr=fs.readFileSync(path.join(__dirname,'../src/ImageTextOCR.user.js'),'utf8');
        // The local file fixture emulates an HTTP page solely for the diagnostic entry guard.
        const diag=fs.readFileSync(path.join(__dirname,'../src/WebDiagnostics.user.js'),'utf8')
            .replace("if (!/^https?:$/.test(location.protocol)) return;", "if (!/^(https?|file):$/.test(location.protocol)) return;");
        const fixture=path.join(dir,'fixture.html');
        // Reduced layout from random.earth's place-dialog and places.css.
        fs.writeFileSync(fixture,`<!doctype html><meta charset="utf-8"><style>
        dialog{width:320px;height:420px;position:fixed}
        #grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
        .card{position:relative;display:flex;align-items:flex-end;isolation:isolate;overflow:hidden;aspect-ratio:1.53;width:100%;min-width:0}
        .card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
        </style><dialog id="gallery"><div id="grid"></div></dialog><output id="result"></output><script>
        (async()=>{const out=document.querySelector('#result');
        const check=(value,message)=>{if(!value)throw Error(message)};
        const wait=async(fn)=>{for(let i=0;i<400;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('timeout')};
        try{
        const gallery=document.querySelector('#gallery'),grid=document.querySelector('#grid');
        const canvas=document.createElement('canvas');canvas.width=360;canvas.height=220;
        for(let i=0;i<4;i++){const link=document.createElement('a');link.className='card';link.href='#card'+i;
        const image=document.createElement('img');image.alt='';image.src=canvas.toDataURL();await image.decode();
        link.append(image,document.createTextNode('Category '+i));grid.append(link)}
        gallery.showModal();
        const images=[...grid.querySelectorAll('img')];
        const coordinates=()=>images.map(img=>{const r=img.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
        const original=JSON.stringify(coordinates());
        const menus={};window.GM_registerMenuCommand=(name,fn)=>menus[name]=fn;
        const data=new Map();window.GM_getValue=(k,f)=>data.has(k)?data.get(k):f;
        window.GM_setValue=(k,v)=>data.set(k,v);window.GM_deleteValue=k=>data.delete(k);
        window.GM_listValues=()=>[...data.keys()];
        let uploads=0;window.GM_xmlhttpRequest=options=>{if(options.url.endsWith('/api/report'))uploads++;
        options.onload({status:200,responseText:'{"authorized":true}'})};
        window.IntersectionObserver=class{constructor(fn){this.fn=fn}observe(t){queueMicrotask(()=>this.fn([{target:t,isIntersecting:true}]))}unobserve(){}};
        let reads=0;const read=CanvasRenderingContext2D.prototype.getImageData;
        CanvasRenderingContext2D.prototype.getImageData=function(...args){reads++;return read.apply(this,args)};
        const inject=source=>{const script=document.createElement('script');script.textContent=source;document.body.append(script)};
        inject(${JSON.stringify(ocr)});inject(${JSON.stringify(diag)});
        await wait(()=>grid.querySelectorAll('[data-tm-image-ocr="controls"]').length===4);
        check(reads===0,'decorative thumbnails were pixel-screened');
        check([...grid.querySelectorAll('[data-tm-image-ocr="controls"]')].every(c=>c.hidden),'decorative photo controls visible');
        document.querySelector('#tm-image-ocr-select').click();
        await wait(()=>[...grid.querySelectorAll('[data-tm-image-ocr="controls"]')].every(c=>!c.hidden));
        check(JSON.stringify(coordinates())===original,'OCR controls shifted the gallery grid');
        for(const img of images){const control=img.closest('a').nextElementSibling;
        const r=img.getBoundingClientRect(), b=control.querySelector('button').getBoundingClientRect();
        check(Math.abs(r.right-b.right)<2&&Math.abs(r.bottom-b.bottom)<2,'OCR button is not on its image corner');
        check(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===control.querySelector('button'),'OCR button is not clickable')}
        const toggle=document.querySelector('#tm-webdiag-toggle');
        check(typeof menus['網頁回報：直接開啟回報面板']==='function','diagnostic menu did not register');
        await wait(()=>gallery.contains(toggle)&&toggle.parentElement.matches(':popover-open'));
        const initial=toggle.getBoundingClientRect();
        check(document.elementFromPoint(initial.x+initial.width/2,initial.y+initial.height/2)===toggle,'automatically raised report button is not clickable');
        const pointer=(type,x,y)=>toggle.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,bubbles:true}));
        pointer('pointerdown',initial.x+5,initial.y+5);
        pointer('pointermove',initial.x+45,initial.y-25);
        pointer('pointerup',initial.x+45,initial.y-25);
        const moved=toggle.getBoundingClientRect();
        check(moved.x>initial.x+30&&moved.y<initial.y-20,'report drag did not move the button');
        toggle.click();
        check(document.querySelector('#tm-webdiag-panel').hidden,'drag opened report accidentally');
        menus['網頁回報：直接開啟回報面板']();
        const panel=document.querySelector('#tm-webdiag-panel'),report=document.querySelector('#tm-webdiag-modal');
        check(report?.matches(':modal')&&report.contains(panel)&&!panel.hidden,'report is not in a top-layer modal');
        const close=document.querySelector('#tm-webdiag-close'),r=close.getBoundingClientRect();
        check(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===close,'report close is not clickable');
        close.click();
        check(gallery.matches(':modal')&&!document.querySelector('#tm-webdiag-modal')&&panel.hidden,'closing report did not restore gallery');
        check(uploads===0,'opening report uploaded data');
        out.value='PASS';
        }catch(e){out.value=e.message}
        })();</script>`);
        assert.equal(await browserFixture(process.env.CONTROL_BROWSER_BIN,fixture,path.join(dir,'profile')),'PASS');
    }finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
});
